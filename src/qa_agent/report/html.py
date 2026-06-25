"""Render a QAReport to a self-contained interactive HTML dashboard.

Pure function: `render_html(report, *, run_dir, embed)`. No LLM, no I/O beyond reading the
run's screenshot PNGs when `embed=True`. Content is baked into real DOM (progressive
enhancement); the embedded JS only adds filter/collapse/lightbox behavior.
"""

import base64
import html as _html
import io
from pathlib import Path
from urllib.parse import quote

from qa_agent.report.schema import QAReport, Severity, Status, TestCase, Defect, SEVERITY_ORDER


def _esc(text: str | None) -> str:
    return _html.escape(text or "")


def _overall_status(report: QAReport) -> str:
    """Derive a single headline verdict for the band: Fail > Blocked > Pass > Incomplete."""
    has_fail = any(tc.status == Status.FAIL for tc in report.test_cases)
    has_critical = any(d.severity == Severity.CRITICAL for d in report.defects)
    if has_fail or has_critical:
        return "Fail"
    if any(tc.status == Status.BLOCKED for tc in report.test_cases):
        return "Blocked"
    if report.total > 0 and report.passed == report.total:
        return "Pass"
    return "Incomplete"


def _status_class(status: str) -> str:
    return "st-" + status.lower()


def _test_case_html(tc: TestCase, run_dir: Path, embed: bool) -> str:
    sev = f' &middot; <span class="sev sev-{tc.severity.value}">{tc.severity.value}</span>' if tc.severity else ""
    steps = "".join(
        f'<tr class="{_status_class(s.status.value)}">'
        f"<td>{_esc(s.action)}</td><td>{_esc(s.expected)}</td>"
        f"<td>{_esc(s.actual)}</td><td><span class=\"pill {_status_class(s.status.value)}\">{s.status.value}</span></td></tr>"
        for s in tc.steps
    )
    return (
        f'<details class="tc" data-status="{tc.status.value}">'
        f'<summary><span class="pill {_status_class(tc.status.value)}">{tc.status.value}</span> '
        f"<b>{_esc(tc.flow)}</b>{sev}</summary>"
        f'<table class="steps"><thead><tr><th>Action</th><th>Expected</th><th>Actual</th><th>Status</th></tr></thead>'
        f"<tbody>{steps}</tbody></table>"
        f"{_evidence_html(tc.evidence, run_dir, embed)}"
        "</details>"
    )


def _defect_html(d: Defect, run_dir: Path, embed: bool) -> str:
    return (
        f'<div class="defect sev-{d.severity.value}" data-sev="{d.severity.value}">'
        f'<div class="defect-head"><span class="sev sev-{d.severity.value}">{d.severity.value}</span> '
        f"<b>{_esc(d.title)}</b></div>"
        f"<p>{_esc(d.description)}</p>"
        f"{_evidence_html(d.evidence, run_dir, embed)}"
        "</div>"
    )


def _downscale_png(data: bytes, max_edge: int = 900) -> bytes:
    """Shrink a PNG to <= max_edge on its long side so embedded files stay small.
    Falls back to the original bytes if Pillow is unavailable or the image can't be read."""
    try:
        from PIL import Image

        img = Image.open(io.BytesIO(data))
        img.thumbnail((max_edge, max_edge))
        buf = io.BytesIO()
        img.save(buf, format="PNG")
        return buf.getvalue()
    except Exception:
        return data


def _data_uri(path: Path) -> str:
    raw = _downscale_png(path.read_bytes())
    return "data:image/png;base64," + base64.b64encode(raw).decode("ascii")


def _evidence_html(items, run_dir: Path, embed: bool) -> str:
    """Render an evidence list: *.png basenames become thumbnails (embedded or via /artifact);
    everything else becomes inline monospace text. Missing screenshot files degrade to text."""
    out = []
    for item in items or []:
        name = Path(str(item)).name  # PNG branch: basename-strip prevents path leaks in the src attribute
        if name.lower().endswith(".png"):
            f = run_dir / name
            if f.exists():
                src = _data_uri(f) if embed else "/artifact?path=" + quote(str(f.resolve()))
                out.append(f'<img class="shot" src="{src}" alt="{_esc(name)}" loading="lazy">')
                continue
            # file gone -> show the name as text rather than a broken image
            out.append(f'<code class="ev">{_esc(name)}</code>')
        else:
            out.append(f'<code class="ev">{_esc(str(item))}</code>')
    return f'<div class="evidence">{"".join(out)}</div>' if out else ""


_CSS = """
/* ── Reset & base ─────────────────────────────────────────── */
*,*::before,*::after{box-sizing:border-box}
body{
  font:13.5px/1.6 -apple-system,BlinkMacSystemFont,"Segoe UI","Inter",system-ui,sans-serif;
  margin:0;color:#1a1d23;background:#f2f3f6;
  -webkit-font-smoothing:antialiased;
}

/* ── Layout shell ─────────────────────────────────────────── */
body>section,body>header.verdict{max-width:1100px;margin-left:auto;margin-right:auto}
body>section{padding:1.5rem 2rem}
body>header.verdict{padding:1.75rem 2rem 1.5rem;width:100%}

/* ── Verdict header ───────────────────────────────────────── */
header.verdict{
  background:#fff;
  border-bottom:3px solid #e0e2e8;
  box-shadow:0 1px 3px rgba(0,0,0,.06);
}
header.st-fail{border-bottom-color:#dc2626;background:linear-gradient(to bottom,#fff8f8,#fff)}
header.st-pass{border-bottom-color:#16a34a;background:linear-gradient(to bottom,#f0fdf4,#fff)}
header.st-blocked{border-bottom-color:#d97706;background:linear-gradient(to bottom,#fffbeb,#fff)}
header.st-incomplete{border-bottom-color:#94a3b8;background:#fff}

/* ── Status pills ─────────────────────────────────────────── */
.pill{
  display:inline-flex;align-items:center;
  padding:.2rem .6rem;border-radius:999px;
  font-weight:600;font-size:.7rem;letter-spacing:.04em;
  text-transform:uppercase;color:#fff;background:#64748b;
  line-height:1.4;vertical-align:middle;
}
.pill.st-pass{background:#15803d}
.pill.st-fail{background:#dc2626}
.pill.st-blocked{background:#b45309}
.pill.st-skipped{background:#64748b}

/* ── Verdict header metadata ──────────────────────────────── */
.score{
  font-size:1rem;font-weight:700;margin-left:.6rem;
  color:#1a1d23;vertical-align:middle;
}
.url{
  font-family:ui-monospace,"Cascadia Code","Fira Code",monospace;
  margin-top:.5rem;font-size:.8rem;color:#3b4a6b;
  letter-spacing:.01em;
}
.env{
  color:#64748b;font-size:.78rem;margin-top:.2rem;
  font-weight:500;letter-spacing:.02em;text-transform:uppercase;
}
.summary{
  margin:.8rem 0 0;max-width:72ch;
  font-size:.88rem;color:#374151;line-height:1.65;
}

/* ── Section headings ─────────────────────────────────────── */
h2{
  font-size:.7rem;font-weight:700;letter-spacing:.08em;
  text-transform:uppercase;color:#64748b;
  margin:0 0 1rem;padding-bottom:.5rem;
  border-bottom:1px solid #e4e6ec;
}

/* ── Severity badges ──────────────────────────────────────── */
.sev{
  font-weight:700;text-transform:uppercase;
  font-size:.62rem;letter-spacing:.06em;
  padding:.15rem .45rem;border-radius:4px;color:#fff;
  vertical-align:middle;
}
.sev-critical{background:#b91c1c}
.sev-high{background:#c2410c}
.sev-medium{background:#b45309}
.sev-low{background:#475569}

/* ── Defect cards ─────────────────────────────────────────── */
.defect{
  background:#fff;
  border:1px solid #e4e6ec;
  border-left:3px solid #94a3b8;
  border-radius:6px;
  padding:.75rem 1rem;
  margin:.5rem 0;
  box-shadow:0 1px 2px rgba(0,0,0,.04);
  transition:box-shadow .15s ease,transform .15s ease;
}
.defect:hover{
  box-shadow:0 3px 8px rgba(0,0,0,.08);
  transform:translateY(-1px);
}
.defect.sev-critical{border-left-color:#dc2626}
.defect.sev-high{border-left-color:#ea580c}
.defect.sev-medium{border-left-color:#d97706}
.defect-head{display:flex;align-items:center;gap:.5rem;margin-bottom:.1rem}
.defect-head b{font-size:.88rem;color:#1a1d23;font-weight:600}
.defect p{margin:.4rem 0 0;font-size:.83rem;color:#4b5563;line-height:1.55}

/* ── Test-case rows ───────────────────────────────────────── */
details.tc{
  background:#fff;
  border:1px solid #e4e6ec;
  border-radius:6px;
  margin:.45rem 0;
  padding:.55rem .9rem;
  box-shadow:0 1px 2px rgba(0,0,0,.04);
  transition:box-shadow .15s ease;
}
details.tc[open]{box-shadow:0 2px 6px rgba(0,0,0,.07)}
details.tc summary{
  cursor:pointer;
  display:flex;align-items:center;gap:.5rem;
  font-size:.88rem;list-style:none;
  padding:.1rem 0;
  user-select:none;
}
details.tc summary::-webkit-details-marker{display:none}
details.tc summary::before{
  content:"";display:inline-block;
  width:.55rem;height:.55rem;
  border-right:1.5px solid #94a3b8;border-bottom:1.5px solid #94a3b8;
  transform:rotate(-45deg);margin-right:.1rem;
  transition:transform .2s ease;
  flex-shrink:0;
}
details.tc[open] summary::before{transform:rotate(45deg);margin-top:-.25rem}

/* ── Steps table ──────────────────────────────────────────── */
table.steps{
  width:100%;border-collapse:collapse;
  margin-top:.75rem;font-size:.8rem;
}
table.steps th{
  text-align:left;padding:.45rem .65rem;
  background:#f8f9fb;
  font-size:.68rem;font-weight:700;letter-spacing:.06em;text-transform:uppercase;
  color:#64748b;border-bottom:2px solid #e4e6ec;
}
table.steps td{
  text-align:left;padding:.45rem .65rem;
  border-bottom:1px solid #f0f1f5;
  vertical-align:top;color:#374151;line-height:1.5;
}
table.steps tr:last-child td{border-bottom:none}
table.steps tbody tr:nth-child(even) td{background:#fafbfc}
table.steps tbody tr:hover td{background:#f4f6ff}

/* ── Evidence ─────────────────────────────────────────────── */
.evidence{
  display:flex;flex-wrap:wrap;
  gap:.5rem;margin-top:.75rem;
  align-items:flex-start;
}
img.shot{
  max-width:210px;
  border:1px solid #e4e6ec;
  border-radius:5px;
  cursor:zoom-in;
  box-shadow:0 1px 3px rgba(0,0,0,.07);
  transition:box-shadow .15s ease,transform .15s ease;
}
img.shot:hover{
  box-shadow:0 4px 12px rgba(0,0,0,.14);
  transform:scale(1.02);
}
code.ev{
  background:#f1f3f7;
  border:1px solid #e4e6ec;
  padding:.18rem .45rem;
  border-radius:4px;
  font-size:.76rem;
  color:#3b4a6b;
  font-family:ui-monospace,"Cascadia Code","Fira Code",monospace;
}

/* ── Empty states ─────────────────────────────────────────── */
.empty{color:#94a3b8;font-size:.85rem;font-style:italic}

/* ── Filter chips ─────────────────────────────────────────── */
.filters{margin-bottom:.9rem;display:flex;flex-wrap:wrap;gap:.35rem;align-items:center}
.filters button{
  font:inherit;font-size:.78rem;font-weight:500;
  border:1px solid #d1d5db;background:#fff;
  border-radius:999px;padding:.25rem .85rem;
  cursor:pointer;color:#374151;
  transition:background .12s ease,color .12s ease,border-color .12s ease,box-shadow .12s ease;
  box-shadow:0 1px 2px rgba(0,0,0,.04);
}
.filters button:hover{border-color:#94a3b8;box-shadow:0 1px 4px rgba(0,0,0,.08)}
.filters button[aria-pressed="true"]{
  background:#1a1d23;color:#fff;border-color:#1a1d23;
  box-shadow:0 1px 4px rgba(0,0,0,.18);
}

/* ── Lightbox ─────────────────────────────────────────────── */
#lightbox{
  position:fixed;inset:0;
  background:rgba(0,0,0,.82);
  display:none;align-items:center;justify-content:center;
  cursor:zoom-out;z-index:50;
  backdrop-filter:blur(4px);-webkit-backdrop-filter:blur(4px);
}
#lightbox img{
  max-width:92vw;max-height:92vh;
  border-radius:6px;
  box-shadow:0 24px 64px rgba(0,0,0,.5);
}
"""

_JS = """
(function(){
  var bar=document.querySelector('.filters');
  if(bar){bar.addEventListener('click',function(e){
    var b=e.target.closest('button[data-filter]'); if(!b)return;
    bar.querySelectorAll('button').forEach(function(x){x.setAttribute('aria-pressed', x===b);});
    var f=b.getAttribute('data-filter');
    document.querySelectorAll('details.tc').forEach(function(d){
      d.style.display=(f==='all'||d.getAttribute('data-status')===f)?'':'none';
    });
  });}
  var lb=document.getElementById('lightbox'), lbImg=lb&&lb.querySelector('img');
  document.addEventListener('click',function(e){
    var s=e.target.closest('img.shot');
    if(s&&lb){lbImg.src=s.src;lb.style.display='flex';}
    else if(e.target===lb||e.target===lbImg){lb.style.display='none';}
  });
})();
"""


def render_html(report: QAReport, *, run_dir: Path, embed: bool, recording_name: str | None = None) -> str:
    overall = _overall_status(report)
    defects = "".join(_defect_html(d, run_dir, embed) for d in sorted(report.defects, key=lambda d: SEVERITY_ORDER[d.severity]))
    cases = "".join(_test_case_html(tc, run_dir, embed) for tc in report.test_cases)
    gaps = "".join(f"<li>{_esc(g)}</li>" for g in report.coverage_gaps)
    # Embed the run recording as an rrweb replay when events were captured. The player JS+CSS
    # come from the shared /static mount (byte-identical across reports — not inlined); the events
    # come from the org-gated /artifact route. Both are relative URLs: they resolve when the report
    # is viewed in-app; the standalone download omits the replay (step screenshots remain as
    # pixel-fidelity fallback). Only emit when the events file exists.
    recording = ""
    if embed and recording_name and (run_dir / recording_name).exists():
        src = f"/artifact?run_id={_esc(run_dir.name)}&name={_esc(recording_name)}"
        recording = (
            '<link rel="stylesheet" href="/static/vendor/rrweb-player.css">'
            '<div id="rrweb-player" style="margin-bottom:1rem"></div>'
            '<script src="/static/vendor/rrweb-player.js"></script>'
            '<script>(function(){fetch("' + src + '").then(function(r){return r.json();})'
            '.then(function(ev){if(!ev||!ev.length)return;'
            'new rrwebPlayer({target:document.getElementById("rrweb-player"),'
            'props:{events:ev,autoplay:false,showController:true,width:920,height:520}});})'
            '.catch(function(){});})();</script>')
    return f"""<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>QA Report — {_esc(report.url)}</title>
<style>{_CSS}</style></head>
<body>
{recording}
<header class="verdict st-{overall.lower()}">
  <span class="pill st-{overall.lower()}">{overall}</span>
  <span class="score">{report.passed}/{report.total} flows passed</span>
  <div class="url">{_esc(report.url)}</div>
  <div class="env">{_esc(report.environment)}</div>
  <p class="summary">{_esc(report.summary)}</p>
</header>
<section><h2>Test cases</h2>
  <div class="filters">
    <button data-filter="all" aria-pressed="true">All</button>
    <button data-filter="Pass">Pass</button>
    <button data-filter="Fail">Fail</button>
    <button data-filter="Blocked">Blocked</button>
    <button data-filter="Skipped">Skipped</button>
  </div>
  {cases or '<p class="empty">No test cases.</p>'}
</section>
<section><h2>Coverage gaps</h2><ul>{gaps or '<li class="empty">None.</li>'}</ul></section>
<section><h2>Defects</h2>{defects or '<p class="empty">No defects found.</p>'}</section>
<div id="lightbox"><img alt="screenshot enlarged"></div>
<script>{_JS}</script>
</body></html>"""
