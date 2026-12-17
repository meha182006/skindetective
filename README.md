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
```bash
pip install -r requirements.txt
```

### Running the App
```bash
python run_server.py
```
Then open http://127.0.0.1:5000

## Testing

### Test Suite Overview

| Test Type | Count | Description |
|-----------|-------|-------------|
| Unit Tests | 100 | Pure helper functions (preprocessing, quality checks, chatbot, disease library) |
| Validation Tests | 100 | API contracts, auth, input validation, privacy rules |
| Vulnerability Tests | 55 | Bandit SAST scan + pip-audit dependency security |
| Load Tests | 50 | Concurrent request testing (8 threads, 160 requests) |
| Selenium Tests | 80 | End-to-end UI testing with headless Chrome |
| **Total** | **385** | Comprehensive test coverage |

### Running Tests Locally

```bash
# Unit tests (lightweight, no TF/Flask)
pytest tests/test_unit.py -v

# Validation tests (requires TensorFlow)
pytest tests/test_validation.py -v

# Load test (requires server running on port 5055)
python tests/ci_server.py &
pytest tests/test_load.py -v -s

# Selenium tests (requires Chrome)
pytest tests/test_selenium.py -v -s
```

### GitHub Actions

The repository includes 5 CI workflows in `.github/workflows/`:

1. **unit-tests.yml** - Fast unit tests (Python 3.12)
2. **validation-tests.yml** - API validation with SQLite DB
3. **vulnerability-scan.yml** - Bandit SAST + pip-audit
4. **load-test.yml** - Load testing with concurrent requests
5. **selenium-tests.yml** - Headless Chrome UI tests

All workflows run automatically on push to `main` branch.

## Test Case Documentation

Comprehensive test case tracking is available in:
- **Excel Sheet**: `Test_Cases_SkinDetective.xlsx` (385 test cases)
  - Columns: Test ID, Category, Test Case Name, Description, Status, Priority
  - Summary sheet with category breakdown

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
│   └── test_selenium.py       # Selenium UI tests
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
