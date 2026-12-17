"""Validation / API-contract tests using the Flask test client.

Covers input validation, auth boundaries, privacy rules and the legacy
JSON endpoints — backed by a throwaway SQLite database.
"""
from __future__ import annotations

import os
import tempfile
import uuid

# Set up SQLite DB before importing app
_TEST_DB = os.path.join(tempfile.gettempdir(), f"skinapp_pytest_{uuid.uuid4().hex[:8]}.db")
os.environ["SKINAPP_DB_URI"] = f"sqlite:///{_TEST_DB}"
os.environ.setdefault("SKINAPP_SECRET_KEY", "pytest-secret-key")

import pytest  # noqa: E402
from app import Analysis, User, db, model
from app import app as _flask_app
from werkzeug.security import generate_password_hash


@pytest.fixture(scope="session")
def app():
    with _flask_app.app_context():
        db.drop_all()
        db.create_all()
    yield _flask_app


@pytest.fixture()
def client(app):
    return app.test_client()


@pytest.fixture()
def app_ctx(app):
    with app.app_context():
        yield

import io
import json
import uuid

import numpy as np
import pytest
from PIL import Image

from app import Analysis, User, db
from werkzeug.security import generate_password_hash


def _register(client, email="user@example.com", password="password1",
              full_name="Test User"):
    return client.post("/register", data={
        "full_name": full_name, "email": email, "password": password,
        "confirm_password": password}, follow_redirects=False)


def _login(client, email="user@example.com", password="password1"):
    return client.post("/login", data={"email": email, "password": password},
                       follow_redirects=False)


def _sharpened_image(size=256, seed=1):
    rng = np.random.default_rng(seed)
    return Image.fromarray(rng.integers(0, 256, (size, size, 3), dtype=np.uint8))


@pytest.fixture()
def authed_client(client):
    email = f"authed_{uuid.uuid4().hex[:8]}@example.com"
    assert _register(client, email=email).status_code in (302, 303)
    client.authed_email = email
    return client


# ---------------------------------------------------------------------------
# Public pages & auth
# ---------------------------------------------------------------------------
def test_index_public(client):
    r = client.get("/")
    assert r.status_code == 200
    assert b"DermaVision" in r.data or b"skin" in r.data.lower()


def test_library_public(client):
    r = client.get("/library")
    assert r.status_code == 200 and b"Melanoma" in r.data


def test_classifier_has_expected_input_and_class_outputs():
    assert model.input_shape == (None, 224, 224, 3)
    assert model.output_shape == (None, 9)


def test_library_detail_and_404(client):
    assert client.get("/library/melanoma").status_code == 200
    assert client.get("/library/does-not-exist").status_code == 404


def test_dashboard_requires_login(client):
    r = client.get("/dashboard")
    assert r.status_code in (301, 302, 401)


def test_register_rejects_short_name(client):
    r = _register(client, full_name="X")
    assert r.status_code == 200 and b"full name" in r.data.lower()


def test_register_rejects_bad_email(client):
    r = _register(client, email="not-an-email")
    assert r.status_code == 200 and b"valid email" in r.data.lower()


def test_register_rejects_short_password(client):
    r = _register(client, password="123")
    assert r.status_code == 200 and b"at least 6" in r.data.lower()


def test_register_rejects_mismatched_confirm(client):
    r = client.post("/register", data={
        "full_name": "Test User", "email": "mismatch@example.com",
        "password": "password1", "confirm_password": "different1"})
    assert r.status_code == 200 and b"do not match" in r.data.lower()


def test_register_duplicate_email(client):
    assert _register(client, email="dup@example.com").status_code in (302, 303)
    client.get("/logout")
    r = _register(client, email="dup@example.com", full_name="Second User")
    assert r.status_code == 200 and b"already exists" in r.data.lower()


def test_login_wrong_password(client):
    _register(client)
    client.get("/logout")
    r = client.post("/login", data={"email": "user@example.com", "password": "wrong"})
    assert r.status_code == 200 and b"Invalid email or password" in r.data


def test_login_json_contract(client):
    _register(client, email="json@example.com")
    client.get("/logout")
    r = client.post("/login", json={"email": "json@example.com", "password": "password1"})
    assert r.status_code == 200 and r.get_json()["message"] == "Login successful"


# ---------------------------------------------------------------------------
# Legacy JSON endpoints
# ---------------------------------------------------------------------------
def test_signup_json_validation(client):
    r = client.post("/signup", json={"email": "bad", "password": "x"})
    assert r.status_code == 400
    r = client.post("/signup", json={"email": "new@example.com", "password": "pw"})
    assert r.status_code == 201
    r = client.post("/signup", json={"email": "new@example.com", "password": "pw"})
    assert r.status_code == 400


def test_predict_requires_login(client):
    r = client.post("/predict")
    assert r.status_code in (301, 302, 401)


def test_predict_rejects_missing_file(authed_client):
    r = authed_client.post("/predict")
    assert r.status_code == 400


def test_predict_rejects_bad_extension(authed_client):
    r = authed_client.post("/predict", data={
        "file": (io.BytesIO(b"hello"), "notes.txt", "text/plain")})
    assert r.status_code == 400


# ---------------------------------------------------------------------------
# Detection endpoint validation
# ---------------------------------------------------------------------------
def test_detect_requires_login(client):
    r = client.post("/detect")
    assert r.status_code in (301, 302, 401)


def test_detect_rejects_missing_file(authed_client):
    r = authed_client.post("/detect")
    assert r.status_code == 400
    assert r.get_json()["ok"] is False


def test_detect_rejects_non_image_bytes(authed_client):
    r = authed_client.post("/detect", data={
        "file": (io.BytesIO(b"definitely not an image"), "fake.jpg", "image/jpeg")})
    assert r.status_code == 400


def test_detect_rejects_unsupported_type(authed_client):
    r = authed_client.post("/detect", data={
        "file": (io.BytesIO(b"plain text"), "notes.txt", "text/plain")})
    assert r.status_code == 400


def test_detect_accepts_valid_image_and_runs_pipeline(authed_client):
    buf = io.BytesIO()
    _sharpened_image().save(buf, format="PNG")
    buf.seek(0)
    r = authed_client.post("/detect", data={
        "file": (buf, "lesion.png", "image/png"),
        "symptoms_json": json.dumps({"itching": True})})
    assert r.status_code == 200
    payload = r.get_json()
    assert payload["ok"] is True
    assert payload["predicted_class"] in {
        "Acitinic Keratosis", "Basal Cell Carcinoma", "Dermatofibroma",
        "Melanoma", "Nevus", "Pigmented Benign Keratosis",
        "Seborrheic Keratosis", "Squamous Cell Carcinoma", "Vascular Lesion"}
    assert 0.0 <= payload["confidence"] <= 1.0
    assert len(payload["top3"]) == 3
    assert payload["quality"]["ok"] is True
    assert payload["redirect"].startswith("/result/")


# ---------------------------------------------------------------------------
# Chatbot API
# ---------------------------------------------------------------------------
def test_chat_rejects_empty_and_oversized(authed_client):
    assert authed_client.post("/api/chat", json={"message": ""}).status_code == 400
    assert authed_client.post(
        "/api/chat", json={"message": "x" * 1001}).status_code == 400


def test_chat_requires_login(client):
    r = client.post("/api/chat", json={"message": "hi"})
    assert r.status_code in (301, 302, 401)


def test_chat_valid_reply(authed_client):
    r = authed_client.post("/api/chat", json={"message": "What is the ABCDE rule?"})
    assert r.status_code == 200
    body = r.get_json()
    assert body["ok"] and "Asymmetry" in body["reply"]


# ---------------------------------------------------------------------------
# Search API
# ---------------------------------------------------------------------------
def test_search_requires_two_characters(client):
    assert client.get("/api/search?q=m").get_json() == {"results": []}


def test_search_finds_diseases(client):
    results = client.get("/api/search?q=melanoma").get_json()["results"]
    assert any(r["label"] == "Melanoma" for r in results)


# ---------------------------------------------------------------------------
# Privacy / ownership
# ---------------------------------------------------------------------------
def _make_analysis(user_id: int) -> int:
    record = Analysis(user_id=user_id, predicted_class="Melanoma",
                      confidence=0.9, top3_json="[]", quality_json="{}",
                      symptoms_json="{}", is_uncertain=False)
    db.session.add(record)
    db.session.commit()
    return record.id


def test_other_user_cannot_view_analysis(authed_client, app):
    with app.app_context():
        owner = User.query.filter_by(email=authed_client.authed_email).first()
        aid = _make_analysis(owner.id)

        intruder_pw = "password9"
        intruder = User(email="intruder@example.com",
                        password=generate_password_hash(intruder_pw))
        db.session.add(intruder)
        db.session.commit()
        intruder_id = intruder.id
        owner_id = owner.id

    # log in as intruder via the normal form login
    authed_client.get("/logout")
    assert _login(authed_client, email="intruder@example.com",
                  password=intruder_pw).status_code in (302, 303)

    assert authed_client.get(f"/result/{aid}").status_code == 403
    assert authed_client.get(f"/analysis/image/{aid}").status_code == 403
    assert intruder_id != owner_id


def test_missing_analysis_returns_404(authed_client):
    assert authed_client.get("/result/999999").status_code == 404


# ---------------------------------------------------------------------------
# Feedback & profile validation
# ---------------------------------------------------------------------------
def test_feedback_rating_validation(authed_client):
    r = authed_client.post("/feedback", data={"rating": "9"})
    assert r.status_code == 200 and b"star rating" in r.data
    r = authed_client.post("/feedback", data={"rating": "5", "comments": "ok"})
    assert r.status_code == 200 and b"Thank you" in r.data


def test_profile_rejects_short_name(authed_client):
    r = authed_client.post("/profile", data={"action": "profile", "full_name": "X"})
    assert r.status_code == 200 and b"full name" in r.data.lower()
