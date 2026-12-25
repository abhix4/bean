import { parentPort, workerData } from 'node:worker_threads';
import { extractDocument } from './engine.mjs';
try {
  parentPort.postMessage({
    data: await extractDocument(workerData.bytes, workerData.mimeType, {
      maxPages: workerData.maxPages,
    }),
  });
} catch (error) {
  // Never send parser exceptions, source text or file content to logs/the client.
  const code =
    typeof error?.code === 'string' && /^OCR_[A-Z_]+$/.test(error.code)
      ? error.code
      : 'OCR_FAILED';
  parentPort.postMessage({ error: { code } });
}
