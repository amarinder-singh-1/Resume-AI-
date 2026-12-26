"""Create a summary PDF in memory. Never print the source excerpts."""

from io import BytesIO

from reportlab.lib.utils import simpleSplit
from reportlab.pdfgen.canvas import Canvas

INK = "#122a26"
GREEN = "#087b62"
MUTED = "#536961"
WASH = "#e9f6ee"
RULE = "#dce6e1"


def make_pdf(result):
    output = BytesIO()
    page = Canvas(output, pagesize=(595, 842))
    page.setTitle("ResumeIQ match report")

    def label(x, y, text, size=11, color=INK, bold=False):
        page.setFillColor(color)
        page.setFont("Helvetica-Bold" if bold else "Helvetica", size)
        page.drawString(x, y, text)

    def box(x, y, width, height, color, radius=0):
        page.setFillColor(color)
        page.roundRect(x, y, width, height, radius, fill=1, stroke=0)

    def heading():
        box(0, 764, 595, 78, "#0d4137")
        label(40, 794, "Resume", 24, "#ffffff", True)
        label(132, 794, "IQ", 24, "#85efc3", True)
        label(451, 795, "MATCH REPORT", 12, "#ffffff", True)
        box(40, 55, 515, 1, RULE)
        label(
            40,
            34,
            "Scores describe text matches. They do not predict hiring decisions.",
            10,
            MUTED,
        )
        label(535, 34, str(page.getPageNumber()), 10, MUTED)

    def room(y, needed):
        if y - needed >= 60:
            return y
        page.showPage()
        heading()
        return 724

    heading()
    matched = len(result["found"])
    total = matched + len(result["gaps"])
    coverage = (
        f"{matched} of {total} recognized skills" if total else "No recognized skills"
    )
    for x, title, key, note in [
        (40, "Skill coverage", "score", coverage),
        (305, "Wording similarity", "similarity", "TF-IDF and cosine similarity"),
    ]:
        box(x, 622, 250, 117, WASH, 12)
        label(x + 18, 711, title, 13, GREEN, True)
        value = result[key]
        label(x + 18, 665, "N/A" if value is None else str(value) + "%", 33, bold=True)
        label(x + 18, 640, note, 10, MUTED)

    y = 590
    groups = {}
    for item in result["details"].values():
        counts = groups.setdefault(item["group"], [0, 0])
        counts[0] += int(item["resume"] is not None)
        counts[1] += 1
    if groups:
        label(40, y, "Skills by area", 15, bold=True)
        y -= 25
        for group, (count, size) in groups.items():
            label(40, y, group, 11, MUTED)
            box(192, y + 1, 297, 7, RULE, 3)
            if count:
                box(192, y + 1, 297 * count / size, 7, GREEN, 3)
            label(509, y, f"{count} / {size}", 11, bold=True)
            y -= 21
        y -= 11

    for title, key in [
        ("Matched skills", "found"),
        ("Missing skills", "gaps"),
        ("Suggested edits", "tips"),
    ]:
        items = (
            result[key]
            if key == "tips"
            else [", ".join(result[key]) or "None detected"]
        )
        y = room(y, 74)
        label(40, y, title, 15, bold=True)
        y -= 22
        for item in items:
            indent = 19 if key == "tips" else 0
            lines = simpleSplit(item, "Helvetica", 11, 515 - indent)
            y = room(y, len(lines) * 16)
            if indent:
                page.setStrokeColor(GREEN)
                page.roundRect(40, y - 1, 10, 10, 2, stroke=1, fill=0)
            for line in lines:
                label(40 + indent, y, line, 11, MUTED)
                y -= 16
            y -= 9
        y -= 12
    if "semantic" in result:
        page.showPage()
        heading()
        semantic = result["semantic"]
        checks = result["writing"]["checks"]
        roles = result["career"]["roles"]
        plans = result["career"]["plans"]

        def paragraph(y, text, width=510, x=40):
            for line in simpleSplit(text, "Helvetica", 11, width):
                label(x, y, line, 11, MUTED)
                y -= 16
            return y

        label(40, 722, "Analysis and practice plan", 20, bold=True)
        box(40, 613, 250, 85, WASH, 10)
        box(305, 613, 250, 85, WASH, 10)
        label(56, 672, "Semantic match", 12, GREEN, True)
        label(
            56,
            634,
            "N/A" if semantic["score"] is None else str(semantic["score"]) + "%",
            26,
            bold=True,
        )
        label(322, 672, "Resume checks passed", 12, GREEN, True)
        label(
            322,
            634,
            str(sum(c["ok"] for c in checks)) + " / " + str(len(checks)),
            26,
            bold=True,
        )
        summary = (
            (
                f"MiniLM compared {len(semantic['pairs'])} job passages with {semantic['lines']} resume passages. "
                "The score averages the closest match for each job passage."
            )
            if semantic["pairs"]
            else "No semantic score available. Check the input length and local model files."
        )
        y = paragraph(590, summary)
        missing = [c["label"].lower() for c in checks if not c["ok"]]
        y = paragraph(
            y - 7,
            (
                "Review " + ", ".join(missing) + ". "
                if missing
                else "All basic structure and evidence checks passed. "
            )
            + f"Writing flags for review in the app — {len(result['writing']['issues'])}.",
        )
        label(40, y - 18, "Roles to explore", 15, bold=True)
        y -= 42
        if not roles:
            y = paragraph(y, "No role profile shared two or more recognized skills.")
        for job in roles:
            label(40, y, job["title"], 11, bold=True)
            y = paragraph(y, ", ".join(job["found"]), 300, 239) - 4
        if plans:
            plan = plans[0]
            y -= 14
            label(40, y, "7-day practice plan", 15, bold=True)
            label(
                40, y - 22, plan["skill"] + "   /   " + plan["title"], 12, GREEN, True
            )
            y -= 47
            for day, item in enumerate(plan["steps"], 1):
                y = room(y, 42)
                label(40, y, f"Day {day}", 11, GREEN, True)
                y = paragraph(y, item, 447, 105) - 9
        else:
            paragraph(
                y - 12,
                "Add a few specific tools to your resume or job posting to unlock a practice plan.",
            )
    page.save()
    return output.getvalue()
