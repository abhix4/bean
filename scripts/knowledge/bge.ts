import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  localModelIdentity,
  validateVectors,
} from '../../packages/knowledge/src/embeddings.ts';
/** One CPU model process, serial batches, hard timeout plus best-effort Linux RSS guard. */
export class LocalBge {
  private child;
  private lines;
  private pending?: {
    resolve: (v: Record<string, unknown>) => void;
    reject: (e: Error) => void;
  };
  private timeout?: ReturnType<typeof setTimeout>;
  private failure?: Error;
  private monitor;
  peakRssBytes = 0;
  embeddingMs = 0;
  embeddedTexts = 0;
  stagePeakRssBytes = 0;
  loadMs = 0;
  readonly identity = localModelIdentity;
  readonly ready: Promise<Record<string, unknown>>;
  constructor(python: string, allowDownloads = false) {
    this.child = spawn(
      resolve(python),
      [
        '-m',
        'app.experiment_worker',
        ...(allowDownloads ? ['--allow-model-downloads'] : []),
      ],
      {
        cwd: resolve('services/document-parser'),
        env: {
          ...process.env,
          HF_HOME: resolve('.bean-knowledge/model-cache'),
          OMP_NUM_THREADS: '2',
          TOKENIZERS_PARALLELISM: 'false',
        },
        stdio: ['pipe', 'pipe', 'inherit'],
      },
    );
    this.ready = this.response();
    this.lines = createInterface({ input: this.child.stdout });
    this.lines.on('line', (line) => {
      this.sampleMemory();
      try {
        const data = JSON.parse(line);
        if (data.error) this.fail(new Error(data.error));
        else {
          const pending = this.pending;
          this.pending = undefined;
          clearTimeout(this.timeout);
          pending?.resolve(data);
        }
      } catch {
        this.fail(new Error('INVALID_MODEL_RESPONSE'));
      }
    });
    this.child.on('error', (e) => this.fail(e));
    this.child.on('exit', (code) => this.fail(new Error(`MODEL_PROCESS_EXIT:${code}`)));
    this.monitor = setInterval(() => this.sampleMemory(), 250);
  }
  private sampleMemory() {
    try {
      const match = readFileSync(`/proc/${this.child.pid}/status`, 'utf8').match(
        /VmRSS:\s+(\d+)/,
      );
      if (match) {
        const bytes = Number(match[1]) * 1024;
        this.stagePeakRssBytes = Math.max(this.stagePeakRssBytes, bytes);
        this.peakRssBytes = Math.max(this.peakRssBytes, bytes);
        if (bytes > 3 * 1024 ** 3) this.fail(new Error('MODEL_RSS_BUDGET'));
      }
    } catch {
      /* process may have exited; RSS sampling is best effort */
    }
  }
  beginStage() {
    this.stagePeakRssBytes = 0;
    this.sampleMemory();
  }
  private fail(error: Error) {
    this.failure = error;
    clearTimeout(this.timeout);
    this.pending?.reject(error);
    this.pending = undefined;
    this.child.kill('SIGKILL');
  }
  private response() {
    return new Promise<Record<string, unknown>>((resolve, reject) => {
      if (this.failure) {
        reject(this.failure);
        return;
      }
      if (this.pending) {
        reject(new Error('SERIAL_MODEL_REQUESTS_REQUIRED'));
        return;
      }
      this.pending = { resolve, reject };
      this.timeout = setTimeout(
        () => this.fail(new Error('MODEL_REQUEST_TIMEOUT')),
        300000,
      );
    });
  }
  async embed(texts: string[]) {
    const ready = await this.ready;
    if (ready.identity !== this.identity) throw new Error('MODEL_IDENTITY_MISMATCH');
    this.loadMs = Number(ready.loadSeconds) * 1000;
    if (this.pending) throw new Error('SERIAL_MODEL_REQUESTS_REQUIRED');
    const result = this.response();
    this.child.stdin.write(JSON.stringify({ texts }) + '\n');
    const data = await result;
    if (data.identity !== this.identity) throw new Error('MODEL_IDENTITY_MISMATCH');
    this.embeddingMs += Number(data.elapsedSeconds) * 1000;
    this.embeddedTexts += texts.length;
    this.peakRssBytes = Math.max(this.peakRssBytes, Number(data.peakRssBytes));
    return validateVectors(data.data, texts.length, 768);
  }
  close() {
    clearInterval(this.monitor);
    clearTimeout(this.timeout);
    this.lines.close();
    this.child.stdin.end();
    this.child.kill();
  }
}
