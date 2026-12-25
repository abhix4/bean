import { describe, it, expect } from 'vitest';
import {
  defaultRecipe,
  experimentChunks,
  recipeId,
} from '../../packages/knowledge/src/recipes';
import type { Extraction } from '../../packages/knowledge/src/types';
const source: Extraction = {
  schemaVersion: 1,
  sourceSha256: 'a'.repeat(64),
  parser: 'synthetic',
  pageCount: 4,
  warnings: [],
  blocks: Array.from({ length: 24 }, (_, i) => ({
    id: `b${i}`,
    kind: 'text' as const,
    text:
      `Synthetic block ${i}. Preserve 2.5 mg/dL unless excluded. ` +
      'Example text. '.repeat(10),
    headingPath: ['Section'],
    pageStart: Math.floor(i / 6) + 1,
    pageEnd: Math.floor(i / 6) + 1,
  })),
};
const collect = async (batches: Extraction[], recipe = defaultRecipe) => {
  const out = [];
  for await (const c of experimentChunks(batches, 'v', recipe)) out.push(c);
  return out;
};
describe('experimental recipes', () => {
  it('ignores extraction batch partitions and batch-local block IDs', async () => {
    const batches = [0, 6, 12, 18].map((start) => ({
      ...source,
      blocks: source.blocks
        .slice(start, start + 6)
        .map((b, i) => ({ ...b, id: `local-${i}` })),
    }));
    expect(await collect(batches)).toEqual(await collect([source]));
  });
  it('keeps source version separate from experiment recipe identity', async () => {
    for (const strategy of ['hierarchical', 'structure', 'fixed', 'recursive'] as const) {
      const chunks = await collect([source], { ...defaultRecipe, strategy });
      expect(chunks.every((c) => c.documentVersionId === 'v')).toBe(true);
    }
  });
  it('fingerprints each configuration and model change', async () => {
    const id = await recipeId(defaultRecipe);
    for (const change of [
      { childTokens: 384 },
      { overlapTokens: 32 },
      { embeddingIdentity: 'other' },
      { strategy: 'fixed' as const },
    ])
      expect(await recipeId({ ...defaultRecipe, ...change })).not.toBe(id);
  });
  it('keeps exact source slices and bounded children in splitting baselines', async () => {
    const input = {
      ...source,
      blocks: [
        {
          ...source.blocks[0],
          text: 'Example 2.5 mg/dL; exception applies. '.repeat(100),
        },
      ],
    };
    const chunks = await collect([input], {
      ...defaultRecipe,
      strategy: 'fixed',
      childTokens: 128,
    });
    const unique = new Map(
      chunks
        .filter((c) => c.kind === 'parent')
        .flatMap((c) => c.sourceSpans.map((s) => [s.start, s] as const)),
    );
    expect(
      [...unique.values()]
        .sort((a, b) => a.start - b.start)
        .map((s) => input.blocks[0].text.slice(s.start, s.end))
        .join(''),
    ).toBe(input.blocks[0].text);
    expect(
      chunks.filter((c) => c.kind === 'child').every((c) => c.tokenCount <= 128),
    ).toBe(true);
  });
  it('retains extraction warnings and exercises semantic boundaries', async () => {
    const chunks = [];
    for await (const c of experimentChunks(
      [{ ...source, warnings: ['OCR_REVIEW'] }],
      'v',
      { ...defaultRecipe, strategy: 'semantic' },
      {
        identity: defaultRecipe.embeddingIdentity,
        async embed(text) {
          return text.includes('block 0.') ? [1, 0] : [0, 1];
        },
      },
    ))
      chunks.push(c);
    expect(chunks.every((c) => c.warnings.includes('OCR_REVIEW'))).toBe(true);
    expect(chunks.filter((c) => c.kind === 'parent').length).toBeGreaterThan(1);
  });
  it('rejects oversized tables and missing semantic models', async () => {
    await expect(
      collect([
        {
          ...source,
          blocks: [{ ...source.blocks[0], kind: 'table', text: 'value '.repeat(1000) }],
        },
      ]),
    ).rejects.toThrow('SOURCE_BLOCK');
    await expect(
      collect([source], { ...defaultRecipe, strategy: 'semantic' }),
    ).rejects.toThrow('SEMANTIC_MODEL_REQUIRED');
  });
});
