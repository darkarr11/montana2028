"""Render the reviewed packet with pandoc, then run node _checks/export-ai.cjs.
Usage: python3 _checks/render-bills.py /path/to/approved/packet
Refresh just the directory from public pages: python3 _checks/render-bills.py --index-only
Only the approved numbered measures are public. The packet introduction stays private.
"""
from html import escape
from pathlib import Path
import re
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "bills"
# Stable packet numbers, independent of any future official bill numbers.
MEASURES = {
    1: "Property tax transition",
    2: "Housing choice and supply",
    3: "Education freedom and funding",
    4: "Gig economy",
    5: "Platform voting",
    6: "Platform voting amendment",
    7: "Montana Flux Tax Act",
    8: "Voluntary program funding",
    9: "Public lands and resource stewardship",
    10: "Power, computing and space",
    11: "Montana Transparency Act",
    12: "Bounty Hunters",
    13: "Montana Channel",
    14: "Outside revenue and debt reduction",
    15: "Citizen police",
    16: "LocalAlert",
    17: "Montana Training Academy",
    18: "Public shaming and restitution",
    19: "Citizen judges",
    20: "Lawyer eligibility for the bench",
    21: "Judicial accountability and replacement",
    22: "Land ownership and sovereignty",
    23: "Flux Tax amendment",
    24: "Federal income tax and payroll choice resolution",
    25: "Federal funding transition",
    26: "Federal tax consent and mandates resolution",
    27: "Hemp building products demonstration",
    28: "Judicial qualifications amendment",
    29: "Judicial removal amendment",
    30: "Montana Works Act",
    31: "Productive agricultural land",
    32: "Cross-boundary environmental harm",
    33: "Federal land claims review",
    34: "Montana LifeCare Act",
}
# Primary bill first, then related drafts and companion measures.
PROPOSALS = {
    "property-tax": [1, 7],
    "housing": [2, 27, 1, 7],
    "education": [3, 25],
    "gig-economy": [4],
    "platform-voting": [5, 6],
    "flux-tax": [7, 23, 24, 25, 26],
    "voluntary-funding": [8],
    "public-lands": [9, 33, 22],
    "power-and-computing": [10],
    "montana-transparency-act": [11],
    "bounty-hunters": [12],
    "montana-channel": [13, 18],
    "paying-down-debt": [14, 25, 26, 27],
    "public-safety": [15],
    "localalert": [16],
    "training-academy": [17],
    "public-shaming": [18, 13],
    "citizen-judges": [19, 28, 20, 21, 29],
    "lawyers-on-the-bench": [20, 28, 19],
    "replacing-judges": [21, 29],
    "land-ownership": [22, 31, 32, 33, 9],
    "montana-works-act": [30],
    "lifecare": [34, 7, 25],
}
assert {n for ids in PROPOSALS.values() for n in ids} == MEASURES.keys()


STANDARD_LINKS = (
    ("policy-source-and-clause-map", "Source map"),
    ("open-decisions-and-counsel-review", "Open decisions"),
    ("fiscal-and-implementation-checks", "Fiscal checks"),
)
LIFECARE_LINKS = (
    ("open-questions-for-public-debate", "Open questions"),
    ("part-7--financial-governance", "Funding and Medicaid"),
    ("crosswalk-to-live-page-headings", "Source map"),
    ("drafting-notes", "Drafting notes"),
)


def update_directory():
    proposals = {}
    for slug in PROPOSALS:
        html = (ROOT / (slug + ".html")).read_text()
        title = re.search(r'<title>([^<]+) \| Montana 2028</title>', html)[1]
        proposals[slug] = f'<a href="../{slug}.html">{title}</a>'
    rows = []
    for number, title in MEASURES.items():
        draft, = OUT.glob(f"{number:02d}-*.html")
        html = draft.read_text()
        kind = re.search(r'<p class="status">([^<]+) · Working draft · Not filed</p>', html)[1]
        related = ' · '.join(proposals[p] for p, ids in PROPOSALS.items() if number in ids)
        sections = LIFECARE_LINKS if number == 34 else STANDARD_LINKS[1:]
        notes = ''.join(f'<a href="{draft.name}#{key}">{label}</a>' for key, label in sections[:2])
        rows.append(f'''    <li>
      <span class="number">{number:02d}</span>
      <div>
        <span class="kind">{kind}</span>
        <h2><a href="{draft.name}">{escape(title)}</a></h2>
        <p>Related to {related}</p>
      </div>
      <div class="notes">{notes}</div>
    </li>''')
    index = OUT / 'index.html'
    content, count = re.subn(r'(?<=<ol id="draft-list">).*?(?=  </ol>)',
                             lambda _: '\n' + '\n'.join(rows) + '\n', index.read_text(), flags=re.S)
    assert count == 1
    index.write_text(content)


if sys.argv[1:] == ["--index-only"]:
    update_directory()
    sys.exit(0)

PACKET = Path(sys.argv[1])
files = {}
for number in MEASURES:
    file, = PACKET.glob(f"{number:02d}-*.md")
    assert re.fullmatch(r"[a-z0-9-]+", file.stem)
    files[number] = file


def render(source, number, sections):
    # Preserve blanks for unresolved terms, even when several share a paragraph.
    source = re.sub(r"_{2,}", lambda m: r"\_" * len(m[0]), source)
    html = subprocess.run(
        ["pandoc", "-f", "gfm+hard_line_breaks-raw_html-tex_math_dollars", "-t", "html5", "--wrap=none"],
        input=source, text=True, capture_output=True, check=True,
    ).stdout
    html = re.sub(r'<h1[^>]*>(.*?)</h1>', r'<p class="act-title">\1</p>', html, count=1)
    if number == 34:
        # Section 15(2) cites publication rules but also invokes independent verification.
        html = html.replace('requirements of Section 13 regarding advance publication',
                            'requirements of Sections 13 and 14 regarding advance publication')
        html, count = re.subn(r'<p><strong>Section (\d+)\.', r'<p id="section-\1"><strong>Section \1.', html)
        assert count == 22, count
        html = html.replace('<p>(e) Provide a way for members to be paid directly',
                            '<p id="section-7-2-e">(e) Provide a way for members to be paid directly')
        assert html.count('id="section-7-2-e"') == 1
        # Turn the proposal anchors in the source map into usable links.
        html = re.sub(r'<code>(#[a-z-]+)</code>',
                      r'<a href="https://montana2028.com/lifecare.html\1"><code>\1</code></a>', html)
    for target, _ in sections:
        assert html.count(f'id="{target}"') == 1, target
    for link in re.findall(r'href="([^"]+)"', html):
        if not link.startswith("https://"):
            assert link in {p.name for p in files.values()}, link
            html = html.replace(f'href="{link}"', f'href="{Path(link).stem}.html"')
    return html.strip()


# Share the site's navigation, comment setup, and footer. Resolve assets one level up.
template = (ROOT / "gig-economy.html").read_text()
header = template.split('<article id="policy"')[0]
footer = template[template.index('</main>'):]
# Draft footers point back to the proposals, where the full plan is available.
footer = re.sub(r' · <a href="montana2028[.]md".*?</a> · <a href="ai/">.*?</a>', '', footer)
def nested(html):
    return re.sub(r'((?:src|href)=")(?!#|https?://|/)', r'\1../', html)


def bill(number, source):
    name = MEASURES[number]
    kind = "Bill"
    if number in (6, 23, 28, 29):
        kind = "Constitutional referral"
    if number in (24, 26):
        kind = "Joint resolution"
    url = "https://montana2028.com/bills/" + source.stem + ".html"
    title = name + " · Working draft | Montana 2028"
    description = f"{kind} for review. Read the draft text, open decisions and fiscal checks for {name}."
    head = nested(header).replace("Gig Economy | Montana 2028", title)
    head = head.replace("https://montana2028.com/gig-economy.html", url)
    head = re.sub(r'((?:name="description"|property="og:description") content=")[^"]+', r'\g<1>'+description, head)
    head = head.replace('</head>', '<link rel="stylesheet" href="bills.css?v=1">\n</head>')
    parents = [p for p, ids in PROPOSALS.items() if number in ids]
    primary = next((p for p in parents if PROPOSALS[p][0] == number), parents[0])
    back = f'<a class="back-link" href="../{primary}.html">Back to the proposal</a>'
    key = f'montana2028_draft_{number:02d}'
    attrs = f'data-doc="{key}" data-title="the {escape(name)} draft"'
    sections = LIFECARE_LINKS if number == 34 else STANDARD_LINKS
    jump = ' · '.join(f'<a href="#{target}">{label}</a>' for target, label in sections)
    context = "Any measure number here is a reading reference. Brackets mark choices that may change before filing."
    if number == 34:
        context = ("This draft authorizes planning. Enrollment, research requirements and funding would "
                   "need another vote in the Legislature. Existing Medicaid coverage stays in place.")
    body = render(source.read_text(encoding="utf-8-sig"), number, sections)
    return head + f"""<article id="policy" {attrs}>
{back}
<h1>{escape(name)}</h1>
<p class="status">{kind} · Working draft · Not filed</p>
<p class="context">{context}</p>
<div class="bt-guide"><span>Highlight a passage to comment.</span> <a href="https://blabbertree.com/">powered by <strong>blabbertree</strong></a></div>
<p class="jump">{jump}</p>
<div class="measure-text">
{body}
</div>
{back}
</article>
<section id="policy-comments" {attrs}></section>
""" + nested(footer)


def links(ids):
    def link(i, label):
        return f'<a href="bills/{files[i].stem}.html">{escape(label)}</a>'
    primary, *related = ids
    lines = ['<aside class="bill-links" aria-label="Draft legislation">',
             '  <p>' + link(primary, 'Read the draft bill and notes') + '</p>']
    if related:
        label = 'Related draft' if len(related) == 1 else 'Related drafts'
        lines.append(f'  <details><summary>{label} ({len(related)})</summary><ul>')
        for i in related:
            lines.append('    <li>' + link(i, MEASURES[i]) + '</li>')
        lines.append('  </ul></details>')
    return '\n'.join(lines + ['</aside>', ''])


OUT.mkdir(exist_ok=True)
for number, src in files.items():
    (OUT / (src.stem + '.html')).write_text(bill(number, src))
for slug, ids in PROPOSALS.items():
    page = ROOT / (slug + ".html")
    html = re.sub(r'<aside class="bill-links".*?</aside>\n', '', page.read_text(), flags=re.S)
    marker = '<section id="policy-comments"'
    assert html.count(marker) == 1, slug
    page.write_text(html.replace(marker, links(ids) + marker))
update_directory()
print(f"Rendered {len(files)} measures across {len(PROPOSALS)} proposals.")
