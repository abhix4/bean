// Dedicated KNOWLEDGE_DB only. No patient tables or patient foreign keys.
import {
  sqliteTable,
  text,
  integer,
  real,
  index,
  uniqueIndex,
  primaryKey,
  type AnySQLiteColumn,
} from 'drizzle-orm/sqlite-core';
export const knowledgeSources = sqliteTable('knowledge_sources', {
  id: text('id').primaryKey(),
  publisher: text('publisher').notNull(),
  sourceType: text('source_type').notNull(),
  sourceUrl: text('source_url').notNull().unique(),
  license: text('license').notNull(),
  licenseUrl: text('license_url').notNull(),
  rightsConfirmedBy: text('rights_confirmed_by').notNull(),
  createdAt: text('created_at').notNull(),
});
export const knowledgeDocuments = sqliteTable(
  'knowledge_documents',
  {
    id: text('id').primaryKey(),
    sourceId: text('source_id')
      .notNull()
      .references(() => knowledgeSources.id),
    title: text('title').notNull(),
    createdAt: text('created_at').notNull(),
  },
  (t) => [index('knowledge_document_source').on(t.sourceId)],
);
export const knowledgeDocumentVersions = sqliteTable(
  'knowledge_document_versions',
  {
    id: text('id').primaryKey(),
    documentId: text('document_id')
      .notNull()
      .references(() => knowledgeDocuments.id),
    version: text('version').notNull(),
    checksum: text('checksum').notNull(),
    originalKey: text('original_key').notNull(),
    metadataJson: text('metadata_json').notNull(),
    state: text('state').notNull().default('uploaded'),
    embeddingModel: text('embedding_model'),
    chunkCount: integer('chunk_count').notNull().default(0),
    extractionHash: text('extraction_hash'),
    ingestionToken: text('ingestion_token'),
    manifestKey: text('manifest_key'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (t) => [
    uniqueIndex('knowledge_document_version').on(t.documentId, t.version),
    index('knowledge_version_state').on(t.state),
    index('knowledge_version_checksum').on(t.checksum),
  ],
);
export const knowledgeChunks = sqliteTable(
  'knowledge_chunks',
  {
    id: text('id').primaryKey(),
    documentVersionId: text('document_version_id')
      .notNull()
      .references(() => knowledgeDocumentVersions.id),
    parentChunkId: text('parent_chunk_id').references(
      (): AnySQLiteColumn => knowledgeChunks.id,
    ),
    kind: text('kind').notNull(),
    content: text('content').notNull(),
    retrievalText: text('retrieval_text').notNull(),
    headingPath: text('heading_path').notNull(),
    pageStart: integer('page_start').notNull(),
    pageEnd: integer('page_end').notNull(),
    printedPageLabel: text('printed_page_label'),
    blockIds: text('block_ids').notNull(),
    contentHash: text('content_hash').notNull(),
    tokenCount: integer('token_count').notNull(),
    status: text('status').notNull().default('draft'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (t) => [
    index('knowledge_chunks_version').on(t.documentVersionId, t.kind),
    index('knowledge_chunks_parent').on(t.parentChunkId),
  ],
);
export const knowledgeTopics = sqliteTable('knowledge_topics', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  parentId: text('parent_id').references((): AnySQLiteColumn => knowledgeTopics.id),
});
export const knowledgeChunkTopics = sqliteTable(
  'knowledge_chunk_topics',
  {
    chunkId: text('chunk_id')
      .notNull()
      .references(() => knowledgeChunks.id, { onDelete: 'cascade' }),
    topicId: text('topic_id')
      .notNull()
      .references(() => knowledgeTopics.id),
  },
  (t) => [
    primaryKey({ columns: [t.chunkId, t.topicId] }),
    index('knowledge_topics_chunk').on(t.topicId),
  ],
);
export const knowledgeIngestionJobs = sqliteTable(
  'knowledge_ingestion_jobs',
  {
    id: text('id').primaryKey(),
    documentVersionId: text('document_version_id')
      .notNull()
      .references(() => knowledgeDocumentVersions.id),
    state: text('state').notNull(),
    attempt: integer('attempt').notNull().default(1),
    errorCode: text('error_code'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (t) => [index('knowledge_jobs_version').on(t.documentVersionId)],
);
export const knowledgeIngestionEvents = sqliteTable(
  'knowledge_ingestion_events',
  {
    id: text('id').primaryKey(),
    jobId: text('job_id')
      .notNull()
      .references(() => knowledgeIngestionJobs.id),
    stage: text('stage').notNull(),
    code: text('code'),
    createdAt: text('created_at').notNull(),
  },
  (t) => [index('knowledge_events_job').on(t.jobId)],
);
export const knowledgeReviews = sqliteTable('knowledge_reviews', {
  id: text('id').primaryKey(),
  documentVersionId: text('document_version_id')
    .notNull()
    .references(() => knowledgeDocumentVersions.id),
  reviewerId: text('reviewer_id').notNull(),
  decision: text('decision').notNull(),
  notes: text('notes').notNull(),
  extractionHash: text('extraction_hash').notNull(),
  createdAt: text('created_at').notNull(),
});
export const knowledgeRetrievalLogs = sqliteTable('knowledge_retrieval_logs', {
  id: text('id').primaryKey(),
  embeddingModel: text('embedding_model').notNull(),
  resultCount: integer('result_count').notNull(),
  durationMs: integer('duration_ms').notNull(),
  createdAt: text('created_at').notNull(),
});
export const knowledgeEvaluationCases = sqliteTable('knowledge_evaluation_cases', {
  id: text('id').primaryKey(),
  question: text('question').notNull(),
  expectedChunkIds: text('expected_chunk_ids').notNull(),
  reviewClass: text('review_class').notNull(),
  createdAt: text('created_at').notNull(),
});
export const knowledgeEvaluationResults = sqliteTable('knowledge_evaluation_results', {
  id: text('id').primaryKey(),
  caseId: text('case_id')
    .notNull()
    .references(() => knowledgeEvaluationCases.id),
  runId: text('run_id').notNull(),
  metricsJson: text('metrics_json').notNull(),
  latencyMs: real('latency_ms').notNull(),
  createdAt: text('created_at').notNull(),
});
// Development-only exact cosine index. Cloud deployments use Vectorize instead.
export const knowledgeDevVectors = sqliteTable('knowledge_dev_vectors', {
  id: text('id')
    .primaryKey()
    .references(() => knowledgeChunks.id),
  valuesJson: text('values_json').notNull(),
});
export const knowledgeSyncSessions = sqliteTable(
  'knowledge_sync_sessions',
  {
    id: text('id').primaryKey(),
    versionId: text('version_id')
      .notNull()
      .references(() => knowledgeDocumentVersions.id),
    manifestHash: text('manifest_hash').notNull(),
    expectedChunks: integer('expected_chunks').notNull(),
    expectedChildren: integer('expected_children').notNull(),
    expectedParts: integer('expected_parts').notNull(),
    expectedArtifacts: integer('expected_artifacts').notNull(),
    model: text('model').notNull(),
    state: text('state').notNull(),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (t) => [index('knowledge_sync_version').on(t.versionId)],
);
export const knowledgeSyncReceipts = sqliteTable(
  'knowledge_sync_receipts',
  {
    id: text('id').primaryKey(),
    sessionId: text('session_id')
      .notNull()
      .references(() => knowledgeSyncSessions.id),
    kind: text('kind').notNull(),
    ordinal: integer('ordinal').notNull(),
    payloadHash: text('payload_hash').notNull(),
    state: text('state').notNull(),
    data: text('data').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (t) => [uniqueIndex('knowledge_sync_operation').on(t.sessionId, t.kind, t.ordinal)],
);
export const knowledgeCloudBudget = sqliteTable('knowledge_cloud_budget', {
  id: text('id').primaryKey(),
  stateJson: text('state_json').notNull(),
  revision: integer('revision').notNull().default(0),
});

// Phase 4 administrative records stay in the isolated knowledge database.
export const knowledgeAdminAudit = sqliteTable('knowledge_admin_audit', {
  id: text('id').primaryKey(),
  actor: text('actor').notNull(),
  action: text('action').notNull(),
  resource: text('resource').notNull(),
  detailsJson: text('details_json').notNull(),
  createdAt: text('created_at').notNull(),
});
export const knowledgeDatasets = sqliteTable('knowledge_datasets', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  version: text('version').notNull(),
  bodyJson: text('body_json').notNull(),
  createdBy: text('created_by').notNull(),
  createdAt: text('created_at').notNull(),
});
export const knowledgeEvalRuns = sqliteTable('knowledge_eval_runs', {
  id: text('id').primaryKey(),
  datasetId: text('dataset_id')
    .notNull()
    .references(() => knowledgeDatasets.id),
  split: text('split').notNull(),
  configJson: text('config_json').notNull(),
  reportJson: text('report_json').notNull(),
  createdBy: text('created_by').notNull(),
  createdAt: text('created_at').notNull(),
});
