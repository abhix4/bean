import { describe, expect, it } from 'vitest';
import { createContext } from '../src/agent/context';
import {
  fluidAmountMl,
  validateFluidIntent,
  type FluidIntentExtraction,
} from '../src/agent/fluid-intent';

function context(text: string) {
  return createContext(
    {
      userId: 'signed-in-user',
      timezone: 'Asia/Kolkata',
      conversationId: 'conversation',
      requestId: 'request',
      now: '2026-12-21T12:00:00.000Z',
      db: {} as D1Database,
      assertActive: async () => {},
    },
    text,
  );
}
const entry: FluidIntentExtraction['entries'][number] = {
  sourceIndex: 0,
  intent: 'record',
  owner: 'self',
  fluidType: 'water',
  amountText: '250ml',
  timeAmbiguous: false,
};

describe('fluid evidence and conversion checks', () => {
  it.each([
    ['250ml', 250],
    ['a litre', 1000],
    ['.5L', 500],
    ['0.5 L', 500],
    ['half a litre', 500],
    ['quarter of a liter', 250],
    ['two litres', 2000],
    ['1,250 mL', 1250],
    ['1 milliliter', 1],
    ['0ml', null],
    ['-250ml', null],
    ['a glass', null],
    ['8oz', null],
    ['250', null],
    ['250mg', null],
    ['1/2 L', null],
    ['1,25 ml', null],
    ['Infinity L', null],
  ])('converts only supported explicit volume: %s', (text, amount) => {
    expect(fluidAmountMl(String(text))).toBe(amount);
  });

  it.each([
    'I did not drink 250ml water',
    'I will drink 250ml water',
    'If I drink 250ml water',
    'Remind me to drink 250ml water',
    'Should I drink 250ml water?',
    'My wife drank 250ml water',
    '"drink 250ml water"',
    'How much water did I drink, 250ml?',
    'My water target is 250ml',
  ])(
    'blocks obvious unsafe context even with an incorrect model classification: %s',
    (text) => {
      const result = validateFluidIntent({ entries: [entry] }, context(text));
      expect(result.entries).toEqual([]);
    },
  );

  it.each([
    { text: 'water 1250ml', amountText: '250ml' },
    { text: 'water -250ml', amountText: '250ml' },
    { text: 'water 1,250ml', amountText: '250ml' },
    { text: 'water 200-250ml', amountText: '250ml' },
    { text: 'water 1/2 litre', amountText: '2 litre' },
    { text: 'water 250ml', amountText: '500ml' },
    { text: 'tea 250ml', amountText: '250ml' },
  ])(
    'rejects fabricated or partial evidence: $text / $amountText',
    ({ text, amountText }) => {
      const result = validateFluidIntent(
        { entries: [{ ...entry, amountText }] },
        context(text),
      );
      expect(result.entries).toEqual([]);
      expect(result.clarifications).toHaveLength(1);
    },
  );

  it('does not turn another person’s intake into a personal record', () => {
    expect(
      validateFluidIntent(
        { entries: [{ ...entry, owner: 'other' }] },
        context('water 250ml'),
      ).entries,
    ).toEqual([]);
  });

  it.each([
    'water 250ml this morning',
    'water 250ml yesterday at 10',
    'water 250ml on 2026-12-22',
    'water 250ml at 11 PM',
  ])('clarifies unsupported or future times: %s', (text) => {
    const result = validateFluidIntent({ entries: [entry] }, context(text));
    expect(result.entries).toEqual([]);
    expect(result.clarifications).toHaveLength(1);
  });

  it('accepts an exact past local time', () => {
    expect(
      validateFluidIntent({ entries: [entry] }, context('water 250ml yesterday at 10 AM'))
        .entries,
    ).toMatchObject([{ sourceIndex: 0, fluidType: 'water', amountMl: 250 }]);
  });

  it('rejects a repeated or nonexistent source index', () => {
    expect(() =>
      validateFluidIntent({ entries: [entry, entry] }, context('water 250ml')),
    ).toThrow('INVALID_FLUID_SOURCE');
    expect(() =>
      validateFluidIntent(
        { entries: [{ ...entry, sourceIndex: 1 }] },
        context('water 250ml'),
      ),
    ).toThrow('INVALID_FLUID_SOURCE');
  });
});
