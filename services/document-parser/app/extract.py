"""Bounded Docling conversion. Artifacts stay on disk until the CLI uploads to R2."""
import hashlib
import json
import os
import time
from importlib.metadata import version
from pathlib import Path

MAX_PAGES = 20  # Phase 1 proof, not a textbook-size production limit.


def extract_pdf(source: Path, output: Path, *, ocr: bool = True, batch_pages: int = 5, max_pages: int = 20, max_bytes: int = 10 * 1024 * 1024, page_start: int = 1, page_end: int | None = None, source_hash: str | None = None):
    import pypdfium2

    started = time.monotonic()
    with source.open("rb") as handle:
        if source.stat().st_size > max_bytes or handle.read(5) != b"%PDF-":
            raise ValueError("INVALID_PDF")
    pdf = pypdfium2.PdfDocument(source)
    try:
        page_count = len(pdf)
    finally:
        pdf.close()
    if not 1 <= page_count <= max_pages or not 1 <= batch_pages <= 10 or page_start < 1 or page_start > page_count:
        raise ValueError("PAGE_LIMIT")
    if source_hash:
        checksum = source_hash
    else:
        with source.open("rb") as handle:
            checksum = hashlib.file_digest(handle, "sha256").hexdigest()
    final_page = min(page_end or page_count, page_count)
    if final_page < page_start:
        raise ValueError("INVALID_PAGE_RANGE")
    from docling.datamodel.base_models import InputFormat
    from docling.datamodel.pipeline_options import PdfPipelineOptions, AcceleratorOptions, RapidOcrOptions
    from docling.document_converter import DocumentConverter, PdfFormatOption

    parser = f"docling:{version('docling')}:ocr={ocr}:batch={batch_pages}:v1"
    output.mkdir(parents=True, exist_ok=True)
    config_hash = hashlib.sha256(f"{checksum}:{parser}:{page_start}:{final_page}".encode()).hexdigest()
    checkpoint_dir = output / config_hash
    checkpoint_dir.mkdir(exist_ok=True)
    options = PdfPipelineOptions(do_ocr=ocr, do_table_structure=True)
    options.ocr_options = RapidOcrOptions(backend='onnxruntime')
    options.accelerator_options = AcceleratorOptions(num_threads=2, device="cpu")
    converter = None
    blocks, warnings = [], []
    for start in range(page_start, final_page + 1, batch_pages):
        end = min(start + batch_pages - 1, final_page)
        checkpoint = checkpoint_dir / f"pages-{start}-{end}.json"
        if checkpoint.exists():
            artifact = json.loads(checkpoint.read_text())
        else:
            if converter is None:
                converter = DocumentConverter(format_options={InputFormat.PDF: PdfFormatOption(pipeline_options=options)})
            result = converter.convert(source, page_range=(start, end), max_num_pages=max_pages, max_file_size=max_bytes)
            document = result.document
            part, headings = [], []
            for ordinal, (item, _) in enumerate(document.iterate_items()):
                label = str(item.label.value)
                if label in ("picture", "page_header", "page_footer"):
                    continue
                prov = getattr(item, "prov", [])
                pages = [p.page_no for p in prov]
                if not pages:
                    continue
                if min(pages) < start or max(pages) > end:
                    raise ValueError("INVALID_PAGE_PROVENANCE")
                text = item.export_to_markdown(doc=document) if label == "table" else getattr(item, "text", "")
                if not text.strip():
                    continue
                if label in ("section_header", "title"):
                    level = max(1, min(int(getattr(item, "level", 1)), 12))
                    headings = headings[:level - 1] + [text]
                    kind = "heading"
                else:
                    kind = "table" if label == "table" else "list" if label == "list_item" else "text"
                part.append({"id": f"p{start}-{end}:{ordinal}", "kind": kind, "text": text, "headingPath": headings.copy(), "pageStart": min(pages), "pageEnd": max(pages)})
            part_warnings = []
            if str(result.status.value) != "success":
                part_warnings.append(f"CONVERSION_STATUS:{result.status.value}")
            for page in range(start, end + 1):
                if not any(b["pageStart"] <= page <= b["pageEnd"] for b in part):
                    part_warnings.append(f"NO_TEXT_ON_PAGE:{page}")
            artifact = {"blocks": part, "warnings": part_warnings}
            temp = checkpoint.with_suffix(".tmp")
            temp.write_text(json.dumps(artifact, ensure_ascii=False))
            temp.replace(checkpoint)
        blocks.extend(artifact["blocks"])
        warnings.extend(artifact["warnings"])
    if not blocks:
        raise ValueError("NO_EXTRACTED_TEXT")
    if not ocr:
        warnings.append("OCR_DISABLED_IMAGES_NOT_READ")
    if page_count > batch_pages:
        warnings.append("PAGE_BATCH_BOUNDARIES_REQUIRE_HIERARCHY_REVIEW")
    result = {"schemaVersion": 1, "sourceSha256": checksum, "parser": parser, "pageCount": page_count, "blocks": blocks, "warnings": warnings}
    (output / "document.json").write_text(json.dumps(result, ensure_ascii=False))
    import resource
    (output / "metrics.json").write_text(json.dumps({"elapsedSeconds": time.monotonic() - started, "peakRssKiB": resource.getrusage(resource.RUSAGE_SELF).ru_maxrss, "pages": final_page - page_start + 1, "blocks": len(blocks)}))
    (output / "document.md").write_text("\n\n".join(b["text"] for b in blocks))
    return result


if __name__ == "__main__":
    import argparse
    parser = argparse.ArgumentParser()
    parser.add_argument("source", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--no-ocr", action="store_true")
    parser.add_argument("--batch-pages", type=int, default=5)
    parser.add_argument("--max-pages", type=int, default=100)
    parser.add_argument("--max-bytes", type=int, default=512 * 1024 * 1024)
    parser.add_argument("--page-start", type=int, default=1)
    parser.add_argument("--page-end", type=int)
    parser.add_argument("--source-hash")
    parser.add_argument("--offline", action="store_true")
    args = parser.parse_args()
    if args.offline:
        os.environ["HF_HUB_OFFLINE"] = "1"
        os.environ["TRANSFORMERS_OFFLINE"] = "1"
        import socket
        def deny_network(*args, **kwargs):
            raise OSError("OFFLINE_MODE_NETWORK_DISABLED: prefetch models before offline use")
        socket.socket.connect = deny_network
        socket.socket.connect_ex = deny_network
    extract_pdf(args.source, args.output, ocr=not args.no_ocr, batch_pages=args.batch_pages, max_pages=args.max_pages, max_bytes=args.max_bytes, page_start=args.page_start, page_end=args.page_end, source_hash=args.source_hash)
