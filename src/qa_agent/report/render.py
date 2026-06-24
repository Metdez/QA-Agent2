from qa_agent.report.schema import QAReport, SEVERITY_ORDER


def render_markdown(report: QAReport) -> str:
    lines = [
        "# QA Report",
        "",
        f"- **URL:** {report.url}",
        f"- **Environment:** {report.environment}",
        f"- **Result:** {report.passed}/{report.total} flows passed",
        "",
        f"**Summary:** {report.summary}",
        "",
        "## Test cases",
    ]
    for tc in report.test_cases:
        sev = f" · severity: {tc.severity.value}" if tc.severity else ""
        lines.append(f"### {tc.flow} — {tc.status.value}{sev}")
        for s in tc.steps:
            lines.append(f"- {s.action} → expected: {s.expected} · actual: {s.actual} · **{s.status.value}**")
        if tc.evidence:
            lines.append(f"- evidence: {', '.join(tc.evidence)}")
        lines.append("")

    lines.append("## Defects (ranked)")
    for d in sorted(report.defects, key=lambda d: SEVERITY_ORDER[d.severity]):
        ev = f" (evidence: {', '.join(d.evidence)})" if d.evidence else ""
        lines.append(f"- **[{d.severity.value}] {d.title}** — {d.description}{ev}")
    lines.append("")

    lines.append("## Coverage gaps")
    for g in report.coverage_gaps:
        lines.append(f"- {g}")
    return "\n".join(lines)
