import { biomarkerSuggestions, markers } from '../../../../packages/shared/src';
import { isConversationOnly } from '../../../../packages/shared/src/chat-intent';
import { sourceFor, type AgentContext } from './context';

const recordingTools = new Set([
  'logFluidIntake',
  'logUrination',
  'logBloodPressure',
  'logLabResult',
  'logHealthEvent',
  'prepareMedicationEntry',
  'logMedicationAdherence',
]);
const directive =
  /^(?:please\s+)?(?:(?:can|could|would)\s+you\s+(?:please\s+)?)?(?:log|record|add|save)\b/i;
const healthLogDirective =
  /^(?:please\s+)?(?:(?:(?:can|could|would)\s+you\s+(?:please\s+)?)?(?:log|record|add|save)|i\s+(?:(?:would\s+like|want)\s+to)\s+(?:log|record|add|save))\b/i;
const healthEventWords =
  /\b(?:health event|symptom|pain|ache|headache|migraine|nausea|vomiting|fever|chills|fatigue|tiredness|dizziness|vertigo|weakness|swelling|rash|itching|cough|shortness of breath|breathlessness|cramp|spasm|numbness|tingling|burning|constipation|diarrhea|diarrhoea|soreness|stiffness|palpitations?|dehydrat(?:ion|ed)|blurred vision|side effects?)\b/i;
const amountAndUnit = /\d+(?:\.\d+)?\s*(?:[a-zµμ%][a-zµμ\d%/.²-]*)/i;
const biomarkerNames = [...markers, ...biomarkerSuggestions.map(({ name }) => name)];

// This is a conservative capability gate, not a clinical or semantic classifier.
// It uses only the current message, never history or model-generated arguments.
// The existing tool validators still verify ownership, numbers, units and time.
export function activeToolsForTurn<T extends string>(names: T[], ctx: AgentContext): T[] {
  const text = ctx.sources.join(' ');
  if (isConversationOnly(text)) return [];
  const allowed = new Set<string>();
  if (ctx.fluidIntent?.status === 'ready' && ctx.fluidIntent.entries.length)
    allowed.add('logFluidIntake');
  for (let index = 0; index < ctx.sources.length; index++) {
    let source: string;
    try {
      source = sourceFor(ctx, index);
    } catch {
      continue;
    }
    if (/^["'“‘`]/.test(source)) continue;
    const explicit = directive.test(source);
    const healthEvent = healthEventWords.test(source);
    if (healthLogDirective.test(source) && healthEvent) allowed.add('logHealthEvent');
    if (
      !explicit &&
      (!/^(?:i|my|drank|consumed|urinated|peed)\b/i.test(source) ||
        /\?|\b(?:explain|mean|compare|summari[sz]e|show|why|how|what)\b/i.test(source))
    )
      continue;

    const urine =
      /\b(?:urinated|peed|went to (?:the )?(?:bathroom|toilet)|urination)\b/i.test(
        source,
      );
    const bp = /\b(?:bp|blood pressure)\b/i.test(source);
    const fluid =
      ctx.fluidIntent?.entries.some((entry) => entry.sourceIndex === index) ||
      ctx.fluidIntent?.clarifications.some((entry) => entry.sourceIndex === index) ||
      (/\b(?:drank|consumed|had|fluid|water|drink|intake)\b/i.test(source) &&
        (explicit || /\b(?:drank|consumed|had)\b/i.test(source)));
    const medication = /\b(?:medicine|medication|tablet|capsule|pill)\b/i.test(source);
    const adherence = /\b(?:took|taken|missed|skipped)\b/i.test(source);
    if (urine) allowed.add('logUrination'); // A volume is optional for an event.
    if (bp && /\d+\s*(?:\/|over)\s*\d+/.test(source)) allowed.add('logBloodPressure');
    if (
      amountAndUnit.test(source) &&
      !fluid &&
      !urine &&
      !bp &&
      !medication &&
      !adherence &&
      !healthEvent &&
      (biomarkerNames.some((name) => source.toLowerCase().includes(name.toLowerCase())) ||
        /\b(?:lab|test|result)\b/i.test(source) ||
        (explicit &&
          !/\d+(?:\.\d+)?\s*(?:ml|millilitres?|milliliters?|l|litres?|liters?)\b/i.test(
            source,
          )))
    )
      allowed.add('logLabResult');
    if (explicit && medication) allowed.add('prepareMedicationEntry');
    if (adherence) allowed.add('logMedicationAdherence');
  }
  return names.filter((name) => !recordingTools.has(name) || allowed.has(name));
}
