"""Rule-based educational skin-health assistant.

Deliberately offline and keyword driven: it answers grounded, pre-written
educational content drawn from the disease library and never produces a
diagnosis. Every reply carries the educational-use disclaimer.
"""
from __future__ import annotations

from .disease_library import DISEASES, DISCLAIMER

SUGGESTIONS_DEFAULT = [
    "How can I prevent skin cancer?",
    "What is the ABCDE rule?",
    "Tell me about melanoma",
    "When should I see a dermatologist?",
]

_GREETING_KEYS = ["hello", "hi ", "hey", "good morning", "good evening", "namaste"]
_THANKS_KEYS = ["thank", "thanks"]
_BYE_KEYS = ["bye", "goodbye", "see you"]

_PREVENTION_REPLY = (
    "Sun protection is the single most effective way to reduce your risk of most skin cancers: "
    "apply broad-spectrum SPF 30+ sunscreen every two hours outdoors, wear protective clothing, "
    "a wide-brimmed hat and UV-blocking sunglasses, avoid tanning beds, and stay in the shade "
    "between 10 a.m. and 4 p.m. when UV rays are strongest."
)

_ABCDE_REPLY = (
    "The ABCDE rule helps you spot warning signs in a mole: "
    "A - Asymmetry (one half does not match the other), "
    "B - Border (irregular, blurred or notched edges), "
    "C - Colour (uneven or multiple colours within one lesion), "
    "D - Diameter (larger than 6 mm, about the size of a pencil eraser), "
    "E - Evolving (changing size, shape, colour or elevation over time). "
    "If a mole shows any of these signs, show it to a dermatologist."
)

_SEE_DOCTOR_REPLY = (
    "See a dermatologist promptly if a lesion bleeds, itches, crusts or hurts, if a mole shows "
    "ABCDE warning signs, if a sore does not heal within four weeks, or if you notice a new or "
    "changing dark spot. People with many moles, fair skin or a family history of skin cancer "
    "should also book a routine skin check once a year."
)

_HOWTO_REPLY = (
    "To analyse a skin image, open 'AI Detection' from the sidebar, upload a clear, well-lit "
    "JPG or PNG photo of the affected area (under 8 MB), optionally answer the symptom "
    "questions, and press 'Analyse Image'. You will see the predicted class, a confidence "
    "score, a Grad-CAM heatmap showing which region influenced the decision, and a downloadable "
    "PDF report. You can compare this result with your previous analyses at any time."
)

_PRIVACY_REPLY = (
    "Your uploads are stored privately and are only ever served back to your own authenticated "
    "account. Other users and the public cannot access your images or reports. You can review "
    "your stored analyses any time in 'Analysis History'."
)

_LOW_CONF_REPLY = (
    "When the model is not confident, the result page is marked 'Low confidence - inconclusive'. "
    "That happens when the top probability is under 45% or the model cannot separate the top two "
    "classes. Try retaking the photo: use even lighting, fill the frame with the lesion, avoid "
    "blur, and upload a sharp, close-up image. If uncertainty persists, treat the analysis as "
    "inconclusive and consult a dermatologist."
)


def _disease_reply(label: str, entry: dict) -> str:
    lines = [f"{label} - {entry['severity']} (educational summary)."]
    lines.append(entry["summary"])
    lines.append("Common signs: " + "; ".join(entry["signs"][:3]) + ".")
    lines.append("Self-care: " + "; ".join(entry["self_care"]) + ".")
    lines.append(
        "You can read the full information page in the Skin Disease Library (sidebar > Library)."
    )
    return " ".join(lines)


def get_reply(message: str) -> dict:
    text = (message or "").lower().strip()
    reply = ""
    suggestions: list[str] = []

    if any(k in text for k in _GREETING_KEYS):
        reply = (
            "Hello! I am your AI skin-health educational assistant. Ask me about skin conditions, "
            "sun protection, mole warning signs, or how to use the AI detection feature."
        )
        suggestions = SUGGESTIONS_DEFAULT
    elif any(k in text for k in _THANKS_KEYS):
        reply = "You are welcome! Stay sun-safe, and feel free to ask another question."
        suggestions = SUGGESTIONS_DEFAULT
    elif any(k in text for k in _BYE_KEYS):
        reply = "Goodbye! Remember: any changing or bleeding lesion deserves a dermatologist's opinion."
    elif "abcd" in text.replace(" ", "") or "abcde" in text.replace(" ", ""):
        reply = _ABCDE_REPLY
        suggestions = ["How can I prevent skin cancer?", "Tell me about melanoma", "When should I see a dermatologist?"]
    elif any(k in text for k in ["prevent", "sunscreen", "sun screen", "spf", "protection", "uv"]):
        reply = _PREVENTION_REPLY
        suggestions = ["What is the ABCDE rule?", "Tell me about actinic keratosis"]
    elif any(k in text for k in ["doctor", "dermatologist", "specialist", "when should i see"]):
        reply = _SEE_DOCTOR_REPLY
        suggestions = ["What is the ABCDE rule?", "How do I analyse an image?"]
    elif any(k in text for k in ["upload", "analyse", "analyze", "how do i use", "how to use", "detect"]):
        reply = _HOWTO_REPLY
        suggestions = ["Why is my result inconclusive?", "Is my data private?"]
    elif any(k in text for k in ["privacy", "private", "my data", "my images", "secure"]):
        reply = _PRIVACY_REPLY
        suggestions = ["How do I analyse an image?", "How can I prevent skin cancer?"]
    elif any(k in text for k in ["inconclusive", "uncertain", "low confidence", "not sure"]):
        reply = _LOW_CONF_REPLY
        suggestions = ["How do I analyse an image?", "When should I see a dermatologist?"]
    else:
        matched = None
        for label, entry in DISEASES.items():
            haystack = " ".join([label.lower()] + [a.lower() for a in entry["also_called"]])
            haystack += " " + label.lower().replace(" ", "")
            if any(word and word in haystack for word in text.replace("?", " ").replace(",", " ").split()):
                matched = (label, entry)
                break
        if matched:
            reply = _disease_reply(matched[0], matched[1])
            suggestions = [
                "What is the ABCDE rule?",
                "When should I see a dermatologist?",
                "How can I prevent skin cancer?",
            ]
        else:
            reply = (
                "I can share educational information about skin conditions (actinic keratosis, basal cell "
                "carcinoma, dermatofibroma, melanoma, nevus, pigmented benign keratosis, seborrheic "
                "keratosis, squamous cell carcinoma and vascular lesions), sun protection, the ABCDE "
                "mole rule, and how to use this application. Try asking about one of those topics."
            )
            suggestions = SUGGESTIONS_DEFAULT

    return {
        "reply": reply + " " + DISCLAIMER,
        "suggestions": suggestions or SUGGESTIONS_DEFAULT,
    }
