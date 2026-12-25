/** Experimental recipes. The indexed structure-bge-v1 baseline is deliberately unchanged. */
import { chunkDocument, tokenCount, normalize } from './chunking.ts';
import { sha256 } from './hash.ts';
import { contextSignals } from './evaluation.ts';
import { windowChunks, textWindows } from './windows.ts';
import { localModelIdentity } from './embeddings.ts';
import type { Block, Extraction, KnowledgeChunk } from './types.ts';

export type Strategy =
  'fixed' | 'recursive' | 'structure' | 'hierarchical' | 'semantic' | 'hybrid';
export interface Recipe {
  version: 'experimental-v1' | 'experimental-v2' | 'experimental-v3';
  strategy: Strategy;
  childTokens: number;
  parentTokens: number;
  overlapTokens: number;
  normalization: 'whitespace-v1';
  embeddingIdentity: string;
  semanticThreshold: number;
}
export const defaultRecipe: Recipe = Object.freeze({
  version: 'experimental-v3',
  strategy: 'hierarchical',
  childTokens: 480,
  parentTokens: 2000,
  overlapTokens: 70,
  normalization: 'whitespace-v1',
  embeddingIdentity: localModelIdentity,
  semanticThreshold: 0.65,
});
export const semanticV3Recipe: Recipe = Object.freeze({
  ...defaultRecipe,
  strategy: 'semantic',
});
export function validateRecipe(r: Recipe) {
  if (
    !['experimental-v1', 'experimental-v2', 'experimental-v3'].includes(r.version) ||
    r.normalization !== 'whitespace-v1' ||
    !['fixed', 'recursive', 'structure', 'hierarchical', 'semantic', 'hybrid'].includes(
      r.strategy,
    ) ||
    ![r.childTokens, r.parentTokens, r.overlapTokens].every(Number.isInteger) ||
    r.childTokens < 32 ||
    r.childTokens > 500 ||
    r.parentTokens < r.childTokens ||
    r.parentTokens > 4000 ||
    r.overlapTokens < 0 ||
    r.overlapTokens >= r.childTokens ||
    !r.embeddingIdentity ||
    !Number.isFinite(r.semanticThreshold) ||
    r.semanticThreshold < -1 ||
    r.semanticThreshold > 1
  )
    throw new Error('INVALID_EXPERIMENT_RECIPE');
}
export async function recipeId(r: Recipe) {
  validateRecipe(r);
  return sha256(
    JSON.stringify([
      r.version,
      r.strategy,
      r.childTokens,
      r.parentTokens,
      r.overlapTokens,
      r.normalization,
      r.embeddingIdentity,
      r.semanticThreshold,
    ]),
  );
}
export interface ExperimentChunk extends KnowledgeChunk {
  sourceSpans: {
    pageStart: number;
    pageEnd: number;
    start: number;
    end: number;
    sourceBlock: string;
  }[];
  warnings: string[];
  recipeId: string;
}
/** Canonical source identity excludes parser/batch-local block IDs. No inferred text joins. */
export async function* canonicalBlocks(
  batches: AsyncIterable<Extraction> | Iterable<Extraction>,
) {
  let ordinal = 0,
    source: string | undefined,
    page = 0;
  for await (const batch of batches) {
    if (source && source !== batch.sourceSha256) throw new Error('MIXED_SOURCE');
    source = batch.sourceSha256;
    for (const b of batch.blocks) {
      if (b.pageStart < page || b.pageEnd < b.pageStart || b.pageEnd > batch.pageCount)
        throw new Error('INVALID_SOURCE_ORDER');
      page = b.pageStart;
      yield {
        ...b,
        extractionWarnings: [...batch.warnings],
        id: await sha256(
          JSON.stringify([
            source,
            ordinal++,
            b.text,
            b.headingPath,
            b.pageStart,
            b.pageEnd,
          ]),
        ),
      };
    }
  }
}
export type SemanticEmbedder = {
  identity: string;
  embed(text: string): Promise<number[]>;
};
const cosine = (a: number[], b: number[]) => {
  if (!a.length || a.length !== b.length || !a.concat(b).every(Number.isFinite))
    throw new Error('INVALID_SEMANTIC_VECTOR');
  const norm = Math.hypot(...a) * Math.hypot(...b);
  if (!norm) throw new Error('EMPTY_SEMANTIC_VECTOR');
  return a.reduce((s, v, i) => s + v * b[i], 0) / norm;
};

/** Bounded pending parent; checkpoints may feed this iterator without becoming boundaries. */
export async function* experimentChunks(
  batches: AsyncIterable<Extraction> | Iterable<Extraction>,
  sourceVersion: string,
  recipe: Recipe,
  embedder?: SemanticEmbedder,
): AsyncGenerator<ExperimentChunk> {
  const fingerprint = await recipeId(recipe);
  if (
    ['experimental-v2', 'experimental-v3'].includes(recipe.version) &&
    ['fixed', 'recursive'].includes(recipe.strategy)
  ) {
    yield* windowChunks(canonicalBlocks(batches), sourceVersion, recipe, fingerprint);
    return;
  }
  if (
    ['semantic', 'hybrid'].includes(recipe.strategy) &&
    (!embedder || embedder.identity !== recipe.embeddingIdentity)
  )
    throw new Error('SEMANTIC_MODEL_REQUIRED');
  let pending: Block[] = [],
    ordinal = 0,
    previous: number[] | undefined;
  const spans = new Map<string, ExperimentChunk['sourceSpans'][number]>();
  const sourceWarnings = new Set<string>();
  const flush = async () => {
    if (!pending.length) return [];
    const chunks = await chunkDocument(
      {
        schemaVersion: 1,
        sourceSha256: '0'.repeat(64),
        parser: 'experiment',
        pageCount: Math.max(...pending.map((b) => b.pageEnd)),
        warnings: [],
        blocks: pending,
      },
      `${sourceVersion}:${fingerprint}:${ordinal++}`,
      recipe,
    );
    return chunks.map((c) => ({
      ...c,
      documentVersionId: sourceVersion,
      recipeId: fingerprint,
      sourceSpans: c.blockIds.map((id) => spans.get(id)!),
      warnings: [
        ...sourceWarnings,
        ...(c.blockIds.some((id) => spans.get(id)!.start > 0)
          ? ['SPLIT_SOURCE_BLOCK_REVIEW_CONTEXT', ...contextSignals(c.content)]
          : contextSignals(c.content)),
      ],
    }));
  };
  for await (const block of canonicalBlocks(batches)) {
    const pieces: { text: string; start: number; end: number }[] = [];
    // Tables remain atomic. Other strategies may split text, retaining exact source slices.
    if (
      tokenCount(normalize([...block.headingPath, block.text].join('\n'))) >
      recipe.childTokens
    ) {
      if (
        block.kind === 'table' ||
        (recipe.version !== 'experimental-v3' &&
          ['structure', 'hierarchical', 'semantic', 'hybrid'].includes(recipe.strategy))
      )
        throw new Error('SOURCE_BLOCK_EXCEEDS_EMBEDDING_LIMIT');
      if (recipe.version === 'experimental-v3') {
        pieces.push(
          ...textWindows(block.text, block.headingPath, recipe.childTokens, 0, true).map(
            (span) => ({ ...span, text: block.text.slice(span.start, span.end) }),
          ),
        );
      } else {
        let start = 0;
        while (start < block.text.length) {
          let lo = start + 1,
            hi = block.text.length,
            end = start;
          while (lo <= hi) {
            const mid = Math.floor((lo + hi) / 2);
            if (
              tokenCount(
                normalize(
                  [...block.headingPath, block.text.slice(start, mid)].join('\n'),
                ),
              ) <= recipe.childTokens
            ) {
              end = mid;
              lo = mid + 1;
            } else hi = mid - 1;
          }
          if (end === start) throw new Error('HEADING_EXCEEDS_TOKEN_BUDGET');
          if (recipe.strategy === 'recursive' && end < block.text.length) {
            const cut = block.text.slice(start, end).search(/[.!?]\s+[^.!?]*$/);
            if (cut > 0) end = start + cut + 1;
          }
          pieces.push({ text: block.text.slice(start, end), start, end });
          start = end;
        }
      }
    } else pieces.push({ text: block.text, start: 0, end: block.text.length });
    for (const piece of pieces) {
      const unit = {
        ...block,
        text: piece.text,
        id: await sha256(`${block.id}:${piece.start}:${piece.end}`),
      };
      let semanticBoundary = false;
      if (embedder && ['semantic', 'hybrid'].includes(recipe.strategy)) {
        const vector = await embedder.embed(
          normalize([...unit.headingPath, unit.text].join('\n')),
        );
        semanticBoundary =
          !!previous && cosine(previous, vector) < recipe.semanticThreshold;
        previous = vector;
      }
      if (
        pending.length &&
        (semanticBoundary ||
          JSON.stringify(pending[0].headingPath) !== JSON.stringify(unit.headingPath) ||
          tokenCount(
            normalize(
              [...pending[0].headingPath, ...pending.map((b) => b.text), unit.text].join(
                '\n',
              ),
            ),
          ) > recipe.parentTokens)
      ) {
        yield* await flush();
        pending = [];
        spans.clear();
        sourceWarnings.clear();
      }
      if (piece.start > 0 || piece.end < block.text.length)
        sourceWarnings.add('SPLIT_SOURCE_BLOCK_REVIEW_CONTEXT');
      for (const warning of block.extractionWarnings) sourceWarnings.add(warning);
      spans.set(unit.id, {
        pageStart: unit.pageStart,
        pageEnd: unit.pageEnd,
        start: piece.start,
        end: piece.end,
        sourceBlock: block.id,
      });
      pending.push(unit);
    }
  }
  yield* await flush();
}
