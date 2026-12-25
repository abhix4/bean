import { normalize, tokenCount } from './chunking.ts';
import type { KnowledgeChunk, Block } from './types.ts';
/** Reporting only: preserve every source citation; never merge or remove content. */
export function duplicateReport(blocks: Block[]) {
  const exact = new Map<string, number[]>();
  blocks.forEach((b, i) => {
    const key = b.text;
    exact.set(key, [...(exact.get(key) || []), i]);
  });
  const exactGroups = [...exact.values()].filter((g) => g.length > 1);
  const near: { a: number; b: number; similarity: number }[] = [];
  const shingles = (text: string) => {
    const words = normalize(text).toLowerCase().split(' ');
    return new Set(words.slice(0, -2).map((_, i) => words.slice(i, i + 3).join(' ')));
  };
  // Explicit cap makes quadratic reporting safe on a small development corpus.
  const cap = 1000,
    sets = blocks.slice(0, cap).map((b) => shingles(b.text));
  for (let a = 0; a < sets.length; a++)
    for (let b = a + 1; b < sets.length; b++) {
      if (
        normalize(blocks[a].text) === normalize(blocks[b].text) ||
        !sets[a].size ||
        !sets[b].size
      )
        continue;
      if (
        Math.min(sets[a].size, sets[b].size) / Math.max(sets[a].size, sets[b].size) <
        0.8
      )
        continue;
      const intersection = [...sets[a]].filter((s) => sets[b].has(s)).length;
      const similarity = intersection / (sets[a].size + sets[b].size - intersection);
      if (similarity >= 0.8) near.push({ a, b, similarity });
    }
  return {
    exactGroups,
    nearDuplicates: near,
    duplicateBlockPercent: blocks.length
      ? (exactGroups.reduce((n, g) => n + g.length - 1, 0) / blocks.length) * 100
      : 0,
    possiblePageFurniture: exactGroups.filter(
      (g) =>
        new Set(g.map((i) => blocks[i].pageStart)).size > 1 &&
        blocks[g[0]].text.length < 200,
    ),
    nearComparisonTruncated: blocks.length > cap,
  };
}
export function capacityReport(
  blocks: Block[],
  chunks: KnowledgeChunk[],
  budget?: { maxStoredDimensions: number; maxLocalBytes: number },
) {
  const children = chunks.filter((c) => c.kind === 'child'),
    counts = children.map((c) => c.tokenCount);
  const sourceBytes = new TextEncoder().encode(JSON.stringify(blocks)).length;
  const chunkBytes = new TextEncoder().encode(JSON.stringify(chunks)).length;
  const vectorBytes = children.length * 768 * 4,
    dimensions = children.length * 768;
  return {
    extractedTokens: blocks.reduce((n, b) => n + Math.max(0, tokenCount(b.text) - 2), 0),
    parents: chunks.length - children.length,
    children: children.length,
    averageChildTokens: children.length
      ? counts.reduce((a, b) => a + b, 0) / children.length
      : 0,
    maxChildTokens: Math.max(0, ...counts),
    tokenUtilization512: children.length
      ? counts.reduce((a, b) => a + b, 0) / (children.length * 512)
      : 0,
    duplicates: duplicateReport(blocks),
    estimated: {
      embeddingDimensions: 768,
      storedDimensions: dimensions,
      float32VectorBytes: vectorBytes,
      jsonSourceBytes: sourceBytes,
      jsonChunkBytes: chunkBytes,
      localBytes: sourceBytes + chunkBytes + vectorBytes,
      cloudVectorStoredDimensions: dimensions,
      cloudEmbeddingTokens: counts.reduce((a, b) => a + b, 0),
      cloudD1ChunkRows: chunks.length,
    },
    fitsConfiguredBudget: budget
      ? dimensions <= budget.maxStoredDimensions &&
        sourceBytes + chunkBytes + vectorBytes <= budget.maxLocalBytes
      : null,
    limitations: [
      'Excludes SQLite/index/metadata and allocator overhead',
      'No account baseline: does not authorize cloud synchronization',
      'Near duplicates and page furniture are review candidates only',
    ],
  };
}
