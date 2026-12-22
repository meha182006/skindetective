"""AI-Based Skin Disease Detection and Smart Skin Health Analysis System.

Flask application. The original working model pipeline (RGB -> 224x224 -> /255)
and the original JSON endpoints (/signup, /login, /logout, /predict) are
preserved so the existing Streamlit client keeps working. New pages and
features (library, chatbot, history, comparison, PDF reports, dashboards)
are layered on top of the same model and MySQL database.
"""
from __future__ import annotations

import json
import os
import uuid
from datetime import datetime
from functools import wraps

import numpy as np
import pymysql
from PIL import Image
from tensorflow.keras.applications import MobileNetV2
from tensorflow.keras.layers import Dense, Dropout, GlobalAveragePooling2D, Input
from tensorflow.keras.models import Sequential
from flask import (Flask, abort, jsonify, redirect, render_template, request,
                   send_file, url_for)
from flask_login import (LoginManager, UserMixin, current_user,
                         login_required, login_user, logout_user)
from flask_sqlalchemy import SQLAlchemy
from werkzeug.security import check_password_hash, generate_password_hash

from ai.grad_cam import make_heatmap, save_gradcam_image
from ai.preprocess import load_rgb_image, model_input_array
from ai.quality_check import quality_metrics, validate_upload
from services.chatbot import get_reply as chatbot_reply
from services.disease_library import (BY_SLUG, DISEASES, DISCLAIMER,
                                      get_disease, get_disease_by_slug)

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
UPLOAD_DIR = os.path.join(BASE_DIR, "uploads")

app = Flask(__name__)
app.config["SECRET_KEY"] = os.environ.get("SKINAPP_SECRET_KEY", "dev-only-education-secret-key")
app.config["SQLALCHEMY_DATABASE_URI"] = os.environ.get(
    "SKINAPP_DB_URI", "mysql+pymysql://root:@localhost:3306/skin_cancer_db"
)
app.config["MAX_CONTENT_LENGTH"] = 10 * 1024 * 1024  # hard upload ceiling
db = SQLAlchemy(app)

login_manager = LoginManager()
login_manager.init_app(app)


@login_manager.unauthorized_handler
def unauthorized():
    # Browsers navigate pages and expect a redirect; every other client
    # (fetch calls from the app, the Streamlit client, scripts) gets the
    # original JSON 401 contract.
    accept = request.headers.get("Accept") or ""
    if "text/html" in accept and "application/json" not in accept:
        return redirect(url_for("login_page"))
    return jsonify({"error": "Login required"}), 401


# ----------------------------------------------------------------------------
# Database models
# ----------------------------------------------------------------------------
class User(UserMixin, db.Model):
    __tablename__ = "users"
    id = db.Column(db.Integer, primary_key=True)
    email = db.Column(db.String(120), unique=True, nullable=False)
    password = db.Column(db.String(255), nullable=False)
    full_name = db.Column(db.String(120), nullable=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    is_admin = db.Column(db.Boolean, default=False, nullable=False)

    analyses = db.relationship("Analysis", backref="user", lazy="dynamic",
                               cascade="all, delete-orphan")
    feedback_rows = db.relationship("Feedback", backref="user", lazy="dynamic")


class Analysis(db.Model):
    __tablename__ = "analyses"
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    image_filename = db.Column(db.String(255))
    gradcam_filename = db.Column(db.String(255))
    predicted_class = db.Column(db.String(80), nullable=False)
    confidence = db.Column(db.Float, nullable=False)
    top3_json = db.Column(db.Text)
    quality_json = db.Column(db.Text)
    symptoms_json = db.Column(db.Text)
    is_uncertain = db.Column(db.Boolean, default=False, nullable=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)


class Feedback(db.Model):
    __tablename__ = "feedback"
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    rating = db.Column(db.Integer, nullable=False)
    comments = db.Column(db.Text)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)


@login_manager.user_loader
def load_user(user_id):
    return db.session.get(User, int(user_id))


# ----------------------------------------------------------------------------
# Database bootstrap (additive, idempotent)
# ----------------------------------------------------------------------------
def ensure_database():
    """Create the schema if missing and add new columns to existing tables.

    Nothing is ever dropped. Existing rows in `users` are untouched; we only
    ADD columns so old accounts keep working.
    """
    uri = app.config["SQLALCHEMY_DATABASE_URI"]
    if uri.startswith("mysql"):
        try:
            conn = pymysql.connect(host="localhost", user="root", password="", charset="utf8mb4")
            with conn.cursor() as cursor:
                cursor.execute("CREATE DATABASE IF NOT EXISTS skin_cancer_db "
                               "CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci")
            conn.commit()
            conn.close()
        except pymysql.MySQLError:
            app.logger.warning("Could not pre-create skin_cancer_db; XAMPP/MySQL may not be running.")

    with app.app_context():
        db.create_all()
        if db.engine.dialect.name == "mysql":
            from sqlalchemy import text
            with db.engine.begin() as conn:
                cols = [row[0] for row in conn.execute(text("SHOW COLUMNS FROM users"))]
                migrations = (
                    ("full_name", "ALTER TABLE users ADD COLUMN full_name VARCHAR(120) NULL"),
                    ("created_at", "ALTER TABLE users ADD COLUMN created_at DATETIME NULL"),
                    ("is_admin", "ALTER TABLE users ADD COLUMN is_admin TINYINT(1) NOT NULL DEFAULT 0"),
                )
                for column, ddl in migrations:
                    if column not in cols:
                        conn.execute(text(ddl))
                        app.logger.info("Applied additive migration: %s", column)


# ----------------------------------------------------------------------------
# Model loading (unchanged behaviour)
# ----------------------------------------------------------------------------
MODEL_PATH = os.path.join(BASE_DIR, "skin_disease_classifier_model.h5")
CLASS_LABELS = [
    "Acitinic Keratosis",
    "Basal Cell Carcinoma",
    "Dermatofibroma",
    "Melanoma",
    "Nevus",
    "Pigmented Benign Keratosis",
    "Seborrheic Keratosis",
    "Squamous Cell Carcinoma",
    "Vascular Lesion"
]


def load_classifier_model(path: str):
    """Rebuild the saved classifier architecture and load its H5 weights."""
    backbone = MobileNetV2(
        input_shape=(224, 224, 3),
        include_top=False,
        weights=None,
        name="mobilenetv2_1.00_224",
    )
    backbone.trainable = False
    classifier = Sequential([
        Input(shape=(224, 224, 3), name="input_layer_1"),
        backbone,
        GlobalAveragePooling2D(name="global_average_pooling2d"),
        Dense(256, activation="relu", name="dense"),
        Dropout(0.3, name="dropout"),
        Dense(len(CLASS_LABELS), activation="softmax", name="dense_1"),
    ])
    classifier.load_weights(path)
    return classifier


model = load_classifier_model(MODEL_PATH)

CONFIDENCE_FLOOR = 0.45
CONFIDENCE_MARGIN = 0.10


# ----------------------------------------------------------------------------
# Helpers
# ----------------------------------------------------------------------------
def admin_required(view):
    @wraps(view)
    @login_required
    def wrapped(*args, **kwargs):
        if not current_user.is_admin:
            abort(403)
        return view(*args, **kwargs)
    return wrapped


def user_dir(user_id: int) -> str:
    path = os.path.join(UPLOAD_DIR, str(user_id))
    os.makedirs(path, exist_ok=True)
    return path


def save_analysis(current_user_ref, pil_img, quality: dict, symptoms: dict | None) -> Analysis:
    preds = model.predict(model_input_array(pil_img), verbose=0)
    probs = preds[0]
    order = np.argsort(probs)[::-1]
    pred_idx = int(order[0])
    predicted_label = CLASS_LABELS[pred_idx]
    confidence = float(probs[pred_idx])
    top3 = [{"class": CLASS_LABELS[int(i)], "prob": round(float(probs[int(i)]), 4)} for i in order[:3]]

    top1, top2 = probs[int(order[0])], probs[int(order[1])]
    uncertain = bool(confidence < CONFIDENCE_FLOOR or (top1 - top2) < CONFIDENCE_MARGIN)

    directory = user_dir(current_user_ref.id)
    base_name = f"{uuid.uuid4().hex}.png"
    image_path = os.path.join(directory, base_name)
    pil_img.save(image_path, format="PNG")

    gradcam_filename = None
    try:
        heatmap = make_heatmap(model, model_input_array(pil_img), pred_idx)
        gradcam_filename = "gradcam_" + base_name
        save_gradcam_image(pil_img, heatmap, os.path.join(directory, gradcam_filename))
    except Exception as exc:  # heatmap is a bonus; never block a prediction
        app.logger.warning("Grad-CAM generation skipped: %s", exc)

    record = Analysis(
        user_id=current_user_ref.id,
        image_filename=base_name,
        gradcam_filename=gradcam_filename,
        predicted_class=predicted_label,
        confidence=round(confidence, 4),
        top3_json=json.dumps(top3),
        quality_json=json.dumps(quality),
        symptoms_json=json.dumps(symptoms or {}),
        is_uncertain=uncertain,
    )
    db.session.add(record)
    db.session.commit()
    return record


def owned_analysis(analysis_id: int) -> Analysis:
    record = db.session.get(Analysis, int(analysis_id))
    if record is None:
        abort(404)
    if record.user_id != current_user.id and not current_user.is_admin:
        abort(403)
    return record


def analysis_payload(record: Analysis) -> dict:
    try:
        top3 = json.loads(record.top3_json or "[]")
    except json.JSONDecodeError:
        top3 = []
    try:
        quality = json.loads(record.quality_json or "{}")
    except json.JSONDecodeError:
        quality = {}
    try:
        symptoms = json.loads(record.symptoms_json or "{}")
    except json.JSONDecodeError:
        symptoms = {}
    disease = get_disease(record.predicted_class)
    return {
        "id": record.id,
        "predicted_class": record.predicted_class,
        "confidence": record.confidence,
        "is_uncertain": bool(record.is_uncertain),
        "severity_label": disease.get("severity_label") if disease else None,
        "severity_color": disease.get("severity_color") if disease else None,
        "causes": disease.get("causes", []) if disease else [],
        "affected_areas": disease.get("affected_areas", []) if disease else [],
        "prevention": disease.get("prevention", []) if disease else [],
        "signs": disease.get("signs", []) if disease else [],
        "top3": top3,
        "quality": quality,
        "symptoms": symptoms,
        "severity": disease["severity"] if disease else None,
        "summary": disease["summary"] if disease else None,
        "created_at": record.created_at.strftime("%d %b %Y, %H:%M") if record.created_at else None,
        "has_image": bool(record.image_filename),
        "has_gradcam": bool(record.gradcam_filename),
    }


# ----------------------------------------------------------------------------
# Public pages
# ----------------------------------------------------------------------------
@app.route("/")
def index():
    stats = {"classes": len(CLASS_LABELS), "diseases": len(DISEASES)}
    return render_template("index.html", stats=stats, disclaimer=DISCLAIMER)


@app.route("/about")
def about():
    return render_template("about.html", disclaimer=DISCLAIMER)


@app.route("/library")
def library():
    return render_template("library.html", diseases=DISEASES, disclaimer=DISCLAIMER)


@app.route("/library/<slug>")
def library_detail(slug):
    found = get_disease_by_slug(slug)
    if not found:
        abort(404)
    label, entry = found
    return render_template("library_detail.html", label=label, disease=entry,
                           diseases=DISEASES, disclaimer=DISCLAIMER)


# ----------------------------------------------------------------------------
# Authentication
# ----------------------------------------------------------------------------
@app.route("/login", methods=["GET", "POST"])
def login_page():
    if current_user.is_authenticated:
        if request.is_json:
            return jsonify({"message": "Login successful"}), 200
        return redirect(url_for("dashboard"))

    # Legacy JSON contract (Streamlit client and scripts).
    if request.is_json:
        data = request.get_json(silent=True) or {}
        email = (data.get("email") or "").strip().lower()
        password = data.get("password") or ""
        user = User.query.filter_by(email=email).first()
        if user and check_password_hash(user.password, password):
            login_user(user)
            return jsonify({"message": "Login successful"}), 200
        return jsonify({"error": "Invalid credentials"}), 401

    error = None
    if request.method == "POST":
        email = (request.form.get("email") or "").strip().lower()
        password = request.form.get("password") or ""
        user = User.query.filter_by(email=email).first()
        if user and check_password_hash(user.password, password):
            login_user(user)
            nxt = request.args.get("next")
            return redirect(nxt or url_for("dashboard"))
        error = "Invalid email or password."
    return render_template("auth/login.html", error=error, disclaimer=DISCLAIMER)


@app.route("/register", methods=["GET", "POST"])
def register_page():
    if current_user.is_authenticated:
        return redirect(url_for("dashboard"))
    error = None
    if request.method == "POST":
        full_name = (request.form.get("full_name") or "").strip()
        email = (request.form.get("email") or "").strip().lower()
        password = request.form.get("password") or ""
        confirm = request.form.get("confirm_password") or ""
        if len(full_name) < 2:
            error = "Please enter your full name."
        elif "@" not in email or "." not in email:
            error = "Please enter a valid email address."
        elif len(password) < 6:
            error = "Password must be at least 6 characters."
        elif password != confirm:
            error = "Passwords do not match."
        elif User.query.filter_by(email=email).first():
            error = "An account with this email already exists."
        else:
            user = User(email=email, password=generate_password_hash(password), full_name=full_name)
            db.session.add(user)
            db.session.commit()
            login_user(user)
            return redirect(url_for("dashboard"))
    return render_template("auth/register.html", error=error, disclaimer=DISCLAIMER)


@app.route("/logout")
@login_required
def logout_route():
    logout_user()
    if "application/json" in (request.headers.get("Accept") or "") or request.is_json:
        return jsonify({"message": "Logged out"}), 200
    return redirect(url_for("login_page"))


# ----------------------------------------------------------------------------
# App pages (login required)
# ----------------------------------------------------------------------------
@app.route("/dashboard")
@login_required
def dashboard():
    return render_template("dashboard.html")


@app.route("/detect", methods=["GET"])
@login_required
def detect_page():
    return render_template("detect.html")


@app.route("/detect", methods=["POST"])
@login_required
def detect_submit():
    file = request.files.get("file")
    problems = validate_upload(file)
    if problems:
        return jsonify({"ok": False, "error": " ".join(problems)}), 400

    try:
        pil_img = load_rgb_image(file.stream)
    except Exception:
        return jsonify({"ok": False, "error": "The uploaded file is not a readable image."}), 400

    quality = quality_metrics(pil_img)
    if not quality["ok"]:
        return jsonify({"ok": False, "error": " ".join(quality["problems"]),
                        "quality": quality}), 400

    symptoms = None
    raw_symptoms = request.form.get("symptoms_json")
    if raw_symptoms:
        try:
            symptoms = json.loads(raw_symptoms)
        except json.JSONDecodeError:
            symptoms = None

    record = save_analysis(current_user, pil_img, quality, symptoms)
    payload = analysis_payload(record)
    payload["ok"] = True
    payload["redirect"] = url_for("result_page", analysis_id=record.id)
    return jsonify(payload)


@app.route("/result/<int:analysis_id>")
@login_required
def result_page(analysis_id):
    record = owned_analysis(analysis_id)
    return render_template("result.html", analysis=analysis_payload(record),
                           record_id=record.id)


@app.route("/history")
@login_required
def history():
    records = (Analysis.query.filter_by(user_id=current_user.id)
               .order_by(Analysis.created_at.desc()).all())
    items = [analysis_payload(r) for r in records]
    return render_template("history.html", analyses=items)


@app.route("/compare")
@login_required
def compare():
    records = (Analysis.query.filter_by(user_id=current_user.id)
               .order_by(Analysis.created_at.desc()).all())
    items = [analysis_payload(r) for r in records]
    a_id = request.args.get("a", type=int)
    b_id = request.args.get("b", type=int)
    left = analysis_payload(db.session.get(Analysis, a_id)) if a_id else None
    right = analysis_payload(db.session.get(Analysis, b_id)) if b_id else None
    if left is not None and (db.session.get(Analysis, a_id).user_id != current_user.id):
        left = None
    if right is not None and (db.session.get(Analysis, b_id).user_id != current_user.id):
        right = None
    delta = None
    if left and right:
        delta = round((left["confidence"] - right["confidence"]) * 100, 2)
    return render_template("compare.html", analyses=items, left=left, right=right, delta=delta)


@app.route("/chatbot")
@login_required
def chatbot_page():
    return render_template("chatbot.html")


@app.route("/api/chat", methods=["POST"])
@login_required
def api_chat():
    data = request.get_json(silent=True) or {}
    message = (data.get("message") or "").strip()
    if not message or len(message) > 1000:
        return jsonify({"ok": False, "error": "Please enter a question (max 1000 characters)."}), 400
    return jsonify({"ok": True, **chatbot_reply(message)})


@app.route("/profile", methods=["GET", "POST"])
@login_required
def profile():
    saved = False
    error = None
    if request.method == "POST":
        action = request.form.get("action")
        if action == "profile":
            full_name = (request.form.get("full_name") or "").strip()
            if len(full_name) < 2:
                error = "Please enter your full name."
            else:
                current_user.full_name = full_name
                db.session.commit()
                saved = True
        elif action == "password":
            old = request.form.get("current_password") or ""
            new = request.form.get("new_password") or ""
            confirm = request.form.get("confirm_password") or ""
            if not check_password_hash(current_user.password, old):
                error = "Current password is incorrect."
            elif len(new) < 6:
                error = "New password must be at least 6 characters."
            elif new != confirm:
                error = "New passwords do not match."
            else:
                current_user.password = generate_password_hash(new)
                db.session.commit()
                saved = True
    analyses_total = Analysis.query.filter_by(user_id=current_user.id).count()
    member_since = current_user.created_at.strftime("%d %b %Y") if current_user.created_at else None
    return render_template("profile.html", saved=saved, error=error,
                           analyses_total=analyses_total, member_since=member_since)


@app.route("/feedback", methods=["GET", "POST"])
@login_required
def feedback():
    saved = False
    error = None
    if request.method == "POST":
        try:
            rating = int(request.form.get("rating", "0"))
        except ValueError:
            rating = 0
        comments = (request.form.get("comments") or "").strip()
        if not 1 <= rating <= 5:
            error = "Please select a star rating."
        else:
            db.session.add(Feedback(user_id=current_user.id, rating=rating, comments=comments))
            db.session.commit()
            saved = True
    return render_template("feedback.html", saved=saved, error=error)


@app.route("/admin")
@admin_required
def admin_dashboard():
    users = User.query.order_by(User.created_at.desc()).all()
    feedback_rows = Feedback.query.order_by(Feedback.created_at.desc()).limit(50).all()
    return render_template("admin/dashboard.html", users=users, feedback_rows=feedback_rows)


@app.route("/api/stats/user")
@login_required
def api_stats_user():
    from services import analytics
    return jsonify({"ok": True, "stats": analytics.user_stats(current_user.id)})


@app.route("/api/stats/admin")
@admin_required
def api_stats_admin():
    from services import analytics
    return jsonify({"ok": True, "stats": analytics.admin_stats()})


# ----------------------------------------------------------------------------
# Private media + PDF reports
# ----------------------------------------------------------------------------
def _safe_send(record: Analysis, attr: str):
    filename = getattr(record, attr)
    if not filename:
        abort(404)
    path = os.path.join(user_dir(record.user_id), filename)
    if not os.path.isfile(path):
        abort(404)
    response = send_file(path)
    response.headers["Cache-Control"] = "private, no-store"
    return response


@app.route("/analysis/image/<int:analysis_id>")
@login_required
def analysis_image(analysis_id):
    return _safe_send(owned_analysis(analysis_id), "image_filename")


@app.route("/analysis/gradcam/<int:analysis_id>")
@login_required
def analysis_gradcam(analysis_id):
    return _safe_send(owned_analysis(analysis_id), "gradcam_filename")


@app.route("/report/<int:analysis_id>/pdf")
@login_required
def analysis_pdf(analysis_id):
    record = owned_analysis(analysis_id)
    from services.report_pdf import build_report_pdf
    reports_dir = user_dir(record.user_id)
    image_path = os.path.join(reports_dir, record.image_filename) if record.image_filename else None
    gradcam_path = os.path.join(reports_dir, record.gradcam_filename) if record.gradcam_filename else None
    output_path = os.path.join(reports_dir, f"report_{record.id}.pdf")
    build_report_pdf(record, image_path, gradcam_path, output_path)
    return send_file(output_path, as_attachment=True,
                    download_name=f"skin_analysis_report_{record.id}.pdf")


# ----------------------------------------------------------------------------
# Legacy JSON API (unchanged contracts, Streamlit-compatible)
# ----------------------------------------------------------------------------
@app.route("/signup", methods=["POST"])
def signup():
    data = request.get_json(silent=True) or {}
    email = (data.get("email") or "").strip().lower()
    password = data.get("password") or ""
    if "@" not in email or len(password) < 1:
        return jsonify({"error": "Valid email and password required"}), 400
    if User.query.filter_by(email=email).first():
        return jsonify({"error": "User already exists"}), 400
    hashed_pw = generate_password_hash(password)
    new_user = User(email=email, password=hashed_pw, full_name=email.split("@")[0])
    db.session.add(new_user)
    db.session.commit()
    return jsonify({"message": "Signup successful"}), 201


@app.route("/predict", methods=["POST"])
@login_required
def predict():
    if "file" not in request.files:
        return jsonify({"error": "No file uploaded"}), 400

    file = request.files["file"]
    problems = validate_upload(file)
    if problems:
        return jsonify({"error": " ".join(problems)}), 400

    try:
        pil_img = load_rgb_image(file.stream)
    except Exception:
        return jsonify({"error": "Uploaded file is not a readable image"}), 400

    quality = quality_metrics(pil_img)
    if not quality["ok"]:
        return jsonify({"error": " ".join(quality["problems"]), "quality": quality}), 400

    record = save_analysis(current_user, pil_img, quality, None)
    return jsonify({
        "Predicted Tumor Type": record.predicted_class,
        "Confidence": round(record.confidence, 4),
        "analysis_id": record.id,
        "is_uncertain": bool(record.is_uncertain),
        "quality": quality,
    })


# Skin care info centre (public, no login needed)
@app.route("/skincare")
def skincare_page():
    return render_template("skincare.html", diseases=DISEASES, disclaimer=DISCLAIMER)


# Delete a single analysis from history
@app.route("/history/delete/<int:analysis_id>", methods=["POST"])
@login_required
def delete_analysis(analysis_id):
    record = owned_analysis(analysis_id)
    # delete files
    for attr in ("image_filename", "gradcam_filename"):
        fname = getattr(record, attr)
        if fname:
            fpath = os.path.join(user_dir(record.user_id), fname)
            if os.path.isfile(fpath):
                os.remove(fpath)
    db.session.delete(record)
    db.session.commit()
    return redirect(url_for("history"))


# Compare page — allow fresh dual upload
@app.route("/compare/upload", methods=["POST"])
@login_required
def compare_upload():
    results = []
    for field in ("file_a", "file_b"):
        f = request.files.get(field)
        if not f:
            results.append({"ok": False, "error": "No file uploaded"})
            continue
        from ai.quality_check import validate_upload, quality_metrics
        from ai.preprocess import load_rgb_image
        problems = validate_upload(f)
        if problems:
            results.append({"ok": False, "error": problems[0]})
            continue
        try:
            pil_img = load_rgb_image(f.stream)
        except Exception:
            results.append({"ok": False, "error": "Cannot read image"})
            continue
        quality = quality_metrics(pil_img)
        if not quality["ok"]:
            results.append({"ok": False, "error": quality["problems"][0]})
            continue
        record = save_analysis(current_user, pil_img, quality, None)
        results.append({"ok": True, "analysis_id": record.id,
                        "redirect": url_for("result_page", analysis_id=record.id),
                        **analysis_payload(record)})
    return jsonify({"results": results})


# API: search disease library
@app.route("/api/search")
def api_search():
    q = (request.args.get("q") or "").strip().lower()
    if len(q) < 2:
        return jsonify({"results": []})
    matches = []
    for label, entry in DISEASES.items():
        if q in label.lower() or q in entry["summary"].lower():
            matches.append({"label": label, "slug": entry["slug"],
                            "summary": entry["summary"][:100]})
    return jsonify({"results": matches[:8]})


# API: curated educational demo samples (explicit allowlist — no arbitrary file reads)
DEMO_SAMPLES = {
    "nevus": {
        "label": "Nevus",
        "filename": "ISIC_0011478.jpg",
        "folder": "Nevus",
        "note": "Benign mole sample",
    },
    "melanoma": {
        "label": "Melanoma",
        "filename": "ISIC_0011433.jpg",
        "folder": "Melanoma",
        "note": "High-risk pigment sample",
    },
    "bcc": {
        "label": "Basal Cell Carcinoma",
        "filename": "ISIC_0011410.jpg",
        "folder": "Basal Cell Carcinoma",
        "note": "Common skin lesion sample",
    },
    "seborrheic": {
        "label": "Seborrheic Keratosis",
        "filename": "ISIC_0012087.jpg",
        "folder": "Seborrheic Keratosis",
        "note": "Benign surface growth",
    },
    "vascular": {
        "label": "Vascular Lesion",
        "filename": "ISIC_0001130.jpg",
        "folder": "Vascular Lesion",
        "note": "Vascular pattern sample",
    },
    "dermatofibroma": {
        "label": "Dermatofibroma",
        "filename": "ISIC_0001114.jpg",
        "folder": "Dermatofibroma",
        "note": "Fibrous nodule sample",
    },
}


@app.route("/api/demo-samples")
def api_demo_samples():
    items = []
    for slug, info in DEMO_SAMPLES.items():
        path = os.path.join(BASE_DIR, "Testing Images", info["folder"], info["filename"])
        if os.path.isfile(path):
            items.append({
                "slug": slug,
                "label": info["label"],
                "filename": info["filename"],
                "note": info["note"],
                "url": url_for("demo_sample_image", slug=slug),
            })
    return jsonify({"ok": True, "samples": items})


@app.route("/demo-sample/<slug>")
def demo_sample_image(slug):
    info = DEMO_SAMPLES.get(slug)
    if not info:
        abort(404)
    path = os.path.join(BASE_DIR, "Testing Images", info["folder"], info["filename"])
    if not os.path.isfile(path):
        abort(404)
    return send_file(path, mimetype="image/jpeg")


if __name__ == "__main__":
    ensure_database()
    admin_email = os.environ.get("SKINAPP_ADMIN_EMAIL")
    if admin_email:
        with app.app_context():
            admin_user = User.query.filter_by(email=admin_email.strip().lower()).first()
            if admin_user and not admin_user.is_admin:
                admin_user.is_admin = True
                db.session.commit()
    app.run(debug=False)
