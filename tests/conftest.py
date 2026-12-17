"""Empty conftest for unit tests — no Flask app or database setup.

Unit tests (test_unit.py) only exercise ai/ and services/ helpers and should
remain lightweight (no TensorFlow, no Flask, no DB). Flask fixtures live in
conftest_validation.py, imported only by test_validation.py.
"""
