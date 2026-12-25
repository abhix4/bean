/** Offline experiment runner. Inputs are extraction artifacts, never production indexes. */
import { readFileSync, writeFileSync, mkdirSync, statSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { parseArgs } from 'node:util';
import { performance } from 'node:perf_hooks';
import {
  defaultRecipe,
  experimentChunks,
  type Recipe,
} from '../../packages/knowledge/src/recipes.ts';
import type { Extraction } from '../../packages/knowledge/src/types.ts';
const { values } = parseArgs({
  options: {
    input: { type: 'string', multiple: true },
    output: { type: 'string' },
    recipe: { type: 'string' },
  },
});
if (!values.input?.length || !values.output)
  throw new Error(
    'Use --input extraction.json [--input next-batch.json] --output experiment-directory [--recipe recipe.json]',
  );
const recipe: Recipe = values.recipe
  ? JSON.parse(readFileSync(values.recipe, 'utf8'))
  : defaultRecipe;
const output = resolve(values.output);
mkdirSync(output, { recursive: true });
async function* batches() {
  for (const path of values.input!) {
    if (statSync(path).size > 8 * 1024 * 1024) throw new Error('ARTIFACT_LIMIT');
    const batch: Extraction = JSON.parse(readFileSync(path, 'utf8'));
    yield batch;
  }
}
const start = performance.now();
let children = 0,
  parents = 0,
  tokens = 0,
  maxTokens = 0,
  bytes = 0,
  warnings = 0;
const escape = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!,
  );
// Incremental output avoids retaining the document or every chunk in memory.
const { openSync, writeSync, closeSync } = await import('node:fs');
const json = openSync(join(output, 'chunks.jsonl'), 'wx'),
  html = openSync(join(output, 'inspector.html'), 'wx');
try {
  writeSync(
    html,
    '<!doctype html><meta charset="utf-8"><title>Local chunk inspector</title><style>body{font:16px system-ui;max-width:1000px;margin:auto}pre{white-space:pre-wrap}article{border:1px solid #aaa;padding:1em;margin:1em}input{width:90%;padding:1em}</style><h1>Experimental chunks</h1><p>Source text is untrusted. Search by page, heading, kind, warning or text. Open the original PDF separately to verify pages.</p><input id="filter" placeholder="Filter chunks"><script>document.addEventListener("input",()=>{for(const a of document.querySelectorAll("article"))a.hidden=!a.textContent.toLowerCase().includes(document.querySelector("input").value.toLowerCase())})</script>',
  );
  for await (const chunk of experimentChunks(batches(), 'local-experiment', recipe)) {
    const line = JSON.stringify(chunk) + '\n';
    bytes += Buffer.byteLength(line);
    writeSync(json, line);
    if (chunk.kind === 'child') {
      children++;
      tokens += chunk.tokenCount;
      maxTokens = Math.max(maxTokens, chunk.tokenCount);
    } else parents++;
    warnings += chunk.warnings.length;
    writeSync(
      html,
      `<article id="${chunk.id}"><b>${escape(chunk.kind)} · pages ${chunk.pageStart}–${chunk.pageEnd} · ${chunk.tokenCount} tokens</b><p>${escape(chunk.headingPath.join(' / '))}</p><p>${escape(chunk.warnings.join(', '))}</p><pre>${escape(chunk.content)}</pre><details><summary>Provenance and relationships</summary><pre>${escape(JSON.stringify({ ...chunk, content: undefined }, null, 2))}</pre></details></article>`,
    );
  }
} finally {
  closeSync(json);
  closeSync(html);
}
const report = {
  schemaVersion: 1,
  recipe,
  measured: {
    parents,
    children,
    childTokens: tokens,
    averageChildTokens: children ? tokens / children : 0,
    maxChildTokens: maxTokens,
    chunkArtifactBytes: bytes,
    warnings,
    elapsedMs: performance.now() - start,
    processPeakRssBytes: process.resourceUsage().maxRSS * 1024,
  },
  estimated: { dimensions: 768, float32VectorBytes: children * 768 * 4 },
  retrieval: null,
  clinicalValidation: false,
  limitations: [
    'No retrieval evaluation performed',
    'Warnings are structural signals, not medical validation',
    'PDF pages must be reviewed separately',
    'Cross-page fragments are not reconstructed',
    'Storage estimate excludes index and database overhead',
  ],
};
writeFileSync(join(output, 'report.json'), JSON.stringify(report, null, 2));
writeFileSync(
  join(output, 'report.md'),
  `# Local chunking experiment\n\nSoftware measurements only; no clinical accuracy claim.\n\n\`\`\`json\n${JSON.stringify(report, null, 2)}\n\`\`\`\n`,
);
console.log(JSON.stringify(report, null, 2));
