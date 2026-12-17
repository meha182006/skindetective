"""End-to-end functional test for the upgraded application.

Starts nothing itself: it expects the Flask server (run_server.py) at
http://127.0.0.1:5000 and exercises every page and API end to end, including
the AI pipeline, security validation, privacy checks and the legacy Streamlit
API contracts.
"""
from __future__ import annotations

import io
import json
import os
import random
import string
import sys
import time

import pymysql
import requests

BASE = "http://127.0.0.1:5000"

PASS: list[str] = []
FAIL: list[str] = []


def check(name: str, condition: bool, detail: str = "") -> None:
    if condition:
        PASS.append(name)
        print(f"PASS  {name}")
    else:
        FAIL.append(name)
        print(f"FAIL  {name} {detail}")


def rand_suffix() -> str:
    return "".join(random.choices(string.ascii_lowercase + string.digits, k=8))


def wait_for_server(timeout: float = 240.0) -> bool:
    deadline = time.time() + timeout
    while time.time() < deadline:
        try:
            if requests.get(BASE + "/", timeout=5).status_code == 200:
                return True
        except requests.RequestException:
            pass
        time.sleep(3)
    return False


def main() -> int:
    if not wait_for_server():
        print("FAIL  server never became reachable")
        return 1

    suffix = rand_suffix()
    admin_email = f"admin_{suffix}@demo.test"
    user_email = f"user_{suffix}@demo.test"
    other_email = f"other_{suffix}@demo.test"
    password = "demo1234"

    admin = requests.Session()
    user = requests.Session()
    other = requests.Session()

    # ---------- public pages ----------
    for path, marker in [("/", "DermaVision"), ("/library", "Skin Disease Information Library"),
                         ("/library/melanoma", "Melanoma"), ("/about", "final-year")]:
        r = admin.get(BASE + path, timeout=30)
        check(f"public page {path}", r.status_code == 200 and marker in r.text,
              f"status={r.status_code}")

    # ---------- registration & login ----------
    r = admin.post(BASE + "/register", data={
        "full_name": "Demo Admin", "email": admin_email, "password": password,
        "confirm_password": password}, allow_redirects=False, timeout=30)
    check("register admin user", r.status_code in (302, 303), f"status={r.status_code}")

    r = user.post(BASE + "/register", data={
        "full_name": "Demo User", "email": user_email, "password": password,
        "confirm_password": password}, allow_redirects=False, timeout=30)
    check("register normal user", r.status_code in (302, 303), f"status={r.status_code}")

    r = admin.get(BASE + "/dashboard", timeout=30)
    check("session persisted after registration", r.status_code == 200 and "Dashboard" in r.text)

    r = admin.get(BASE + "/logout", allow_redirects=False, timeout=30)
    check("logout redirects", r.status_code in (302, 303))

    r = admin.post(BASE + "/login", data={"email": admin_email, "password": password},
                   allow_redirects=False, timeout=30)
    check("login with correct credentials", r.status_code in (302, 303))

    bad = requests.Session()
    r = bad.post(BASE + "/login", data={"email": admin_email, "password": "wrong"},
                 timeout=30)
    check("login rejects wrong password", "Invalid email or password" in r.text)

    r = user.get(BASE + "/login", timeout=30)
    anon = requests.get(BASE + "/dashboard", timeout=30, allow_redirects=False)
    check("dashboard requires login", anon.status_code in (301, 302, 401),
          f"status={anon.status_code}")

    # ---------- app pages ----------
    for path in ["/dashboard", "/detect", "/history", "/compare", "/chatbot",
                 "/profile", "/feedback"]:
        r = user.get(BASE + path, timeout=60)
        check(f"page {path}", r.status_code == 200, f"status={r.status_code}")

    # ---------- AI detection pipeline ----------
    sample = os.path.join("Testing Images", "Melanoma", "ISIC_0011433.jpg")
    with open(sample, "rb") as fh:
        files = {"file": ("sample.jpg", fh.read(), "image/jpeg")}
    symptoms = {"duration": "1 to 6 months", "itching": True, "bleeding": False,
                "growth": True, "color_change": False, "sun_exposure": True,
                "notes": "E2E test upload"}
    r = user.post(BASE + "/detect", data={"symptoms_json": json.dumps(symptoms)},
                  files=files, timeout=300)
    data = r.json() if r.headers.get("content-type", "").startswith("application/json") else {}
    check("detect accepts valid image", r.status_code == 200 and data.get("ok"),
          f"status={r.status_code} body={r.text[:200]}")
    analysis_id = data.get("id")

    check("detect returns class + confidence",
          bool(data.get("predicted_class")) and 0 <= float(data.get("confidence", -1)) <= 1)
    check("detect returns top3 list", isinstance(data.get("top3"), list) and len(data["top3"]) == 3)
    check("detect returns quality metrics", "sharpness" in data.get("quality", {}))
    check("detect generates gradcam", data.get("has_gradcam") is True)

    if analysis_id:
        r = user.get(BASE + f"/result/{analysis_id}", timeout=60)
        check("result page renders", r.status_code == 200 and "Prediction Result" in r.text)

        r = user.get(BASE + f"/analysis/image/{analysis_id}", timeout=60)
        check("private image served to owner", r.status_code == 200 and r.content[:2] == b"\x89P")

        r = user.get(BASE + f"/analysis/gradcam/{analysis_id}", timeout=60)
        check("gradcam image served to owner", r.status_code == 200 and r.content[:2] == b"\x89P")

        r = user.get(BASE + f"/report/{analysis_id}/pdf", timeout=120)
        check("pdf report generated", r.status_code == 200 and r.content[:4] == b"%PDF")

    # second analysis for comparison
    sample2 = os.path.join("Testing Images", "Nevus", "ISIC_0011478.jpg")
    with open(sample2, "rb") as fh:
        files2 = {"file": ("sample2.jpg", fh.read(), "image/jpeg")}
    r = user.post(BASE + "/detect", files=files2, timeout=300)
    data2 = r.json()
    second_id = data2.get("id")
    check("second analysis saved", r.status_code == 200 and bool(second_id))

    if analysis_id and second_id:
        r = user.get(BASE + f"/compare?a={analysis_id}&b={second_id}", timeout=60)
        check("compare page renders both reports",
              r.status_code == 200 and "Report A" in r.text and "Report B" in r.text)

    r = user.get(BASE + "/history", timeout=60)
    check("history lists saved analyses",
            r.status_code == 200 and "history" in r.text.lower())

    # ---------- upload validation ----------
    r = user.post(BASE + "/detect",
                  files={"file": ("fake.jpg", b"this is not an image at all", "image/jpeg")},
                  timeout=60)
    check("rejects non-image content", r.status_code == 400)

    big = b"\xff\xd8\xff\xe0" + os.urandom(9 * 1024 * 1024)
    r = user.post(BASE + "/detect",
                  files={"file": ("big.jpg", big, "image/jpeg")}, timeout=120)
    check("rejects oversized upload", r.status_code == 400)

    r = user.post(BASE + "/detect",
                  files={"file": ("notes.txt", b"plain text", "text/plain")}, timeout=60)
    check("rejects unsupported extension", r.status_code == 400)

    # ---------- chatbot ----------
    r = user.post(BASE + "/api/chat", json={"message": "What is the ABCDE rule?"}, timeout=60)
    payload = r.json()
    check("chatbot answers ABCDE question",
          r.status_code == 200 and payload.get("ok") and "Asymmetry" in payload.get("reply", ""))

    r = user.post(BASE + "/api/chat", json={"message": "Tell me about melanoma"}, timeout=60)
    check("chatbot answers disease question",
          r.status_code == 200 and "Melanoma" in r.json().get("reply", ""))

    r = user.post(BASE + "/api/chat", json={"message": ""}, timeout=60)
    check("chatbot rejects empty message", r.status_code == 400)

    # ---------- feedback + stats ----------
    r = user.post(BASE + "/feedback", data={"rating": "5", "comments": "Great educational tool."},
                  timeout=60)
    check("feedback submitted", r.status_code == 200 and "Thank you" in r.text)

    r = user.post(BASE + "/feedback", data={"rating": "9"}, timeout=60)
    check("feedback rejects invalid rating", "select a star rating" in r.text)

    r = user.get(BASE + "/api/stats/user", timeout=60)
    stats = r.json().get("stats", {})
    check("user stats endpoint", r.status_code == 200 and stats.get("total_analyses", 0) >= 2)
    check("user stats includes recent list", len(stats.get("recent", [])) >= 1)

    r = user.post(BASE + "/profile", data={"action": "profile", "full_name": "Demo User Updated"},
                  timeout=60)
    check("profile update", r.status_code == 200 and "saved successfully" in r.text)

    r = user.post(BASE + "/profile", data={"action": "password", "current_password": "wrong",
                                           "new_password": "newpass1", "confirm_password": "newpass1"},
                  timeout=60)
    check("password change verifies old password", "incorrect" in r.text.lower())

    # ---------- admin ----------
    conn = pymysql.connect(host="localhost", user="root", password="", database="skin_cancer_db")
    with conn.cursor() as cur:
        cur.execute("UPDATE users SET is_admin=1 WHERE email=%s", (admin_email,))
    conn.commit()
    conn.close()

    r = admin.get(BASE + "/admin", timeout=60)
    check("admin dashboard renders for admin", r.status_code == 200 and "Admin Dashboard" in r.text)

    r = admin.get(BASE + "/api/stats/admin", timeout=60)
    check("admin stats endpoint", r.status_code == 200 and "users_total" in r.text)

    r = user.get(BASE + "/admin", timeout=60, allow_redirects=False)
    check("admin page blocked for normal user", r.status_code in (301, 302, 403))

    # ---------- privacy between accounts ----------
    r = other.post(BASE + "/signup", json={"email": other_email, "password": password}, timeout=60)
    check("legacy signup JSON works", r.status_code == 201)

    r = other.post(BASE + "/login", json={"email": other_email, "password": password}, timeout=60)
    check("legacy login JSON works",
          r.status_code == 200 and r.json().get("message") == "Login successful")

    if analysis_id:
        r = other.get(BASE + f"/result/{analysis_id}", timeout=60)
        check("other user cannot view someone's result", r.status_code == 403)

        r = other.get(BASE + f"/analysis/image/{analysis_id}", timeout=60)
        check("other user cannot fetch private image", r.status_code == 403)

    sample3 = os.path.join("Testing Images", "Dermatofibroma", "ISIC_0001114.jpg")
    with open(sample3, "rb") as fh:
        r = other.post(BASE + "/predict",
                       files={"file": ("streamlit.jpg", fh.read(), "image/jpeg")}, timeout=300)
    legacy = r.json()
    check("legacy /predict keeps original contract",
          r.status_code == 200 and "Predicted Tumor Type" in legacy and "Confidence" in legacy)

    # ---------- summary ----------
    print("\n===============================")
    print(f"PASSED: {len(PASS)}   FAILED: {len(FAIL)}")
    for name in FAIL:
        print(f"  FAILED -> {name}")
    print("===============================")
    return 1 if FAIL else 0


if __name__ == "__main__":
    sys.exit(main())
