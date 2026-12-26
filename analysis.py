"""One path for guest comparisons, exports and saved snapshots."""

from fastapi import HTTPException
from pydantic import BaseModel, Field
from semantic import semantic_match
from writing import review
from careers import recommend
from matching import compare


class Pair(BaseModel):
    resume: str = Field(max_length=40000)
    role: str = Field(max_length=40000)


def analyze(pair: Pair):
    if not all(t.strip() for t in (pair.resume, pair.role)):
        raise HTTPException(400, "Please fill in both fields.")
    result = compare(pair.resume, pair.role)
    result["semantic"] = semantic_match(pair.resume, pair.role)
    result["writing"] = review(pair.resume)
    result["career"] = recommend(pair.resume, pair.role, result)
    return result
