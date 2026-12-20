import { describe, expect, it } from 'vitest';
import { createContext } from '../apps/api/src/agent/context';
import { activeToolsForTurn } from '../apps/api/src/agent/tool-access';
const writes = [
  'logFluidIntake',
  'logUrination',
  'logBloodPressure',
  'logLabResult',
  'prepareMedicationEntry',
  'logMedicationAdherence',
];
function access(text: string) {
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
  return activeToolsForTurn([...writes, 'getHealthProfile', 'getLabResults'], ctx);
}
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
    'My creatinine is 1.4',
    'My blood pressure was high',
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
  ])('exposes only the relevant recording capability for %s', (text, name) => {
    expect(access(text).filter((entry) => writes.includes(entry))).toEqual([name]);
  });
  it('retains read tools for questions and allows mixed recording + reading', () => {
    expect(access('What does my BP of 120/80 mean?')).toEqual([
      'getHealthProfile',
      'getLabResults',
    ]);
    expect(access('Log 250 ml of water and tell me my latest creatinine')).toEqual([
      'logFluidIntake',
      'getHealthProfile',
      'getLabResults',
    ]);
  });
});
