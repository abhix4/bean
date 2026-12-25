import { z } from 'zod';

export const sourceType = z.enum([
  'textbook',
  'drug_label',
  'guideline',
  'systematic_review',
  'research',
  'medication_reference',
  'patient_education',
  'consensus',
]);
const url = z.url({ protocol: /^https$/ });
export const registrationSchema = z
  .object({
    authors: z.array(z.string().trim().min(1).max(200)).max(50).optional(),
    attribution: z.string().trim().max(2000).optional(),
    title: z.string().trim().min(1).max(300),
    publisher: z.string().trim().min(1).max(200),
    sourceType,
    sourceUrl: url,
    license: z.string().trim().min(1).max(1000),
    licenseUrl: url,
    rightsConfirmed: z.literal(true),
    containsPatientData: z.literal(false),
    version: z.string().trim().min(1).max(80),
    publicationDate: z.iso.date().optional(),
    publicationYear: z.number().int().min(1500).max(2100).optional(),
    edition: z.string().max(80).optional(),
    doi: z.string().max(200).optional(),
    topics: z
      .array(z.string().regex(/^[a-z0-9-]{1,80}$/))
      .max(30)
      .default([]),
  })
  .strict()
  .refine(
    (m) =>
      !m.publicationDate ||
      !m.publicationYear ||
      Number(m.publicationDate.slice(0, 4)) === m.publicationYear,
    'Publication year/date mismatch',
  );
export type Registration = z.infer<typeof registrationSchema>;

export const blockSchema = z
  .object({
    id: z.string().min(1).max(160),
    kind: z.enum(['text', 'heading', 'table', 'list']),
    text: z.string().min(1).max(40000),
    headingPath: z.array(z.string().max(300)).max(12),
    pageStart: z.number().int().positive(),
    pageEnd: z.number().int().positive(),
    printedPageLabel: z.string().max(30).optional(),
  })
  .strict()
  .refine((b) => b.pageEnd >= b.pageStart);
export const extractionSchema = z
  .object({
    schemaVersion: z.literal(1),
    sourceSha256: z.string().regex(/^[a-f0-9]{64}$/),
    parser: z.string().min(1).max(100),
    pageCount: z.number().int().min(1).max(30),
    blocks: z.array(blockSchema).min(1).max(2000),
    warnings: z.array(z.string().max(200)).max(50),
  })
  .strict()
  .superRefine((v, c) => {
    const ids = new Set<string>();
    for (const b of v.blocks) {
      if (b.pageEnd > v.pageCount || ids.has(b.id))
        c.addIssue({
          code: 'custom',
          message: 'Invalid page provenance or duplicate block ID',
        });
      ids.add(b.id);
    }
  });
export type Extraction = z.infer<typeof extractionSchema>;
export type Block = z.infer<typeof blockSchema>;
export interface KnowledgeChunk {
  id: string;
  documentVersionId: string;
  parentChunkId: string | null;
  kind: 'parent' | 'child';
  content: string;
  retrievalText: string;
  headingPath: string[];
  pageStart: number;
  pageEnd: number;
  printedPageLabel?: string;
  blockIds: string[];
  contentHash: string;
  tokenCount: number;
}
export const retrievalOptionsSchema = z
  .object({
    mode: z.enum(['vector', 'keyword', 'hybrid']).default('hybrid'),
    rerank: z.enum(['none', 'lexical']).default('none'),
    contextTokens: z.number().int().min(32).max(16000).default(3000),
    expandParents: z.boolean().default(true),
    topic: z.string().max(80).optional(),
    disease: z.string().max(80).optional(),
    sourceType: sourceType.optional(),
    publicationYearFrom: z.number().int().min(1500).max(2100).optional(),
    publicationYearTo: z.number().int().min(1500).max(2100).optional(),
    publicationDateFrom: z.iso.date().optional(),
    publicationDateTo: z.iso.date().optional(),
    prioritizeGuidelines: z.boolean().default(false),
    authority: z
      .object({
        sourceWeights: z.partialRecord(sourceType, z.number().min(0).max(2)).optional(),
        publisherWeights: z
          .record(z.string().max(200), z.number().min(0).max(2))
          .optional(),
      })
      .strict()
      .optional(),
    minimumSources: z.number().int().min(1).max(10).default(1),
    minimumLexicalCoverage: z.number().min(0).max(1).default(0.1),
  })
  .strict()
  .refine(
    (o) =>
      !o.publicationDateFrom ||
      !o.publicationDateTo ||
      o.publicationDateFrom <= o.publicationDateTo,
    'Inverted dates',
  )
  .refine(
    (o) =>
      !o.publicationYearFrom ||
      !o.publicationYearTo ||
      o.publicationYearFrom <= o.publicationYearTo,
    'Inverted years',
  );
export const searchSchema = z
  .object({
    query: z.string().trim().min(1).max(1500),
    limit: z.number().int().min(1).max(10).default(5),
    options: retrievalOptionsSchema.optional(),
    debug: z.boolean().default(false),
  })
  .strict();
export interface CitationSource {
  blockIds?: string[];
  contentHash?: string;
  chunkId: string;
  documentId: string;
  documentVersionId: string;
  title: string;
  publisher: string;
  version: string;
  sourceType: Registration['sourceType'];
  sourceUrl: string;
  publicationDate?: string;
  publicationYear?: number;
  edition?: string;
  doi?: string;
  headingPath: string[];
  pageStart: number;
  pageEnd: number;
  printedPageLabel?: string;
}
export interface KnowledgeSearchResult {
  chunkId: string;
  content: string;
  relevanceScore: number;
  source: CitationSource;
  independentSources?: CitationSource[];
  contextSource?: CitationSource;
  matchedChunkIds?: string[];
  trust: 'untrusted_source_data';
}
export const initialTopics = [
  'renal-anatomy',
  'renal-physiology',
  'glomerular-diseases',
  'membranous-nephropathy',
  'iga-nephropathy',
  'minimal-change-disease',
  'fsgs',
  'nephrotic-syndrome',
  'acute-kidney-injury',
  'chronic-kidney-disease',
  'tubulointerstitial-diseases',
  'electrolyte-disorders',
  'acid-base-disorders',
  'renal-pharmacology',
  'hypertension',
  'renal-nutrition',
  'dialysis',
  'kidney-transplantation',
  'laboratory-investigations',
  'renal-pathology',
  'medical-emergencies',
];
