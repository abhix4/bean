import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Block } from '../../packages/knowledge/src/types.ts';
import type { ExperimentChunk } from '../../packages/knowledge/src/recipes.ts';
export function writeInspector(
  directory: string,
  sources: { id: string; pdf: string; metadata: unknown; blocks: Block[] }[],
  chunks: ExperimentChunk[],
  experiments: {
    fingerprint?: unknown;
    recipe?: unknown;
    status?: unknown;
    error?: unknown;
  }[] = [],
) {
  const escape = (s: string) =>
    s.replace(
      /[&<>"']/g,
      (c) =>
        ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!,
    );
  const sourceFor = (c: ExperimentChunk) =>
    sources.find((s) => s.id === c.documentVersionId);
  let html =
    '<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; frame-src \'self\' file:; style-src \'unsafe-inline\'; script-src \'unsafe-inline\'"><title>Bean local chunk inspector</title><style>body{font:14px system-ui;margin:1em}main{display:grid;grid-template-columns:45% 55%;gap:1em}iframe{width:100%;height:85vh;position:sticky;top:0}pre{white-space:pre-wrap;overflow-wrap:anywhere}article{border:1px solid #aaa;padding:1em;margin:1em}input{padding:1em;width:95%}</style><h1>Local experiment inspector</h1><input placeholder="Filter document, page, section, recipe, warning or text"><main><iframe title="Original PDF"></iframe><section>';
  const minimalExperiments = experiments.map((e) => ({
    fingerprint: e.fingerprint,
    recipe: e.recipe,
    status: e.status,
    error: e.error,
  }));
  const failures = minimalExperiments.filter((e) => e.status === 'failed');
  if (failures.length)
    html += `<aside><h2>Configuration failures</h2><p>These configurations were not scored. No partial index was used.</p><pre>${escape(JSON.stringify(failures, null, 2))}</pre></aside>`;
  for (let i = 0; i < chunks.length; i++) {
    const c = chunks[i],
      source = sourceFor(c),
      neighbors = chunks.filter(
        (n) =>
          n.documentVersionId === c.documentVersionId &&
          n.recipeId === c.recipeId &&
          n.kind === c.kind,
      ),
      index = neighbors.findIndex((n) => n.id === c.id);
    if (!source) throw new Error('INSPECTOR_SOURCE_METADATA_MISSING');
    const experiment = minimalExperiments.find((e) => e.fingerprint === c.recipeId);
    const label = JSON.stringify(experiment?.recipe || {});
    html += `<article id="${c.id}"><h2>${escape(source?.id || 'unknown')} · ${c.kind} · page ${c.pageStart}–${c.pageEnd}</h2><p>${c.tokenCount} tokens · ${escape(c.headingPath.join(' / '))}</p><p>Strategy ${escape(label)} · Recipe ${escape(c.recipeId)}</p><p>${escape(c.warnings.join(', '))}</p>${source ? `<a href="${escape(source.pdf)}#page=${c.pageStart}" target="original">Original page</a>` : ''} <a href="#${neighbors[index - 1]?.id || c.id}">Previous</a> <a href="#${neighbors[index + 1]?.id || c.id}">Next</a> ${c.parentChunkId ? `<a href="#${c.parentChunkId}">Parent</a>` : ''}<pre>${escape(c.content)}</pre><details><summary>Extracted source blocks and exact character spans</summary>${c.sourceSpans
      .map((span) => {
        const block = source?.blocks.find((b) => b.id === span.sourceBlock);
        return `<p>Page ${span.pageStart}–${span.pageEnd}; characters ${span.start}–${span.end}</p><pre>${escape(block?.text || 'SOURCE BLOCK MISSING')}</pre>`;
      })
      .join(
        '',
      )}</details><details><summary>Metadata, provenance and overlap</summary><pre>${escape(JSON.stringify({ source: source?.metadata, experiment, spans: c.sourceSpans, blockIds: c.blockIds, parent: c.parentChunkId }, null, 2))}</pre></details></article>`;
  }
  html +=
    '</section></main><script>const frame=document.querySelector("iframe");document.addEventListener("click",e=>{const a=e.target.closest("a");if(a?.target==="original"){e.preventDefault();frame.src=a.href}else if(a?.hash){const original=document.getElementById(a.hash.slice(1))?.querySelector("a[target=original]");if(original)frame.src=original.href}});document.querySelector("input").oninput=e=>{for(const a of document.querySelectorAll("article"))a.hidden=!a.textContent.toLowerCase().includes(e.target.value.toLowerCase())};const first=document.querySelector("a[target=original]");if(first)frame.src=first.href;</script>';
  writeFileSync(join(directory, 'inspector.html'), html);
}
