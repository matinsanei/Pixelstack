#!/usr/bin/env python3
"""Generate a clean printable PDF of all PixelStack GitHub Issues."""

import json
import subprocess
from weasyprint import HTML, CSS

# ── Fetch issues from GitHub ────────────────────────────────────────────────
result = subprocess.run(
    ["gh", "issue", "list", "--repo", "matinsanei/Pixelstack",
     "--limit", "50", "--json", "number,title,body,labels,state"],
    capture_output=True, text=True
)
issues = json.loads(result.stdout)
# Sort ascending by number
issues.sort(key=lambda x: x["number"])

# ── Label colour map ────────────────────────────────────────────────────────
LABEL_COLORS = {
    "critical":      ("#fde8e8", "#B60205", "🔴"),
    "bug":           ("#fde8e8", "#d73a4a", "🐛"),
    "enhancement":   ("#e6f4ea", "#28a745", "✨"),
    "frontend":      ("#dbeafe", "#1D76DB", "🖥️"),
    "backend":       ("#e0f2fe", "#0075CA", "⚙️"),
    "admin-panel":   ("#ede9fe", "#5319E7", "🎛️"),
    "infrastructure":("#fefce8", "#ca8a04", "🏗️"),
    "ci/cd":         ("#fce7f3", "#db2777", "🔄"),
    "testing":       ("#f0f9ff", "#0369a1", "🧪"),
    "database":      ("#fff7ed", "#c2410c", "🗄️"),
    "security":      ("#fef2f2", "#991b1b", "🔒"),
}

PRIORITY_ORDER = {
    "critical": 0, "bug": 1,
    "enhancement": 2, "infrastructure": 3, "security": 4,
    "frontend": 5, "backend": 6, "admin-panel": 7,
    "ci/cd": 8, "testing": 9, "database": 10,
}

SECTION_TITLES = {
    "critical": "🔴 Critical — Production Blockers",
    "important": "🟡 Important — Pre-Launch Features",
    "enhancement": "🟢 Enhancement — Nice to Have",
}

def get_priority(issue):
    label_names = [l["name"] for l in issue["labels"]]
    if "critical" in label_names: return 0
    if "bug" in label_names: return 1
    return 2

def render_labels(labels):
    chips = []
    for label in labels:
        name = label["name"]
        bg, color, icon = LABEL_COLORS.get(name, ("#f3f4f6", "#374151", "•"))
        chips.append(
            f'<span class="label" style="background:{bg};color:{color};border:1px solid {color}22;">'
            f'{icon} {name}</span>'
        )
    return "".join(chips)

def md_to_html(text):
    """Very lightweight markdown → HTML for issue bodies."""
    import re

    lines = text.split("\n")
    output = []
    in_code = False
    in_table = False
    in_ul = False

    def close_open(tag):
        nonlocal in_table, in_ul
        if tag == "ul" and in_ul:
            output.append("</ul>"); in_ul = False
        if tag == "table" and in_table:
            output.append("</tbody></table>"); in_table = False

    for raw in lines:
        line = raw.rstrip()

        # Code fence
        if line.startswith("```"):
            close_open("ul"); close_open("table")
            if not in_code:
                lang = line[3:].strip() or ""
                output.append(f'<pre><code class="lang-{lang}">')
                in_code = True
            else:
                output.append('</code></pre>')
                in_code = False
            continue
        if in_code:
            output.append(line.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;"))
            continue

        # Horizontal rule
        if re.match(r"^-{3,}$", line):
            close_open("ul"); close_open("table")
            output.append('<hr>')
            continue

        # Headings
        m = re.match(r"^(#{1,4})\s+(.*)", line)
        if m:
            close_open("ul"); close_open("table")
            level = len(m.group(1)) + 1  # shift so H1 in issue body → h3 in doc
            level = min(level, 5)
            output.append(f'<h{level}>{inline(m.group(2))}</h{level}>')
            continue

        # Table row
        if line.startswith("|"):
            cells = [c.strip() for c in line.split("|")[1:-1]]
            if re.match(r"^\|[-| :]+\|$", line):
                continue  # separator row
            if not in_table:
                close_open("ul")
                output.append('<table><thead><tr>')
                output.append("".join(f"<th>{inline(c)}</th>" for c in cells))
                output.append('</tr></thead><tbody>')
                in_table = True
            else:
                output.append('<tr>')
                output.append("".join(f"<td>{inline(c)}</td>" for c in cells))
                output.append('</tr>')
            continue
        else:
            close_open("table")

        # Checkbox list item
        m = re.match(r"^- \[( |x|X)\] (.*)", line)
        if m:
            if not in_ul:
                output.append('<ul class="checklist">')
                in_ul = True
            checked = m.group(1).lower() == "x"
            cls = "checked" if checked else "unchecked"
            mark = "✅" if checked else "☐"
            output.append(f'<li class="{cls}">{mark} {inline(m.group(2))}</li>')
            continue

        # Regular list item
        m = re.match(r"^[-*] (.*)", line)
        if m:
            if not in_ul:
                output.append('<ul>')
                in_ul = True
            output.append(f'<li>{inline(m.group(1))}</li>')
            continue
        else:
            close_open("ul")

        # Blank line
        if line.strip() == "":
            output.append('<p></p>')
            continue

        # Normal paragraph
        output.append(f'<p>{inline(line)}</p>')

    close_open("ul")
    close_open("table")
    return "\n".join(output)


def inline(text):
    """Handle inline markdown: bold, italic, code, links."""
    import re
    text = text.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
    text = re.sub(r"`([^`]+)`", r'<code>\1</code>', text)
    text = re.sub(r"\*\*([^*]+)\*\*", r'<strong>\1</strong>', text)
    text = re.sub(r"\*([^*]+)\*", r'<em>\1</em>', text)
    text = re.sub(r"\[([^\]]+)\]\(([^)]+)\)", r'<a href="\2">\1</a>', text)
    return text


# ── Build HTML ───────────────────────────────────────────────────────────────
critical_issues  = [i for i in issues if get_priority(i) == 0]
important_issues = [i for i in issues if get_priority(i) == 1]
other_issues     = [i for i in issues if get_priority(i) == 2]

def render_issue(issue):
    labels_html = render_labels(issue["labels"])
    body_html   = md_to_html(issue.get("body") or "")
    label_names = [l["name"] for l in issue["labels"]]

    # Header badge colour
    if "critical" in label_names or "bug" in label_names:
        header_class = "header-critical"
    elif "enhancement" in label_names:
        header_class = "header-enhancement"
    else:
        header_class = "header-important"

    return f"""
<div class="issue-card">
  <div class="issue-header {header_class}">
    <span class="issue-num">#{issue['number']}</span>
    <span class="issue-title">{issue['title']}</span>
  </div>
  <div class="issue-labels">{labels_html}</div>
  <div class="issue-body">{body_html}</div>
</div>
"""

def render_section(title, issues_list):
    if not issues_list:
        return ""
    cards = "\n".join(render_issue(i) for i in issues_list)
    return f"""
<div class="section-header">
  <h2>{title}</h2>
</div>
{cards}
"""

# Summary table
summary_rows = ""
for issue in issues:
    label_names = [l["name"] for l in issue["labels"]]
    labels_html = render_labels(issue["labels"])
    pri = get_priority(issue)
    pri_text = ["🔴 Critical", "🟡 Important", "🟢 Enhancement"][pri]
    summary_rows += f"""
<tr>
  <td class="num">#{issue['number']}</td>
  <td>{issue['title']}</td>
  <td class="pri-cell">{pri_text}</td>
  <td>{labels_html}</td>
</tr>"""

html_content = f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<title>PixelStack — GitHub Issues Report</title>
</head>
<body>

<!-- COVER PAGE -->
<div class="cover">
  <div class="cover-logo">🚀</div>
  <h1 class="cover-title">PixelStack Enterprise</h1>
  <p class="cover-sub">GitHub Issues — Development Backlog</p>
  <p class="cover-repo">github.com/matinsanei/Pixelstack</p>
  <div class="cover-meta">
    <span>📅 27 Feb 2026</span>
    <span>📋 {len(issues)} Total Issues</span>
    <span>🔴 {len(critical_issues)} Critical</span>
    <span>🟡 {len(important_issues)} Important</span>
    <span>🟢 {len(other_issues)} Enhancement</span>
  </div>
  <div class="cover-progress">
    <div class="cover-progress-label">Overall Project Completion</div>
    <div class="progress-bar-outer">
      <div class="progress-bar-inner" style="width:76%">76%</div>
    </div>
  </div>
</div>

<!-- TABLE OF CONTENTS -->
<div class="toc page-break">
  <h2 class="toc-title">📋 Table of Contents</h2>
  <table class="toc-table">
    <thead>
      <tr><th>#</th><th>Issue Title</th><th>Priority</th><th>Labels</th></tr>
    </thead>
    <tbody>
      {summary_rows}
    </tbody>
  </table>
</div>

<!-- ISSUES -->
<div class="page-break">
  {render_section("🔴 Critical — Production Blockers", critical_issues)}
  {render_section("🟡 Important — Pre-Launch Features", important_issues)}
  {render_section("🟢 Enhancement — Nice to Have", other_issues)}
</div>

</body>
</html>"""

CSS_CONTENT = """
@import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap');

* { box-sizing: border-box; margin: 0; padding: 0; }

body {
  font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
  font-size: 10pt;
  color: #1a1a2e;
  background: #fff;
  line-height: 1.55;
}

/* ── COVER ── */
.cover {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 100vh;
  padding: 60px 40px;
  background: linear-gradient(135deg, #0f172a 0%, #1e3a5f 50%, #0f172a 100%);
  color: white;
  text-align: center;
  page-break-after: always;
}
.cover-logo { font-size: 72pt; margin-bottom: 24px; }
.cover-title {
  font-size: 36pt; font-weight: 700; letter-spacing: -0.5px;
  margin-bottom: 8px;
  background: linear-gradient(90deg, #38bdf8, #818cf8);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
}
.cover-sub { font-size: 16pt; color: #94a3b8; margin-bottom: 6px; }
.cover-repo { font-size: 11pt; color: #64748b; margin-bottom: 40px; font-family: monospace; }
.cover-meta {
  display: flex; gap: 24px; flex-wrap: wrap; justify-content: center;
  margin-bottom: 40px;
}
.cover-meta span {
  background: rgba(255,255,255,0.08);
  border: 1px solid rgba(255,255,255,0.15);
  padding: 8px 18px; border-radius: 24px;
  font-size: 11pt; font-weight: 500;
}
.cover-progress { width: 100%; max-width: 420px; }
.cover-progress-label { font-size: 10pt; color: #94a3b8; margin-bottom: 10px; }
.progress-bar-outer {
  background: rgba(255,255,255,0.12); border-radius: 8px; height: 18px;
  border: 1px solid rgba(255,255,255,0.2);
}
.progress-bar-inner {
  background: linear-gradient(90deg, #38bdf8, #818cf8);
  border-radius: 8px; height: 100%;
  display: flex; align-items: center; justify-content: center;
  font-size: 9pt; font-weight: 700; color: white;
}

/* ── TABLE OF CONTENTS ── */
.toc { padding: 40px 40px 20px; }
.toc-title {
  font-size: 20pt; font-weight: 700; color: #0f172a;
  margin-bottom: 20px; padding-bottom: 10px;
  border-bottom: 3px solid #3b82f6;
}
.toc-table { width: 100%; border-collapse: collapse; }
.toc-table th {
  background: #1e3a5f; color: white;
  padding: 9px 10px; text-align: left; font-size: 9pt; font-weight: 600;
}
.toc-table td { padding: 7px 10px; border-bottom: 1px solid #e5e7eb; vertical-align: middle; font-size: 8.5pt; }
.toc-table tr:hover td { background: #f0f7ff; }
.toc-table td.num { font-family: monospace; font-weight: 700; color: #3b82f6; width: 42px; }
.toc-table td.pri-cell { white-space: nowrap; width: 120px; }

/* ── SECTION HEADER ── */
.section-header {
  margin: 28px 40px 0;
  padding-bottom: 10px;
  border-bottom: 3px solid #e5e7eb;
}
.section-header h2 {
  font-size: 16pt; font-weight: 700; color: #0f172a;
}

/* ── ISSUE CARD ── */
.issue-card {
  margin: 20px 40px;
  border: 1px solid #e2e8f0;
  border-radius: 10px;
  overflow: hidden;
  box-shadow: 0 2px 8px rgba(0,0,0,0.06);
  page-break-inside: avoid;
}
.issue-header {
  display: flex; align-items: center; gap: 10px;
  padding: 12px 18px; color: white;
}
.header-critical  { background: linear-gradient(90deg, #b91c1c, #dc2626); }
.header-important { background: linear-gradient(90deg, #b45309, #d97706); }
.header-enhancement { background: linear-gradient(90deg, #047857, #059669); }

.issue-num {
  font-family: monospace; font-size: 10pt; font-weight: 700;
  background: rgba(255,255,255,0.2); padding: 2px 8px; border-radius: 6px;
  white-space: nowrap;
}
.issue-title { font-size: 11pt; font-weight: 600; flex: 1; }

.issue-labels {
  padding: 8px 18px 6px;
  background: #f8fafc;
  border-bottom: 1px solid #e2e8f0;
  display: flex; flex-wrap: wrap; gap: 5px;
}
.label {
  font-size: 7.5pt; font-weight: 600; padding: 2px 9px; border-radius: 20px;
  display: inline-block;
}

/* ── ISSUE BODY ── */
.issue-body {
  padding: 14px 20px 18px;
  background: white;
}
.issue-body h2 { font-size: 12pt; font-weight: 700; color: #1e3a5f; margin: 14px 0 6px; }
.issue-body h3 { font-size: 10.5pt; font-weight: 700; color: #374151; margin: 12px 0 5px; }
.issue-body h4 { font-size: 10pt; font-weight: 600; color: #4b5563; margin: 10px 0 4px; }
.issue-body h5 { font-size: 9.5pt; font-weight: 600; color: #6b7280; margin: 8px 0 3px; }
.issue-body p  { margin: 4px 0; color: #374151; }
.issue-body hr { border: none; border-top: 1px solid #e5e7eb; margin: 10px 0; }
.issue-body a  { color: #2563eb; text-decoration: none; }

/* Code */
.issue-body code {
  background: #f1f5f9; border: 1px solid #e2e8f0;
  border-radius: 4px; padding: 1px 5px;
  font-family: 'JetBrains Mono', 'Courier New', monospace;
  font-size: 8pt; color: #be123c;
}
.issue-body pre {
  background: #0f172a; border-radius: 7px;
  padding: 12px 14px; margin: 8px 0; overflow: hidden;
  page-break-inside: avoid;
}
.issue-body pre code {
  background: transparent; border: none; color: #e2e8f0;
  font-size: 7.5pt; white-space: pre-wrap; padding: 0;
}

/* Tables */
.issue-body table {
  width: 100%; border-collapse: collapse; margin: 8px 0; font-size: 8.5pt;
  page-break-inside: avoid;
}
.issue-body table th {
  background: #1e3a5f; color: white;
  padding: 7px 10px; text-align: left; font-weight: 600;
}
.issue-body table td {
  padding: 6px 10px; border-bottom: 1px solid #e5e7eb; vertical-align: top;
}
.issue-body table tr:nth-child(even) td { background: #f8fafc; }

/* Lists */
.issue-body ul, .issue-body ol {
  padding-left: 20px; margin: 6px 0;
}
.issue-body li { margin: 3px 0; color: #374151; }
.issue-body ul.checklist { list-style: none; padding-left: 4px; }
.issue-body ul.checklist li { padding: 3px 0; }
.issue-body ul.checklist li.checked { color: #059669; }
.issue-body ul.checklist li.unchecked { color: #6b7280; }

strong { font-weight: 700; }
em { font-style: italic; }

/* ── PAGE BREAKS ── */
.page-break { page-break-before: always; }

/* ── PRINT SETTINGS ── */
@page {
  size: A4;
  margin: 15mm 15mm 18mm 15mm;
  @bottom-center {
    content: "PixelStack Enterprise — GitHub Issues  |  github.com/matinsanei/Pixelstack  |  Page " counter(page);
    font-size: 7pt; color: #94a3b8;
  }
}
@page :first { margin: 0; @bottom-center { content: ""; } }
"""

# ── Generate PDF ─────────────────────────────────────────────────────────────
output_path = "/home/matin/Desktop/dev/IgniteStack-Enterprise/PixelStack-Issues-Report.pdf"
print("⏳ Generating PDF...")
HTML(string=html_content).write_pdf(
    output_path,
    stylesheets=[CSS(string=CSS_CONTENT)]
)
print(f"✅ PDF saved → {output_path}")
