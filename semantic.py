"""Small, CPU-only Sentence Transformer. Inputs and embeddings stay in memory."""

import re
from functools import lru_cache
from pathlib import Path

import numpy as np
from sklearn.feature_extraction.text import ENGLISH_STOP_WORDS
from matching import PATTERNS

MODEL_DIR = Path(__file__).resolve().parent / "models"
MAX_JOB, MAX_RESUME = 32, 64
MAX_TOKENS = 128
GENERIC = re.compile(
    r"^(?:projects?|experience|work experience|employment|education|contact|profile|"
    r"(?:technical )?skills|summary|qualifications|requirements|responsibilities|"
    r"job description|about us|benefits|what you.ll do|preferred qualifications)\s*:?$",
    re.I,
)


@lru_cache(maxsize=1)
def encoder():
    """Cache model objects only. Do not cache a person's text or embeddings."""
    import onnxruntime as ort
    from tokenizers import Tokenizer

    tokenizer = Tokenizer.from_file(str(MODEL_DIR / "tokenizer.json"))
    tokenizer.enable_truncation(max_length=MAX_TOKENS)
    tokenizer.no_padding()
    options = ort.SessionOptions()
    options.intra_op_num_threads = 2
    options.inter_op_num_threads = 1
    model = ort.InferenceSession(
        str(MODEL_DIR / "model.onnx"),
        sess_options=options,
        providers=["CPUExecutionProvider"],
    )
    return tokenizer, model


def embed(texts):
    """Pool each unpadded sequence and normalize it so a dot product gives cosine similarity."""
    tokenizer, model = encoder()
    vectors = []
    for text in texts:
        tokens = tokenizer.encode(text)
        ids = np.array([tokens.ids], dtype=np.int64)
        outputs = model.run(
            ["last_hidden_state"],
            {
                "input_ids": ids,
                "attention_mask": np.ones_like(ids),
                "token_type_ids": np.zeros_like(ids),
            },
        )
        mean = outputs[0][0].mean(axis=0)
        vectors.append(mean / max(np.linalg.norm(mean), 1e-9))
    return np.stack(vectors)


def passages(text, limit, *, job=False):
    """Pick distinct content lines, skipping section labels and obvious contact info."""
    chunks = []
    seen = set()
    for raw in re.split(r"[\r\n•▪◦]+|(?<=[.!?])\s+", text):
        line = re.sub(r"\s+", " ", raw).strip(" \t-*–—")
        if not line or GENERIC.fullmatch(line):
            continue
        line = re.sub(r"https?://\S+|\S+@\S+|(?:\+?\d[ ()-]*){9,}", "", line).strip()
        if not line or not any(
            w.lower() not in ENGLISH_STOP_WORDS for w in re.findall(r"[a-zA-Z]+", line)
        ):
            continue
        words = line.split()
        for n in range(0, len(words), 52):
            part = " ".join(words[n : n + 52])
            if part.lower() in seen:
                continue
            seen.add(part.lower())
            chunks.append(part)
    # A title like "Data Science Intern" can inflate the average for a student
    # with a similar headline. Retain it when that's all the user pasted.
    if (
        job
        and len(chunks) > 1
        and len(chunks[0].split()) <= 6
        and re.search(
            r"\b(?:intern|internship|developer|scientist|engineer|analyst|manager|assistant|"
            r"designer|coordinator|specialist|consultant|architect|programmer)\s*$",
            chunks[0],
            re.I,
        )
    ):
        chunks.pop(0)
    if any(len(s.split()) >= 4 for s in chunks):
        # Keep short action statements and skill requirements. Drop short headers.

        chunks = [
            s
            for s in chunks
            if len(s.split()) >= 3 or any(p.search(s) for p in PATTERNS.values())
        ]
        # Do not use a student headline in place of a description of their work.
        if not job:
            content = [
                s
                for s in chunks
                if len(s.split()) > 5
                or not re.fullmatch(
                    r"[\w &+./-]+ (?:student|undergraduate|graduate)", s, re.I
                )
            ]
            chunks = content or chunks
    return chunks[:limit], len(chunks) > limit


def semantic_match(resume, role):
    lines, clipped_cv = passages(resume, MAX_RESUME)
    requirements, clipped_job = passages(role, MAX_JOB, job=True)
    data = {
        "score": None,
        "pairs": [],
        "limited": clipped_cv or clipped_job,
        "model": "all-MiniLM-L6-v2",
        "available": True,
        "lines": len(lines),
    }
    if not lines or not requirements:
        return data
    try:
        vectors = embed(requirements + lines)
    except Exception:
        # The analyzer remains usable if an optional native library or model was removed.
        data["available"] = False
        return data
    split = len(requirements)
    similarity = np.clip(vectors[:split] @ vectors[split:].T, 0, 1)
    for requirement, row in zip(requirements, similarity):
        best = int(row.argmax())
        data["pairs"].append(
            {
                "job": requirement,
                "evidence": lines[best],
                "score": round(100 * float(row[best])),
                "shared": [
                    name
                    for name, pattern in PATTERNS.items()
                    if pattern.search(requirement) and pattern.search(lines[best])
                ],
            }
        )
    data["score"] = round(100 * float(similarity.max(axis=1).mean()))
    return data
