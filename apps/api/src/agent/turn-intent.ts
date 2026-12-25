import type { LanguageModel } from 'ai';
import type { AgentContext } from './context';
import { classifyEducationTopic } from './education-intent';
import { extractFluidIntent } from './fluid-intent';
import { safetyResponse } from './prompt';

export async function resolveTurnIntent(
  ctx: AgentContext,
  text: string,
  model: LanguageModel | undefined,
  signal: AbortSignal,
) {
  const safe = safetyResponse(text);
  // Only standalone educational questions qualify for single-source retrieval.
  const question = text.trim().replace(/\s+/g, ' ');
  const definition = question
    .match(
      /^(?:please\s+)?(?:what(?:\s+(?:is|are)|'s)?|explain|define)\s+(?:the\s+)?(ckd|chronic kidney disease(?:\s*\(ckd\))?|kidneys?(?:\s+function)?|(?:kidney|renal) failure|end[- ]stage (?:kidney disease|kidney failure|ckd|of kidneys?|of (?:chronic )?kidney disease))[?.!>]*$/i,
    )?.[1]
    ?.toLowerCase();
  const asksAboutCkdCauses =
    /^(?:please )?what (?:causes|(?:are )?(?:the )?(?:(?:primary|main|common|most common|leading) )?(?:causes of|(?:diseases|conditions) (?:that )?cause)) (?:ckd|chronic kidney disease)(?: \(ckd\))?[?.!]*$/i.test(
      question,
    );
  const asksAboutHypertensionAndCkd =
    /^(?:please )?(?:does |can |could |how does )?(?:hypertension|high blood pressure) (?:cause[sd]?|lead(?:s)? to|increase(?:s)? (?:the )?risk of) (?:ckd|chronic kidney disease)(?: \(ckd\))?[?.!]*$/i.test(
      question,
    );
  if (ctx.medicalPilot && asksAboutHypertensionAndCkd) {
    ctx.educationTopic = 'hypertension high blood pressure chronic kidney disease';
  } else if (ctx.medicalPilot && asksAboutCkdCauses) {
    ctx.educationTopic = 'causes of chronic kidney disease';
  } else if (ctx.medicalPilot && definition) {
    ctx.educationTopic = definition.startsWith('end')
      ? 'end-stage kidney disease'
      : definition.endsWith('failure')
        ? 'kidney failure'
        : definition.startsWith('kidney')
          ? 'kidney function'
          : 'chronic kidney disease';
  }
  const medicalQuestion = Boolean(
    ctx.educationTopic ||
    (ctx.medicalPilot &&
      /\b(?:kidneys?|ckd|renal|creatinine|egfr|albumin|biomarker|report|medication|medicine|symptom|blood pressure|nutrition)\b/i.test(
        text,
      ) &&
      /\?|\b(?:explain|what|why|how|mean|interpret|advice|information|trend)\b/i.test(
        text,
      )),
  );
  if (!safe && medicalQuestion && !ctx.educationTopic && model) {
    const topic = await classifyEducationTopic({ model: model, question, signal });
    if (!signal.aborted) {
      await ctx.assertActive();
      ctx.educationTopic = topic;
    }
  }
  ctx.knowledgeRequired = medicalQuestion;
  if (!safe && model && !medicalQuestion) {
    ctx.fluidIntent = await extractFluidIntent({
      model: model,
      text: text,
      ctx,
      signal,
    });
    await ctx.assertActive();
  }
  return { safe, medicalQuestion };
}
