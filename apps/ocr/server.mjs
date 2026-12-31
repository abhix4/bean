import { createServer } from 'node:http';
import { timingSafeEqual } from 'node:crypto';
import { Worker } from 'node:worker_threads';

export function createOcrServer({
  token,
  maxBytes = 10 * 1024 * 1024,
  maxPages = 15,
  timeoutMs = 150000,
} = {}) {
  if (!token) throw new Error('OCR_SERVICE_TOKEN is required.');
  let busy = false;
  const expected = Buffer.from('Bearer ' + token);
  function reply(res, status, value) {
    if (res.destroyed) return;
    res.writeHead(status, {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
    });
    res.end(JSON.stringify(value));
  }
  return createServer(async (req, res) => {
    if (req.method === 'GET' && req.url === '/health')
      return reply(res, 200, { status: 'ok' });
    if (req.method !== 'POST' || req.url !== '/ocr')
      return reply(res, 404, { error: { code: 'NOT_FOUND' } });
    const authorization = Buffer.from(req.headers.authorization ?? '');
    if (
      authorization.length !== expected.length ||
      !timingSafeEqual(authorization, expected)
    )
      return reply(res, 401, { error: { code: 'UNAUTHORIZED' } });
    const mimeType = req.headers['content-type']?.split(';')[0];
    if (!['application/pdf', 'image/png', 'image/jpeg'].includes(mimeType))
      return reply(res, 415, { error: { code: 'OCR_UNSUPPORTED_TYPE' } });
    if (busy) return reply(res, 429, { error: { code: 'OCR_BUSY' } });
    if (Number(req.headers['content-length']) > maxBytes)
      return reply(res, 413, { error: { code: 'OCR_FILE_LIMIT' } });
    busy = true;
    let worker, timer;
    const stop = () => {
      void worker?.terminate();
    };
    req.once('aborted', stop);
    res.once('close', stop);
    try {
      const chunks = [];
      let size = 0;
      for await (const chunk of req) {
        size += chunk.length;
        if (size > maxBytes)
          return reply(res, 413, { error: { code: 'OCR_FILE_LIMIT' } });
        chunks.push(chunk);
      }
      if (!size) return reply(res, 400, { error: { code: 'OCR_EMPTY_FILE' } });
      if (req.aborted || res.destroyed) return;
      const data = await new Promise((resolve, reject) => {
        // Transfer one dedicated buffer, never a pool shared with other requests.
        const bytes = new Uint8Array(size);
        let offset = 0;
        for (const chunk of chunks) {
          bytes.set(chunk, offset);
          offset += chunk.byteLength;
        }
        chunks.length = 0;
        worker = new Worker(new URL('./worker.mjs', import.meta.url), {
          workerData: {
            bytes,
            mimeType,
            maxPages,
          },
          transferList: [bytes.buffer],
          resourceLimits: { maxOldGenerationSizeMb: 512 },
        });
        worker.once('message', resolve);
        worker.once('error', () => reject(new Error('OCR_FAILED')));
        worker.once('exit', () => reject(new Error('OCR_STOPPED')));
        timer = setTimeout(() => {
          stop();
          reject(new Error('OCR_TIMEOUT'));
        }, timeoutMs);
      });
      reply(res, data.error ? 422 : 200, data);
    } catch (error) {
      reply(res, error.message === 'OCR_TIMEOUT' ? 504 : 503, {
        error: {
          code: error.message === 'OCR_TIMEOUT' ? 'OCR_TIMEOUT' : 'OCR_UNAVAILABLE',
        },
      });
    } finally {
      clearTimeout(timer);
      await worker?.terminate();
      busy = false;
      req.off('aborted', stop);
      res.off('close', stop);
    }
  });
}
if (import.meta.url === new URL(process.argv[1], 'file:').href) {
  const host = process.env.OCR_HOST || '127.0.0.1';
  const token =
    process.env.OCR_SERVICE_TOKEN ||
    (host === '127.0.0.1' ? 'local-development-only' : '');
  if (
    !['127.0.0.1', 'localhost', '::1'].includes(host) &&
    token === 'local-development-only'
  )
    throw new Error('A private OCR_SERVICE_TOKEN is required outside loopback.');
  const server = createOcrServer({ token });
  server.requestTimeout = 30000;
  server.listen(Number(process.env.OCR_PORT || 8790), host, () =>
    console.log('Local document OCR service ready.'),
  );
}
