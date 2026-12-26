from io import BytesIO
from pathlib import Path
from zipfile import ZipFile
from fastapi import FastAPI, HTTPException, Request
from fastapi.staticfiles import StaticFiles
from fastapi.concurrency import run_in_threadpool
from pydantic import BaseModel, Field
from docx import Document
from pypdf import PdfReader
from fastapi.responses import Response
from report import make_pdf
from writing import rewrite
from analysis import Pair, analyze
from accounts import router as auth_router
from history import router as history_router
from google_login import configure_google
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
import sqlite3

ROOT = Path(__file__).parent
app = FastAPI(title="ResumeIQ", version="5.0.0", docs_url=None, redoc_url=None)


@app.middleware("http")
async def no_storage(request, call_next):
    private = request.url.path.startswith("/api/")
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "no-referrer"
    response.headers["Cache-Control"] = (
        "no-store" if private or request.method != "GET" else "no-cache"
    )
    return response


@app.exception_handler(RequestValidationError)
async def invalid_input(request, exc):
    # Do not reflect credentials or other submitted data into error responses.
    return JSONResponse(
        status_code=422,
        content={"detail": "Check the fields and their length, then try again."},
    )


@app.exception_handler(sqlite3.Error)
async def database_error(request, exc):
    return JSONResponse(
        status_code=503,
        content={
            "detail": "Cannot access local history. Check that the data folder is writable and try again."
        },
    )


configure_google(app)
app.include_router(auth_router)
app.include_router(history_router)
app.post("/compare")(analyze)


@app.get("/sample")
def sample():
    return {
        name: (ROOT / "examples" / f"{name}.txt").read_text(encoding="utf8")
        for name in ["resume", "role"]
    }


class Bullet(BaseModel):
    text: str = Field(max_length=450)
    role: str = Field(default="", max_length=40000)


@app.post("/rewrite")
def rewrite_bullet(item: Bullet):
    if len(item.text.strip().split()) < 3 or len(item.text.strip().splitlines()) != 1:
        raise HTTPException(400, "Enter one bullet with at least three words.")
    return rewrite(item.text, item.role)


def extract(data, kind):
    stream = BytesIO(data)
    try:
        if kind == "pdf":
            pdf = PdfReader(stream)
            if len(pdf.pages) > 15:
                raise HTTPException(400, "Use a PDF of 15 pages or fewer.")
            value = "\n".join(page.extract_text() or "" for page in pdf.pages)
        elif kind == "docx":
            with ZipFile(stream) as archive:
                if sum(i.file_size for i in archive.infolist()) > 25000000:
                    raise HTTPException(400, "DOCX is too large when expanded.")
            doc = Document(stream)
            lines = [p.text for p in doc.paragraphs]
            lines.extend(
                c.text for t in doc.tables for row in t.rows for c in row.cells
            )
            value = "\n".join(lines)
        elif kind == "txt":
            value = data.decode("utf-8-sig")
        else:
            raise HTTPException(400, "Choose a PDF, DOCX or TXT file.")
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(
            400, "Could not read this file. Try pasting the text instead."
        )
    if not value.strip() or "\x00" in value:
        raise HTTPException(
            400, "No readable text. For scans, paste the text manually."
        )
    if len(value) > 40000:
        raise HTTPException(400, "Please shorten your resume to 40,000 characters.")
    return {"text": value.strip()}


@app.post("/extract/{kind}")
async def upload(kind: str, request: Request):
    data = bytearray()
    async for chunk in request.stream():
        data.extend(chunk)
        if len(data) > 5000000:
            raise HTTPException(413, "Choose a file smaller than 5 MB.")
    return await run_in_threadpool(extract, data, kind)


@app.post("/report")
def report(pair: Pair):
    return Response(make_pdf(analyze(pair)), media_type="application/pdf")


app.mount("/", StaticFiles(directory=ROOT / "web", html=True))
