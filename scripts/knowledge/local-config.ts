import { resolve } from 'node:path';
import type { Recipe } from '../../packages/knowledge/src/recipes.ts';

export interface LocalConfig {
  selectedRecipe?: Recipe;
  chunking?: 'hierarchical-v3' | 'structure-bge-v1';
  batchPages: number;
  maxPages: number;
  maxBytes: number;
  maxArtifactBytes: number;
  timeoutMs: number;
  maxRssMiB: number;
  offline: boolean;
  python: string;
}
export const localDefaults: LocalConfig = {
  chunking: 'hierarchical-v3',
  batchPages: 2,
  maxPages: 100,
  maxBytes: 512 * 1024 * 1024,
  maxArtifactBytes: 8 * 1024 * 1024,
  timeoutMs: 300000,
  maxRssMiB: 3072,
  offline: true,
  python: resolve('services/document-parser/.venv/bin/python'),
};
