import unittest
from io import BytesIO
from fastapi.testclient import TestClient
from docx import Document
from app import app
from matching import compare

client = TestClient(app)


class Tests(unittest.TestCase):
    def test_sample(self):
        pair = client.get("/sample").json()
        report = client.post("/compare", json=pair).json()
        self.assertEqual(report["score"], 80)
        self.assertEqual(report["gaps"], ["Excel", "Docker"])

    def test_alias(self):
        self.assertEqual(
            compare("sklearn and ML", "Scikit-learn machine learning")["score"], 100
        )

    def test_duplicate(self):
        self.assertEqual(compare("Python Python", "Python Python SQL")["score"], 50)

    def test_boundary(self):
        self.assertEqual(compare("JavaScript MySQL GitHub", "Java SQL Git")["score"], 0)

    def test_symbols(self):
        self.assertEqual(compare("C++ C#", "C++ C# Java")["score"], 67)

    def test_unknown(self):
        self.assertIsNone(compare("Java", "the and")["score"])

    def test_similarity(self):
        self.assertEqual(compare("Data science", "Data science")["similarity"], 100)

    def test_empty(self):
        self.assertEqual(
            client.post("/compare", json={"resume": " ", "role": "SQL"}).status_code,
            400,
        )

    def test_docx(self):
        doc = Document()
        doc.add_table(1, 1).cell(0, 0).text = "Python"
        stream = BytesIO()
        doc.save(stream)
        self.assertEqual(
            client.post("/extract/docx", content=stream.getvalue()).json()["text"],
            "Python",
        )

    def test_txt(self):
        self.assertEqual(
            client.post("/extract/txt", content=b"Java").json()["text"], "Java"
        )

    def test_limit(self):
        self.assertEqual(
            client.post("/extract/txt", content=b"x" * 5000001).status_code, 413
        )

    def test_pdf(self):
        from pathlib import Path

        data = Path("examples/resume.pdf").read_bytes()
        self.assertIn(
            "Python", client.post("/extract/pdf", content=data).json()["text"]
        )

    def test_home(self):
        for path in ["/", "/style.css", "/app.js"]:
            self.assertEqual(client.get(path).status_code, 200)

    def test_report(self):
        from pypdf import PdfReader

        pair = client.get("/sample").json()
        data = client.post("/report", json=pair).content
        text = PdfReader(BytesIO(data)).pages[0].extract_text()
        self.assertIn("80%", text)
        self.assertIn("Excel, Docker", text)
        self.assertNotIn("maya@example.com", text)

    def test_groups_cover_each_skill_once(self):
        from matching import GROUPS, SKILLS

        grouped = [skill for group in GROUPS.values() for skill in group.split("|")]
        self.assertCountEqual(grouped, SKILLS)
        self.assertEqual(len(SKILLS), len(set(SKILLS)))

    def test_evidence_preserves_alias(self):
        data = compare("Built a web app with React.js.", "We want React and SQL.")
        self.assertEqual(data["details"]["React"]["resume"]["term"], "React.js")
        self.assertEqual(data["details"]["React"]["group"], "Web & mobile")
        self.assertIsNone(data["details"]["SQL"]["resume"])
        self.assertEqual(data["details"]["SQL"]["role"]["term"], "SQL")

    def test_sample_evidence(self):
        data = client.post("/compare", json=client.get("/sample").json())
        self.assertEqual(data.headers["Cache-Control"], "no-store")
        self.assertEqual(len(data.json()["details"]), 10)
        self.assertEqual(data.json()["similarity"], 22)

    def test_fallback_port(self):
        from launch import local_socket

        with local_socket(0) as first:
            first.listen()
            with local_socket(first.getsockname()[1]) as second:
                self.assertNotEqual(first.getsockname(), second.getsockname())
                self.assertEqual(second.getsockname()[0], "127.0.0.1")

    def test_no_resume_text_in_report(self):
        from pypdf import PdfReader

        data = client.post(
            "/report", json={"resume": "PRIVATE_STRING Python", "role": "Python"}
        ).content
        self.assertNotIn(
            "PRIVATE_STRING", PdfReader(BytesIO(data)).pages[0].extract_text()
        )

    def test_report_with_full_dictionary(self):
        from matching import SKILLS
        from pypdf import PdfReader

        pair = {"resume": "Python", "role": ", ".join(SKILLS)}
        pdf = PdfReader(BytesIO(client.post("/report", json=pair).content))
        self.assertGreater(len(pdf.pages), 1)
        text = " ".join(page.extract_text() for page in pdf.pages)
        self.assertIn("DBMS", text)
        self.assertIn("Suggested edits", text)

    def test_js_suffix_does_not_count_twice(self):
        self.assertEqual(compare("React.js", "React and JavaScript")["score"], 50)
        self.assertEqual(compare("Node.js", "JS")["score"], 0)
        self.assertEqual(compare("JS", "JavaScript")["score"], 100)
