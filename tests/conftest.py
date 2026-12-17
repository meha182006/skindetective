"""Empty conftest - no fixtures by default.

Unit tests (test_unit.py) only exercise ai/ and services/ helpers and should
remain lightweight (no TensorFlow, no Flask, no DB).
Flask fixtures are defined inline in test_validation.py.
"""
