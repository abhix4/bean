import type { EmbeddingProvider } from '../../../../../packages/knowledge/src/embeddings';
import type { VectorStore } from './adapters';

export type VersionRow = {
  id: string;
  document_id: string;
  version: string;
  checksum: string;
  metadata_json: string;
  state: string;
  embedding_model: string | null;
  extraction_hash: string | null;
  chunk_count: number;
  original_key: string;
  manifest_key: string | null;
};
export type KnowledgeStorage = {
  db: D1Database;
  bucket: R2Bucket;
  embeddings: EmbeddingProvider;
  vectors: VectorStore;
};
