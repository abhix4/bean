import { describe, expect, it } from 'vitest';
import { createContext } from '../apps/api/src/agent/context';
import { activeToolsForTurn } from '../apps/api/src/agent/tool-access';
import {
  validateFluidIntent,
  type FluidIntentExtraction,
} from '../apps/api/src/agent/fluid-intent';
const writes = [
  'logFluidIntake',
  'logUrination',
  'logBloodPressure',
  'logLabResult',
  'logHealthEvent',
  'prepareMedicationEntry',
  'logMedicationAdherence',
];
function access(text: string, fluidExtraction?: FluidIntentExtraction) {
  const ctx = createContext(
    {
      userId: 'synthetic',
      timezone: 'UTC',
      conversationId: 'synthetic',
      requestId: 'synthetic',
      now: '2026-12-21T10:00:00Z',
      db: {} as D1Database,
      assertActive: async () => {},
    },
    text,
  );
  if (fluidExtraction) ctx.fluidIntent = validateFluidIntent(fluidExtraction, ctx);
  return activeToolsForTurn([...writes, 'getHealthProfile', 'getLabResults'], ctx);
}
const fluidExtraction: FluidIntentExtraction = {
  entries: [
    {
      sourceIndex: 0,
      intent: 'record',
      owner: 'self',
      fluidType: 'water',
      amountText: '250 ml',
      timeAmbiguous: false,
    },
  ],
};
describe('per-turn recording capabilities', () => {
  it.each([
    'hey ther',
    'your knowledge is very poor',
    'That was not useful at all',
    'I have 250 unread emails',
    'I am looking at 250 ml of water',
    'My laptop has 16 GB of RAM',
    'What does my BP of 120/80 mean?',
    'My BP is 120/80, can you explain?',
    'How do I log 250 ml of water?',
    'Can you explain how to record my BP 120/80?',
    'If I drank 250 ml of water, what would happen?',
    'I did not drink 250 ml of water',
    'My father drank 250 ml of water',
    'Show my latest creatinine of 1.4 mg/dL',
    'I drank some water',
    'Log 250ml tea',
    'My creatinine is 1.4',
    'My blood pressure was high',
    'I am dehydrated',
    'I have palpitations',
    'Tell me about my medical history in brief',
  ])('does not advertise any recording tools for %s', (text) => {
    expect(access(text).filter((name) => writes.includes(name))).toEqual([]);
  });
  it.each([
    ['I drank 250 ml of water', 'logFluidIntake'],
    ['Can you log 250 ml of water?', 'logFluidIntake'],
    ['I urinated at 10 AM', 'logUrination'],
    ['My BP was 120/80 today', 'logBloodPressure'],
    ['My creatinine was 1.4 mg/dL yesterday', 'logLabResult'],
    [
      'Please add medicine Cardace 5mg to take at 10am everyday',
      'prepareMedicationEntry',
    ],
    ['I took Cardace at 10 AM', 'logMedicationAdherence'],
    ['I have a headache', ''],
    ['Log my headache, severity 6/10 for two hours', 'logHealthEvent'],
    ['Could you record nausea in my stomach?', 'logHealthEvent'],
    ['Log my dehydration', 'logHealthEvent'],
    ['Please add my palpitations to my log', 'logHealthEvent'],
  ])('exposes only the relevant recording capability for %s', (text, name) => {
    const expected = name ? [name] : [];
    expect(
      access(text, name === 'logFluidIntake' ? fluidExtraction : undefined).filter(
        (entry) => writes.includes(entry),
      ),
    ).toEqual(expected);
  });
  it('retains read tools for questions and allows mixed recording + reading', () => {
    expect(access('What does my BP of 120/80 mean?')).toEqual([
      'getHealthProfile',
      'getLabResults',
    ]);
    expect(
      access('Log 250 ml of water and tell me my latest creatinine', fluidExtraction),
    ).toEqual(['logFluidIntake', 'getHealthProfile', 'getLabResults']);
  });
  it('requires a validated extraction instead of falling back to command wording', () => {
    expect(access('Log 250 ml of water')).not.toContain('logFluidIntake');
  });
});
