import { medicationFieldsSchema } from '../../../../packages/shared/src/medical';
import {
  medicationDraftSchema,
  type MedicationDraft,
} from '../../../../packages/shared/src/medication-entry';
import { sourceFor, ClarificationNeeded, type AgentContext } from './context';
const escape = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// Prepare a review card only. Every saved record still requires an authenticated,
// explicit user confirmation through the same medical service as manual entry.
export function prepareMedicationDraft(
  ctx: AgentContext,
  sourceIndex: number,
  name: string,
): MedicationDraft {
  const source = sourceFor(ctx, sourceIndex);
  if (
    !/\b(add|record|save|log)\b/i.test(source) ||
    /\b(change|increase|decrease|double|halve|adjust|stop|discontinue|replace|switch|recommend)\b/i.test(
      source,
    )
  )
    throw new ClarificationNeeded(
      'I can prepare a card for a medicine you explicitly ask to record. Medication changes need review in Records.',
    );
  const label = name.trim();
  if (
    !label ||
    !new RegExp('(?<![\\p{L}\\p{N}])' + escape(label) + '(?![\\p{L}\\p{N}])', 'iu').test(
      source,
    )
  )
    throw new ClarificationNeeded(
      'Please give the exact medicine name you want to record.',
    );
  const strength = source.match(
    new RegExp(escape(label) + '\\s+([0-9]+(?:\\.[0-9]+)?)\\s*(mcg|mg|g|ml|%)\\b', 'i'),
  );
  const dosage = source.match(
    /\b(?:take|taking|dose(?: is| of)?)\s+([0-9]+(?:\.[0-9]+)?|one|two|half)\s*(tablets?|capsules?|mcg|mg|g|ml|drops?)\b/i,
  );
  const daily =
    /\b(?:every\s*day|daily|each day)\b/i.test(source) &&
    !/\b(?:alternate|other|weekly|weekdays|weekends|needed|prn|sos|taper|bd|od|tid|bid)\b/i.test(
      source,
    );
  const times: string[] = [];
  for (const match of source.matchAll(/\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/gi)) {
    const hour = Number(match[1]),
      minute = Number(match[2] ?? '0');
    if (hour < 1 || hour > 12 || minute > 59)
      throw new ClarificationNeeded(
        'Please confirm a valid time, such as 10 AM or 22:00.',
      );
    times.push(
      String((hour % 12) + (match[3].toLowerCase() === 'pm' ? 12 : 0)).padStart(2, '0') +
        ':' +
        String(minute).padStart(2, '0'),
    );
  }
  for (const match of source.matchAll(
    /\b([01]?\d|2[0-3]):([0-5]\d)(?!\d|\s*(?:am|pm)\b)/gi,
  ))
    times.push(match[1].padStart(2, '0') + ':' + match[2]);
  const fields = medicationFieldsSchema.parse({
    documentedAction: null,
    originalMedicationName: label,
    brandName: null,
    genericName: null,
    strength: strength?.[1] ?? null,
    strengthUnit: strength?.[2] ?? null,
    dosageAmount: dosage?.[1] ?? null,
    dosageUnit: dosage?.[2] ?? null,
    frequency: daily ? 'every day' : null,
    timing: times.length ? source : null,
    route: null,
    foodInstructions: null,
    duration: null,
    startDate: null,
    endDate: null,
    asNeededInstructions: null,
    taperingInstructions: null,
    originalInstructions: source,
    sourcePage: null,
    sourceExcerpt: null,
  });
  return medicationDraftSchema.parse({
    kind: 'medication-draft',
    draftId: `chat-medication:${ctx.requestId}:${sourceIndex}`,
    medication: { ...fields, status: 'active' },
    times: [...new Set(times)],
    daily,
    timezone: ctx.timezone,
    sourceText: source,
    saved: false,
  });
}
