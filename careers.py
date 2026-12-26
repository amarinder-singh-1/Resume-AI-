"""Transparent role profiles and small projects. These are examples, not job listings."""

from matching import PATTERNS, GROUP_FOR

ROLES = {
    "Data analyst": "Excel|SQL|Python|Pandas|Power BI|Data Visualization",
    "Machine learning engineer": "Python|NumPy|Scikit-learn|Machine Learning|Git|Docker",
    "Data scientist": "Python|Pandas|Statistics|SQL|Machine Learning|Scikit-learn",
    "Data engineer": "SQL|Python|ETL|Spark|Airflow|Kafka",
    "NLP developer": "Python|NLP|PyTorch|LLM|RAG|Git",
    "Computer vision developer": "Python|Computer Vision|OpenCV|Deep Learning|PyTorch|NumPy",
    "Frontend developer": "HTML|CSS|JavaScript|React|TypeScript|Git",
    "Backend developer": "Python|SQL|FastAPI|REST API|PostgreSQL|Docker",
    "Java developer": "Java|Spring Boot|SQL|OOP|REST API|Git",
    "Full-stack developer": "JavaScript|React|Node.js|Express|MongoDB|Git",
    "Mobile developer": "Flutter|Kotlin|Swift|REST API|Git|Figma",
    "DevOps engineer": "Linux|Git|Docker|Kubernetes|CI/CD|AWS",
    "Test automation engineer": "Selenium|Python|Java|CI/CD|Jira|Git",
    "Business analyst": "Excel|SQL|Tableau|Power BI|Communication|Project Management",
    "Project coordinator": "Communication|Leadership|Project Management|Jira|Agile|Teamwork",
    "Financial analyst": "Excel|Accounting|Financial Modeling|Power BI|SQL|Communication",
    "Systems developer": "C++|Rust|Linux|Algorithms|Data Structures|Git",
}

# Each blueprint includes the artifact, a concept to practice, a build task and a verification task.
BLUEPRINTS = [
    (
        "Excel",
        "Campus sales workbook",
        "tables, SUMIFS and pivot tables",
        "Turn 30 fictional canteen orders into a workbook with daily revenue, best sellers and a filterable chart.",
        "Recalculate one day's total by hand. Add a new order, refresh the pivot and check the change.",
    ),
    (
        "Docker",
        "Portable analytics service",
        "Dockerfiles, images and port mapping",
        "Package a small CSV summary API in a container with a health endpoint and a sample request.",
        "Rebuild from a clean directory and verify that a sample file returns the same row count on both runs.",
    ),
    (
        "Git|GitHub",
        "Collaborative issue tracker",
        "branches, commits, merges and pull requests",
        "Build a small issue tracker and deliver its search and status filters on separate branches.",
        "Reproduce and resolve a merge conflict, then verify both filters against the same example.",
    ),
    (
        "SQL|SQLite|MySQL|PostgreSQL|DBMS",
        "Canteen order database",
        "keys, joins and GROUP BY",
        "Create orders, customers and products tables. Report daily revenue and customers with no orders.",
        "Check a customer with zero orders, duplicate products and an order containing two items.",
    ),
    (
        "Power BI|Tableau|Data Visualization|Matplotlib|Seaborn",
        "Energy use dashboard",
        "aggregation, filtering and chart selection",
        "Compare hourly energy readings for three campus buildings and flag the peak hour.",
        "Cross-check the peak and daily totals against the original table. Add a missing reading.",
    ),
    (
        "Python|NumPy|Pandas|Data Analysis|Statistics",
        "Delivery delay analyzer",
        "grouping, missing values and percentiles",
        "Calculate median delivery delay for each courier and highlight the largest outliers in a sample dataset.",
        "Check the median by hand for one group. Test empty records and on-time deliveries.",
    ),
    (
        "ETL|Spark|Hadoop|Airflow|Kafka|Snowflake",
        "Daily sales pipeline",
        "ingestion, transformation and repeatable loads",
        "Collect two days of orders, standardize their fields and produce a daily sales summary.",
        "Rerun the same input and verify the totals stay fixed. Quarantine a malformed record.",
    ),
    (
        "MongoDB|Redis",
        "Product lookup service",
        "document keys, lookups and updates",
        "Store a searchable sample inventory with stock counts and a product lookup endpoint.",
        "Check a missing ID, a stock change and two products with the same name.",
    ),
    (
        "React|Angular|Vue|HTML|CSS|JavaScript|TypeScript|Next.js|Bootstrap|Tailwind CSS|Figma",
        "Internship explorer",
        "responsive components, forms and accessibility",
        "Build an internship directory with text search, location filters and an empty state using mock data.",
        "Try a keyboard-only search and inspect the results at phone and desktop widths.",
    ),
    (
        "FastAPI|Django|Flask|Express|Node.js|GraphQL|REST API|Spring Boot",
        "Campus events API",
        "routes, validation and error responses",
        "Implement event search, registration and a capacity check for a fictional college festival.",
        "Test unknown events, duplicate signups and the last available seat.",
    ),
    (
        "Flutter|Kotlin|Swift",
        "Study timer",
        "screen state and local persistence",
        "Build a timer with pause, reset and a daily count of completed sessions.",
        "Close and reopen it, then check a paused session and a fresh day.",
    ),
    (
        "Machine Learning|AI|Scikit-learn|TensorFlow|PyTorch|Deep Learning|Keras",
        "Demand forecasting benchmark",
        "training splits, baselines and error metrics",
        "Predict next-day canteen demand from past orders and compare with a last-day baseline.",
        "Use a later date range for testing and report mean absolute error for both methods.",
    ),
    (
        "Computer Vision|OpenCV",
        "Shape counter",
        "image filtering and connected components",
        "Generate pictures with circles and rectangles, then count each shape and draw bounding boxes.",
        "Check exact counts against ten labeled images with different lighting and overlap.",
    ),
    (
        "NLP|LLM|RAG",
        "Course handbook search",
        "text chunking, retrieval and ranking",
        "Return the three most relevant handbook passages for a student question and show their section names.",
        "Write ten questions with expected sections and count how often the answer appears in the top three.",
    ),
    (
        "AWS|Azure|GCP|Kubernetes|Terraform|Jenkins|CI/CD|Linux|Bash",
        "Reproducible service deployment",
        "configuration, logs and health checks",
        "Create a local deployment or dry run for a small web service with repeatable tests and configuration.",
        "Demonstrate a failed check and recovery. Keep secrets out of the repository.",
    ),
    (
        "Selenium",
        "Signup regression suite",
        "selectors, waits and form assertions",
        "Create a local signup form and automate five valid and invalid submissions.",
        "Run the suite twice, then deliberately break one field and confirm that its test fails.",
    ),
    (
        "Communication|Leadership|Project Management|Jira|Scrum|Teamwork|Agile",
        "Student event sprint",
        "prioritization, milestones and handoffs",
        "Plan a sample workshop with a task board, a dependency map and a brief stakeholder update.",
        "Simulate a venue delay. Update the owners, dates and communication plan.",
    ),
    (
        "Marketing|Salesforce|Accounting|Financial Modeling",
        "Sales scenario report",
        "pipeline stages, cost assumptions and forecasts",
        "Use fictional orders to compare a base sales plan with a discount campaign.",
        "Reconcile revenue and cost totals. Change the discount and explain the effect on profit.",
    ),
    (
        "Java|C++|C#|Rust|Golang|Data Structures|Algorithms|OOP",
        "Library waitlist manager",
        "queues, maps and input validation",
        "Build a book reservation system with checkout, returns and a first-come waitlist.",
        "Test repeated requests, an empty queue and a return with multiple people waiting.",
    ),
]
PROJECTS = {name: spec for names, *spec in BLUEPRINTS for name in names.split("|")}


def plan(skill, reason):
    title, concepts, goal, test = PROJECTS[skill]
    return {
        "skill": skill,
        "reason": reason,
        "title": title,
        "goal": goal,
        "area": GROUP_FOR[skill],
        "steps": [
            f"Practice {concepts} with a short {skill} example.",
            "Write one example input and its expected result. List two edge cases.",
            goal,
            f"Extend the first version to handle both edge cases. Explain how you used {skill}.",
            test,
            "Add a reproducible example and record one measured outcome or specific limitation.",
            "Write a README with setup steps, a demo and the test results. Add the project to your CV only after you complete it.",
        ],
    }


def recommend(resume, role, results):
    known = {name for name, pattern in PATTERNS.items() if pattern.search(resume)}
    roles = []
    for title, profile in ROLES.items():
        skills = profile.split("|")
        found = [s for s in skills if s in known]
        if len(found) < 2:
            continue
        roles.append(
            {
                "title": title,
                "found": found,
                "missing": [s for s in skills if s not in known],
            }
        )
    roles.sort(
        key=lambda x: (
            -len(x["found"]),
            -len(set(x["found"]) & set(results["found"])),
            x["title"],
        )
    )
    targets = sorted(
        results["gaps"], key=lambda name: PATTERNS[name].search(role).start()
    )
    plans = [plan(s, "Job skill to explore") for s in targets[:3]]
    # When the role has no more gaps, suggest one adjacent skill and/or a deeper practice project.
    if roles and len(plans) < 3:
        for name in roles[0]["missing"]:
            if len(plans) == 3:
                break
            if name not in targets:
                plans.append(plan(name, "Practice for " + roles[0]["title"].lower()))
                break
    if len(plans) < 3:
        for skill in results["found"] or sorted(known):
            if not any(p["title"] == PROJECTS[skill][0] for p in plans):
                plans.append(plan(skill, "Strengthen an existing skill"))
                break
    return {"roles": roles[:3], "plans": plans, "profileCount": len(ROLES)}
