"""Convenience launcher for local demonstration (XAMPP/MySQL must be running).

Usage: python run_server.py
Then open http://127.0.0.1:5000
"""
import os

from app import app, ensure_database

if __name__ == "__main__":
    ensure_database()
    admin_email = os.environ.get("SKINAPP_ADMIN_EMAIL")
    if admin_email:
        from app import User, db
        with app.app_context():
            admin_user = User.query.filter_by(email=admin_email.strip().lower()).first()
            if admin_user and not admin_user.is_admin:
                admin_user.is_admin = True
                db.session.commit()
    port = int(os.environ.get("SKINAPP_PORT", "5000"))
    app.run(host="127.0.0.1", port=port, debug=False)
