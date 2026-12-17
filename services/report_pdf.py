"""PDF report generation with ReportLab for saved analyses."""
from __future__ import annotations

import json
import os

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import cm
from reportlab.platypus import (Image, Paragraph, SimpleDocTemplate, Spacer,
                                Table, TableStyle)

from .disease_library import DISCLAIMER, get_disease

TEAL = colors.HexColor("#0E9F8A")
BLUE = colors.HexColor("#4A9EDB")
PURPLE = colors.HexColor("#7C6FCD")
DARK = colors.HexColor("#0F2B46")
LIGHT = colors.HexColor("#F0F6FB")

H1 = ParagraphStyle("H1", fontName="Helvetica-Bold", fontSize=17, textColor=DARK, spaceAfter=6)
H2 = ParagraphStyle("H2", fontName="Helvetica-Bold", fontSize=12.5, textColor=TEAL, spaceBefore=10, spaceAfter=4)
BODY = ParagraphStyle("Body", fontName="Helvetica", fontSize=10, textColor=DARK, leading=14)
SMALL = ParagraphStyle("Small", fontName="Helvetica-Oblique", fontSize=8.5, textColor=colors.HexColor("#5A6B7B"), leading=11)


def _kv_rows(analysis) -> list[list[str]]:
    created = analysis.created_at.strftime("%d %b %Y, %H:%M") if analysis.created_at else "-"
    rows = [
        ["Report ID", f"#{analysis.id:05d}"],
        ["Generated for", analysis.user.email if analysis.user else "-"],
        ["Analysis date", created],
        ["Predicted class", analysis.predicted_class],
        ["Confidence", f"{analysis.confidence * 100:.2f}%"],
        ["Clinical severity", (get_disease(analysis.predicted_class) or {}).get("severity_label", "-")],
        ["Result status", "Inconclusive (low model confidence)" if analysis.is_uncertain else "Normal confidence range"],
    ]
    return rows


def _symptom_rows(symptoms: dict) -> list[list[str]]:
    labels = {
        "duration": "Symptom duration",
        "itching": "Itching reported",
        "bleeding": "Bleeding reported",
        "growth": "Growth/change reported",
        "color_change": "Colour change reported",
        "sun_exposure": "High sun exposure",
        "notes": "Patient notes",
    }
    rows = []
    for key, label in labels.items():
        value = symptoms.get(key, "")
        if value in ("", None):
            continue
        rows.append([label, str(value)])
    return rows or [["-", "No questionnaire submitted"]]


def build_report_pdf(analysis, image_path, gradcam_path, output_path: str) -> str:
    os.makedirs(os.path.dirname(output_path), exist_ok=True)

    doc = SimpleDocTemplate(
        output_path, pagesize=A4,
        leftMargin=1.6 * cm, rightMargin=1.6 * cm,
        topMargin=1.4 * cm, bottomMargin=1.4 * cm,
        title="AI Skin Analysis Report", author="AI Skin Disease Detection and Smart Skin Health Analysis System",
    )

    story = []
    story.append(Paragraph("AI Skin Analysis Report", H1))
    story.append(Paragraph("AI-Based Skin Disease Detection and Smart Skin Health Analysis System", SMALL))
    story.append(Spacer(1, 10))

    table = Table(_kv_rows(analysis), colWidths=[5 * cm, 10.6 * cm])
    table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (0, -1), LIGHT),
        ("TEXTCOLOR", (0, 0), (0, -1), BLUE),
        ("FONTNAME", (0, 0), (0, -1), "Helvetica-Bold"),
        ("FONTNAME", (1, 0), (1, -1), "Helvetica"),
        ("FONTSIZE", (0, 0), (-1, -1), 9.5),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("TOPPADDING", (0, 0), (-1, -1), 4),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
        ("LINEBELOW", (0, 0), (-1, -2), 0.4, colors.HexColor("#DCE8F2")),
    ]))
    story.append(table)

    try:
        top3 = json.loads(analysis.top3_json or "[]")
    except json.JSONDecodeError:
        top3 = []
    if top3:
        story.append(Paragraph("Model probabilities (top 3)", H2))
        prob_rows = [["Rank", "Class", "Probability"]]
        for i, item in enumerate(top3, start=1):
            prob_rows.append([str(i), item.get("class", "-"), f"{float(item.get('prob', 0)) * 100:.2f}%"])
        pt = Table(prob_rows, colWidths=[1.6 * cm, 9 * cm, 5 * cm])
        pt.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), TEAL),
            ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
            ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
            ("FONTSIZE", (0, 0), (-1, -1), 9.5),
            ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, LIGHT]),
            ("TOPPADDING", (0, 0), (-1, -1), 4),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
        ]))
        story.append(pt)

    disease = get_disease(analysis.predicted_class)
    if disease:
        story.append(Paragraph("About the predicted condition (educational)", H2))
        story.append(Paragraph(disease["summary"], BODY))

        story.append(Paragraph("Symptoms and signs (educational)", H2))
        story.append(Paragraph("Common symptoms: " + "; ".join(disease.get("signs", [])) + ".", BODY))

        story.append(Paragraph("Possible causes", H2))
        story.append(Paragraph("Possible causes: " + "; ".join(disease.get("causes", [])) + ".", BODY))

        story.append(Paragraph("Commonly affected areas", H2))
        story.append(Paragraph("Commonly affected areas: " + "; ".join(disease.get("affected_areas", [])) + ".", BODY))

        story.append(Paragraph("Prevention tips", H2))
        story.append(Paragraph("Prevention: " + "; ".join(disease.get("prevention", [])) + ".", BODY))

        story.append(Paragraph(
            "Clinical severity category: %s. Severity is based on the disease type, not the AI confidence score."
            % disease.get("severity_label", "Not classified"), BODY))

    try:
        symptoms = json.loads(analysis.symptoms_json or "{}")
    except json.JSONDecodeError:
        symptoms = {}
    if symptoms:
        story.append(Paragraph("Symptom questionnaire", H2))
        st = Table(_symptom_rows(symptoms), colWidths=[5 * cm, 10.6 * cm])
        st.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (0, -1), LIGHT),
            ("FONTNAME", (0, 0), (0, -1), "Helvetica-Bold"),
            ("FONTSIZE", (0, 0), (-1, -1), 9.5),
            ("TOPPADDING", (0, 0), (-1, -1), 4),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
        ]))
        story.append(st)

    story.append(Paragraph("Images", H2))
    img_cells = []
    if image_path and os.path.exists(image_path):
        img_cells.append(Image(image_path, width=7.4 * cm, height=7.4 * cm))
    if gradcam_path and os.path.exists(gradcam_path):
        img_cells.append(Image(gradcam_path, width=7.4 * cm, height=7.4 * cm))
    if img_cells:
        it = Table([img_cells], colWidths=[8 * cm, 8 * cm])
        it.setStyle(TableStyle([
            ("ALIGN", (0, 0), (-1, -1), "CENTER"),
            ("BOX", (0, 0), (-1, -1), 0.5, colors.HexColor("#DCE8F2")),
        ]))
        story.append(it)
        story.append(Paragraph("Left: uploaded image. Right: Grad-CAM explanation heatmap highlighting the regions that most influenced the model.", SMALL))

    try:
        quality = json.loads(analysis.quality_json or "{}")
        if quality:
            story.append(Paragraph("Image quality metrics", H2))
            qtext = (f"Resolution: {quality.get('width', '-')}x{quality.get('height', '-')} px. "
                     f"Sharpness score: {quality.get('sharpness', '-')}. "
                     f"Brightness level: {quality.get('brightness', '-')}. "
                     f"Contrast level: {quality.get('contrast', '-')}.")
            story.append(Paragraph(qtext, BODY))
    except json.JSONDecodeError:
        pass

    story.append(Spacer(1, 14))
    story.append(Paragraph("Disclaimer", H2))
    story.append(Paragraph(DISCLAIMER, SMALL))

    doc.build(story)
    return output_path
