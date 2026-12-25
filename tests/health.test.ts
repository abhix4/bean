import { describe, it, expect } from 'vitest';
import { z } from 'zod';
import {
  schemas,
  historyQuery,
  dateKey,
  total,
  type HealthRecord,
} from '../packages/shared/src';
import {
  labResultCatalog,
  labResultSuggestions,
  labSpecimenOptions,
} from '../packages/shared/src/lab-result-catalog';
import { healthService } from '../apps/api/src/services/health';
import type { Repository } from '../apps/api/src/repositories/health';
import { tools } from '../apps/api/src/agent/tools';
import type { AgentContext } from '../apps/api/src/agent/context';
const row = (fields: Partial<HealthRecord>): HealthRecord => ({
  id: 'one',
  userId: 'owner',
  createdAt: '2026-12-19T00:00:00Z',
  measuredAt: '2026-12-19T00:00:00Z',
  ...fields,
});
describe('measurement validation and calculations', () => {
  it('accepts explicitly absent units and rejects nonpositive fluids', () => {
    expect(
      schemas.fluids.safeParse({
        amountMl: -1,
        fluidType: 'Water',
        measuredAt: '2026-12-19T00:00:00Z',
      }).success,
    ).toBe(false);
    expect(
      schemas.labs.safeParse({
        marker: 'Creatinine',
        value: 1,
        unit: '',
        measuredAt: '2026-12-19T00:00:00Z',
      }).success,
    ).toBe(true);
  });
  it('accepts custom biomarkers and units while retaining known marker safeguards', () => {
    const input = {
      marker: ' Uric acid ',
      value: 7,
      unit: 'mg/dL',
      measuredAt: '2026-12-19T00:00:00Z',
    };
    expect(schemas.labs.parse(input).marker).toBe('Uric acid');
    expect(historyQuery.parse({ marker: 'Uric acid', unit: 'µmol/L' }).marker).toBe(
      'Uric acid',
    );
    expect(
      schemas.labs.safeParse({ ...input, marker: 'creatinine', unit: 'gallons' }).success,
    ).toBe(false);
    expect(schemas.labs.parse({ ...input, marker: 'creatinine' }).marker).toBe(
      'Creatinine',
    );
    for (const marker of ['', '   ', 'x'.repeat(121), 'bad\nname'])
      expect(schemas.labs.safeParse({ ...input, marker }).success).toBe(false);
    expect(schemas.labs.safeParse({ ...input, unit: '' }).success).toBe(true);
    expect(schemas.labs.safeParse({ ...input, userId: 'other' }).success).toBe(false);
  });
  it('does not filter laboratory history to blank units when no unit is requested', () => {
    const t = tools(healthService({} as Repository), {} as AgentContext);
    const input = t.getLabResultHistory.inputSchema as z.ZodType;
    expect(input.parse({ marker: 'Creatinine' })).not.toHaveProperty('unit');
  });
  it('loads all supplied lab rows and keeps reported units separate from source labels', () => {
    expect(labResultCatalog).toHaveLength(380);
    expect(new Set(labResultCatalog.map(({ category }) => category)).size).toBe(25);
    expect(labSpecimenOptions).toContain('Venous Whole Blood');
    expect(labResultSuggestions('Creatinine')).toEqual({
      units: ['mg/dL', 'µmol/L'],
      specimens: ['Serum', 'Plasma'],
    });
    expect(labResultSuggestions('Urine Protein Dipstick')).toEqual({
      units: [],
      specimens: ['Spot Urine'],
    });
  });
  it('keeps unknown output distinct from zero', () => {
    expect(total([row({ volumeMl: null })], 'volumeMl')).toBeNull();
    expect(total([row({ volumeMl: 250 }), row({ volumeMl: null })], 'volumeMl')).toBe(
      250,
    );
  });
  it('uses the account time zone across UTC midnight', () => {
    expect(dateKey('2026-12-18T20:00:00Z', 'Asia/Kolkata')).toBe('2026-12-19');
    expect(dateKey('2026-12-18T20:00:00Z', 'America/New_York')).toBe('2026-12-18');
  });
  it('rejects ownership injection', () => {
    expect(
      schemas.fluids.safeParse({
        userId: 'other',
        amountMl: 250,
        fluidType: 'Water',
        measuredAt: '2026-12-19T00:00:00Z',
      }).success,
    ).toBe(false);
  });
  it('exposes read and write tools through the service', () => {
    const s = healthService({} as Repository);
    const t = tools(s, {} as AgentContext);
    expect(Object.keys(t)).toContain('getDailyHealthSummary');
    expect(Object.keys(t)).toContain('logLabResult');
  });
});
