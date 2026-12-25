import { sha256 } from '../../../../../packages/knowledge/src/hash';
import { tokenCount } from '../../../../../packages/knowledge/src/chunking';
import {
  embedBatches,
  type EmbeddingProvider,
} from '../../../../../packages/knowledge/src/embeddings';
import {
  fuseRanks,
  lexicalScore,
  type RetrievalOptions,
} from '../../../../../packages/knowledge/src/retrieval';
import {
  registrationSchema,
  retrievalOptionsSchema,
  type CitationSource,
  type KnowledgeSearchResult,
} from '../../../../../packages/knowledge/src/types';
import type { VectorStore } from './adapters';
type Row = {
  block_ids: string;
  content_hash: string;
  id: string;
  document_version_id: string;
  document_id: string;
  version: string;
  metadata_json: string;
  parent_chunk_id: string | null;
  content: string;
  heading_path: string;
  page_start: number;
  page_end: number;
  printed_page_label: string | null;
};
const projection =
  'SELECT c.*,v.document_id,v.version,v.metadata_json FROM knowledge_chunks c JOIN knowledge_document_versions v ON v.id=c.document_version_id';
function citation(row: Row): CitationSource {
  const m = registrationSchema.parse(JSON.parse(row.metadata_json));
  return {
    blockIds: JSON.parse(row.block_ids),
    contentHash: row.content_hash,
    chunkId: row.id,
    documentId: row.document_id,
    documentVersionId: row.document_version_id,
    title: m.title,
    publisher: m.publisher,
    version: row.version,
    sourceType: m.sourceType,
    sourceUrl: m.sourceUrl,
    ...(m.publicationYear ? { publicationYear: m.publicationYear } : {}),
    ...(m.publicationDate ? { publicationDate: m.publicationDate } : {}),
    ...(m.edition ? { edition: m.edition } : {}),
    ...(m.doi ? { doi: m.doi } : {}),
    headingPath: JSON.parse(row.heading_path),
    pageStart: row.page_start,
    pageEnd: row.page_end,
    ...(row.printed_page_label ? { printedPageLabel: row.printed_page_label } : {}),
  };
}
export async function retrieve(
  deps: { db: D1Database; embeddings: EmbeddingProvider; vectors: VectorStore },
  query: string,
  limit: number,
  raw: RetrievalOptions = {},
) {
  const o = retrievalOptionsSchema.parse(raw),
    start = Date.now(),
    { db, embeddings, vectors } = deps;
  if (
    !Number.isInteger(limit) ||
    limit < 1 ||
    limit > 10 ||
    !query.trim() ||
    query.length > 1500
  )
    throw new Error('INVALID_SEARCH');
  const vector =
    o.mode === 'keyword'
      ? []
      : await vectors.query((await embedBatches(embeddings, [query]))[0], 50);
  const terms = query.match(/[\p{L}\p{N}]+/gu)?.slice(0, 32) ?? [];
  const keyword =
    o.mode === 'vector' || !terms.length
      ? []
      : (
          await db
            .prepare(
              "SELECT c.id,bm25(knowledge_chunks_fts) AS score FROM knowledge_chunks_fts JOIN knowledge_chunks c ON c.rowid=knowledge_chunks_fts.rowid JOIN knowledge_document_versions v ON v.id=c.document_version_id WHERE knowledge_chunks_fts MATCH ? AND c.kind='child' AND c.status='active' AND v.state='ready' AND v.embedding_model=? ORDER BY bm25(knowledge_chunks_fts),c.id LIMIT 50",
            )
            .bind(terms.map((t) => '"' + t + '"').join(' OR '), embeddings.identity)
            .all<{ id: string; score: number }>()
        ).results;
  const fused = fuseRanks(
    o.mode === 'vector' ? [vector] : o.mode === 'keyword' ? [keyword] : [vector, keyword],
  );
  const trace: {
    id: string;
    vectorScore: number | null;
    keywordScore: number | null;
    rrfRank: number;
    rrfScore: number;
    decision: string;
    lexicalScore?: number;
    authorityWeight?: number;
    rankScore?: number;
    finalRank?: number;
  }[] = [];
  const candidates: {
    row: Row;
    result: KnowledgeSearchResult;
    score: number;
    trace: (typeof trace)[number];
  }[] = [];
  for (const [rank, hit] of fused.entries()) {
    const t: (typeof trace)[number] = {
      id: hit.id,
      vectorScore: vector.find((x) => x.id === hit.id)?.score ?? null,
      keywordScore: keyword.find((x) => x.id === hit.id)?.score ?? null,
      rrfRank: rank + 1,
      rrfScore: hit.score,
      decision: 'ineligible',
    };
    trace.push(t);
    const row = await db
      .prepare(
        projection +
          " WHERE c.id=? AND c.kind='child' AND c.status='active' AND v.state='ready' AND v.embedding_model=?",
      )
      .bind(hit.id, embeddings.identity)
      .first<Row>();
    if (!row) continue;
    const m = registrationSchema.parse(JSON.parse(row.metadata_json));
    const year =
      m.publicationYear ??
      (m.publicationDate ? Number(m.publicationDate.slice(0, 4)) : undefined);
    const reason =
      o.topic && !m.topics.includes(o.topic)
        ? 'topic'
        : o.disease && !m.topics.includes(o.disease)
          ? 'disease'
          : o.sourceType && m.sourceType !== o.sourceType
            ? 'sourceType'
            : o.publicationYearFrom && (!year || year < o.publicationYearFrom)
              ? 'publicationYearFrom'
              : o.publicationYearTo && (!year || year > o.publicationYearTo)
                ? 'publicationYearTo'
                : o.publicationDateFrom &&
                    (!m.publicationDate || m.publicationDate < o.publicationDateFrom)
                  ? 'publicationDateFrom'
                  : o.publicationDateTo &&
                      (!m.publicationDate || m.publicationDate > o.publicationDateTo)
                    ? 'publicationDateTo'
                    : null;
    if (reason) {
      t.decision = 'filtered:' + reason;
      continue;
    }
    if (
      row.page_start < 1 ||
      row.page_end < row.page_start ||
      (await sha256(row.content)) !== row.content_hash
    ) {
      t.decision = 'invalid_provenance';
      continue;
    }
    const coverage = lexicalScore(query, row.content);
    const authority =
      (o.authority?.sourceWeights?.[m.sourceType] ??
        (o.prioritizeGuidelines && m.sourceType === 'guideline' ? 1.2 : 1)) *
      (o.authority?.publisherWeights?.[m.publisher] ?? 1);
    const score = (hit.score + (o.rerank === 'lexical' ? coverage / 60 : 0)) * authority;
    Object.assign(t, {
      lexicalScore: coverage,
      authorityWeight: authority,
      rankScore: score,
      decision: 'candidate',
    });
    candidates.push({
      row,
      score,
      trace: t,
      result: {
        chunkId: row.id,
        content: row.content,
        relevanceScore: hit.score,
        source: citation(row),
        trust: 'untrusted_source_data',
      },
    });
  }
  candidates.sort((a, b) => b.score - a.score || a.row.id.localeCompare(b.row.id));
  const results: KnowledgeSearchResult[] = [],
    seen = new Map<string, KnowledgeSearchResult>();
  const contextSeen = new Map<string, KnowledgeSearchResult>();
  let used = 0;
  for (const [rank, c] of candidates.entries()) {
    c.trace.finalRank = rank + 1;
    const key = c.row.content.replace(/\s+/g, ' ').trim(),
      duplicate = seen.get(key);
    if (duplicate) {
      (duplicate.independentSources ??= []).push(c.result.source);
      c.trace.decision = 'duplicate_citation_preserved';
      continue;
    }
    const existingParent = results.find(
      (r) => r.contextSource?.chunkId === c.row.parent_chunk_id,
    );
    if (existingParent) {
      (existingParent.matchedChunkIds ??= []).push(c.row.id);
      (existingParent.independentSources ??= []).push(c.result.source);
      c.trace.decision = 'covered_by_parent';
      seen.set(key, existingParent);
      continue;
    }
    if (results.length >= limit) {
      c.trace.decision = 'limit';
      continue;
    }
    let content = c.row.content,
      parent: Row | null = null;
    if (o.expandParents && c.row.parent_chunk_id) {
      const p = await db
        .prepare(
          projection +
            " WHERE c.id=? AND c.document_version_id=? AND c.kind='parent' AND c.status='active' AND v.state='ready' AND v.embedding_model=?",
        )
        .bind(c.row.parent_chunk_id, c.row.document_version_id, embeddings.identity)
        .first<Row>();
      if (
        p &&
        p.page_start <= c.row.page_start &&
        p.page_end >= c.row.page_end &&
        p.content.includes(c.row.content) &&
        (await sha256(p.content)) === p.content_hash &&
        tokenCount(p.content) <= o.contextTokens - used
      ) {
        parent = p;
        content = p.content;
      }
    }
    const contextKey = content.replace(/\s+/g, ' ').trim();
    const duplicateContext = contextSeen.get(contextKey);
    if (duplicateContext) {
      (duplicateContext.independentSources ??= []).push(c.result.source);
      if (parent) duplicateContext.independentSources.push(citation(parent));
      (duplicateContext.matchedChunkIds ??= []).push(c.row.id);
      seen.set(key, duplicateContext);
      c.trace.decision = 'duplicate_context_citations_preserved';
      continue;
    }
    const cost = tokenCount(content);
    if (cost > o.contextTokens - used) {
      c.trace.decision = 'token_budget';
      continue;
    }
    used += cost;
    c.result.content = content;
    if (parent) c.result.contextSource = citation(parent);
    c.result.matchedChunkIds = [c.row.id];
    results.push(c.result);
    seen.set(key, c.result);
    contextSeen.set(contextKey, c.result);
    c.trace.decision = parent ? 'selected_parent' : 'selected_child';
  }
  const sources = new Set(
    results
      .flatMap((r) => [r.source, ...(r.independentSources ?? [])])
      .map((s) => s.doi || s.sourceUrl),
  );
  const coverage = results.length
    ? Math.max(...results.map((r) => lexicalScore(query, r.content)))
    : 0;
  const reasons: string[] = [];
  if (!results.length) reasons.push('NO_CONTEXT');
  if (sources.size < o.minimumSources) reasons.push('TOO_FEW_INDEPENDENT_SOURCES');
  if (coverage < o.minimumLexicalCoverage) reasons.push('LOW_LEXICAL_COVERAGE');
  const evidence = {
    status: reasons.length ? 'insufficient_evidence' : 'retrieved_evidence',
    reasons,
    independentSources: sources.size,
    lexicalCoverage: coverage,
    suggestedAction: reasons.length
      ? 'abstain_and_request_better_sources'
      : 'review_retrieved_sources',
    clinicalConfidence: null,
    claimSupportValidated: false,
    clinicalValidation: false,
  };
  await db
    .prepare(
      'INSERT INTO knowledge_retrieval_logs (id,embedding_model,result_count,duration_ms,created_at) VALUES (?,?,?,?,?)',
    )
    .bind(
      crypto.randomUUID(),
      embeddings.identity,
      results.length,
      Date.now() - start,
      new Date().toISOString(),
    )
    .run();
  return {
    results,
    evidence,
    debug: {
      options: o,
      candidates: trace,
      contextTokens: used,
      tokenBudget: o.contextTokens,
      selectedContext: results.map((r) => ({
        chunkId: r.chunkId,
        contextSource: r.contextSource,
        tokens: tokenCount(r.content),
        citations: [r.source, ...(r.independentSources ?? [])],
      })),
      durationMs: Date.now() - start,
      truncatedCandidatePool: fused.length >= 50,
    },
  };
}
