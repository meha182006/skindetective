"""Lightweight load test: fires concurrent requests at the running Flask
app and reports throughput / latency / error rate.

Expects tests/ci_server.py to be serving on BASE (default port 5055).
Run standalone:  python tests/test_load.py
Or via pytest:   pytest tests/test_load.py
"""
from __future__ import annotations

import os
import statistics
import sys
import threading
import time
from concurrent.futures import ThreadPoolExecutor

import pytest
import requests

BASE = os.environ.get("LOAD_TEST_BASE", "http://127.0.0.1:5055")

PUBLIC_PATHS = ["/", "/library", "/about", "/skincare", "/api/search?q=melanoma"]
AUTHED_PATHS = ["/dashboard", "/history", "/compare", "/chatbot", "/profile"]

THREADS = int(os.environ.get("LOAD_TEST_THREADS", "8"))
REQUESTS_PER_THREAD = int(os.environ.get("LOAD_TEST_REQUESTS", "20"))
P95_LIMIT_MS = float(os.environ.get("LOAD_TEST_P95_MS", "3000"))
MAX_ERROR_RATE = float(os.environ.get("LOAD_TEST_MAX_ERRORS", "0"))


def _wait_for_server(timeout=240.0) -> bool:
    deadline = time.time() + timeout
    while time.time() < deadline:
        try:
            if requests.get(BASE + "/", timeout=5).status_code == 200:
                return True
        except requests.RequestException:
            pass
        time.sleep(2)
    return False


def _hit(session: requests.Session, path: str) -> tuple[int, float]:
    start = time.perf_counter()
    try:
        r = session.get(BASE + path, timeout=30)
        return r.status_code, (time.perf_counter() - start) * 1000
    except requests.RequestException:
        return 0, (time.perf_counter() - start) * 1000


def _authed_session() -> requests.Session:
    """Register + log in a throwaway user so protected pages are exercised."""
    s = requests.Session()
    email = f"load_{int(time.time())}_{threading.get_ident()}@test.dev"
    s.post(BASE + "/register", data={
        "full_name": "Load Tester", "email": email,
        "password": "loadtest1", "confirm_password": "loadtest1"},
        timeout=30)
    return s


def _worker(worker_id: int) -> list[tuple[int, float, str]]:
    session = _authed_session() if worker_id % 2 == 0 else requests.Session()
    paths = AUTHED_PATHS if worker_id % 2 == 0 else PUBLIC_PATHS
    results = []
    for i in range(REQUESTS_PER_THREAD):
        path = paths[i % len(paths)]
        status, ms = _hit(session, path)
        results.append((status, ms, path))
    return results


def run_load_test() -> dict:
    if not _wait_for_server():
        raise RuntimeError(f"server at {BASE} never became reachable")

    all_results: list[tuple[int, float, str]] = []
    with ThreadPoolExecutor(max_workers=THREADS) as pool:
        for batch in pool.map(_worker, range(THREADS)):
            all_results.extend(batch)

    latencies = sorted(ms for _, ms, _ in all_results)
    errors = [r for r in all_results if r[0] != 200]
    total = len(all_results)
    duration = sum(ms for _, ms, _ in all_results) / 1000.0

    summary = {
        "total_requests": total,
        "errors": len(errors),
        "error_rate": len(errors) / total if total else 1.0,
        "avg_ms": statistics.mean(latencies) if latencies else 0,
        "p50_ms": latencies[len(latencies) // 2] if latencies else 0,
        "p95_ms": latencies[int(len(latencies) * 0.95)] if latencies else 0,
        "max_ms": latencies[-1] if latencies else 0,
        "wall_seconds": duration,
        "error_samples": errors[:10],
    }
    return summary


def test_load_within_limits():
    summary = run_load_test()
    print("\n=== LOAD TEST SUMMARY ===")
    for k, v in summary.items():
        print(f"  {k}: {v}")
    if summary["errors"]:
        print("  sample errors:", [r for r in summary.get("error_samples", [])][:5])
    assert summary["error_rate"] <= MAX_ERROR_RATE, \
        f"error rate {summary['error_rate']:.2%} exceeds {MAX_ERROR_RATE:.2%}"
    assert summary["p95_ms"] <= P95_LIMIT_MS, \
        f"p95 latency {summary['p95_ms']:.0f}ms exceeds {P95_LIMIT_MS:.0f}ms"


if __name__ == "__main__":
    s = run_load_test()
    for k, v in s.items():
        print(f"{k}: {v}")
    ok = s["error_rate"] <= MAX_ERROR_RATE and s["p95_ms"] <= P95_LIMIT_MS
    sys.exit(0 if ok else 1)
