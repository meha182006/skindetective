"""Unit tests for the pure helpers: preprocessing, quality checks, the
rule-based chatbot and the disease library. No Flask app, database or
TensorFlow model required."""
from __future__ import annotations

import io

import numpy as np
import pytest
from PIL import Image

from ai.preprocess import TARGET_SIZE, load_rgb_image, model_input_array
from ai.quality_check import (MAX_FILE_BYTES, allowed_extension,
                              quality_metrics, validate_upload)
from services.chatbot import DISCLAIMER, get_reply
from services.disease_library import DISEASES, get_disease, get_disease_by_slug


# ---------------------------------------------------------------------------
# ai.preprocess
# ---------------------------------------------------------------------------
def test_model_input_array_shape_dtype_range():
    img = Image.new("RGB", (100, 80), (200, 100, 50))
    arr = model_input_array(img)
    assert arr.shape == (1, TARGET_SIZE[0], TARGET_SIZE[1], 3)
    assert arr.dtype == np.float32
    assert arr.min() >= 0.0 and arr.max() <= 1.0


def test_model_input_array_resizes_to_224():
    img = Image.new("RGB", (640, 480), (10, 20, 30))
    arr = model_input_array(img)
    assert arr.shape[1] == 224 and arr.shape[2] == 224


def test_load_rgb_image_converts_modes(tmp_path):
    png_path = tmp_path / "gray.png"
    Image.new("L", (50, 50), 128).save(png_path)
    img = load_rgb_image(str(png_path))
    assert img.mode == "RGB" and img.size == (50, 50)


def test_load_rgb_image_from_stream():
    buf = io.BytesIO()
    Image.new("RGB", (30, 30), (1, 2, 3)).save(buf, format="PNG")
    buf.seek(0)
    img = load_rgb_image(buf)
    assert img.size == (30, 30)


# ---------------------------------------------------------------------------
# ai.quality_check
# ---------------------------------------------------------------------------
@pytest.mark.parametrize("name,expected", [
    ("photo.jpg", True), ("photo.JPEG", True), ("scan.png", True),
    ("notes.txt", False), ("image.gif", False), ("noext", False),
])
def test_allowed_extension(name, expected):
    assert allowed_extension(name) is expected


class _FakeUpload:
    def __init__(self, filename, data: bytes):
        self.filename = filename
        self.stream = io.BytesIO(data)


def test_validate_upload_rejects_missing_file():
    assert validate_upload(None)


def test_validate_upload_rejects_bad_extension():
    problems = validate_upload(_FakeUpload("evil.php", b"data"))
    assert any("Unsupported file type" in p for p in problems)


def test_validate_upload_rejects_oversized():
    big = b"\x00" * (MAX_FILE_BYTES + 1)
    problems = validate_upload(_FakeUpload("big.jpg", big))
    assert any("too large" in p for p in problems)


def test_validate_upload_accepts_small_jpg():
    assert validate_upload(_FakeUpload("ok.jpg", b"\xff\xd8\xff" + b"\x00" * 100)) == []


def _noisy_image(size=200, seed=0):
    rng = np.random.default_rng(seed)
    return Image.fromarray(rng.integers(0, 256, (size, size, 3), dtype=np.uint8))


def test_quality_metrics_accepts_sharp_photo():
    metrics = quality_metrics(_noisy_image())
    assert metrics["ok"] is True
    assert metrics["sharpness"] > 1.0
    assert metrics["width"] == 200


def test_quality_metrics_rejects_tiny_image():
    metrics = quality_metrics(_noisy_image(size=50))
    assert metrics["ok"] is False
    assert any("too small" in p for p in metrics["problems"])


def test_quality_metrics_rejects_black_image():
    metrics = quality_metrics(Image.new("RGB", (200, 200), (0, 0, 0)))
    assert metrics["ok"] is False
    assert any("too dark" in p or "too blurry" in p for p in metrics["problems"])


# ---------------------------------------------------------------------------
# services.chatbot
# ---------------------------------------------------------------------------
def test_chatbot_greeting():
    out = get_reply("hello there")
    assert "educational assistant" in out["reply"]
    assert out["reply"].endswith(DISCLAIMER)
    assert out["suggestions"]


def test_chatbot_abcde_rule():
    out = get_reply("What is the ABCDE rule?")
    assert "Asymmetry" in out["reply"]
    assert "Diameter" in out["reply"]


def test_chatbot_melanoma_question():
    out = get_reply("tell me about melanoma")
    assert "Melanoma" in out["reply"]


def test_chatbot_empty_message_returns_fallback():
    out = get_reply("")
    assert out["reply"]
    assert out["reply"].endswith(DISCLAIMER)


def test_chatbot_suggestions_always_present():
    for msg in ["hi", "ABCDE", "sunscreen", "privacy", "zzzz unknown"]:
        assert isinstance(get_reply(msg)["suggestions"], list)


# ---------------------------------------------------------------------------
# services.disease_library
# ---------------------------------------------------------------------------
REQUIRED_KEYS = {"slug", "severity", "summary", "signs", "self_care"}


def test_library_has_nine_diseases():
    assert len(DISEASES) == 9


def test_every_disease_has_required_fields():
    for label, entry in DISEASES.items():
        missing = REQUIRED_KEYS - set(entry)
        assert not missing, f"{label} missing {missing}"
        assert entry["slug"]
        assert entry["summary"]


def test_slugs_are_unique():
    slugs = [e["slug"] for e in DISEASES.values()]
    assert len(slugs) == len(set(slugs))


def test_get_disease_by_slug_roundtrip():
    label, entry = get_disease_by_slug("melanoma")
    assert label == "Melanoma"
    assert get_disease("Melanoma") is entry


def test_get_disease_by_slug_unknown_returns_none():
    assert get_disease_by_slug("not-a-real-disease") is None
    assert get_disease("Not A Disease") is None
