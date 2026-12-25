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
