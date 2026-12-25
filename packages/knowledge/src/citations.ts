import type { CitationSource, KnowledgeSearchResult } from './types.ts';
/** Membership and exact provenance equality; never clinical claim entailment. */
export function validateCitation(
  citation: CitationSource,
  retrieved: KnowledgeSearchResult[],
) {
  const canonical = (c: CitationSource) =>
    JSON.stringify(Object.entries(c).sort(([a], [b]) => a.localeCompare(b)));
  return retrieved
    .flatMap((r) => [
      r.source,
      ...(r.independentSources ?? []),
      ...(r.contextSource ? [r.contextSource] : []),
    ])
    .some((s) => canonical(s) === canonical(citation));
}
