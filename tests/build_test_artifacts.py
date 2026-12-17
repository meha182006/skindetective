"""Build truthful test summaries and an Excel workbook from pytest JUnit XML."""
from __future__ import annotations

import argparse
import json
import sys
from dataclasses import dataclass, field
from pathlib import Path

from defusedxml import ElementTree as ET
from defusedxml.common import DefusedXmlException
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill
from openpyxl.utils import get_column_letter


@dataclass(frozen=True)
class Suite:
    key: str
    title: str
    report_name: str
    id_prefix: str


@dataclass
class TestCase:
    test_id: str
    name: str
    identifier: str
    status: str
    duration: float | None
    details: str = ""


@dataclass
class SuiteResult:
    suite: Suite
    report_found: bool
    cases: list[TestCase] = field(default_factory=list)
    parse_error: str = ""
    metrics: dict[str, float] = field(default_factory=dict)
    metrics_error: str = ""

    @property
    def passed(self) -> int:
        return sum(case.status == "Passed" for case in self.cases)

    @property
    def failed(self) -> int:
        return sum(case.status == "Failed" for case in self.cases)

    @property
    def skipped(self) -> int:
        return sum(case.status == "Skipped" for case in self.cases)

    @property
    def status(self) -> str:
        if not self.report_found:
            return "Not run"
        if self.parse_error:
            return "Invalid report"
        if not self.cases:
            return "No tests collected"
        if self.failed:
            return "Failed"
        if self.metrics_error:
            return "Missing load metrics"
        if self.passed == 0:
            return "Skipped"
        if self.skipped:
            return "Passed with skips"
        return "Passed"

    @property
    def requires_attention(self) -> bool:
        return (
            not self.report_found
            or bool(self.parse_error)
            or not self.cases
            or bool(self.failed)
            or bool(self.metrics_error)
        )


SUITES = (
    Suite("unit", "Unit Tests", "unit.xml", "UNIT"),
    Suite("validation", "Validation & API", "validation.xml", "VALID"),
    Suite("selenium", "Selenium Web Tests", "selenium.xml", "SEL"),
    Suite("load", "Load & Performance", "load.xml", "LOAD"),
)

STATUS_FILL = {
    "Passed": "D9EAD3",
    "Failed": "F4CCCC",
    "Skipped": "FFF2CC",
    "Not run": "D9D9D9",
    "Report error": "F4CCCC",
}


def _failure_details(testcase: ET.Element) -> str:
    for tag in ("failure", "error"):
        element = testcase.find(tag)
        if element is not None:
            message = element.get("message", "") or (element.text or "")
            return " ".join(message.split())[:1000]
    return ""


def _duration(testcase: ET.Element) -> float | None:
    value = testcase.get("time")
    if value is None:
        return None
    try:
        return float(value)
    except ValueError:
        return None


def load_results(reports_dir: Path) -> list[SuiteResult]:
    results = []
    for suite in SUITES:
        report_path = reports_dir / suite.report_name
        result = SuiteResult(suite=suite, report_found=report_path.is_file())
        if not result.report_found:
            results.append(result)
            continue

        try:
            root = ET.parse(report_path).getroot()
            testcases = list(root.iter("testcase"))
            for index, testcase in enumerate(testcases, start=1):
                if testcase.find("failure") is not None or testcase.find("error") is not None:
                    status = "Failed"
                elif testcase.find("skipped") is not None:
                    status = "Skipped"
                else:
                    status = "Passed"

                class_name = testcase.get("classname", "")
                name = testcase.get("name", "unnamed test")
                identifier = f"{class_name}::{name}" if class_name else name
                result.cases.append(TestCase(
                    test_id=f"{suite.id_prefix}-{index:03d}",
                    name=name,
                    identifier=identifier,
                    status=status,
                    duration=_duration(testcase),
                    details=_failure_details(testcase),
                ))
        except (ET.ParseError, DefusedXmlException, OSError) as exc:
            result.parse_error = str(exc)
        if suite.key == "load":
            metrics_path = reports_dir / "load-summary.json"
            try:
                metrics = json.loads(metrics_path.read_text(encoding="utf-8"))
                required = {
                    "total_requests",
                    "p95_ms",
                    "error_rate",
                    "wall_seconds",
                    "requests_per_second",
                }
                if (
                    not isinstance(metrics, dict)
                    or not required.issubset(metrics)
                    or any(not isinstance(metrics[key], (int, float)) for key in required)
                ):
                    result.metrics_error = "Load summary is missing required performance measurements."
                else:
                    result.metrics = metrics
            except (OSError, json.JSONDecodeError) as exc:
                result.metrics_error = f"Load summary unavailable: {exc}"
        results.append(result)
    return results


def _style_sheet(ws) -> None:
    ws.freeze_panes = "A2"
    ws.auto_filter.ref = ws.dimensions
    for cell in ws[1]:
        cell.font = Font(bold=True, color="FFFFFF")
        cell.fill = PatternFill("solid", fgColor="1F4E78")
    for column in ws.columns:
        width = min(max(len(str(cell.value or "")) for cell in column) + 2, 60)
        ws.column_dimensions[get_column_letter(column[0].column)].width = max(width, 12)


def write_workbook(results: list[SuiteResult], output_path: Path) -> None:
    output_path.parent.mkdir(parents=True, exist_ok=True)
    workbook = Workbook()
    summary = workbook.active
    summary.title = "Summary"
    summary.append([
        "Suite", "Status", "Tests", "Passed", "Failed", "Skipped",
        "Load Requests", "P95 (ms)", "Error Rate", "Wall Time (s)",
    ])

    for result in results:
        summary.append([
            result.suite.title,
            result.status,
            len(result.cases),
            result.passed,
            result.failed,
            result.skipped,
            result.metrics.get("total_requests"),
            result.metrics.get("p95_ms"),
            result.metrics.get("error_rate"),
            result.metrics.get("wall_seconds"),
        ])

        ws = workbook.create_sheet(result.suite.title[:31])
        ws.append(["Test ID", "Test Name", "Test Identifier", "Status", "Duration (s)", "Details"])
        if result.cases:
            for case in result.cases:
                ws.append([
                    case.test_id,
                    case.name,
                    case.identifier,
                    case.status,
                    case.duration,
                    case.details,
                ])
                ws.cell(ws.max_row, 4).fill = PatternFill(
                    "solid", fgColor=STATUS_FILL.get(case.status, "FFFFFF")
                )
        elif result.parse_error:
            ws.append(["", "", "", "Report error", None, result.parse_error])
            ws.cell(ws.max_row, 4).fill = PatternFill("solid", fgColor=STATUS_FILL["Report error"])
        elif not result.report_found:
            ws.append(["", "", "", "Not run", None, "JUnit report was not produced; no tests are marked as passing."])
            ws.cell(ws.max_row, 4).fill = PatternFill("solid", fgColor=STATUS_FILL["Not run"])
        else:
            ws.append(["", "", "", "Not run", None, "JUnit report contains no collected test cases."])
            ws.cell(ws.max_row, 4).fill = PatternFill("solid", fgColor=STATUS_FILL["Not run"])
        _style_sheet(ws)

    totals = [
        "Total",
        "Attention required" if any(r.requires_attention for r in results) else "Passed",
        sum(len(r.cases) for r in results),
        sum(r.passed for r in results),
        sum(r.failed for r in results),
        sum(r.skipped for r in results),
        None,
        None,
        None,
        None,
    ]
    if not any(r.requires_attention for r in results) and any(r.skipped for r in results):
        totals[1] = "Passed with skips"
    summary.append(totals)
    _style_sheet(summary)
    workbook.save(output_path)


def render_summary(results: list[SuiteResult]) -> str:
    lines = [
        "# Test Suite Summary",
        "",
        "Execution status is read from pytest JUnit XML. A missing or invalid report is not treated as a pass.",
        "",
        "| Suite | Status | Tests | Passed | Failed | Skipped |",
        "|---|---:|---:|---:|---:|---:|",
    ]
    for result in results:
        lines.append(
            f"| {result.suite.title} | {result.status} | {len(result.cases)} | "
            f"{result.passed} | {result.failed} | {result.skipped} |"
        )

    lines.extend([
        "",
        "## CI flow",
        "",
        "```mermaid",
        "flowchart LR",
        "  setup[Setup / Preflight] --> unit[Unit Tests]",
        "  setup --> validation[Validation / API Tests]",
        "  setup --> selenium[Selenium Web Tests]",
        "  setup --> load[Load / Performance Tests]",
        "  unit --> summary[Test Summary]",
        "  validation --> summary",
        "  selenium --> summary",
        "  load --> summary",
        "```",
        "",
        "The workbook contains only test cases present in the downloaded JUnit reports.",
        "",
    ])
    load_result = next((result for result in results if result.suite.key == "load"), None)
    if load_result is not None and load_result.metrics:
        metrics = load_result.metrics
        lines.extend([
            "## Load measurements",
            "",
            f"- Requests: {metrics['total_requests']}",
            f"- P95 latency: {metrics['p95_ms']:.2f} ms",
            f"- Error rate: {metrics['error_rate']:.2%}",
            f"- Wall time: {metrics['wall_seconds']:.2f} s",
            f"- Throughput: {metrics['requests_per_second']:.2f} requests/s",
            "",
        ])
    return "\n".join(lines)


def build_artifacts(reports_dir: Path, output_dir: Path, github_summary: Path | None = None) -> int:
    results = load_results(reports_dir)
    output_dir.mkdir(parents=True, exist_ok=True)
    write_workbook(results, output_dir / "Test_Cases_SkinDetective.xlsx")
    summary_text = render_summary(results)
    (output_dir / "test-summary.md").write_text(summary_text, encoding="utf-8")
    (output_dir / "test-summary.json").write_text(json.dumps([
        {
            "suite": result.suite.title,
            "status": result.status,
            "tests": len(result.cases),
            "passed": result.passed,
            "failed": result.failed,
            "skipped": result.skipped,
            "report_found": result.report_found,
            "parse_error": result.parse_error,
            "load_metrics": result.metrics,
            "metrics_error": result.metrics_error,
        }
        for result in results
    ], indent=2), encoding="utf-8")

    if github_summary is not None:
        with github_summary.open("a", encoding="utf-8") as stream:
            stream.write(summary_text)

    return 1 if any(result.requires_attention for result in results) else 0


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--reports-dir", type=Path, default=Path("reports"))
    parser.add_argument("--output-dir", type=Path, default=Path("test-results"))
    parser.add_argument("--github-summary", type=Path)
    args = parser.parse_args(argv)
    return build_artifacts(args.reports_dir, args.output_dir, args.github_summary)


if __name__ == "__main__":
    sys.exit(main())
