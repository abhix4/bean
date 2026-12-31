"""Internal, authenticated, single-host developer parser. No arbitrary URL fetching."""
import hashlib
import hmac
import json
import os
import re
import subprocess
import sys
import threading
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from fastapi import FastAPI, Request, HTTPException, Depends
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field, ValidationError

app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)
root = Path(os.environ.get("PARSER_DATA_DIR", "/tmp/bean-document-parser"))
root.mkdir(parents=True, exist_ok=True, mode=0o700)
executor = ThreadPoolExecutor(max_workers=1)
slots = threading.BoundedSemaphore(1)
embed_lock = threading.Lock()
model = None
MAX_STUDIO_PAGES = 30
MAX_PDF_BYTES = 10 * 1024 * 1024
MAX_EMBED_BYTES = 2 * 1024 * 1024


@app.middleware("http")
async def private_responses(request: Request, call_next):
    response = await call_next(request)
    response.headers["Cache-Control"] = "private, no-store"
    response.headers["X-Content-Type-Options"] = "nosniff"
    return response


async def read_bounded(request: Request, limit: int) -> bytearray:
    data = bytearray()
    async for chunk in request.stream():
        if len(data) + len(chunk) > limit:
            raise HTTPException(413, "Input too large")
        data.extend(chunk)
    return data


def auth(request: Request):
    token = os.environ.get("PARSER_TOKEN", "")
    if len(token) < 24 or not token.isascii():
        raise HTTPException(503, "PARSER_TOKEN must have at least 24 characters")
    if not hmac.compare_digest(request.headers.get("authorization", "").encode(), f"Bearer {token}".encode()):
        raise HTTPException(401, "Unauthorized")


def save_status(folder: Path, state: str, code=None):
    tmp = folder / "status.tmp"
    tmp.write_text(json.dumps({"jobId": folder.name, "state": state, "code": code}))
    tmp.replace(folder / "status.json")


def run_job(folder: Path):
    try:
        save_status(folder, "extracting")
        import pypdfium2

        source = folder / "source.pdf"
        pdf = pypdfium2.PdfDocument(source)
        try:
            pages = len(pdf)
        finally:
            pdf.close()
        if not 1 <= pages <= MAX_STUDIO_PAGES:
            save_status(folder, "failed", "PDF_PAGE_LIMIT")
            return
        # Keep raw parser errors and document content out of logs.
        command = [
            sys.executable, "-m", "app.extract", str(source),
            str(folder / "artifacts"), "--max-pages", str(MAX_STUDIO_PAGES),
            "--max-bytes", str(MAX_PDF_BYTES),
        ]
        if os.environ.get("PARSER_OFFLINE") == "true":
            command.append("--offline")
        subprocess.run(command, timeout=300, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        save_status(folder, "complete")
    except subprocess.TimeoutExpired:
        save_status(folder, "failed", "EXTRACTION_TIMEOUT")
    except Exception:
        save_status(folder, "failed", "EXTRACTION_FAILED")
    finally:
        slots.release()


@app.get("/health")
def health():
    return {"status": "ok", "parser": "docling", "mode": "local-phase1", "maxPages": MAX_STUDIO_PAGES}


@app.post("/extract", status_code=202, dependencies=[Depends(auth)])
async def extract(request: Request):
    if request.headers.get("content-type", "").split(";")[0] != "application/pdf":
        raise HTTPException(415, "PDF required")
    # One process owns this data directory. Reserve capacity before buffering
    # a PDF. An extracting marker with a free slot is from a previous process.
    if not slots.acquire(blocking=False):
        raise HTTPException(429, "Parser busy")
    submitted = False
    try:
        data = await read_bounded(request, MAX_PDF_BYTES)
        if not data.startswith(b"%PDF-"):
            raise HTTPException(415, "Invalid PDF")
        job_id = hashlib.sha256(data).hexdigest()
        folder = root / job_id
        folder.mkdir(exist_ok=True, mode=0o700)
        status_file = folder / "status.json"
        if status_file.exists():
            status = json.loads(status_file.read_text())
            if status["state"] == "complete" and (folder / "artifacts/document.json").is_file():
                return status
        (folder / "source.pdf").write_bytes(data)
        save_status(folder, "queued")
        executor.submit(run_job, folder)
        submitted = True
        return {"jobId": job_id, "state": "queued"}
    finally:
        # run_job releases the slot after a successful handoff.
        if not submitted:
            slots.release()


def job_folder(job_id):
    if not re.fullmatch(r"[a-f0-9]{64}", job_id):
        raise HTTPException(404, "Job not found")
    folder = root / job_id
    if not (folder / "status.json").exists():
        raise HTTPException(404, "Job not found")
    return folder


@app.get("/jobs/{job_id}", dependencies=[Depends(auth)])
def job(job_id: str):
    return json.loads((job_folder(job_id) / "status.json").read_text())


@app.get("/jobs/{job_id}/artifact", dependencies=[Depends(auth)])
def artifact(job_id: str):
    folder = job_folder(job_id)
    status = json.loads((folder / "status.json").read_text())
    if status["state"] != "complete":
        raise HTTPException(409, "Not complete")
    path = folder / "artifacts/document.json"
    if not path.is_file():
        raise HTTPException(409, "Artifact missing. Retry extraction.")
    return FileResponse(path, media_type="application/json")


class EmbeddingInput(BaseModel):
    texts: list[str] = Field(min_length=1, max_length=16)


async def embedding_input(request: Request) -> EmbeddingInput:
    # Authenticate before reading JSON. Keep raw submitted text out of
    # validation errors, including errors for malformed or oversized inputs.
    auth(request)
    if os.environ.get("LOCAL_EMBEDDINGS") != "true":
        raise HTTPException(404, "Local embeddings disabled")
    if request.headers.get("content-type", "").split(";")[0] != "application/json":
        raise HTTPException(415, "JSON required")
    try:
        body = EmbeddingInput.model_validate_json(await read_bounded(request, MAX_EMBED_BYTES))
    except ValidationError:
        raise HTTPException(422, "Invalid embedding input") from None
    if any(not t.strip() or len(t) > 10000 for t in body.texts):
        raise HTTPException(422, "Invalid embedding input")
    return body


@app.post("/embed")
def embed(body: EmbeddingInput = Depends(embedding_input)):
    global model
    if not embed_lock.acquire(blocking=False):
        raise HTTPException(429, "Embedding service busy")
    try:
        if model is None:
            from sentence_transformers import SentenceTransformer
            import torch
            torch.set_num_threads(2)
            model = SentenceTransformer("BAAI/bge-base-en-v1.5", revision="a5beb1e3e68b9ab74eb54cfd186867f64f240e1a", device="cpu", local_files_only=os.environ.get("PARSER_OFFLINE") == "true")
        # Check before encode, which otherwise silently truncates.
        if any(len(model.tokenizer(t)["input_ids"]) > 512 for t in body.texts):
            raise HTTPException(422, "Embedding input exceeds 512 tokens")
        vectors = model.encode(body.texts, normalize_embeddings=True, show_progress_bar=False, batch_size=16)
        return {"data": vectors.tolist(), "identity": "local:BAAI/bge-base-en-v1.5:a5beb1e3e68b9ab74eb54cfd186867f64f240e1a:cls:l2:v1"}
    finally:
        embed_lock.release()
