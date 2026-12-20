import { describe, it, expect } from 'vitest';
import { createContext } from '../src/agent/context';
import { prepareMedicationDraft } from '../src/agent/medication-entry';
function draft(text: string, name = 'Cardace') {
  return prepareMedicationDraft(
    createContext(
      {
        db: {} as D1Database,
        userId: 'synthetic',
        timezone: 'Asia/Kolkata',
        conversationId: 'conversation',
        requestId: 'request',
        now: '2026-12-20T08:00:00Z',
        assertActive: async () => {},
      },
      text,
    ),
    0,
    name,
  );
}
describe('user-directed medication review cards', () => {
  it('preserves the exact reported strength and clock time without inventing a per-dose quantity or generic identity', () => {
    const result = draft('please add a medicine cardace 5mg to take at 10am everyday');
    expect(result).toMatchObject({
      kind: 'medication-draft',
      saved: false,
      daily: true,
      times: ['10:00'],
      timezone: 'Asia/Kolkata',
      medication: {
        originalMedicationName: 'Cardace',
        strength: '5',
        strengthUnit: 'mg',
        dosageAmount: null,
        dosageUnit: null,
        genericName: null,
        brandName: null,
        frequency: 'every day',
      },
    });
    expect(result.medication.originalInstructions).toBe(
      'please add a medicine cardace 5mg to take at 10am everyday',
    );
  });
  it('keeps explicitly provided per-dose amounts separate from the medicine strength', () => {
    expect(
      draft('Please add medicine Cardace 5mg to take one tablet at 10am every day')
        .medication,
    ).toMatchObject({
      strength: '5',
      strengthUnit: 'mg',
      dosageAmount: 'one',
      dosageUnit: 'tablet',
    });
  });
  it.each([
    ['10pm', '22:00'],
    ['12am', '00:00'],
    ['12pm', '12:00'],
    ['08:30', '08:30'],
  ])('reads only an explicit clock time %s', (input, expected) => {
    expect(draft(`Please add medicine Cardace 5mg at ${input} daily`).times).toEqual([
      expected,
    ]);
  });
  it.each([
    'Please do not add medicine Cardace 5mg at 10am daily',
    'If I add medicine Cardace 5mg at 10am daily',
    'Please add medicine Cardace 5mg for my mother',
    'Should I take Cardace 5mg every day?',
    'Please change my medicine Cardace 5mg to 10mg',
  ])(
    'rejects negated, hypothetical, third-party, clinical decision and mutation requests: %s',
    (text) => {
      expect(() => draft(text)).toThrow();
    },
  );
  it('rejects a model-supplied medication name absent from the user request', () => {
    expect(() =>
      draft('Please add medicine Cardace 5mg every day', 'Invented generic'),
    ).toThrow();
  });
  it('leaves complex instructions as text and rejects invalid clocks', () => {
    expect(draft('Please add medicine Cardace 5mg at 10am as needed').daily).toBe(false);
    expect(() => draft('Please add medicine Cardace 5mg at 13am daily')).toThrow();
  });
});
