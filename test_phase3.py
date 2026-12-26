"""Functional tests for real offline inference, edit safety and personalized plans."""

import unittest
from io import BytesIO
from unittest.mock import patch
from fastapi.testclient import TestClient
from pypdf import PdfReader
from app import app, sample
from careers import PROJECTS, recommend
from matching import compare, SKILLS
from semantic import semantic_match, passages, embed
from writing import issues, review, rewrite, facts

client = TestClient(app)


class SemanticTests(unittest.TestCase):
    def test_real_encoder_shape(self):
        encoded = embed(["Track orders", "Write SQL queries"])
        self.assertEqual(encoded.shape, (2, 384))
        self.assertAlmostEqual(float(encoded[0] @ encoded[0]), 1, places=5)

    def test_similar_meaning_outranks_distractor(self):
        a = "Trained a random forest to predict future sales."
        b = "Painted a mural in the city square."
        result = semantic_match(
            b + "\n" + a, "Build machine learning models for forecasting."
        )
        self.assertEqual(result["pairs"][0]["evidence"], a)

    def test_identical_and_unavailable(self):
        line = "Analyze customer data using Python."
        self.assertEqual(semantic_match(line, line)["score"], 100)
        self.assertIsNone(semantic_match("the and", line)["score"])

    def test_limit_and_contact_handling(self):
        lines, hit = passages(
            "Private@example.com\n"
            + "\n".join(f"Used Python on dataset {i}." for i in range(70)),
            64,
        )
        self.assertTrue(hit)
        self.assertEqual(len(lines), 64)
        self.assertNotIn("Private", str(lines))

    def test_missing_model_does_not_make_up_a_score(self):
        with patch("semantic.encoder", side_effect=FileNotFoundError):
            got = client.post("/compare", json=sample()).json()
        self.assertEqual(got["score"], 80)
        self.assertFalse(got["semantic"]["available"])
        self.assertIsNone(got["semantic"]["score"])

    def test_role_pairs_and_mean(self):
        data = client.post("/compare", json=sample()).json()["semantic"]
        self.assertTrue(data["available"])
        self.assertEqual(len(data["pairs"]), 4)
        self.assertNotIn("Data Science Student", [p["evidence"] for p in data["pairs"]])
        self.assertIn("Machine Learning", data["pairs"][1]["shared"])
        self.assertEqual(data["pairs"][-1]["shared"], [])

    def test_short_title_still_compares(self):
        data = semantic_match("Data Science Student", "Data Science Intern")
        self.assertEqual(len(data["pairs"]), 1)
        self.assertEqual(data["pairs"][0]["job"], "Data Science Intern")

    def test_sample_average(self):
        data = client.post("/compare", json=sample()).json()["semantic"]
        self.assertLessEqual(
            abs(data["score"] - sum(p["score"] for p in data["pairs"]) / 4), 1
        )


class CoachTests(unittest.TestCase):
    def test_rewrite_never_imports_job_skills_or_numbers(self):
        sentence = "I was responsible for creating a website for 120 users using React."
        data = client.post(
            "/rewrite",
            json={"text": sentence, "role": "Require Java and Python for 500 users"},
        ).json()
        self.assertTrue(data["ranked"])
        self.assertTrue(data["choices"])
        for c in data["choices"]:
            self.assertEqual(facts(sentence), facts(c["text"]))
            self.assertNotIn("500", c["text"])

    def test_sample_bullet(self):
        original = review(sample()["resume"])["bullets"][0]["text"]
        result = rewrite(original, sample()["role"])
        self.assertTrue(result["ranked"])
        self.assertIn("12,000", result["choices"][0]["text"])

    def test_same_skills_and_punctuation(self):
        original = "Improved Python test coverage by 14%."
        for choice in rewrite(original, "Deploy Java code.")["choices"]:
            self.assertEqual(facts(original), facts(choice["text"]))

    def test_grammar_checks(self):
        found = issues(
            "i developd a a dashbord in python.\nBuilt a app.\nThe results was good."
        )
        kinds = {i["kind"] for i in found}
        self.assertTrue(
            {"Spelling", "Repeated word", "Article", "Agreement", "Capitalization"}
            <= kinds
        )
        self.assertIn("dashboard", {i["fix"] for i in found})
        self.assertTrue(any(i["line"] == 3 for i in found))

    def test_quality_checks(self):
        detail = review(sample()["resume"])
        self.assertEqual(len(detail["checks"]), 6)
        self.assertTrue(all(s["ok"] for s in detail["checks"]))
        self.assertFalse(
            any(s["ok"] for s in review("Just a short biography.")["checks"])
        )

    def test_limits(self):
        self.assertEqual(client.post("/rewrite", json={"text": "hi"}).status_code, 400)
        self.assertEqual(
            client.post(
                "/rewrite", json={"text": "three word test\nmore lines"}
            ).status_code,
            400,
        )
        self.assertEqual(
            client.post("/rewrite", json={"text": "x" * 451}).status_code, 422
        )

    def test_plans_cover_dictionary(self):
        self.assertEqual(set(SKILLS), set(PROJECTS))
        for name in ["SQL", "Docker", "React", "Java", "Excel"]:
            result = recommend("Figma", name, compare("Figma", name))
            self.assertEqual(result["plans"][0]["skill"], name)
            self.assertEqual(len(result["plans"][0]["steps"]), 7)

    def test_profile_uses_full_resume(self):
        cv = "HTML CSS React JavaScript TypeScript Git"
        result = recommend(cv, "SQL", compare(cv, "SQL"))
        self.assertEqual(result["roles"][0]["title"], "Frontend developer")
        self.assertFalse(result["roles"][0]["missing"])
        self.assertEqual(result["plans"][0]["skill"], "SQL")

    def test_no_fake_suggestions_for_unknown_skills(self):
        self.assertFalse(
            recommend("painting", "climbing", compare("painting", "climbing"))["roles"]
        )
        self.assertFalse(
            recommend("painting", "climbing", compare("painting", "climbing"))["plans"]
        )

    def test_pdf_includes_plan_without_resume_passages(self):
        data = client.post("/report", json=sample()).content
        pages = PdfReader(BytesIO(data)).pages
        text = " ".join(page.extract_text() for page in pages)
        self.assertIn("Semantic match", text)
        self.assertIn("Day 7", text)
        self.assertNotIn("Maya", text)
        self.assertNotIn("12,000", text)
