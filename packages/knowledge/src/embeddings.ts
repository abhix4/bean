import { tokenCount } from './chunking.ts';

// Changing model, pooling or normalization requires a separate Vectorize index.
export const cloudModel = '@cf/baai/bge-base-en-v1.5';
export const embeddingDimensions = 768;
export const cloudModelIdentity = `${cloudModel}:cls:l2:v1`;
export const localModelIdentity =
  'local:BAAI/bge-base-en-v1.5:a5beb1e3e68b9ab74eb54cfd186867f64f240e1a:cls:l2:v1';
export interface EmbeddingProvider {
  readonly identity: string;
  readonly dimensions: number;
  embed(texts: string[]): Promise<number[][]>;
}
export class EmbeddingError extends Error {
  code: string;
  retryable: boolean;
  constructor(code: string, retryable: boolean) {
    super(code);
    this.code = code;
    this.retryable = retryable;
  }
}
export function validateVectors(
  data: unknown,
  count: number,
  dimensions: number,
): number[][] {
  if (!Array.isArray(data) || data.length !== count)
    throw new EmbeddingError('EMBEDDING_COUNT_MISMATCH', false);
  return data.map((row) => {
    if (
      !Array.isArray(row) ||
      row.length !== dimensions ||
      row.some((n) => typeof n !== 'number' || !Number.isFinite(n))
    )
      throw new EmbeddingError('EMBEDDING_DIMENSION_MISMATCH', false);
    const norm = Math.hypot(...row);
    if (!norm) throw new EmbeddingError('EMPTY_EMBEDDING', false);
    return row.map((v: number) => v / norm);
  });
}
export async function embedBatches(
  provider: EmbeddingProvider,
  texts: string[],
  batchSize = 16,
  sleep = (ms: number) => new Promise((r) => setTimeout(r, ms)),
  maxRetries = 2,
) {
  if (!Number.isInteger(batchSize) || batchSize < 1 || batchSize > 100)
    throw new EmbeddingError('INVALID_BATCH_SIZE', false);
  if (texts.some((t) => !t.trim() || tokenCount(t) > 512))
    throw new EmbeddingError('EMBEDDING_INPUT_TOO_LONG', false);
  const rows: number[][] = [];
  for (let i = 0; i < texts.length; i += batchSize) {
    const batch = texts.slice(i, i + batchSize);
    for (let attempt = 0; ; attempt++) {
      try {
        rows.push(
          ...validateVectors(
            await provider.embed(batch),
            batch.length,
            provider.dimensions,
          ),
        );
        break;
      } catch (error) {
        const status =
          error && typeof error === 'object' && 'status' in error
            ? Number(error.status)
            : 0;
        const retry =
          error instanceof EmbeddingError
            ? error.retryable
            : status === 429 || status >= 500;
        if (!retry || attempt >= maxRetries) throw error;
        await sleep(Math.min(4000, 250 * 2 ** attempt) + Math.random() * 100);
      }
    }
  }
  return rows;
}
