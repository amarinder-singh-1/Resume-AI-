"""English checks, bounded rewrite candidates, and ranking with MiniLM."""

import re
from functools import lru_cache

from spellchecker import SpellChecker

from matching import PATTERNS
from semantic import embed, passages

# Past tense, base form, continuous form. We only change known verbs.
VERBS = [line.split() for line in """
Built build building
Created create creating
Developed develop developing
Designed design designing
Implemented implement implementing
Maintained maintain maintaining
Managed manage managing
Trained train training
Analyzed analyze analyzing
Analysed analyse analysing
Automated automate automating
Tested test testing
Wrote write writing
Organized organize organizing
Integrated integrate integrating
Optimized optimize optimizing
Cleaned clean cleaning
Improved improve improving
Reduced reduce reducing
Increased increase increasing
Delivered deliver delivering
Led lead leading
Supported support supporting
Deployed deploy deploying
Tracked track tracking
Processed process processing
Used use using
Evaluated evaluate evaluating
Prepared prepare preparing
Collaborated collaborate collaborating
Updated update updating
Documented document documenting
Worked work working
""".strip().splitlines()]
BASE = {past.lower(): base for past, base, _ in VERBS}
PAST = {ing: past for past, _, ing in VERBS}
ACTION = re.compile(
    r"^(?:"
    + "|".join(BASE)
    + r"|launched|shipped|published|presented|validated|coordinated|achieved|assisted|contributed)\b",
    re.I,
)
BULLET = re.compile(r"^\s*(?:[•▪◦*\-–—]|\d+[.)])\s*")
COUNT = re.compile(
    r"\b\d+(?:[.,]\d+)*\s*(?:%|hours?\b|users?\b|orders?\b|records?\b|readings?\b|rows?\b|seconds?\b|requests?\b|customers?\b|students?\b|ms\b|files?\b|projects?\b|tests?\b|minutes?\b)",
    re.I,
)
NUMBERS = re.compile(r"\d+(?:[.,]\d+)*%?")
FIXES = {
    "devloped": "developed",
    "developd": "developed",
    "develped": "developed",
    "managment": "management",
    "recieved": "received",
    "dashbord": "dashboard",
    "databse": "database",
    "analysys": "analysis",
    "resposible": "responsible",
    "sucessfully": "successfully",
    "succesfully": "successfully",
    "implimented": "implemented",
    "deployeded": "deployed",
    "efficent": "efficient",
    "experiance": "experience",
    "improvment": "improvement",
    "acheived": "achieved",
    "soluton": "solution",
    "algoritm": "algorithm",
    "accomodate": "accommodate",
    "teh": "the",
    "knowlege": "knowledge",
    "enviroment": "environment",
    "comunication": "communication",
    "aplication": "application",
    "projet": "project",
    "appliation": "application",
}
TECH_NAMES = "Python SQL HTML CSS JavaScript NumPy React MySQL FastAPI Flask Django Git GitHub TensorFlow PostgreSQL PowerPoint Docker Pandas PyTorch Java Excel SQLite MongoDB".split()
TECH = {s.lower(): s for s in TECH_NAMES}
SAFE_WORDS = set(
    "datasets dataset backend frontend chatbot dashboard dashboards scalable optimisation analysing optimised realised visualisation modelling visualisations preprocessing preprocessed containerized workflows microservices webapp deployable fullstack internship deployments coursework visualization automated analytics lifecycle".split()
) | set(TECH)


@lru_cache(maxsize=1)
def spelling():
    return SpellChecker(language="en", distance=1)


def issues(text, max_notes=12):
    """Find reviewable issues. Dictionary guesses are hints, never automatic edits."""
    notes = []
    seen = set()
    checked = set()
    budget = 100
    patterns = [
        ("Repeated word", r"\b([A-Za-z]+)\s+\1\b", r"\1"),
        (
            "Article",
            r"\ba (?=(?:app|interface|engine|API|intern|online|algorithm|automated|event|interactive)\w*\b)",
            "an ",
        ),
        (
            "Article",
            r"\ban (?=(?:user|unique|web|project|database|team|model)\w*\b)",
            "a ",
        ),
        ("Agreement", r"\bI has\b", "I have"),
        ("Agreement", r"\bI were\b", "I was"),
        (
            "Agreement",
            r"\b(projects|applications|models|reports|tools|users|results) was\b",
            r"\1 were",
        ),
        (
            "Agreement",
            r"\b(projects|applications|models|reports|tools|users|results) is\b",
            r"\1 are",
        ),
        ("Grammar", r"\b(did not|didn't) (?:worked|built|created|made|used)\b", None),
    ]

    def add(kind, src, fix):
        if (kind, src.lower()) not in seen and len(notes) < max_notes:
            notes.append(dict(kind=kind, source=src, fix=fix, line=i + 1))
            seen.add((kind, src.lower()))

    for i, raw in enumerate(text.splitlines()):
        if len(notes) >= max_notes:
            break
        if re.search(r"@|https?://", raw):
            continue
        for kind, pattern, fix in patterns:
            for match in re.finditer(pattern, raw, re.I):
                if fix is None:
                    verb = match.group().split()[-1].lower()
                    suggestion = match.group(1) + " " + BASE.get(verb, "make")
                else:
                    suggestion = match.expand(fix)
                add(kind, match.group(), suggestion)
        for match in re.finditer(r"(?<![\w.\-])[A-Za-z]{3,20}\b(?![-.][a-z])", raw):
            word = match.group()
            lower = word.lower()
            if lower in FIXES:
                add("Spelling", word, FIXES[lower])
            elif (
                lower in TECH
                and word != TECH[lower]
                and lower not in {"excel", "flask", "react"}
            ):
                add("Capitalization", word, TECH[lower])
            elif (
                budget
                and len(word) >= 6
                and word.islower()
                and lower not in SAFE_WORDS
                and lower not in checked
            ):
                checked.add(lower)
                budget -= 1
                if word not in spelling():
                    suggestion = spelling().correction(word)
                    if suggestion and suggestion != word:
                        add("Check spelling", word, suggestion)
    return notes


def quality(text, lines):
    def section(names):
        return bool(re.search(r"(?im)^\s*(?:" + names + r")\s*:?\s*$", text))

    return [
        dict(
            label="Contact email",
            ok=bool(re.search(r"\S+@\S+\.\S+", text)),
            tip="Include an email address you check regularly.",
        ),
        dict(
            label="Skills section",
            ok=section(r"(?:technical |core )?skills|technologies"),
            tip="Group your strongest tools under a Skills heading.",
        ),
        dict(
            label="Projects or experience",
            ok=section(r"(?:[\w ]*experience|[\w ]*projects?)"),
            tip="Label your practical work with a Projects or Experience heading.",
        ),
        dict(
            label="Action verbs",
            ok=any(ACTION.match(s) for s in lines),
            tip="Start a bullet with an action you took, such as Built or Tested.",
        ),
        dict(
            label="Measurable evidence",
            ok=bool(COUNT.search(text)),
            tip="Add verified scope, results or a comparison to a baseline.",
        ),
        dict(
            label="Concise bullets",
            ok=bool(lines) and all(len(s.split()) <= 35 for s in lines),
            tip="Aim for one clear action and result in each bullet. Split lines longer than 35 words.",
        ),
    ]


def review(text):
    bullets = []
    for i, line in enumerate(text.split("\n")):
        body = BULLET.sub("", line).strip()
        if not body or "@" in body or len(body) > 450:
            continue
        if (
            BULLET.match(line)
            or ACTION.match(body)
            or re.match(
                r"^(?:I |responsible for |helped |assisted |created |worked )",
                body,
                re.I,
            )
        ):
            bullets.append(dict(index=i, text=body))
    return dict(
        checks=quality(text, [b["text"] for b in bullets]),
        issues=issues(text),
        bullets=bullets[:30],
    )


def replace_word(match):
    word = match.group()
    key = word.lower()
    if key in FIXES:
        return FIXES[key]
    if key in TECH and key not in {"excel", "react", "flask"}:
        return TECH[key]
    return word


def clean_line(original):
    line = re.sub(r"\s+", " ", original).strip()
    line = re.sub(r"\b[A-Za-z]+\b", replace_word, line)
    line = re.sub(r"\b([A-Za-z]+)\s+\1\b", r"\1", line, flags=re.I)
    line = re.sub(
        r"\ba (?=(app|interface|engine|API|intern|online|algorithm|automated|event|interactive)\w*\b)",
        "an ",
        line,
        flags=re.I,
    )
    line = re.sub(
        r"\ban (?=(user|unique|web|project|database|team|model)\w*\b)",
        "a ",
        line,
        flags=re.I,
    )
    line = re.sub(r"\bI has\b", "I have", line, flags=re.I)
    line = re.sub(r"\bI were\b", "I was", line, flags=re.I)
    line = re.sub(
        r"\b(projects|applications|models|reports|tools|users|results) (was|is)\b",
        lambda m: m[1] + (" were" if m[2].lower() == "was" else " are"),
        line,
        flags=re.I,
    )
    line = re.sub(r"\bin order to\b", "to", line, flags=re.I)
    line = re.sub(r"\bwith the help of\b", "using", line, flags=re.I)
    line = re.sub(
        r"^(?:I (?:was |am )?)?responsible for (\w+)\b",
        lambda m: PAST.get(m[1].lower(), m[0]),
        line,
        flags=re.I,
    )
    line = re.sub(
        r"^(?:I (?:have )?)?(?:successfully |personally )?(?="
        + "|".join(r"\b" + v + r"\b" for v in BASE)
        + ")",
        "",
        line,
        flags=re.I,
    )
    line = re.sub(
        r"^worked on (developing|creating|building|testing|designing)\b",
        lambda m: "Helped " + BASE[PAST[m[1].lower()].lower()],
        line,
        flags=re.I,
    )
    line = re.sub(r"^helped (?:to )?", "Helped ", line, flags=re.I)
    if line:
        line = line[0].upper() + line[1:]
        if line[-1] not in ".!?":
            line += "."
    return line


def facts(text):
    skills = {s for s, p in PATTERNS.items() if p.search(text)}
    return (NUMBERS.findall(text), skills)


def options(original):
    """Generate conservative edits without adding tools or quantitative claims."""
    line = clean_line(original)
    candidates = [(line, "Use direct wording and consistent punctuation.")]
    match = re.match(r"^(\w+) (.+?) (?:using|with) (.{2,75})\.$", line)
    if match and match[1].lower() in BASE and match[1].lower() != "used":
        verb, obj, tools = match.groups()
        if any(p.search(tools) for p in PATTERNS.values()) and not re.search(
            r"\b(to|for|in|on|that)\b", tools
        ):
            candidates.append(
                (
                    f"Used {tools} to {BASE[verb.lower()]} {obj}.",
                    "Lead with the tools used for this task.",
                )
            )
            candidates.append(
                (
                    f"{verb} {obj} using {tools}.",
                    "Connect the action directly to the tools.",
                )
            )
    synonyms = {
        "built": "Created",
        "created": "Built",
        "developed": "Created",
        "wrote": "Authored",
        "reduced": "Cut",
        "improved": "Enhanced",
        "increased": "Raised",
        "tested": "Tested",
        "collaborated with": "Worked with",
        "worked with": "Collaborated with",
        "assisted in": "Helped with",
        "designed": "Designed",
        "organized": "Organized",
    }
    for key, verb in synonyms.items():
        if line.lower().startswith(key + " "):
            candidates.append(
                (verb + line[len(key) :], "Try an alternative action verb.")
            )
    if line.startswith("Worked on "):
        candidates.append(
            (
                "Contributed to " + line[10:],
                "Describe your contribution without overstating ownership.",
            )
        )
    protected = facts(original)
    unique = {}
    for candidate, why in candidates:
        if (
            candidate
            and len(candidate) <= 450
            and candidate != original
            and facts(candidate) == protected
            and candidate not in unique
        ):
            unique[candidate] = why
    return unique


def rewrite(text, role):
    original = BULLET.sub("", text).strip()
    matches = options(original)
    result = {
        "original": original,
        "choices": [],
        "ranked": False,
        "notes": issues(original, 5),
    }
    if not matches or len(original.split()) < 3 or not re.search(r"[A-Za-z]", original):
        return result
    choices = list(matches)
    requirements, _ = passages(role, 12, job=True)
    try:
        vectors = embed([original] + choices + requirements)
        candidate_vectors = vectors[1 : 1 + len(choices)]
        preservation = candidate_vectors @ vectors[0]
        fit = (
            (candidate_vectors @ vectors[1 + len(choices) :].T).max(axis=1)
            if requirements
            else preservation
        )
        scores = 0.75 * preservation + 0.25 * fit
        choices = [
            choices[i] for i in scores.argsort()[::-1] if preservation[i] >= 0.68
        ]
        result["ranked"] = True
    except Exception:
        # Never present a rules-only suggestion as model-ranked.
        pass
    result["choices"] = [dict(text=c, why=matches[c]) for c in choices[:3]]
    return result
