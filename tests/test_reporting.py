from __future__ import annotations

from openpyxl import load_workbook

from tests.build_test_artifacts import SUITES, load_results, render_summary, write_workbook


def test_junit_results_preserve_real_outcomes_and_missing_suite(tmp_path):
    (tmp_path / "unit.xml").write_text(
        """<testsuite tests="3" failures="1" skipped="1">
        <testcase classname="tests.test_example" name="test_pass" time="0.2" />
        <testcase classname="tests.test_example" name="test_fail" time="0.4">
          <failure message="assertion failed">details</failure>
        </testcase>
        <testcase classname="tests.test_example" name="test_skip" time="0">
          <skipped message="not supported" />
        </testcase>
        </testsuite>""",
        encoding="utf-8",
    )

    results = load_results(tmp_path)
    unit, validation = results[:2]

    assert unit.status == "Failed"
    assert (unit.passed, unit.failed, unit.skipped) == (1, 1, 1)
    assert [case.status for case in unit.cases] == ["Passed", "Failed", "Skipped"]
    assert unit.cases[1].details == "assertion failed"
    assert validation.status == "Not run"
    assert validation.requires_attention


def test_junit_parser_rejects_entity_expansion_payload(tmp_path):
    (tmp_path / "unit.xml").write_text(
        """<!DOCTYPE testsuite [
          <!ENTITY external SYSTEM "file:///etc/passwd">
        ]>
        <testsuite tests="1">
          <testcase classname="tests.test_example" name="test_external_entity">
            <failure>&external;</failure>
          </testcase>
        </testsuite>""",
        encoding="utf-8",
    )

    unit = load_results(tmp_path)[0]

    assert unit.status == "Invalid report"
    assert unit.parse_error
    assert unit.cases == []


def test_workbook_contains_only_collected_test_cases(tmp_path):
    (tmp_path / "unit.xml").write_text(
        """<testsuite tests="1" failures="0" skipped="0">
        <testcase classname="tests.test_example" name="test_real_case" time="0.1" />
        </testsuite>""",
        encoding="utf-8",
    )
    results = load_results(tmp_path)
    output = tmp_path / "Test_Cases_SkinDetective.xlsx"

    write_workbook(results, output)

    workbook = load_workbook(output, read_only=True, data_only=True)
    assert workbook.sheetnames == [
        "Summary",
        *[suite.title for suite in SUITES],
    ]
    unit_rows = list(workbook["Unit Tests"].iter_rows(values_only=True))
    assert len(unit_rows) == 2
    assert unit_rows[1][1:4] == ("test_real_case", "tests.test_example::test_real_case", "Passed")
    summary_rows = list(workbook["Summary"].iter_rows(values_only=True))
    assert summary_rows[-1][2:6] == (1, 1, 0, 0)
    assert summary_rows[2][1] == "Not run"


def test_load_metrics_are_included_in_summary_and_workbook(tmp_path):
    (tmp_path / "load.xml").write_text(
        """<testsuite tests="1" failures="0" skipped="0">
        <testcase classname="tests.test_load" name="test_load_within_limits" time="1.0" />
        </testsuite>""",
        encoding="utf-8",
    )
    (tmp_path / "load-summary.json").write_text(
        """{"total_requests": 160, "p95_ms": 120.5, "error_rate": 0.0,
        "wall_seconds": 3.2, "requests_per_second": 50.0}""",
        encoding="utf-8",
    )

    results = load_results(tmp_path)
    load_result = results[-1]
    output = tmp_path / "metrics.xlsx"

    assert load_result.status == "Passed"
    assert not load_result.requires_attention
    assert "120.50 ms" in render_summary(results)
    write_workbook(results, output)

    workbook = load_workbook(output, read_only=True, data_only=True)
    load_row = list(workbook["Summary"].iter_rows(values_only=True))[-2]
    assert load_row[6:10] == (160, 120.5, 0, 3.2)


def test_suite_with_passes_and_skips_is_not_reported_as_fully_passed(tmp_path):
    (tmp_path / "selenium.xml").write_text(
        """<testsuite tests="2" failures="0" skipped="1">
        <testcase classname="tests.test_selenium" name="test_pass" time="0.1" />
        <testcase classname="tests.test_selenium" name="test_skip" time="0">
          <skipped message="not supported" />
        </testcase>
        </testsuite>""",
        encoding="utf-8",
    )

    results = load_results(tmp_path)
    selenium_result = results[2]

    assert selenium_result.status == "Passed with skips"
    assert render_summary(results).count("Passed with skips") == 1
    assert not selenium_result.requires_attention
