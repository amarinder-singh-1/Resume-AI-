"""Reproducible retrieval demo on synthetic examples. Run with python evaluate.py."""

from sklearn.feature_extraction.text import TfidfVectorizer
import numpy as np

from semantic import embed

# Each row pairs one requirement with one intended resume line.
# Every line also acts as a distractor for the other requirements.
EXAMPLES = [
    ("Forecast product demand.", "Predicted next month's sales from past orders."),
    (
        "Design dashboards for management.",
        "Created interactive charts for executives in Power BI.",
    ),
    ("Improve application performance.", "Reduced page load time by caching images."),
    (
        "Build automated tests for a web shop.",
        "Used Selenium to check checkout and cart flows.",
    ),
    (
        "Set up a data pipeline.",
        "Scheduled daily ETL jobs to move CSV files into a warehouse.",
    ),
    (
        "Classify customer sentiment.",
        "Trained a model to label product reviews as positive or negative.",
    ),
    ("Develop a mobile application.", "Built a Kotlin app for Android phones."),
    ("Collaborate on shared code.", "Reviewed teammates' pull requests using GitHub."),
    ("Write SQL queries.", "Joined order and customer tables with SQL."),
    ("Package services in Docker.", "Used Docker to run a Python API in a container."),
    (
        "Analyze images for defects.",
        "Detected cracks in photos of circuit boards with OpenCV.",
    ),
    (
        "Document an API.",
        "Wrote a developer guide with endpoint examples and sample requests.",
    ),
]


def evaluate():
    jobs, cv = zip(*EXAMPLES)
    texts = list(jobs + cv)
    n = len(jobs)
    tfidf = TfidfVectorizer(stop_words="english", ngram_range=(1, 2)).fit_transform(
        texts
    )
    dense = embed(texts)
    scores = {
        "TF-IDF": (tfidf[:n] @ tfidf[n:].T).toarray(),
        "MiniLM": dense[:n] @ dense[n:].T,
    }
    print(f"Each of the {n} queries searches the same {n} fictional resume lines.")
    print(
        "A tie for first place counts as a miss. Examples are listed in evaluate.py.\n"
    )
    for name, rows in scores.items():
        correct = 0
        errors = []
        for i, row in enumerate(rows):
            winners = np.flatnonzero(np.isclose(row, row.max()))
            if len(winners) == 1 and winners[0] == i:
                correct += 1
            else:
                result = "Tie" if len(winners) > 1 else cv[winners[0]]
                errors.append(f"  {jobs[i]}  ->  {result}")
        print(f"{name}   {correct}/{n} correct")
        for error in errors:
            print(error)
    print(
        "\nThese examples illustrate retrieval behavior. They cannot measure hiring outcomes."
    )


if __name__ == "__main__":
    evaluate()
