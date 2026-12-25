import type { Block } from './types.ts';
import type { ExperimentChunk } from './recipes.ts';
export interface Passage {
  id: string;
  source: string;
  page: number;
  quote: string;
  qualifier?: string;
}
export interface VerifiedPassage extends Passage {
  sourceBlock: string;
  start: number;
  end: number;
}
/** Whitespace-equivalent exact match mapped back to the untouched source characters. */
export function locateQuote(text: string, quote: string) {
  const chars: string[] = [],
    starts: number[] = [],
    ends: number[] = [];
  for (const match of text.matchAll(/\s+|\S/g)) {
    chars.push(/^\s/.test(match[0]) ? ' ' : match[0]);
    starts.push(match.index!);
    ends.push(match.index! + match[0].length);
  }
  const needle = quote.replace(/\s+/g, ' ').trim(),
    haystack = chars.join('');
  const index = haystack.indexOf(needle);
  if (index < 0 || haystack.indexOf(needle, index + 1) >= 0)
    throw new Error('PASSAGE_MISSING_OR_AMBIGUOUS');
  return { start: starts[index], end: ends[index + needle.length - 1] };
}
export function verifyPassages(
  passages: Passage[],
  blocks: Block[],
  source: string,
): VerifiedPassage[] {
  return passages
    .filter((p) => p.source === source)
    .map((p) => {
      const matches = blocks
        .filter(
          (b) =>
            b.pageStart === p.page &&
            b.pageEnd === p.page &&
            b.text.replace(/\s+/g, ' ').includes(p.quote.replace(/\s+/g, ' ').trim()),
        )
        .map((b) => ({ ...p, ...locateQuote(b.text, p.quote), sourceBlock: b.id }));
      if (matches.length !== 1) throw new Error(`UNVERIFIED_PASSAGE:${p.id}`);
      if (p.qualifier && !p.quote.includes(p.qualifier))
        throw new Error(`QUALIFIER_OUTSIDE_PASSAGE:${p.id}`);
      return matches[0];
    });
}
export function passageCoverage(chunk: ExperimentChunk, passage: VerifiedPassage) {
  if (chunk.documentVersionId !== passage.source) return 0;
  const intervals = chunk.sourceSpans
    .filter((s) => s.sourceBlock === passage.sourceBlock)
    .map((s) => [Math.max(s.start, passage.start), Math.min(s.end, passage.end)])
    .filter(([a, b]) => b > a)
    .sort((a, b) => a[0] - b[0]);
  let end = passage.start,
    covered = 0;
  for (const [a, b] of intervals) {
    if (b > end) {
      covered += b - Math.max(a, end);
      end = b;
    }
  }
  return covered / (passage.end - passage.start);
}
/** Each retrieved chunk remains a rank. Duplicate hits cannot inflate passage recall. */
export function scoreChunks(
  chunks: ExperimentChunk[],
  relevant: { passage: VerifiedPassage; relevance: number }[],
  k: number,
  allChunks = chunks,
) {
  if (!relevant.length || !Number.isInteger(k) || k < 1)
    throw new Error('INVALID_PASSAGE_SCORING');
  const grade = (chunk: ExperimentChunk) =>
    Math.max(
      0,
      ...relevant
        .filter((p) => passageCoverage(chunk, p.passage) >= 1)
        .map((p) => p.relevance),
    );
  const top = chunks.slice(0, k),
    seen = new Set<string>();
  let hitChunks = 0,
    first = 0;
  top.forEach((c, i) => {
    const hits = relevant.filter((p) => passageCoverage(c, p.passage) >= 1);
    if (hits.length) {
      hitChunks++;
      if (!first) first = i + 1;
    }
    hits.forEach((p) => seen.add(p.passage.id));
  });
  const dcg = (grades: number[]) =>
    grades.reduce((s, g, i) => s + (2 ** g - 1) / Math.log2(i + 2), 0);
  const ideal = dcg(
    allChunks
      .map(grade)
      .sort((a, b) => b - a)
      .slice(0, k),
  );

  return {
    recall: seen.size / relevant.length,
    precision: hitChunks / k,
    mrr: first ? 1 / first : 0,
    ndcg: ideal ? dcg(top.map(grade)) / ideal : 0,
    spanCoverageRecall:
      relevant.filter(
        (p) =>
          passageCoverage(
            {
              documentVersionId: p.passage.source,
              sourceSpans: top
                .filter((c) => c.documentVersionId === p.passage.source)
                .flatMap((c) => c.sourceSpans),
            } as ExperimentChunk,
            p.passage,
          ) >= 1,
      ).length / relevant.length,
  };
}
