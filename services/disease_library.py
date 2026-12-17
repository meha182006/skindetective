"""Educational information library for the nine classes the model predicts.

Descriptions for the diseases were carried over from the original Streamlit
frontend and expanded with structured educational fields for the library pages,
result screens, the skin care information centre and the PDF report.

Every entry now also carries clinical context fields:
  - severity_label  ("Mild" / "Moderate" / "High Risk") based on the clinical
    risk of the disease type itself, NOT the model confidence score.
  - severity_color  (success / warning / danger) used for badge styling.
  - causes, affected_areas, prevention — plain-language educational lists.

Class names must match the model's CLASS_LABELS exactly so predictions map to
the right entry.
"""
from __future__ import annotations

DISCLAIMER = (
    "This application is for educational and demonstration purposes only. "
    "It does not provide a medical diagnosis. Always consult a qualified "
    "dermatologist for any skin concern."
)

DISEASES = {
    "Acitinic Keratosis": {
        "slug": "actinic-keratosis",
        "severity": "Precancerous",
        "severity_tone": "warning",
        "severity_label": "Moderate",
        "severity_color": "warning",
        "summary": "A rough, scaly patch on the skin caused by years of sun exposure. It can sometimes progress to squamous cell carcinoma.",
        "also_called": ["Solar Keratosis"],
        "signs": [
            "Rough, dry or scaly patch of skin, usually smaller than 2.5 cm",
            "Flat or slightly raised area, sometimes with a hard wart-like surface",
            "Pink, red or brownish colour, sometimes easier to feel than to see",
            "Burning or itching in the affected spot",
        ],
        "causes": [
            "Long-term exposure to ultraviolet (UV) radiation from sunlight",
            "Cumulative sun damage to the outer layer of skin (keratinocytes)",
            "Frequent use of tanning beds",
            "Weakened immune system reducing the skin's ability to repair sun damage",
        ],
        "affected_areas": [
            "Face and scalp (especially bald areas)",
            "Back of the neck and ears",
            "Forearms and backs of the hands",
        ],
        "prevention": [
            "Apply broad-spectrum sunscreen (SPF 30+) every day, even when cloudy",
            "Wear wide-brimmed hats and protective clothing outdoors",
            "Avoid tanning beds and deliberate sun tanning",
            "Check sun-exposed skin regularly for new rough patches",
        ],
        "risk_factors": [
            "Long-term exposure to ultraviolet (UV) light",
            "Fair skin, light hair and light eyes",
            "Being over 40 years of age",
            "Weakened immune system",
            "Living in sunny climates or working outdoors",
        ],
        "self_care": [
            "Protect the area from further sun exposure",
            "Use broad-spectrum sunscreen (SPF 30+) daily",
            "Avoid tanning beds",
        ],
        "see_doctor_if": [
            "A rough patch bleeds, grows or changes shape",
            "The area becomes painful or tender",
            "You notice several patches appearing together",
        ],
    },
    "Basal Cell Carcinoma": {
        "slug": "basal-cell-carcinoma",
        "severity": "Malignant (low-risk)",
        "severity_tone": "danger",
        "severity_label": "High Risk",
        "severity_color": "danger",
        "summary": "The most common type of skin cancer. It grows slowly and rarely spreads, but can damage surrounding tissue if untreated.",
        "also_called": ["BCC"],
        "signs": [
            "A pearly or waxy bump, often with visible small blood vessels",
            "A flat, flesh-coloured or brown scar-like lesion",
            "A sore that heals and then reopens",
            "Bleeding or oozing from a persistent spot",
        ],
        "causes": [
            "Long-term ultraviolet (UV) exposure from the sun or tanning beds",
            "DNA damage to basal cells in the deepest layer of the epidermis",
            "Previous radiation therapy or longstanding scars",
            "Rare genetic conditions such as basal cell nevus syndrome",
        ],
        "affected_areas": [
            "Head and neck, especially the nose and ears",
            "Face and forehead",
            "Chest, back and shoulders",
        ],
        "prevention": [
            "Use daily broad-spectrum sunscreen (SPF 30+) on exposed skin",
            "Avoid peak midday sun and seek shade when outdoors",
            "Never use tanning beds",
            "Examine your skin monthly for pearly bumps or persistent sores",
        ],
        "risk_factors": [
            "Chronic sun exposure, especially outdoor work or tanning beds",
            "Fair skin, blonde or red hair, light eyes",
            "Prior radiation therapy",
            "Older age",
        ],
        "self_care": [
            "Keep the area clean and protected from the sun",
            "Do not scratch or pick at the lesion",
        ],
        "see_doctor_if": [
            "A bump or sore persists for more than a few weeks",
            "A lesion bleeds repeatedly or grows slowly",
            "You notice a shiny bump with visible vessels",
        ],
    },
    "Dermatofibroma": {
        "slug": "dermatofibroma",
        "severity": "Benign",
        "severity_tone": "success",
        "severity_label": "Mild",
        "severity_color": "success",
        "summary": "A benign skin growth often appearing as a firm bump. It is not cancerous and usually harmless.",
        "also_called": ["Histiocytoma"],
        "signs": [
            "Small, firm bump that may dimple inward when pinched",
            "Pink, brown or tan colour, usually on the legs",
            "Usually painless but may itch or feel tender",
        ],
        "causes": [
            "Localised reaction of skin cells to minor trauma such as an insect bite",
            "Fibrous tissue buildup within the dermis layer of skin",
            "Hormonal influences during pregnancy in some cases",
            "Genetic tendency in people who develop several growths",
        ],
        "affected_areas": [
            "Lower legs (most common site)",
            "Arms",
            "Trunk",
        ],
        "prevention": [
            "Treat insect bites and minor wounds promptly to limit skin irritation",
            "Avoid repeated scratching or rubbing of the same skin area",
            "Keep skin moisturised to reduce irritation-related bumps",
            "Perform periodic skin checks so any new bump is noted early",
        ],
        "risk_factors": [
            "Possible reaction to minor skin injury such as an insect bite",
            "More common in young to middle-aged adults",
        ],
        "self_care": [
            "No treatment is required unless the bump is irritated",
            "Avoid shaving over the area if it bleeds",
        ],
        "see_doctor_if": [
            "A bump grows, changes colour or bleeds",
            "The growth becomes painful",
        ],
    },
    "Melanoma": {
        "slug": "melanoma",
        "severity": "Malignant (serious)",
        "severity_tone": "danger",
        "severity_label": "High Risk",
        "severity_color": "danger",
        "summary": "A serious form of skin cancer that develops in pigment-producing cells. It can spread quickly if not detected early.",
        "also_called": ["Cutaneous Melanoma"],
        "signs": [
            "A mole that changes shape, size, colour or elevation",
            "Asymmetry: one half of the lesion does not match the other",
            "Irregular, blurred or notched borders",
            "Uneven colours: shades of brown, black, red, white or blue",
            "A mole larger than 6 mm or one that itches, bleeds or crusts",
        ],
        "causes": [
            "Intense, intermittent UV exposure causing DNA damage in melanocytes",
            "History of blistering sunburns, particularly in childhood",
            "Genetic mutations (for example BRAF) driving uncontrolled cell growth",
            "Inherited predisposition in families with atypical mole syndromes",
        ],
        "affected_areas": [
            "Back and chest in men",
            "Lower legs in women",
            "Face, scalp, neck and rarely palms, soles or under nails",
        ],
        "prevention": [
            "Apply broad-spectrum sunscreen (SPF 30+) and reapply every two hours outdoors",
            "Avoid tanning beds and sunburns at every age",
            "Perform a monthly ABCDE skin self-examination with photos for comparison",
            "Wear UV-protective clothing, hats and sunglasses outdoors",
        ],
        "risk_factors": [
            "History of blistering sunburns, especially in childhood",
            "Many moles or atypical moles",
            "Family or personal history of melanoma",
            "Fair skin, light hair and light eyes",
            "Use of tanning beds",
        ],
        "self_care": [
            "Perform a monthly skin self-examination using the ABCDE rule",
            "Photograph moles so you can track changes over time",
            "Use SPF 30+ sunscreen and reapply every two hours outdoors",
        ],
        "see_doctor_if": [
            "Any mole shows ABCDE warning signs (Asymmetry, Border, Colour, Diameter, Evolving)",
            "A new dark spot appears after age 30",
            "A mole itches, bleeds, crusts or hurts",
        ],
    },
    "Nevus": {
        "slug": "nevus",
        "severity": "Benign",
        "severity_tone": "success",
        "severity_label": "Mild",
        "severity_color": "success",
        "summary": "Commonly known as a mole. Most are benign, but some can develop into melanoma.",
        "also_called": ["Mole", "Melanocytic Nevus"],
        "signs": [
            "Evenly pigmented brown, tan or pink spot",
            "Round or oval shape with smooth, well-defined borders",
            "Usually smaller than 6 mm and stable over time",
        ],
        "causes": [
            "Clusters of pigment-producing melanocyte cells forming at birth or later",
            "Genetic factors influencing mole number and appearance",
            "Sun exposure during childhood stimulating mole development",
            "Hormonal changes during adolescence or pregnancy darkening existing moles",
        ],
        "affected_areas": [
            "Anywhere on the skin surface",
            "Sun-exposed areas such as arms and face",
            "Occasionally scalp, soles or nail beds",
        ],
        "prevention": [
            "Protect skin from UV exposure, especially in children",
            "Track your moles monthly and photograph any that look unusual",
            "Avoid tanning beds and deliberate sun exposure",
            "Have a dermatologist review moles that look atypical",
        ],
        "risk_factors": [
            "Genetics and family history of moles",
            "Sun exposure during childhood",
        ],
        "self_care": [
            "Monitor your moles monthly and watch for changes",
            "Protect moles from UV exposure",
        ],
        "see_doctor_if": [
            "A mole changes shape, colour or size",
            "A previously flat mole becomes raised",
            "A mole develops itching, bleeding or crusting",
        ],
    },
    "Pigmented Benign Keratosis": {
        "slug": "pigmented-benign-keratosis",
        "severity": "Benign",
        "severity_tone": "success",
        "severity_label": "Mild",
        "severity_color": "success",
        "summary": "A non-cancerous lesion that can look similar to melanoma. It is harmless and often appears in older adults.",
        "also_called": ["Pigmented Benign Keratosis", "Solar Lentigo"],
        "signs": [
            "Flat or slightly raised pigmented patch",
            "Uniform tan to dark brown colour",
            "Soft, sharply defined edges, commonly on sun-exposed skin",
        ],
        "causes": [
            "Accumulated UV exposure increasing pigment production in localized patches",
            "Ageing-related changes in the distribution of skin pigment",
            "Build-up of keratin in the outer skin layer",
            "Long-term outdoor work or hobbies with repeated sun exposure",
        ],
        "affected_areas": [
            "Face and backs of the hands",
            "Forearms and shoulders",
            "Upper back and chest",
        ],
        "prevention": [
            "Use sunscreen daily on sun-exposed areas",
            "Wear protective clothing and hats during outdoor activity",
            "Avoid sudden intense sun exposure after long periods indoors",
            "Keep a photo record of pigmented spots to spot changes early",
        ],
        "risk_factors": [
            "Cumulative sun exposure",
            "Ageing skin",
        ],
        "self_care": [
            "Daily sun protection slows new lesions",
            "No treatment is needed unless the appearance bothers you",
        ],
        "see_doctor_if": [
            "A pigmented patch looks uneven or changes rapidly",
            "You are unsure whether a spot is a lentigo or melanoma",
        ],
    },
    "Seborrheic Keratosis": {
        "slug": "seborrheic-keratosis",
        "severity": "Benign",
        "severity_tone": "success",
        "severity_label": "Mild",
        "severity_color": "success",
        "summary": "A benign, wart-like growth that is common in older adults. It does not turn into cancer.",
        "also_called": ["Seborrhoeic Wart", "Senile Wart"],
        "signs": [
            "Waxy, stuck-on appearing growth",
            "Brown, black or pale colour with a rough, velvety surface",
            "Rounded or oval with clearly defined borders",
            "Commonly appears on the face, chest or back",
        ],
        "causes": [
            "Age-related proliferation of keratinocytes in the outer skin layer",
            "Genetic tendency to develop multiple growths within families",
            "Chronic friction or rubbing in skin folds",
            "Hormonal changes during pregnancy occasionally triggering new lesions",
        ],
        "affected_areas": [
            "Chest and back",
            "Face, temples and scalp",
            "Neck and skin folds",
        ],
        "prevention": [
            "Keep skin moisturised to reduce irritation of existing growths",
            "Avoid picking, rubbing or shaving over the lesions",
            "Protect skin from excessive sun, which can worsen rough textures",
            "Ask a dermatologist to confirm diagnosis of any new stuck-on growth",
        ],
        "risk_factors": [
            "Increasing age",
            "Genetic tendency to develop many lesions",
        ],
        "self_care": [
            "Avoid picking at or scratching the growth",
            "Keep the surface clean and dry",
        ],
        "see_doctor_if": [
            "A growth bleeds, itches or changes rapidly",
            "Many lesions appear suddenly over a short period",
        ],
    },
    "Squamous Cell Carcinoma": {
        "slug": "squamous-cell-carcinoma",
        "severity": "Malignant",
        "severity_tone": "danger",
        "severity_label": "High Risk",
        "severity_color": "danger",
        "summary": "A common skin cancer that can grow deeper into the skin and spread if untreated.",
        "also_called": ["SCC"],
        "signs": [
            "A firm, red nodule or a scaly, crusted patch",
            "A sore that heals slowly or returns repeatedly",
            "Rough patch on the lips or sun-exposed areas",
            "Tenderness or bleeding in the affected spot",
        ],
        "causes": [
            "Chronic UV damage to squamous cells in the upper skin layers",
            "Untreated actinic keratosis progressing over time",
            "Human papillomavirus (HPV) infection in some cases",
            "Long-standing wounds, burns or scars (Marjolin ulcer)",
        ],
        "affected_areas": [
            "Rim of the ears and lower lip",
            "Face, bald scalp and neck",
            "Backs of the hands, forearms and lower legs",
        ],
        "prevention": [
            "Apply broad-spectrum sunscreen (SPF 30+) daily and reapply outdoors",
            "Cover exposed skin with hats, sleeves and sunglasses",
            "Have actinic keratosis patches treated early",
            "Avoid tobacco products and tanning beds",
        ],
        "risk_factors": [
            "Long-term UV exposure",
            "Fair skin, light hair and light eyes",
            "Previous actinic keratosis patches",
            "Weakened immune system or prior radiation therapy",
        ],
        "self_care": [
            "Protect the area from sunlight and trauma",
            "Keep any open sore clean",
        ],
        "see_doctor_if": [
            "A scaly patch or sore lasts longer than a month",
            "A lump grows, bleeds or becomes painful",
        ],
    },
    "Vascular Lesion": {
        "slug": "vascular-lesion",
        "severity": "Benign (monitor)",
        "severity_tone": "info",
        "severity_label": "Mild",
        "severity_color": "success",
        "summary": "Abnormal blood vessels in the skin, such as hemangiomas. Usually benign but may require monitoring.",
        "also_called": ["Hemangioma", "Angioma", "Cherry Angioma"],
        "signs": [
            "Red, purple or bluish patch or bump",
            "May blanch (fade) when pressed",
            "Flat or slightly raised, often warm to the touch",
        ],
        "causes": [
            "Localised overgrowth or malformation of small blood vessels",
            "Congenital vessel development differences present from birth",
            "Age-related appearance of cherry angiomas",
            "Hormonal changes such as pregnancy influencing vessel growth",
        ],
        "affected_areas": [
            "Trunk and back for cherry angiomas",
            "Head and neck for infantile hemangiomas",
            "Arms and legs",
        ],
        "prevention": [
            "Avoid injury or scratching of the lesion to prevent bleeding",
            "Use sun protection to limit worsening of visible vessels",
            "Monitor for rapid growth or colour change and record sizes",
            "Seek early review if a lesion bleeds repeatedly",
        ],
        "risk_factors": [
            "Congenital vessel formation differences",
            "Ageing (cherry angiomas become more common)",
            "Hormonal changes, including pregnancy",
        ],
        "self_care": [
            "Avoid injuring the area to prevent bleeding",
            "No treatment needed unless it bleeds or bothers you",
        ],
        "see_doctor_if": [
            "A lesion grows quickly or bleeds repeatedly",
            "A purple patch appears without injury",
        ],
    },
}

BY_SLUG = {entry["slug"]: name for name, entry in DISEASES.items()}


def get_disease(label: str):
    return DISEASES.get(label)


def get_disease_by_slug(slug: str):
    name = BY_SLUG.get(slug)
    if name is None:
        return None
    return name, DISEASES[name]
