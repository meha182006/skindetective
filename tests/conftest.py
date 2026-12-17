"""Shared pytest fixtures.

Points the app at a throwaway SQLite database BEFORE `app` is imported so
the test suite never touches MySQL/XAMPP.
"""
from __future__ import annotations

import os
import tempfile
import uuid

_TEST_DB = os.path.join(tempfile.gettempdir(), f"skinapp_pytest_{uuid.uuid4().hex[:8]}.db")
os.environ["SKINAPP_DB_URI"] = f"sqlite:///{_TEST_DB}"
os.environ.setdefault("SKINAPP_SECRET_KEY", "pytest-secret-key")

import pytest  # noqa: E402


@pytest.fixture(scope="session")
def flask_app():
    from app import app as flask_app, db

    with flask_app.app_context():
        db.drop_all()
        db.create_all()
    yield flask_app


@pytest.fixture()
def client(flask_app):
    return flask_app.test_client()


@pytest.fixture()
def app_ctx(flask_app):
    with flask_app.app_context():
        yield
