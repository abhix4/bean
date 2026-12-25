import { z } from 'zod';
import { dateKey } from '../../../../packages/shared/src';
import { shiftDate, localMidnight } from '../utils/dates';
import type { FluidIntent } from './fluid-intent';
export type AgentContext = {
  userId: string;
  timezone: string;
  conversationId: string;
  requestId: string;
  now: string;
  today: string;
  yesterday: string;
  sources: string[];
  fluidIntent?: FluidIntent;
  evidence?: ReturnType<typeof import('./evidence-context').createEvidenceContext>;
  medicalPilot?: boolean;
  knowledge?: import('./knowledge-tools').AgentKnowledge;
  knowledgeEvidence?: import('../../../../packages/shared/src/agent').AgentToolResult & {
    kind: 'medical-evidence';
  };
  knowledgeUsed?: boolean;
  knowledgeRequired?: boolean;
  educationTopic?: import('./education-intent').EducationTopic;
  db: D1Database;
  assertActive: () => Promise<void>;
};
export function createContext(
  input: Omit<AgentContext, 'today' | 'yesterday' | 'sources'>,
  text: string,
): AgentContext {
  const today = dateKey(input.now, input.timezone);
  return {
    ...input,
    today,
    yesterday: shiftDate(today, -1),
    sources: text
      .split(/(?:[.!?](?!\d)|;|\band\b|\n)/i)
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 32),
  };
}
export class ClarificationNeeded extends Error {}
function localClock(date: string, hour: number, minute: number, zone: string) {
  const target = Date.parse(`${date}T00:00:00Z`) + hour * 3600000 + minute * 60000;
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: zone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });
  const parts = (stamp: number) =>
    Object.fromEntries(formatter.formatToParts(stamp).map((p) => [p.type, p.value]));
  const offsets = new Set<number>();
  for (let delta = -36; delta <= 36; delta += 6) {
    const stamp = target + delta * 3600000,
      p = parts(stamp);
    offsets.add(Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute) - stamp);
  }
  const candidates = [...offsets]
    .map((offset) => target - offset)
    .filter((stamp) => {
      const p = parts(stamp);
      return (
        `${p.year}-${p.month}-${p.day}` === date &&
        +p.hour === hour &&
        +p.minute === minute
      );
    });
  if (candidates.length !== 1)
    throw new ClarificationNeeded(
      'That local time is ambiguous or unavailable because of a clock change. Please specify a UTC offset.',
    );
  return new Date(candidates[0]).toISOString();
}
export function measurementTime(source: string, ctx: AgentContext) {
  const iso = source.match(
    /\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})/i,
  )?.[0];
  if (iso) {
    if (!z.iso.datetime({ offset: true }).safeParse(iso).success)
      throw new ClarificationNeeded(
        'Please confirm a valid measurement date, time and UTC offset.',
      );
    return new Date(iso).toISOString();
  }
  const date =
    source.match(/\b\d{4}-\d{2}-\d{2}\b/)?.[0] ??
    (/\byesterday\b/i.test(source) ? ctx.yesterday : ctx.today);
  if (!z.iso.date().safeParse(date).success)
    throw new ClarificationNeeded('Please confirm a valid calendar date.');
  if (/\b(last|ago|tomorrow|next)\b/i.test(source))
    throw new ClarificationNeeded('Please give an exact date for this measurement.');
  const clock =
    source.match(/\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/i) ??
    source.match(/\bat\s+(\d{1,2}):(\d{2})\b/i);
  if (clock) {
    let hour = Number(clock[1]);
    const minute = Number(clock[2] ?? 0);
    if (clock[3]) {
      if (hour < 1 || hour > 12)
        throw new ClarificationNeeded('Please confirm the time.');
      hour = (hour % 12) + (clock[3].toLowerCase() === 'pm' ? 12 : 0);
    }
    if (hour > 23 || minute > 59)
      throw new ClarificationNeeded('Please confirm the time.');
    return localClock(date, hour, minute, ctx.timezone);
  }
  if (/\bat\s+\d{1,2}\b/i.test(source))
    throw new ClarificationNeeded('Was that time AM or PM?');
  // For today's events, use the durable logging time. Date-only past results use
  // the beginning of that local date and are labelled as date-only in the prompt/UI.
  const resolved = date === ctx.today ? ctx.now : localMidnight(date, ctx.timezone);
  if (dateKey(resolved, ctx.timezone) !== date)
    throw new ClarificationNeeded(
      'That local calendar date does not exist in your time zone. Please confirm the date.',
    );
  return resolved;
}
export function sourceFor(ctx: AgentContext, index: number) {
  const source = ctx.sources[index];
  if (!source)
    throw new ClarificationNeeded(
      'Please identify which measurement you want to record.',
    );
  if (
    /\b(not|didn't|did not|haven't|have not|if|imagine|example|suppose|will|tomorrow|without|don't|do not|never)\b/i.test(
      source,
    )
  )
    throw new ClarificationNeeded(
      'Please explicitly confirm the measurement you want recorded.',
    );
  if (
    /^(?:what|why|how|when|is|are|would|should|does|do|did|can|could|show|explain|compare|summarize|list|get|tell)\b/i.test(
      source,
    ) &&
    !/\b(log|record|add|save)\b/i.test(source)
  )
    throw new ClarificationNeeded(
      'Please explicitly ask me to log a measurement before I save it.',
    );
  if (
    !/\b(i|my|log|record|add|save|confirm)\b|^(?:drank|consumed|urinated|peed)\b/i.test(
      source,
    ) ||
    /\b(?:friend|mother|father|wife|husband|child|another|someone|his|her|their)(?:['’]s)?\b/i.test(
      source,
    )
  )
    throw new ClarificationNeeded(
      'Please confirm this is your own measurement and that you want it recorded.',
    );
  return source;
}
