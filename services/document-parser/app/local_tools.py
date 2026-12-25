"""Small offline CLI helpers; no API key, web server or paid service required."""
import argparse
import hashlib
import json
import os
from pathlib import Path

REVISION = 'a5beb1e3e68b9ab74eb54cfd186867f64f240e1a'
IDENTITY = f'local:BAAI/bge-base-en-v1.5:{REVISION}:cls:l2:v1'


def main():
    p = argparse.ArgumentParser()
    p.add_argument('command', choices=['inspect', 'embed'])
    p.add_argument('input', type=Path)
    p.add_argument('output', type=Path)
    args = p.parse_args()
    # These tools are always offline; downloads belong to an explicit setup step.
    os.environ['HF_HUB_OFFLINE'] = '1'
    os.environ['TRANSFORMERS_OFFLINE'] = '1'
    import socket
    def deny(*a, **kw):
        raise OSError('OFFLINE_MODE_NETWORK_DISABLED')
    socket.socket.connect = deny
    socket.socket.connect_ex = deny
    if args.command == 'inspect':
        import pypdfium2
        with args.input.open('rb') as stream:
            if stream.read(5) != b'%PDF-':
                raise ValueError('INVALID_PDF')
        doc = pypdfium2.PdfDocument(args.input)
        pages = len(doc)
        doc.close()
        result = {'pages': pages, 'bytes': args.input.stat().st_size}
    else:
        from sentence_transformers import SentenceTransformer
        import torch
        torch.set_num_threads(2)
        texts = json.loads(args.input.read_text())
        if not 1 <= len(texts) <= 16:
            raise ValueError('EMBEDDING_BATCH_LIMIT')
        model = SentenceTransformer('BAAI/bge-base-en-v1.5', revision=REVISION, device='cpu', local_files_only=True)
        if any(len(model.tokenizer(t)['input_ids']) > 512 for t in texts):
            raise ValueError('EMBEDDING_TOKEN_LIMIT')
        result = {'identity': IDENTITY, 'data': model.encode(texts, normalize_embeddings=True, show_progress_bar=False, batch_size=2).tolist()}
    args.output.write_text(json.dumps(result))


if __name__ == '__main__':
    main()
