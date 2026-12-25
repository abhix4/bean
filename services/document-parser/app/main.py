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
from pydantic import BaseModel, Field

app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)
root = Path(os.environ.get("PARSER_DATA_DIR", "/tmp/bean-document-parser"))
root.mkdir(parents=True, exist_ok=True)
executor = ThreadPoolExecutor(max_workers=1)
slots = threading.BoundedSemaphore(1)
embed_lock = threading.Lock()
model = None
MAX_STUDIO_PAGES = 30


def auth(request: Request):
    token = os.environ.get("PARSER_TOKEN", "")
    if len(token) < 24:
        raise HTTPException(503, "PARSER_TOKEN must have at least 24 characters")
    if not hmac.compare_digest(request.headers.get("authorization", ""), f"Bearer {token}"):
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
            "--max-bytes", str(10 * 1024 * 1024),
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
    data = bytearray()
    async for chunk in request.stream():
        data.extend(chunk)
        if len(data) > 10 * 1024 * 1024:
            raise HTTPException(413, "PDF too large")
    if not data.startswith(b"%PDF-"):
        raise HTTPException(415, "Invalid PDF")
    job_id = hashlib.sha256(data).hexdigest()
    folder = root / job_id
    if (folder / "status.json").exists():
        status = json.loads((folder / "status.json").read_text())
        if status["state"] == "complete":
            return status
        if status["state"] == "extracting":
            raise HTTPException(409, "Job is running; after a process restart retry with a new data directory")
    if not slots.acquire(blocking=False):
        raise HTTPException(429, "Parser busy")
    try:
        folder.mkdir(exist_ok=True)
        (folder / "source.pdf").write_bytes(data)
        save_status(folder, "queued")
        executor.submit(run_job, folder)
    except Exception:
        slots.release()
        raise
    return {"jobId": job_id, "state": "queued"}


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
    return FileResponse(folder / "artifacts/document.json", media_type="application/json")


class EmbeddingInput(BaseModel):
    texts: list[str] = Field(min_length=1, max_length=16)


@app.post("/embed", dependencies=[Depends(auth)])
def embed(body: EmbeddingInput):
    global model
    if not os.environ.get("LOCAL_EMBEDDINGS") == "true":
        raise HTTPException(404, "Local embeddings disabled")
    if any(not t.strip() or len(t) > 10000 for t in body.texts):
        raise HTTPException(422, "Invalid embedding input")
    if not embed_lock.acquire(blocking=False):
        raise HTTPException(429, "Embedding service busy")
    try:
        if model is None:
            from sentence_transformers import SentenceTransformer
            import torch
            torch.set_num_threads(2)
            model = SentenceTransformer("BAAI/bge-base-en-v1.5", revision="a5beb1e3e68b9ab74eb54cfd186867f64f240e1a", device="cpu")
        # Check before encode, which otherwise silently truncates.
        if any(len(model.tokenizer(t)["input_ids"]) > 512 for t in body.texts):
            raise HTTPException(422, "Embedding input exceeds 512 tokens")
        vectors = model.encode(body.texts, normalize_embeddings=True, show_progress_bar=False, batch_size=16)
        return {"data": vectors.tolist(), "identity": "local:BAAI/bge-base-en-v1.5:a5beb1e3e68b9ab74eb54cfd186867f64f240e1a:cls:l2:v1"}
    finally:
        embed_lock.release()
