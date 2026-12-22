# Skin Detective - AI Skin Disease Detection App

Flask + TensorFlow application for skin disease classification with explainable AI, user authentication, and comprehensive testing.

## Features

- **AI Detection**: MobileNetV2-based classifier with Grad-CAM heatmaps
- **Authentication**: User registration, login, profile management
- **Analysis History**: Track past analyses with comparison view
- **Chatbot**: Educational skin-health assistant
- **Disease Library**: Educational information for 9 skin conditions
- **PDF Reports**: Downloadable analysis reports
- **Admin Dashboard**: User analytics and feedback overview

## Tech Stack

- **Backend**: Flask, SQLAlchemy, Flask-Login
- **AI/ML**: TensorFlow 2.18, Keras, MobileNetV2
- **Image Processing**: OpenCV, Pillow, NumPy
- **Database**: MySQL (production) / SQLite (CI/testing)
- **Frontend**: HTML5, Bootstrap, JavaScript

## Setup

### Prerequisites
- Python 3.11+
- MySQL/XAMPP (for production)
- pip

### Installation
```powershell
pip install -r requirements.txt
```

### One-Click Start (Windows)
Double-click **`start_website.bat`** — it checks Python, syntax, connects to MySQL (or falls back to SQLite `derma_ai_demo.db`), prints your Wi-Fi mobile URL, opens the browser, and launches the server.

### Derma AI Android App (`mobile/`)
- Download the latest **`derma-ai.apk`** directly from this repository's **Releases** page (built automatically by `.github/workflows/build-derma-ai-apk.yml`), or run **`start_mobile_app.bat`** with Expo Go.
- Connect the phone and laptop to the **same Wi-Fi / hotspot**, tap **Configure** in Derma AI, and enter the Wi-Fi URL printed by `start_website.bat`.
- Details: [`mobile/README.md`](mobile/README.md).

### Running the App (Manual)
```bash
python run_server.py
```
Then open http://127.0.0.1:5000

## Testing

### Test workflow

The non-vulnerability test suites run together in `.github/workflows/test-suite.yml`.
GitHub Actions displays this dependency graph for each run:

```mermaid
flowchart LR
    setup["Setup / Preflight"] --> unit["Unit Tests"]
    setup --> validation["Validation / API Tests"]
    setup --> selenium["Selenium Web Tests"]
    setup --> load["Load / Performance Tests"]
    unit --> summary["Test Summary"]
    validation --> summary
    selenium --> summary
    load --> summary
```

The separate vulnerability scan in `.github/workflows/vulnerability-scan.yml`
runs Bandit and audits both application and test dependencies. Test counts and
outcomes are generated from each run rather than prefilled estimates.

### Running Tests Locally

```powershell
# Unit tests and report-generation checks
python -m pip install -r requirements-test.txt pillow numpy opencv-python-headless
python -m pytest tests/test_unit.py tests/test_reporting.py tests/test_load.py \
  -k "not test_load_within_limits" -v

# Validation tests (requires TensorFlow)
python -m pip install -r requirements.txt -r requirements-test.txt
python -m pytest tests/test_validation.py -v

# Load tests: in PowerShell, start an isolated SQLite-backed server
$env:PORT = "5055"
$env:SKINAPP_DB_URI = "sqlite:///./skinapp-load.db"
$env:SKINAPP_SECRET_KEY = "local-load-test"
python tests/ci_server.py
# In a second PowerShell terminal:
$env:LOAD_TEST_BASE = "http://127.0.0.1:5055"
$env:LOAD_TEST_REPORT = "test-results/load-summary.json"
python -m pytest tests/test_load.py -v -s

# Selenium tests (requires Chrome)
python -m pytest tests/test_selenium.py -v
```

The `Test Summary` job publishes per-suite JUnit reports, load metrics, and a
combined workbook as the `consolidated-test-summary` Actions artifact. The
workbook contains only tests found in JUnit reports. Missing reports and
unexecuted suites are marked **Not run**, never passed by default.

## Test Case Documentation

`Test_Cases_SkinDetective.xlsx` is generated from real JUnit results. It has a
Summary sheet and separate Unit, Validation/API, Selenium, and Load/Performance
sheets. Download it from the `consolidated-test-summary` artifact on a GitHub
Actions run.

## Project Structure

```
.
├── app.py                      # Main Flask application
├── run_server.py               # Production server launcher
├── streamlit_frontend.py       # Legacy Streamlit client
├── requirements.txt           # Python dependencies
├── tests/
│   ├── conftest.py            # Empty (unit tests use no fixtures)
│   ├── conftest_validation.py # Flask fixtures for validation tests
│   ├── ci_server.py           # SQLite-backed server for CI
│   ├── test_unit.py           # Unit tests (27 tests)
│   ├── test_validation.py     # API validation tests (29 tests)
│   ├── test_load.py           # Load testing
│   ├── test_selenium.py       # Selenium UI tests
│   ├── test_reporting.py      # JUnit / workbook artifact tests
│   └── build_test_artifacts.py # Summary and test-case workbook generator
├── ai/
│   ├── grad_cam.py            # Grad-CAM heatmap generation
│   ├── preprocess.py          # Image preprocessing
│   └── quality_check.py      # Upload validation & quality metrics
├── services/
│   ├── analytics.py          # Dashboard analytics
│   ├── chatbot.py            # Educational chatbot
│   ├── disease_library.py    # Disease information library
│   └── report_pdf.py         # PDF report generation
├── templates/                 # HTML templates
├── static/                    # CSS, JS, images
├── database/                  # MySQL schema
├── Testing Images/           # Test fixture images
└── uploads/                   # User uploads (gitignored)
```

## License

Educational and demonstration purposes only. Not for medical diagnosis.
