"""Persistent pinned BGE CPU worker for isolated local experiments; JSON-lines protocol."""
import argparse
import json
import os
import resource
import sys
import time

REVISION = 'a5beb1e3e68b9ab74eb54cfd186867f64f240e1a'
IDENTITY = f'local:BAAI/bge-base-en-v1.5:{REVISION}:cls:l2:v1'


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--allow-model-downloads', action='store_true')
    args = parser.parse_args()
    if not args.allow_model_downloads:
        os.environ['HF_HUB_OFFLINE'] = '1'
        os.environ['TRANSFORMERS_OFFLINE'] = '1'
        import socket
        def deny(*a, **kw):
            raise OSError('OFFLINE_MODE_NETWORK_DISABLED')
        socket.socket.connect = deny
        socket.socket.connect_ex = deny
    import torch
    from sentence_transformers import SentenceTransformer
    torch.set_num_threads(2)
    started = time.monotonic()
    model = SentenceTransformer('BAAI/bge-base-en-v1.5', revision=REVISION,
                                device='cpu', local_files_only=not args.allow_model_downloads)
    # Match the established identity, rather than silently accepting mean pooling.
    pooling = model[1]
    if getattr(pooling, 'pooling_mode', None) != 'cls' and not (getattr(pooling, 'pooling_mode_cls_token', False) and not getattr(pooling, 'pooling_mode_mean_tokens', False)):
        raise ValueError('PINNED_MODEL_POOLING_MISMATCH')
    print(json.dumps({'ready': True, 'identity': IDENTITY, 'loadSeconds': time.monotonic()-started}), flush=True)
    for line in sys.stdin:
        try:
            texts = json.loads(line)['texts']
            if not isinstance(texts, list) or not 1 <= len(texts) <= 8 or any(not isinstance(t, str) or not t.strip() for t in texts):
                raise ValueError('INVALID_EMBEDDING_BATCH')
            if any(len(model.tokenizer(t)['input_ids']) > 512 for t in texts):
                raise ValueError('EMBEDDING_TOKEN_LIMIT')
            started = time.monotonic()
            vectors = model.encode(texts, normalize_embeddings=True, show_progress_bar=False, batch_size=2).tolist()
            print(json.dumps({'identity': IDENTITY, 'data': vectors, 'elapsedSeconds': time.monotonic()-started,
                              'peakRssBytes': resource.getrusage(resource.RUSAGE_SELF).ru_maxrss*1024}), flush=True)
        except Exception as exc:
            print(json.dumps({'error': str(exc)}), flush=True)


if __name__ == '__main__':
    main()
