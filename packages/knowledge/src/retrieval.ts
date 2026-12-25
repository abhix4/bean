/** Engineering ranking signals, never calibrated medical confidence. */
import type { z } from 'zod';
import type { retrievalOptionsSchema } from './types.ts';
export type RetrievalOptions = z.input<typeof retrievalOptionsSchema>;
export function fuseRanks(lists: { id: string }[][], k = 60) {
  const scores = new Map<string, number>();
  for (const list of lists)
    for (const [rank, item] of [
      ...new Map(list.map((x) => [x.id, x])).values(),
    ].entries())
      scores.set(item.id, (scores.get(item.id) ?? 0) + 1 / (k + rank + 1));
  return [...scores]
    .map(([id, score]) => ({ id, score }))
    .sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));
}
export function lexicalScore(query: string, content: string) {
  const terms = [...new Set(query.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [])];
  const words = new Set(content.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []);
  return terms.filter((t) => words.has(t)).length / Math.max(1, terms.length);
}
