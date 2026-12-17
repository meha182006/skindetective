"""CI/dev server launcher backed by a throwaway SQLite database.

Used by the load-test and Selenium workflows so the real HTTP server can
run on GitHub Actions without MySQL/XAMPP. Never used in production —
run_server.py remains the MySQL entry point.

Usage:  python tests/ci_server.py        (env PORT=5055 optional)
"""
from __future__ import annotations

import os
import sys
import tempfile

# Must be set before `app` is imported (app reads it at module load).
if "SKINAPP_DB_URI" not in os.environ:
    fd, db_path = tempfile.mkstemp(prefix="skinapp_ci_", suffix=".db")
    os.close(fd)
    os.environ["SKINAPP_DB_URI"] = f"sqlite:///{db_path}"
os.environ.setdefault("SKINAPP_SECRET_KEY", "ci-only-secret-key")

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app import app, db  # noqa: E402

with app.app_context():
    db.create_all()

if __name__ == "__main__":
    port = int(os.environ.get("PORT", "5055"))
    app.run(host="127.0.0.1", port=port, debug=False, threaded=True)
