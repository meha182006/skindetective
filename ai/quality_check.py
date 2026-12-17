"""Upload validation and image quality checks using OpenCV.

Two layers of defence:
1. Hard validation (format / size) that rejects the upload outright.
2. Soft quality metrics (blur, brightness, contrast) that may reject clearly
   unusable images and otherwise attach warnings to the analysis record.
"""
from __future__ import annotations

import cv2
import numpy as np

ALLOWED_EXTENSIONS = {"jpg", "jpeg", "png"}
MAX_FILE_BYTES = 8 * 1024 * 1024  # 8 MB
MIN_SIDE_PX = 100


def allowed_extension(filename: str) -> bool:
    return "." in filename and filename.rsplit(".", 1)[1].lower() in ALLOWED_EXTENSIONS


def validate_upload(file_storage) -> list[str]:
    """Return a list of rejection reasons; empty list means acceptable."""
    problems = []
    if file_storage is None or not getattr(file_storage, "filename", ""):
        problems.append("No image file was received.")
        return problems
    if not allowed_extension(file_storage.filename):
        problems.append("Unsupported file type. Please upload a JPG or PNG image.")
    file_storage.stream.seek(0, 2)
    size = file_storage.stream.tell()
    file_storage.stream.seek(0)
    if size > MAX_FILE_BYTES:
        problems.append("Image is too large. Maximum allowed size is 8 MB.")
    return problems


def quality_metrics(pil_img) -> dict:
    """Compute blur / brightness / contrast metrics on an RGB PIL image."""
    rgb = np.asarray(pil_img.convert("RGB"))
    gray = cv2.cvtColor(rgb, cv2.COLOR_RGB2GRAY)

    sharpness = float(cv2.Laplacian(gray, cv2.CV_64F).var())
    brightness = float(gray.mean())
    contrast = float(gray.std())

    problems: list[str] = []
    warnings: list[str] = []

    h, w = gray.shape[:2]
    if min(h, w) < MIN_SIDE_PX:
        problems.append("Image is too small. Please upload a clearer, larger photo.")
    # Blur thresholds calibrated on the project's ISIC test photos: genuine
    # dermoscopy images can score as low as ~2.5, so only near-constant
    # images are rejected; softer blur is surfaced as a warning instead.
    if sharpness < 1.0:
        problems.append("Image is too blurry for a reliable analysis.")
    elif sharpness < 8:
        warnings.append("Image looks low on fine detail; a sharper photo may improve accuracy.")
    if brightness < 25:
        problems.append("Image is too dark. Please retake the photo in better light.")
    elif brightness > 245:
        problems.append("Image is overexposed. Please retake the photo.")
    elif brightness < 60:
        warnings.append("Image looks dim; brighter lighting improves results.")
    if contrast < 10:
        warnings.append("Image has low contrast; the lesion may be hard to analyse.")

    return {
        "width": int(w),
        "height": int(h),
        "sharpness": round(sharpness, 1),
        "brightness": round(brightness, 1),
        "contrast": round(contrast, 1),
        "problems": problems,
        "warnings": warnings,
        "ok": len(problems) == 0,
    }
