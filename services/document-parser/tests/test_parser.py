import hashlib
import json
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from app.main import app


@pytest.fixture
def client(monkeypatch):
    monkeypatch.setenv('PARSER_TOKEN', 'parser-unit-test-token-not-production')
    return TestClient(app)


def fixture_pdf(pages=1):
    import io
    import pypdfium2
    pdf = pypdfium2.PdfDocument.new()
    for _ in range(pages):
        pdf.new_page(100, 100).close()
    output = io.BytesIO()
    pdf.save(output)
    pdf.close()
    return output.getvalue()


def headers():
    return {'Authorization': 'Bearer parser-unit-test-token-not-production', 'Content-Type': 'application/pdf'}


def test_auth_and_invalid_documents(client):
    assert client.get('/health').status_code == 200
    assert client.post('/extract', content=b'bad').status_code == 401
    assert client.post('/extract', content=b'bad', headers=headers()).status_code == 415
    assert client.get('/jobs/../../etc/passwd', headers=headers()).status_code == 404
    assert client.post('/extract', content=b'%PDF-' + b'x' * (10 * 1024 * 1024), headers=headers()).status_code == 413


def test_private_embedding_is_disabled_by_default(client, monkeypatch):
    monkeypatch.delenv('LOCAL_EMBEDDINGS', raising=False)
    assert client.post('/embed', json={'texts': ['test']}, headers={'Authorization': headers()['Authorization']}).status_code == 404
    assert client.get('/jobs/' + '0' * 64, headers=headers()).status_code == 404


def test_parser_rejects_corrupt_pdf(tmp_path):
    from app.extract import extract_pdf
    path = tmp_path / 'bad.pdf'
    path.write_bytes(b'corrupt')
    with pytest.raises(ValueError, match='INVALID_PDF'):
        extract_pdf(path, tmp_path / 'out')


def test_timeout_does_not_expose_source_or_library_errors(tmp_path, monkeypatch):
    import subprocess
    import app.main as module
    folder = tmp_path / ('a' * 64)
    folder.mkdir()
    (folder / 'source.pdf').write_bytes(fixture_pdf())
    monkeypatch.setattr(module.subprocess, 'run', lambda *a, **k: (_ for _ in ()).throw(subprocess.TimeoutExpired('test', 1)))
    module.slots.acquire()
    module.run_job(folder)
    status = json.loads((folder / 'status.json').read_text())
    assert status['code'] == 'EXTRACTION_TIMEOUT'
    assert 'source' not in status


@pytest.mark.skipif(not __import__('os').environ.get('KNOWLEDGE_PROOF_PDF'), reason='Requires approved local PDF and downloaded Docling models')
def test_real_extraction_and_checkpoint_resume(tmp_path):
    import os
    from app.extract import extract_pdf
    source = Path(os.environ['KNOWLEDGE_PROOF_PDF'])
    result = extract_pdf(source, tmp_path / 'out', batch_pages=2)
    assert result['pageCount'] == 3
    assert {b['pageStart'] for b in result['blocks']} == {1, 2, 3}
    assert result['sourceSha256'] == hashlib.sha256(source.read_bytes()).hexdigest()
    assert all(b['pageEnd'] <= 3 for b in result['blocks'])
    # All checkpoints are reused, preserving canonical order and bytes.
    assert extract_pdf(source, tmp_path / 'out', batch_pages=2) == result


@pytest.mark.skipif(not __import__('os').environ.get('KNOWLEDGE_PROOF_PDF'), reason='Requires downloaded Docling OCR models')
def test_scanned_pdf_uses_real_ocr(tmp_path):
    from PIL import Image, ImageDraw, ImageFont
    from app.extract import extract_pdf
    image = Image.new('RGB', (1200, 500), 'white')
    draw = ImageDraw.Draw(image)
    font = ImageFont.truetype('DejaVuSans.ttf', 40)
    draw.text((60, 100), 'SYNTHETIC OCR TEST', font=font, fill='black')
    draw.text((60, 190), 'Water volume: 250 mL', font=font, fill='black')
    source = tmp_path / 'scanned.pdf'
    image.save(source, 'PDF', resolution=150)
    result = extract_pdf(source, tmp_path / 'out')
    text = ' '.join(b['text'] for b in result['blocks'])
    assert '250' in text
    assert 'SYNTHETIC' in text
    assert all(b['pageStart'] == 1 and b['pageEnd'] == 1 for b in result['blocks'])


def test_ui_processing_bounds_pages_and_forces_offline_when_configured(tmp_path, monkeypatch):
    import app.main as module
    folder = tmp_path / ('b' * 64)
    folder.mkdir()
    (folder / 'source.pdf').write_bytes(fixture_pdf(22))
    commands = []
    monkeypatch.setenv('PARSER_OFFLINE', 'true')
    monkeypatch.setattr(module.subprocess, 'run', lambda command, **kwargs: commands.append(command))
    module.slots.acquire()
    module.run_job(folder)
    assert '--offline' in commands[0]
    assert commands[0][commands[0].index('--max-pages') + 1] == '30'
    assert json.loads((folder / 'status.json').read_text())['state'] == 'complete'


def test_ui_processing_reports_page_limit_before_extraction(tmp_path, monkeypatch):
    import app.main as module
    folder = tmp_path / ('c' * 64)
    folder.mkdir()
    (folder / 'source.pdf').write_bytes(fixture_pdf(31))
    commands = []
    monkeypatch.setattr(module.subprocess, 'run', lambda command, **kwargs: commands.append(command))
    module.slots.acquire()
    module.run_job(folder)
    assert commands == []
    assert json.loads((folder / 'status.json').read_text())['code'] == 'PDF_PAGE_LIMIT'


def test_retry_interrupted_job_reuses_folder_and_respects_busy_slot(client, monkeypatch, tmp_path):
    import app.main as module
    monkeypatch.setattr(module, "root", tmp_path)
    source = fixture_pdf()
    job_id = hashlib.sha256(source).hexdigest()
    folder = tmp_path / job_id
    folder.mkdir()
    module.save_status(folder, "extracting")
    submitted = []
    monkeypatch.setattr(module.executor, "submit", lambda fn, path: submitted.append(path))
    result = client.post("/extract", content=source, headers=headers())
    try:
        assert result.status_code == 202
        assert result.json() == {"state": "queued", "jobId": job_id}
        assert submitted == [folder]
        assert client.post("/extract", content=source, headers=headers()).status_code == 429
    finally:
        if submitted:
            module.slots.release()
    (folder / "artifacts").mkdir()
    (folder / "artifacts/document.json").write_text("{}")
    module.save_status(folder, "complete")
    assert client.post("/extract", content=source, headers=headers()).json()["state"] == "complete"
    response = client.get(f"/jobs/{job_id}/artifact", headers=headers())
    assert response.status_code == 200
    assert "no-store" in response.headers["Cache-Control"]
    assert submitted == [folder]


def test_embedding_limits_before_inference_and_private_errors(client, monkeypatch):
    import app.main as module
    monkeypatch.setenv("LOCAL_EMBEDDINGS", "true")
    monkeypatch.setattr(module, "MAX_EMBED_BYTES", 256)
    auth = {"Authorization": headers()["Authorization"], "Content-Type": "application/json"}
    assert client.post("/embed", content=b"{").status_code == 401
    assert client.post("/embed", headers=auth, content=b"x" * 257).status_code == 413
    assert client.post("/embed", headers=auth, content=b"{").status_code == 422
    invalid = client.post("/embed", headers=auth, json={"texts": ["private"] * 17})
    assert invalid.status_code == 422
    assert "private" not in invalid.text
    assert "no-store" in invalid.headers["Cache-Control"]
