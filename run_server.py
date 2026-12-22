"""Convenience launcher for local and same-Wi-Fi demonstration.

Usage: python run_server.py
Laptop: http://127.0.0.1:5000
Phone (same Wi-Fi): http://<YOUR-PC-IP>:5000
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
    host = os.environ.get("SKINAPP_HOST", "0.0.0.0")  # nosec B104 - intentional for same-Wi-Fi mobile app access
    port = int(os.environ.get("SKINAPP_PORT", "5000"))
    app.run(host=host, port=port, debug=False)
