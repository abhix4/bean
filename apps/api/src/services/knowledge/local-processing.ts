import { z } from 'zod';
import { knowledgeAdapters, type KnowledgeEnvironment } from './adapters';
import { knowledgeService } from './service';
import { AppError } from '../../utils/errors';

const statusSchema = z.object({
  jobId: z.string().regex(/^[a-f0-9]{64}$/),
  state: z.enum(['queued', 'extracting', 'complete', 'failed']),
  code: z.string().max(100).nullish(),
});
/** Explicit local-only handoff to the existing parser, not an ingestion runner. */
export function localProcessing(env: KnowledgeEnvironment) {
  if (env.KNOWLEDGE_LOCAL_MODE !== 'true')
    throw new AppError(
      403,
      'LOCAL_MODE_ONLY',
      'Document processing from Studio is available only in local development.',
    );
  const url = new URL(env.KNOWLEDGE_PARSER_URL || 'http://127.0.0.1:8791');
  if (
    url.protocol !== 'http:' ||
    !['127.0.0.1', 'localhost'].includes(url.hostname) ||
    url.username ||
    url.password ||
    !env.KNOWLEDGE_PARSER_TOKEN
  )
    throw new AppError(
      503,
      'LOCAL_PARSER_CONFIG',
      'Restart with pnpm dev:medical to configure the local document parser.',
    );
  const deps = knowledgeAdapters(env);
  const service = knowledgeService(deps);
  async function parser(path: string, init: RequestInit = {}) {
    let response: Response;
    try {
      response = await fetch(new URL(path, url), {
        ...init,
        headers: {
          ...init.headers,
          Authorization: `Bearer ${env.KNOWLEDGE_PARSER_TOKEN}`,
        },
        // Workers on the configured compatibility date support manual redirects.
        // The non-OK check below rejects them without forwarding credentials.
        redirect: 'manual',
        signal: AbortSignal.timeout(15000),
      });
    } catch {
      throw new AppError(
        503,
        'LOCAL_PARSER_UNAVAILABLE',
        'The local parser is unavailable. Start the app with pnpm dev:medical and retry.',
      );
    }
    if (!response.ok) {
      if (response.status === 429 || response.status === 409)
        throw new AppError(
          409,
          'LOCAL_PARSER_BUSY',
          'The local parser is busy or this extraction is already running. Check processing status and retry after it finishes.',
        );
      throw new AppError(
        503,
        'LOCAL_PARSER_FAILED',
        'The local parser could not complete this request. Check the local parser terminal; no document has been published.',
      );
    }
    return response;
  }
  return {
    async start(id: string) {
      const version = await service.version(id);
      if (
        ['ready', 'retired', 'archived', 'syncing', 'embedding'].includes(version.state)
      )
        throw new AppError(
          409,
          'PROCESSING_STATE',
          'This version cannot start extraction in its current state. Published versions are immutable.',
        );
      if (['indexing', 'review_required'].includes(version.state))
        return { state: version.state };
      const object = await deps.bucket.get(version.original_key);
      if (!object)
        throw new AppError(
          404,
          'SOURCE_NOT_FOUND',
          'The registered original PDF is unavailable.',
        );
      if (object.size > 10 * 1024 * 1024)
        throw new AppError(
          413,
          'LOCAL_PROCESSING_LIMIT',
          'Studio processing supports PDFs up to 10 MiB and 30 pages. Use the durable CLI for larger documents.',
        );
      const response = await parser('/extract', {
        method: 'POST',
        headers: { 'Content-Type': 'application/pdf' },
        body: await object.arrayBuffer(),
      });
      const status = statusSchema.parse(await response.json());
      if (status.jobId !== version.checksum)
        throw new AppError(
          409,
          'SOURCE_HASH_MISMATCH',
          'The extraction job does not match this document.',
        );
      return status;
    },
    async status(id: string) {
      const version = await service.version(id);
      if (
        ['indexing', 'review_required', 'ready', 'retired', 'archived'].includes(
          version.state,
        )
      )
        return { state: version.state };
      const status = statusSchema.parse(
        await (await parser(`/jobs/${version.checksum}`)).json(),
      );
      if (status.jobId !== version.checksum)
        throw new AppError(
          409,
          'SOURCE_HASH_MISMATCH',
          'The extraction job does not match this document.',
        );
      return status;
    },
    async finish(id: string) {
      const version = await service.version(id);
      if (version.state === 'review_required') return { state: version.state };
      if (
        ['ready', 'retired', 'archived', 'syncing', 'embedding'].includes(version.state)
      )
        throw new AppError(
          409,
          'PROCESSING_STATE',
          'This version cannot be indexed in its current state.',
        );
      if (version.state !== 'indexing') {
        const response = await parser(`/jobs/${version.checksum}/artifact`);
        // Existing ingest validates hash, pages, blocks, token limits and immutable extraction.
        await service.ingest(
          id,
          (await response.json()) as import('../../../../../packages/knowledge/src/types').Extraction,
          { splitLongText: true },
        );
      }
      return service.verify(id);
    },
  };
}
