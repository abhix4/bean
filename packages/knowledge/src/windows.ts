/** Exact-character windows. Text is never decoded from tokens or rewritten. */
import { tokenCount, normalize } from './chunking.ts';
import { sha256 } from './hash.ts';
import { contextSignals } from './evaluation.ts';
import type { Recipe, ExperimentChunk } from './recipes.ts';
import type { Block } from './types.ts';

export function textWindows(
  text: string,
  headings: string[],
  limit: number,
  overlap: number,
  recursive: boolean,
) {
  const count = (s: string) => tokenCount(normalize([...headings, s].join('\n')));
  const result: { start: number; end: number }[] = [];
  let start = 0;
  while (start < text.length) {
    let end = start;
    // Word boundaries make count monotonic in almost all text; verify the final actual encoding below.
    let lo = start + 1,
      hi = text.length;
    while (lo <= hi) {
      const mid = Math.floor((lo + hi) / 2);
      if (count(text.slice(start, mid)) <= limit) {
        end = mid;
        lo = mid + 1;
      } else hi = mid - 1;
    }
    while (end > start && count(text.slice(start, end)) > limit) end--;
    if (end === start) throw new Error('HEADING_EXCEEDS_TOKEN_BUDGET');
    if (recursive && end < text.length) {
      const prefix = text.slice(start, end);
      for (const separator of [/\n\s*\n/g, /[.!?](?:\s+|$)/g, /\n/g, /\s+/g]) {
        const matches = [...prefix.matchAll(separator)];
        const last = matches.at(-1);
        if (last && last.index! + last[0].length > prefix.length / 3) {
          end = start + last.index! + last[0].length;
          break;
        }
      }
    }
    result.push({ start, end });
    if (end === text.length) break;
    let next = end;
    if (overlap) {
      // Overlap budget excludes headings and special tokens and always advances.
      let left = start + 1,
        right = end;
      while (left <= right) {
        const mid = Math.floor((left + right) / 2);
        if (tokenCount(text.slice(mid, end)) - 2 <= overlap) {
          next = mid;
          right = mid - 1;
        } else left = mid + 1;
      }
    }
    start = Math.max(start + 1, next);
  }
  return result;
}
export async function* windowChunks(
  blocks: AsyncIterable<Block & { extractionWarnings: string[] }>,
  version: string,
  recipe: Recipe,
  fingerprint: string,
): AsyncGenerator<ExperimentChunk> {
  type Input = Block & { extractionWarnings: string[] };
  let ordinal = 0,
    pending: Input[] = [];
  const render = async (group: Input[]) => {
    if (!group.length) return [];
    let text = '';
    const mapping = group.map((block, i) => {
      if (i) text += '\n\n';
      const start = text.length;
      text += block.text;
      return { block, start, end: text.length };
    });
    const chunks: ExperimentChunk[] = [];
    const headings = group[0].headingPath;
    for (const parentSpan of textWindows(text, headings, recipe.parentTokens, 0, false)) {
      const make = async (
        start: number,
        end: number,
        kind: 'parent' | 'child',
        parentChunkId: string | null,
      ): Promise<ExperimentChunk> => {
        const content = text.slice(start, end),
          retrievalText = normalize([...headings, content].join('\n'));
        const touched = mapping.filter((m) => m.start < end && m.end > start);
        const sourceSpans = touched.map((m) => ({
          sourceBlock: m.block.id,
          pageStart: m.block.pageStart,
          pageEnd: m.block.pageEnd,
          start: Math.max(start, m.start) - m.start,
          end: Math.min(end, m.end) - m.start,
        }));
        const contentHash = await sha256(content);
        return {
          id: await sha256(
            JSON.stringify([version, fingerprint, sourceSpans, kind, ordinal++]),
          ),
          documentVersionId: version,
          parentChunkId,
          kind,
          content,
          retrievalText,
          contentHash,
          tokenCount: tokenCount(retrievalText),
          headingPath: headings,
          pageStart: Math.min(...sourceSpans.map((s) => s.pageStart)),
          pageEnd: Math.max(...sourceSpans.map((s) => s.pageEnd)),
          blockIds: touched.map((m) => m.block.id),
          recipeId: fingerprint,
          sourceSpans,
          warnings: [
            ...new Set(touched.flatMap((m) => m.block.extractionWarnings)),
            ...contextSignals(content),
            ...(touched.some((m) => start > m.start || end < m.end)
              ? ['SPLIT_SOURCE_BLOCK_REVIEW_CONTEXT']
              : []),
          ],
        };
      };
      const parent = await make(parentSpan.start, parentSpan.end, 'parent', null);
      chunks.push(parent);
      for (const child of textWindows(
        parent.content,
        headings,
        recipe.childTokens,
        recipe.overlapTokens,
        recipe.strategy === 'recursive',
      ))
        chunks.push(
          await make(
            parentSpan.start + child.start,
            parentSpan.start + child.end,
            'child',
            parent.id,
          ),
        );
    }
    return chunks;
  };
  for await (const block of blocks) {
    const count = tokenCount(normalize([...block.headingPath, block.text].join('\n')));
    if (block.kind === 'table' && count > recipe.childTokens)
      throw new Error('SOURCE_BLOCK_EXCEEDS_EMBEDDING_LIMIT');
    if (
      pending.length &&
      (block.kind === 'table' ||
        JSON.stringify(pending[0].headingPath) !== JSON.stringify(block.headingPath) ||
        tokenCount(
          normalize(
            [...block.headingPath, ...pending.map((b) => b.text), block.text].join('\n'),
          ),
        ) > recipe.parentTokens)
    ) {
      yield* await render(pending);
      pending = [];
    }
    pending.push(block);
    if (block.kind === 'table' || count > recipe.parentTokens) {
      yield* await render(pending);
      pending = [];
    }
  }
  yield* await render(pending);
}
