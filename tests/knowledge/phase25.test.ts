import { describe, it, expect } from 'vitest';
import { textWindows } from '../../packages/knowledge/src/windows';
import {
  locateQuote,
  verifyPassages,
  passageCoverage,
  scoreChunks,
} from '../../packages/knowledge/src/passages';
import { duplicateReport, capacityReport } from '../../packages/knowledge/src/capacity';
import {
  defaultRecipe,
  experimentChunks,
  type ExperimentChunk,
} from '../../packages/knowledge/src/recipes';
import { tokenCount } from '../../packages/knowledge/src/chunking';
import type { Block, Extraction } from '../../packages/knowledge/src/types';
const block: Block = {
  id: 'b',
  kind: 'text',
  text: 'Use 2.5 mg only if eligible. Do not use otherwise.',
  headingPath: ['Section'],
  pageStart: 1,
  pageEnd: 1,
};
const extraction: Extraction = {
  schemaVersion: 1,
  sourceSha256: 'a'.repeat(64),
  parser: 'synthetic',
  pageCount: 1,
  blocks: [block],
  warnings: [],
};
const collect = async (strategy: 'fixed' | 'recursive', input = extraction) => {
  const rows: ExperimentChunk[] = [];
  for await (const c of experimentChunks([input], 'v', {
    ...defaultRecipe,
    strategy,
    childTokens: 32,
    overlapTokens: 0,
  }))
    rows.push(c);
  return rows;
};
describe('source-span judgments and distinct window strategies', () => {
  it('maps whitespace-equivalent text to exact original offsets and rejects ambiguous matches', () => {
    expect(locateQuote('A\n  B C', 'A B')).toEqual({ start: 0, end: 5 });
    expect(() => locateQuote('same same', 'same')).toThrow('AMBIGUOUS');
    expect(() =>
      verifyPassages([{ id: 'p', source: 's', page: 2, quote: 'Use' }], [block], 's'),
    ).toThrow('UNVERIFIED');
  });
  it('does not inflate passage recall for duplicate retrieval hits and supports cumulative span coverage', async () => {
    const chunks = await collect('fixed');
    const child = chunks.find((c) => c.kind === 'child')!;
    const passage = {
      id: 'p',
      source: 'v',
      page: 1,
      quote: block.text,
      sourceBlock: child.sourceSpans[0].sourceBlock,
      start: 0,
      end: block.text.length,
    };
    expect(passageCoverage(child, passage)).toBe(1);
    expect(
      passageCoverage({ ...child, documentVersionId: 'other-edition' }, passage),
    ).toBe(0);
    expect(scoreChunks([child, child], [{ passage, relevance: 1 }], 3).recall).toBe(1);
    const partial = { ...child, sourceSpans: [{ ...child.sourceSpans[0], end: 10 }] };
    expect(scoreChunks([partial], [{ passage, relevance: 1 }], 1).recall).toBe(0);
    const rest = { ...child, sourceSpans: [{ ...child.sourceSpans[0], start: 10 }] };
    expect(
      scoreChunks([partial, rest], [{ passage, relevance: 1 }], 2).spanCoverageRecall,
    ).toBe(1);
  });
  it('fixed windows and recursive separators produce distinct bounded boundaries with real overlap', () => {
    const text = (
      'A moderately long sentence with important conditions.\n\n' +
      'Another paragraph containing a different exception.\n\n'
    ).repeat(12);
    const fixed = textWindows(text, [], 32, 5, false),
      recursive = textWindows(text, [], 32, 5, true);
    expect(fixed).not.toEqual(recursive);
    for (const spans of [fixed, recursive]) {
      expect(spans[0].start).toBe(0);
      expect(spans.at(-1)!.end).toBe(text.length);
      for (let i = 0; i < spans.length; i++) {
        const span = spans[i];
        expect(tokenCount(text.slice(span.start, span.end))).toBeLessThanOrEqual(32);
        if (i) expect(span.start).toBeLessThanOrEqual(spans[i - 1].end);
      }
    }
  });
  it('splits across small source blocks while preserving their character offsets', async () => {
    const input = {
      ...extraction,
      blocks: Array.from({ length: 20 }, (_, i) => ({
        ...block,
        id: `b${i}`,
        text: `Paragraph ${i} has separate source provenance.`,
      })),
    };
    const chunks = await collect('fixed', input);
    expect(chunks.some((c) => c.kind === 'child' && c.sourceSpans.length > 1)).toBe(true);
  });
  it('reports duplicates without removing independent citations and estimates only configured budgets', () => {
    const blocks = [block, { ...block, id: 'other', pageStart: 2, pageEnd: 2 }];
    expect(duplicateReport(blocks).exactGroups).toEqual([[0, 1]]);
    expect(duplicateReport(blocks).duplicateBlockPercent).toBe(50);
    expect(blocks).toHaveLength(2);
    expect(capacityReport(blocks, []).fitsConfiguredBudget).toBeNull();
  });
});

it('v3 splits oversized prose without changing its source and leaves the baseline rejection intact', async () => {
  const input = {
    ...extraction,
    blocks: [
      {
        ...block,
        text: 'A source recommendation applies only when eligible. Exceptions require review. '.repeat(
          90,
        ),
      },
    ],
  };
  const { chunkDocument } = await import('../../packages/knowledge/src/chunking');
  await expect(chunkDocument(input, 'v')).rejects.toThrow(
    'SOURCE_BLOCK_EXCEEDS_EMBEDDING_LIMIT',
  );
  for (const strategy of ['hierarchical', 'semantic'] as const) {
    const chunks: ExperimentChunk[] = [];
    for await (const c of experimentChunks(
      [input],
      'v',
      { ...defaultRecipe, version: 'experimental-v3', strategy },
      {
        identity: defaultRecipe.embeddingIdentity,
        async embed() {
          return [1, 0];
        },
      },
    ))
      chunks.push(c);
    const children = chunks.filter((c) => c.kind === 'child');
    expect(children.length).toBeGreaterThan(1);
    expect(children.every((c) => c.tokenCount <= 480)).toBe(true);
    expect(
      children.every((c) => c.warnings.includes('SPLIT_SOURCE_BLOCK_REVIEW_CONTEXT')),
    ).toBe(true);
    for (const c of children)
      for (const span of c.sourceSpans)
        expect(c.content).toContain(input.blocks[0].text.slice(span.start, span.end));
    const spans = [
      ...new Map(
        children.flatMap((c) => c.sourceSpans.map((s) => [s.start, s] as const)),
      ).values(),
    ].sort((a, b) => a.start - b.start);
    let covered = 0;
    for (const span of spans) {
      expect(span.start).toBeLessThanOrEqual(covered);
      covered = Math.max(covered, span.end);
    }
    expect(covered).toBe(input.blocks[0].text.length);
  }
});
