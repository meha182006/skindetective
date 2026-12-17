"""Selenium end-to-end UI tests.

Starts tests/ci_server.py (SQLite-backed Flask app) on port 5056, then
drives the real pages in headless Chrome: homepage, registration, login,
and the main app screens.

Requires: pip install selenium pytest requests
Chrome/Chromium must be available (GitHub ubuntu runners ship Chrome).
"""
from __future__ import annotations

import os
import subprocess
import sys
import tempfile
import time
import uuid

import pytest
import requests
from selenium import webdriver
from selenium.webdriver.chrome.options import Options
from selenium.webdriver.common.by import By
from selenium.webdriver.support import expected_conditions as EC
from selenium.webdriver.support.ui import WebDriverWait

BASE = os.environ.get("SELENIUM_BASE", "http://127.0.0.1:5056")
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = 5056

_server_proc: subprocess.Popen | None = None


def _start_server() -> None:
    global _server_proc
    env = dict(os.environ)
    env["PORT"] = str(PORT)
    env["SKINAPP_DB_URI"] = "sqlite:///" + os.path.join(
        tempfile.gettempdir(), f"skinapp_selenium_{uuid.uuid4().hex[:8]}.db")
    env["SKINAPP_SECRET_KEY"] = "selenium-test-key"
    _server_proc = subprocess.Popen(
        [sys.executable, os.path.join(ROOT, "tests", "ci_server.py")],
        env=env, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)


def _wait_for_server(timeout=300.0) -> bool:
    deadline = time.time() + timeout
    while time.time() < deadline:
        try:
            if requests.get(BASE + "/", timeout=5).status_code == 200:
                return True
        except requests.RequestException:
            pass
        time.sleep(3)
    return False


@pytest.fixture(scope="module")
def driver():
    global _server_proc
    drv = None
    try:
        if _server_proc is None:
            _start_server()
        if not _wait_for_server():
            pytest.fail("Flask test server never became reachable")

        options = Options()
        options.add_argument("--headless")
        options.add_argument("--no-sandbox")
        options.add_argument("--disable-dev-shm-usage")
        options.add_argument("--disable-gpu")
        options.add_argument("--window-size=1280,900")
        drv = webdriver.Chrome(options=options)
        drv.implicitly_wait(10)
        yield drv
    finally:
        try:
            if drv is not None:
                drv.quit()
        finally:
            if _server_proc is not None:
                if _server_proc.poll() is None:
                    _server_proc.terminate()
                try:
                    _server_proc.wait(timeout=10)
                except subprocess.TimeoutExpired:
                    _server_proc.kill()
                    _server_proc.wait()
                _server_proc = None


def _wait_text(driver, text: str, timeout=15) -> None:
    WebDriverWait(driver, timeout).until(
        EC.text_to_be_present_in_element((By.TAG_NAME, "body"), text))


def test_homepage_loads(driver):
    driver.get(BASE + "/")
    _wait_text(driver, "skin")
    assert "DermaVision" in driver.title or "skin" in driver.page_source.lower()


def test_public_pages_load(driver):
    for path, marker in [("/library", "Melanoma"), ("/about", "educational"),
                         ("/skincare", "skin")]:
        driver.get(BASE + path)
        _wait_text(driver, marker)


def test_login_rejects_bad_credentials(driver):
    driver.get(BASE + "/login")
    driver.find_element(By.ID, "email").send_keys("nobody@example.com")
    driver.find_element(By.ID, "password").send_keys("wrongpass1")
    driver.find_element(By.CSS_SELECTOR, "button[type='submit']").click()
    _wait_text(driver, "Invalid email or password")


def test_register_login_and_app_pages(driver):
    email = f"selenium_{uuid.uuid4().hex[:8]}@test.dev"

    # Register a fresh account -> redirected to dashboard
    driver.get(BASE + "/register")
    driver.find_element(By.ID, "full_name").send_keys("Selenium User")
    driver.find_element(By.ID, "email").send_keys(email)
    driver.find_element(By.ID, "password").send_keys("selenium1")
    driver.find_element(By.ID, "confirm_password").send_keys("selenium1")
    driver.find_element(By.CSS_SELECTOR, "button[type='submit']").click()
    _wait_text(driver, "Dashboard")
    assert "/dashboard" in driver.current_url

    # Authenticated app pages render
    for path, marker in [("/detect", "AI Skin Disease Detection"),
                         ("/history", "Scan History"),
                         ("/compare", "Compare Images"),
                         ("/chatbot", "AI Skin Health Assistant"),
                         ("/profile", "User Profile"),
                         ("/feedback", "Feedback")]:
        driver.get(BASE + path)
        _wait_text(driver, marker)

    # Chatbot interaction through the UI
    driver.get(BASE + "/chatbot")
    box = driver.find_element(By.ID, "chatInput")
    box.send_keys("What is the ABCDE rule?")
    driver.find_element(By.ID, "chatSend").click()
    _wait_text(driver, "Asymmetry", timeout=20)

    # Logout returns to login page
    driver.get(BASE + "/logout")
    _wait_text(driver, "Login")
