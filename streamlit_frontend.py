import streamlit as st
import requests
import time

BASE_URL = "http://127.0.0.1:5000"

# =========================
# Session State Init
# =========================
if "api_session" not in st.session_state:
    st.session_state.api_session = requests.Session()
if "logged_in" not in st.session_state:
    st.session_state.logged_in = False
if "page" not in st.session_state:
    st.session_state.page = "login"
if "email" not in st.session_state:
    st.session_state.email = ""

# =========================
# Disease Descriptions
# =========================
DISEASE_DESCRIPTIONS = {
    "Acitinic Keratosis": "A rough, scaly patch on the skin caused by years of sun exposure. It can sometimes progress to squamous cell carcinoma.",
    "Basal Cell Carcinoma": "The most common type of skin cancer. It grows slowly and rarely spreads, but can damage surrounding tissue if untreated.",
    "Dermatofibroma": "A benign skin growth often appearing as a firm bump. It is not cancerous and usually harmless.",
    "Melanoma": "A serious form of skin cancer that develops in pigment-producing cells. It can spread quickly if not detected early.",
    "Nevus": "Commonly known as a mole. Most are benign, but some can develop into melanoma.",
    "Pigmented Benign Keratosis": "A non-cancerous lesion that can look similar to melanoma. It is harmless and often appears in older adults.",
    "Seborrheic Keratosis": "A benign, wart-like growth that is common in older adults. It does not turn into cancer.",
    "Squamous Cell Carcinoma": "A common skin cancer that can grow deeper into the skin and spread if untreated.",
    "Vascular Lesion": "Abnormal blood vessels in the skin, such as hemangiomas. Usually benign but may require monitoring."
}

# =========================
# Login Page
# =========================
def login_page():
    st.markdown("<h1 style='text-align:center;color:#0f4c75;'>🩺 Skin Cancer Classifier</h1>", unsafe_allow_html=True)
    st.write("Login to your account")

    email = st.text_input("Email", placeholder="Enter your email")
    password = st.text_input("Password", type="password", placeholder="Enter your password")

    col1, col2 = st.columns([1,1])
    with col1:
        if st.button("Login"):
            try:
                response = st.session_state.api_session.post(f"{BASE_URL}/login", json={"email": email, "password": password}, timeout=5)
                if response.status_code == 200:
                    st.success("Login successful!")
                    st.session_state.logged_in = True
                    st.session_state.email = email
                    st.session_state.page = "predict"
                    st.rerun()
                else:
                    st.error(response.json().get("error","Login failed"))
            except requests.exceptions.RequestException as e:
                st.error(f"Backend not running: {e}")
    with col2:
        if st.button("Signup here"):
            st.session_state.page = "signup"
            st.rerun()

# =========================
# Signup Page
# =========================
def signup_page():
    st.markdown("<h1 style='text-align:center;color:#0f4c75;'>🩺 Create Account</h1>", unsafe_allow_html=True)
    st.write("Sign up for a new account")

    email = st.text_input("Email", placeholder="Enter your email")
    password = st.text_input("Password", type="password", placeholder="Enter password")

    col1, col2 = st.columns([1,1])
    with col1:
        if st.button("Signup"):
            try:
                response = st.session_state.api_session.post(f"{BASE_URL}/signup", json={"email": email, "password": password})
                if response.status_code == 201:
                    st.success("Account created successfully! Please login.")
                    time.sleep(2)
                    st.session_state.page = "login"
                    st.rerun()
                else:
                    st.error(response.json().get("error","Signup failed"))
            except requests.exceptions.RequestException:
                st.error("Backend not running. Start Flask API first!")
    with col2:
        if st.button("Back to Login"):
            st.session_state.page = "login"
            st.rerun()

# =========================
# Prediction Page
# =========================
def predict_page():
    if not st.session_state.logged_in:
        st.session_state.page = "login"
        st.rerun()

    st.markdown("<h1 style='text-align:center;color:#0f4c75;'>🩺 Upload Image for Prediction</h1>", unsafe_allow_html=True)
    st.write(f"Logged in as: **{st.session_state.email}**")

    uploaded_file = st.file_uploader("Upload a skin lesion image", type=["jpg","jpeg","png"])
    if uploaded_file is not None:
        st.image(uploaded_file, caption="Uploaded Image", width=600)
        if st.button("Classify"):
            try:
                files = {"file": uploaded_file.getvalue()}
                response = st.session_state.api_session.post(f"{BASE_URL}/predict", files=files)
                if response.status_code == 200:
                    res = response.json()
                    disease = res["Predicted Tumor Type"]
                    confidence = res["Confidence"]

                    st.success(f"Predicted Tumor Type: **{disease}**")
                    st.info(f"Confidence: **{confidence*100:.2f}%**")

                    # Show description
                    description = DISEASE_DESCRIPTIONS.get(disease, "No description available.")
                    st.write(f"**Description:** {description}")

                else:
                    st.error(response.json().get("error","Prediction failed"))
            except requests.exceptions.RequestException:
                st.error("Backend not running. Start Flask API first!")

    if st.button("Logout"):
        try:
            st.session_state.api_session.get(f"{BASE_URL}/logout")
        except:
            pass
        st.session_state.logged_in = False
        st.session_state.email = ""
        st.session_state.page = "login"
        st.rerun()

# =========================
# Page Routing
# =========================
if st.session_state.page == "login":
    login_page()
elif st.session_state.page == "signup":
    signup_page()
elif st.session_state.page == "predict":
    predict_page() 