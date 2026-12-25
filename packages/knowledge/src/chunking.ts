import { Tokenizer } from '@huggingface/tokenizers';
import { tokenizerData, tokenizerConfig } from './assets/bge-tokenizer.ts';
import { sha256 } from './hash.ts';
import type { Block, Extraction, KnowledgeChunk } from './types.ts';

const tokenizer = new Tokenizer(tokenizerData, tokenizerConfig);
export const tokenCount = (text: string) => tokenizer.encode(text).ids.length;
export const normalize = (text: string) => text.replace(/\s+/g, ' ').trim();
export const chunkerVersion = 'structure-bge-v1';
export interface ChunkOptions {
  parentTokens: number;
  childTokens: number;
  overlapTokens: number;
}
const defaults: ChunkOptions = {
  parentTokens: 2000,
  childTokens: 480,
  overlapTokens: 70,
};

/** Keeps source blocks atomic: oversized tables/recommendations require editorial segmentation. */
export async function chunkDocument(
  extraction: Extraction,
  versionId: string,
  options = defaults,
): Promise<KnowledgeChunk[]> {
  if (
    options.childTokens > 500 ||
    options.childTokens < 32 ||
    options.parentTokens < options.childTokens ||
    options.overlapTokens >= options.childTokens ||
    options.overlapTokens < 0
  )
    throw new Error('INVALID_CHUNK_CONFIG');
  const chunks: KnowledgeChunk[] = [];
  const retrieval = (blocks: Block[]) =>
    normalize([...blocks[0].headingPath, ...blocks.map((b) => b.text)].join('\n'));
  const make = async (
    blocks: Block[],
    kind: KnowledgeChunk['kind'],
    parentChunkId: string | null,
    ordinal: number,
  ) => {
    const content = blocks.map((b) => b.text).join('\n\n');
    const contentHash = await sha256(content);
    const id = await sha256(
      `${chunkerVersion}:${versionId}:${kind}:${ordinal}:${contentHash}`,
    );
    const retrievalText = retrieval(blocks);
    return {
      id,
      documentVersionId: versionId,
      parentChunkId,
      kind,
      content,
      retrievalText,
      contentHash,
      tokenCount: tokenCount(retrievalText),
      headingPath: blocks[0].headingPath,
      pageStart: Math.min(...blocks.map((b) => b.pageStart)),
      pageEnd: Math.max(...blocks.map((b) => b.pageEnd)),
      blockIds: blocks.map((b) => b.id),
      ...(blocks[0].printedPageLabel
        ? { printedPageLabel: blocks[0].printedPageLabel }
        : {}),
    } satisfies KnowledgeChunk;
  };
  const groups: Block[][] = [];
  let group: Block[] = [];
  for (const block of extraction.blocks) {
    if (tokenCount(retrieval([block])) > options.childTokens)
      throw new Error('SOURCE_BLOCK_EXCEEDS_EMBEDDING_LIMIT');
    if (
      group.length &&
      (JSON.stringify(group[0].headingPath) !== JSON.stringify(block.headingPath) ||
        tokenCount(retrieval([...group, block])) > options.parentTokens)
    ) {
      groups.push(group);
      group = [];
    }
    group.push(block);
  }
  if (group.length) groups.push(group);
  for (const blocks of groups) {
    const parent = await make(blocks, 'parent', null, chunks.length);
    chunks.push(parent);
    let child: Block[] = [];
    for (const block of blocks) {
      if (
        child.length &&
        tokenCount(retrieval([...child, block])) > options.childTokens
      ) {
        chunks.push(await make(child, 'child', parent.id, chunks.length));
        const overlap: Block[] = [];
        for (const last of [...child].reverse()) {
          if (tokenCount(retrieval([last, ...overlap])) > options.overlapTokens) break;
          overlap.unshift(last);
        }
        child = overlap;
        if (tokenCount(retrieval([...child, block])) > options.childTokens) child = [];
      }
      child.push(block);
    }
    if (child.length) chunks.push(await make(child, 'child', parent.id, chunks.length));
  }
  return chunks;
}
