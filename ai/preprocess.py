"""Image preprocessing for the skin disease classifier.

IMPORTANT: this replicates the exact preprocessing used by the original
working endpoint (RGB -> resize 224x224 -> divide by 255) so that model
predictions remain identical to the existing application.
"""
from __future__ import annotations

import numpy as np
from PIL import Image

TARGET_SIZE = (224, 224)


def load_rgb_image(file_or_path):
    """Open an uploaded file or path and return an RGB PIL image."""
    img = Image.open(file_or_path)
    return img.convert("RGB")


def model_input_array(pil_img: Image.Image) -> np.ndarray:
    """Convert an RGB PIL image into the model's expected (1,224,224,3) float array."""
    img = pil_img.resize(TARGET_SIZE)
    arr = np.array(img, dtype=np.float32) / 255.0
    return np.expand_dims(arr, axis=0)
