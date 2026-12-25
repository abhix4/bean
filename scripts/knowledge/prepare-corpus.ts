/** Bind the approved evaluation template to actual original bytes; does not download or extract. */
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { parseArgs } from 'node:util';
import { corpusSchema } from '../../packages/knowledge/src/experiment-types.ts';
const { values } = parseArgs({
  options: {
    file: { type: 'string' },
    template: {
      type: 'string',
      default: 'docs/knowledge/phase-2.5/corpus/niddk-template.json',
    },
    output: { type: 'string' },
  },
});
if (!values.file || !values.output)
  throw new Error('--file original.pdf --output corpus.json required');
const bytes = readFileSync(values.file);
if (bytes.length > 10 * 1024 ** 2 || bytes.subarray(0, 5).toString() !== '%PDF-')
  throw new Error('INVALID_SMALL_CORPUS_PDF');
const template = JSON.parse(readFileSync(values.template!, 'utf8'));
if (template.sources.length !== 1) throw new Error('ONE_SOURCE_TEMPLATE_REQUIRED');
template.sources[0].file = resolve(values.file);
template.sources[0].sha256 = createHash('sha256').update(bytes).digest('hex');
const corpus = corpusSchema.parse(template);
writeFileSync(resolve(values.output), JSON.stringify(corpus, null, 2), { flag: 'wx' });
console.log(
  JSON.stringify({
    corpus: resolve(values.output),
    sha256: corpus.sources[0].sha256,
    passageVerification: 'required-at-extraction; not yet verified',
  }),
);
