"""Grad-CAM explainability heatmaps for the existing MobileNetV2 classifier.

The trained model is never modified or retrained. We locate the last
convolutional activation inside the MobileNetV2 base and compute gradients of
the winning class score with respect to that activation, then blend the
resulting heatmap over the original photo.
"""
from __future__ import annotations

import cv2
import numpy as np
import tensorflow as tf

_CONV_LAYER_NAMES = ("out_relu", "Conv_1_relu")


def _find_base_and_head(model):
    """Return (base_submodel, head_layers) for a transfer-learning model."""
    base = None
    head: list = []
    for layer in model.layers:
        if base is None and hasattr(layer, "layers"):
            base = layer
        else:
            head.append(layer)
    if base is None:
        raise ValueError("Grad-CAM requires a transfer-learning model with a nested base model.")
    return base, head


def _find_conv_layer(base):
    by_name = {layer.name: layer for layer in base.layers}
    for name in _CONV_LAYER_NAMES:
        if name in by_name:
            return by_name[name]
    # Fallback: last layer with a 4D output (a convolutional activation map).
    for layer in reversed(base.layers):
        shape = getattr(layer, "output_shape", None)
        if shape and len(shape) == 4:
            return layer
    raise ValueError("No convolutional activation found for Grad-CAM.")


def _grad_model(model):
    cached = getattr(model, "_gradcam_model", None)
    if cached is None:
        base, head = _find_base_and_head(model)
        conv_layer = _find_conv_layer(base)
        grad_model = tf.keras.Model(base.inputs, [conv_layer.output, base.output])
        model._gradcam_model = grad_model
        model._gradcam_head = head
        cached = grad_model
    return cached


def make_heatmap(model, input_array: np.ndarray, class_index: int) -> np.ndarray:
    """Return a raw (small) normalized heatmap for the given class index."""
    grad_model = _grad_model(model)
    head = model._gradcam_head

    x = tf.convert_to_tensor(input_array, dtype=tf.float32)
    with tf.GradientTape() as tape:
        conv_output, base_output = grad_model(x)
        activations = base_output
        for layer in head:
            activations = layer(activations)
        class_score = activations[:, class_index]
    grads = tape.gradient(class_score, conv_output)

    weights = tf.reduce_mean(grads, axis=(0, 1, 2))
    cam = tf.reduce_sum(conv_output[0] * weights, axis=-1)
    cam = tf.nn.relu(cam)

    cam = cam.numpy()
    peak = cam.max()
    if peak > 0:
        cam = cam / peak
    return cam


def overlay_heatmap(pil_img, heatmap: np.ndarray, alpha: float = 0.42) -> np.ndarray:
    """Blend a Grad-CAM heatmap onto the original RGB photo; returns an RGB array."""
    rgb = np.asarray(pil_img.convert("RGB"))
    h, w = rgb.shape[:2]

    cam_resized = cv2.resize(heatmap, (w, h), interpolation=cv2.INTER_LINEAR)
    cam_uint8 = np.uint8(255 * cam_resized)
    heat_bgr = cv2.applyColorMap(cam_uint8, cv2.COLORMAP_JET)
    heat_rgb = cv2.cvtColor(heat_bgr, cv2.COLOR_BGR2RGB)

    overlay = np.clip((rgb.astype(np.float32) * (1 - alpha) + heat_rgb.astype(np.float32) * alpha), 0, 255)
    return overlay.astype(np.uint8)


def save_gradcam_image(pil_img, heatmap: np.ndarray, output_path: str) -> str:
    overlay = overlay_heatmap(pil_img, heatmap)
    cv2.imwrite(output_path, cv2.cvtColor(overlay, cv2.COLOR_RGB2BGR))
    return output_path
