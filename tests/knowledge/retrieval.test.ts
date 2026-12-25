import { expect, it } from 'vitest';
import { fuseRanks, lexicalScore } from '../../packages/knowledge/src/retrieval';
it('fuses independent ranks and suppresses repeated IDs within a channel', () => {
  const result = fuseRanks([[{ id: 'a' }, { id: 'a' }, { id: 'b' }], [{ id: 'b' }]]);
  expect(result[0].id).toBe('b');
  expect(result).toHaveLength(2);
});
it('lexical reranking uses whole terms', () => {
  expect(lexicalScore('renal care', 'renal caring')).toBe(0.5);
});
