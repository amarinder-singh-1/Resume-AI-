"""Transparent, local resume comparison."""

import re
from sklearn.feature_extraction.text import TfidfVectorizer

SKILLS = """Python|Java|JavaScript|TypeScript|C++|C#|HTML|CSS|React|Angular|Vue|Node.js|Next.js|Express|Spring Boot|Django|Flask|FastAPI|REST API|GraphQL|SQL|MySQL|PostgreSQL|MongoDB|SQLite|Redis|Pandas|NumPy|Matplotlib|Seaborn|Power BI|Tableau|Excel|Scikit-learn|TensorFlow|PyTorch|Keras|Machine Learning|Deep Learning|Computer Vision|NLP|AI|LLM|RAG|OpenCV|Statistics|Data Analysis|Data Visualization|Spark|Hadoop|ETL|Airflow|Kafka|Snowflake|Git|GitHub|Linux|Docker|Kubernetes|AWS|Azure|GCP|CI/CD|Jenkins|Terraform|Bash|Rust|Golang|Kotlin|Swift|Flutter|Figma|Tailwind CSS|Bootstrap|Selenium|Jira|Agile|Scrum|Communication|Leadership|Teamwork|Project Management|Salesforce|Marketing|Accounting|Financial Modeling|Data Structures|Algorithms|OOP|DBMS""".split(
    "|"
)
ALIASES = {
    "React": ["react.js", "reactjs"],
    "JavaScript": ["js"],
    "Node.js": ["nodejs"],
    "Vue": ["vue.js"],
    "Next.js": ["nextjs"],
    "Express": ["express.js"],
    "Scikit-learn": ["sklearn", "scikit learn"],
    "PostgreSQL": ["postgres"],
    "Machine Learning": ["ml"],
    "AI": ["artificial intelligence"],
    "NLP": ["natural language processing"],
    "Power BI": ["powerbi"],
    "LLM": ["llms", "large language models"],
    "REST API": ["rest apis", "restful api", "restful apis"],
    "AWS": ["amazon web services"],
    "GCP": ["google cloud"],
    "Spark": ["pyspark"],
    "Kubernetes": ["k8s"],
    "Tailwind CSS": ["tailwind"],
    "C#": ["c sharp"],
}


GROUPS = {
    "Programming": "Python|Java|JavaScript|TypeScript|C++|C#|Rust|Golang|Kotlin|Swift|Bash|Data Structures|Algorithms|OOP",
    "Web & mobile": "HTML|CSS|React|Angular|Vue|Node.js|Next.js|Express|Spring Boot|Django|Flask|FastAPI|REST API|GraphQL|Flutter|Tailwind CSS|Bootstrap",
    "Data & analytics": "SQL|MySQL|PostgreSQL|MongoDB|SQLite|Redis|Pandas|NumPy|Matplotlib|Seaborn|Power BI|Tableau|Excel|Statistics|Data Analysis|Data Visualization|Spark|Hadoop|ETL|Airflow|Kafka|Snowflake|DBMS",
    "AI & ML": "Scikit-learn|TensorFlow|PyTorch|Keras|Machine Learning|Deep Learning|Computer Vision|NLP|AI|LLM|RAG|OpenCV",
    "Tools & cloud": "Git|GitHub|Linux|Docker|Kubernetes|AWS|Azure|GCP|CI/CD|Jenkins|Terraform|Selenium|Jira|Figma",
    "Business & people": "Agile|Scrum|Communication|Leadership|Teamwork|Project Management|Salesforce|Marketing|Accounting|Financial Modeling",
}
GROUP_FOR = {
    skill: group for group, names in GROUPS.items() for skill in names.split("|")
}


def skill_pattern(skill):
    # Prefer the complete alias in snippets, e.g. React.js before React.
    terms = sorted([skill] + ALIASES.get(skill, []), key=len, reverse=True)
    alternatives = "|".join(re.escape(t).replace(r"\ ", r"\s+") for t in terms)
    return re.compile(r"(?<![\w+#.])(?:" + alternatives + r")(?![\w+#])", re.I)


PATTERNS = {skill: skill_pattern(skill) for skill in SKILLS}


def evidence(text, skill):
    """Return the first mention with a little surrounding text, for safe inline highlighting."""
    match = PATTERNS[skill].search(text)
    if not match:
        return None
    start, end = match.span()
    left = text[text.rfind("\n", 0, start) + 1 : start]
    right = text[end:].split("\n", 1)[0]
    return {
        "before": ("…" if len(left) > 68 else "") + left[-68:].lstrip(),
        "term": " ".join(match.group().split()),
        "after": right[:85].rstrip() + ("…" if len(right) > 85 else ""),
    }


def compare(resume, role):
    details = {}
    found, gaps = [], []
    for skill in SKILLS:
        job_excerpt = evidence(role, skill)
        if job_excerpt is None:
            continue
        cv_excerpt = evidence(resume, skill)
        details[skill] = dict(
            group=GROUP_FOR[skill], role=job_excerpt, resume=cv_excerpt
        )
        if cv_excerpt:
            found.append(skill)
        else:
            gaps.append(skill)

    # Each row is L2-normalized, so the dot product is cosine similarity.
    vectorizer = TfidfVectorizer(stop_words="english", ngram_range=(1, 2))
    similarity = None
    if all(vectorizer.build_analyzer()(t) for t in [resume, role]):
        matrix = vectorizer.fit_transform([resume, role])
        similarity = round(100 * (matrix[0] @ matrix[1].T).toarray()[0, 0])
    tips = []
    if gaps:
        tips.append(
            "If you have used "
            + " or ".join(gaps[:2])
            + ", describe a specific task you completed with it. Leave out skills you haven’t used."
        )
    if not details:
        tips.append(
            "No listed skills detected. Include the responsibilities and tools from the original job posting."
        )
    if not re.search(r"(?im)^\s*(?:[\w ]*experience|[\w ]*projects?)\s*:?\s*$", resume):
        tips.append(
            "Add a Projects or Experience heading so a reader can find your practical work."
        )
    if not re.search(
        r"\d+(?:[.,]\d+)*\s*(?:%|hours?\b|users?\b|rows?\b|records?\b|seconds?\b)",
        resume,
        re.I,
    ):
        tips.append(
            "Show the impact of one project with a verified figure, such as records processed or hours saved."
        )
    if not re.search(r"\S+@\S+\.\S+", resume):
        tips.append(
            "Check that your contact section includes a professional email address."
        )
    if found:
        tips.append(
            "Move your strongest example using "
            + " and ".join(found[:2])
            + " near the top. Explain what you built and how you checked the result."
        )
    return dict(
        details=details,
        found=found,
        gaps=gaps,
        tips=tips,
        similarity=similarity,
        score=round(100 * len(found) / len(details)) if details else None,
    )
