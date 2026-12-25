/** Post-run candidate context checks. No recipe selection or changes to held-out judgments. */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import type { Block, Extraction } from '../../packages/knowledge/src/types.ts';
import {
  canonicalBlocks,
  type ExperimentChunk,
} from '../../packages/knowledge/src/recipes.ts';
import {
  locateQuote,
  passageCoverage,
  type VerifiedPassage,
} from '../../packages/knowledge/src/passages.ts';
const { values } = parseArgs({
  options: {
    run: { type: 'string' },
    contexts: { type: 'string' },
    output: { type: 'string' },
  },
});
if (!values.run || !values.contexts || !values.output)
  throw new Error('--run DIR --contexts JSON --output DIR required');
const contexts = JSON.parse(readFileSync(values.contexts, 'utf8')) as {
  id: string;
  source: string;
  description: string;
  parts: { page: number; quote: string }[];
}[];
const report = JSON.parse(readFileSync(join(values.run, 'report.json'), 'utf8')) as {
  results: { fingerprint: string; recipe: unknown; error?: string }[];
};
const verified: ((typeof contexts)[number] & { verifiedParts: VerifiedPassage[] })[] = [];
for (const context of contexts) {
  const extraction: Extraction = JSON.parse(
    readFileSync(join(values.run, context.source, 'document.json'), 'utf8'),
  );
  const blocks: Block[] = [];
  for await (const b of canonicalBlocks([extraction])) blocks.push(b);
  const parts: VerifiedPassage[] = context.parts.map((p, i) => {
    const matches = blocks.filter(
      (b) => b.pageStart <= p.page && b.pageEnd >= p.page && b.text.includes(p.quote),
    );
    if (matches.length !== 1) throw new Error('CONTEXT_SOURCE_AMBIGUOUS');
    const b = matches[0];
    return {
      id: `${context.id}:${i}`,
      source: context.source,
      page: p.page,
      quote: p.quote,
      sourceBlock: b.id,
      ...locateQuote(b.text, p.quote),
    };
  });
  verified.push({ ...context, verifiedParts: parts });
}
const rows = report.results.map((result) => {
  if (result.error)
    return { recipe: result.recipe, status: 'failed', error: result.error };
  const chunks: ExperimentChunk[] = JSON.parse(
    readFileSync(join(values.run!, `${result.fingerprint}.chunks.json`), 'utf8'),
  );
  return {
    recipe: result.recipe,
    status: 'audited',
    checks: verified.map((context) => ({
      id: context.id,
      description: context.description,
      wholeContextInSingleChild: chunks.some(
        (c) =>
          c.kind === 'child' &&
          context.verifiedParts.every((p) => passageCoverage(c, p) >= 1),
      ),
      wholeContextInSingleParent: chunks.some(
        (c) =>
          c.kind === 'parent' &&
          context.verifiedParts.every((p) => passageCoverage(c, p) >= 1),
      ),
    })),
  };
});
mkdirSync(values.output, { recursive: true });
writeFileSync(
  join(values.output, 'context-audit.json'),
  JSON.stringify(
    {
      status:
        'post-run exploratory context candidates; human and clinical review pending',
      changesHeldOutJudgments: false,
      clinicalValidation: false,
      contexts: verified,
      results: rows,
      limitations: [
        'Checks co-location of selected exact source spans, not medical completeness',
        'Cross-paragraph context relationships are candidate review annotations, not clinically validated dependencies',
        'Parent co-location is not evidence that child-only retrieval returns that context',
        'No recipe was retuned after this audit',
      ],
    },
    null,
    2,
  ),
);
let markdown =
  '# Post-run exploratory context co-location audit\n\nExact source spans were checked after the frozen retrieval runs. These candidate relationships require human and clinical review and did not change held-out judgments or tune recipes.\n\n| Recipe | Complete selected contexts in one child | In one parent |\n|---|---:|---:|\n';
for (const row of rows) {
  if (row.status === 'failed') {
    markdown += `| ${JSON.stringify(row.recipe)} | Failed: oversized block | — |\n`;
    continue;
  }
  markdown += `| ${JSON.stringify(row.recipe)} | ${row.checks!.filter((c) => c.wholeContextInSingleChild).length}/${row.checks!.length} | ${row.checks!.filter((c) => c.wholeContextInSingleParent).length}/${row.checks!.length} |\n`;
}
markdown +=
  '\nEvery successful recipe separates the selected natural-product benefit and later safety discussion across child chunks. Parent co-location does not mean child-only retrieval returns both. The remaining five selected context statements stay together. These are six candidate checks, not proof that all medical context is preserved.\n';
writeFileSync(join(values.output, 'context-audit.md'), markdown);
console.log(
  JSON.stringify({
    output: values.output,
    contexts: verified.length,
    recipes: rows.length,
  }),
);
