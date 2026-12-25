import { it, expect } from 'vitest';
import {
  retrievalMetrics,
  contextSignals,
} from '../../packages/knowledge/src/evaluation';
it('scores independently judged passages and penalizes missing results', () => {
  const judgments = [
    { passageId: 'a', relevance: 2 },
    { passageId: 'b', relevance: 1 },
  ];
  const scores = retrievalMetrics(['x', 'a', 'b'], judgments, 3);
  expect(scores.recall).toBe(1);
  expect(scores.precision).toBeCloseTo(2 / 3);
  expect(scores.mrr).toBe(0.5);
  expect(scores.ndcg).toBeLessThan(1);
  expect(retrievalMetrics([], judgments, 3).recall).toBe(0);
  expect(() => retrievalMetrics(['a', 'a'], judgments, 3)).toThrow();
});
it('flags context without changing source text', () => {
  expect(contextSignals('Use 2.5 mg unless excluded.')).toContain('QUALIFIER_REVIEW');
});
