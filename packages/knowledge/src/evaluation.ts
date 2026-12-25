/** Passage IDs are independently reviewed source spans, never generated chunk labels. */
export interface Judgment {
  passageId: string;
  relevance: number;
}
export function retrievalMetrics(ranked: string[], judgments: Judgment[], k: number) {
  if (
    !Number.isInteger(k) ||
    k < 1 ||
    new Set(ranked).size !== ranked.length ||
    new Set(judgments.map((j) => j.passageId)).size !== judgments.length ||
    judgments.some((j) => !Number.isFinite(j.relevance) || j.relevance < 0)
  )
    throw new Error('INVALID_EVALUATION');
  const grades = new Map(judgments.map((j) => [j.passageId, j.relevance]));
  const relevant = judgments.filter((j) => j.relevance > 0).length;
  if (!relevant) throw new Error('MISSING_RELEVANCE_JUDGMENTS');
  const top = ranked.slice(0, k),
    hits = top.filter((id) => (grades.get(id) || 0) > 0).length;
  const dcg = (g: number[]) =>
    g.reduce((s, v, i) => s + (2 ** v - 1) / Math.log2(i + 2), 0);
  const ideal = dcg(
    judgments
      .map((j) => j.relevance)
      .sort((a, b) => b - a)
      .slice(0, k),
  );
  const first = ranked.findIndex((id) => (grades.get(id) || 0) > 0);
  return {
    recall: hits / relevant,
    precision: hits / k,
    mrr: first < 0 ? 0 : 1 / (first + 1),
    ndcg: ideal ? dcg(top.map((id) => grades.get(id) || 0)) / ideal : 0,
  };
}
/** Detection only. These lexical signals cannot establish medical completeness. */
export function contextSignals(text: string) {
  const signals: string[] = [];
  if (/\b(unless|except|contraindicat|precaution|not recommended|only if)\b/i.test(text))
    signals.push('QUALIFIER_REVIEW');
  if (/\d(?:\.\d+)?\s*(?:mg|mcg|g|mmol|mEq|mL|ml|%|mmHg)\b/.test(text))
    signals.push('VALUE_UNIT_CONTEXT_REVIEW');
  if (/\b(grade|recommendation|criteria|reference range)\b/i.test(text))
    signals.push('RECOMMENDATION_CONTEXT_REVIEW');
  return signals;
}
