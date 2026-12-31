import { z } from 'zod';
import {
  schemas,
  profileSchema,
  onboardingSchema,
  resourceId,
  historyQuery,
  dateKey,
  total,
  type Kind,
  type Profile,
  type HealthRecord,
  type HistoryFilter,
  type HistoryQuery,
} from '../../../../packages/shared/src';
import type { Repository, ReportProvenance } from '../repositories/health';
import { AppError, notFound } from '../utils/errors';
import { calendarRange } from '../utils/dates';
export function measurementWarnings(kind: Kind, r: HealthRecord) {
  const warnings: string[] = [];
  if (kind === 'fluids' && (r.amountMl ?? 0) > 10000)
    warnings.push('Large fluid amount; confirm the entered value.');
  if (kind === 'urine' && (r.volumeMl ?? 0) > 10000)
    warnings.push('Large urine volume; confirm the entered value.');
  if (
    kind === 'blood-pressure' &&
    ((r.systolic ?? 0) < 30 ||
      (r.systolic ?? 0) > 300 ||
      (r.diastolic ?? 0) < 20 ||
      (r.diastolic ?? 0) > 200 ||
      (r.systolic ?? 0) <= (r.diastolic ?? 0))
  )
    warnings.push('Unusual blood pressure values; confirm the entered values.');
  return warnings;
}
export function publicRecord(row: Omit<HealthRecord, 'userId'>) {
  const {
    id,
    measuredAt,
    createdAt,
    amountMl,
    fluidType,
    volumeMl,
    systolic,
    diastolic,
    marker,
    value,
    unit,
    description,
    checkIn,
    intensity,
    location,
    duration,
    notes,
    sourceType,
    reportId,
    reportExtractionId,
    reportPage,
    specimenType,
  } = row;
  return {
    id,
    measuredAt,
    createdAt,
    amountMl,
    fluidType,
    volumeMl,
    systolic,
    diastolic,
    marker,
    value,
    unit,
    description,
    checkIn,
    intensity,
    location,
    duration,
    notes,
    sourceType,
    reportId,
    reportExtractionId,
    reportPage,
    specimenType,
  };
}
export function unitGroups(rows: Omit<HealthRecord, 'userId'>[]) {
  const groups = new Map<string, typeof rows>();
  for (const row of rows) {
    const key = `${row.marker}\u0000${row.unit}`;
    const group = groups.get(key);
    if (group) group.push(row);
    else groups.set(key, [row]);
  }
  return Array.from(groups.values(), (group) => {
    group.sort(
      (a, b) =>
        a.measuredAt.localeCompare(b.measuredAt) ||
        a.createdAt.localeCompare(b.createdAt) ||
        a.id.localeCompare(b.id),
    );
    return {
      marker: group[0].marker!,
      unit: group[0].unit!,
      records: group.map(publicRecord),
    };
  });
}
function records(repo: Repository, kind: Kind) {
  const normalize = (input: unknown) => {
    const parsed = schemas[kind].parse(input);
    return { ...parsed, measuredAt: new Date(parsed.measuredAt).toISOString() };
  };
  const get = async (id: string) => {
    resourceId.parse(id);
    const row = await repo.get(kind, id);
    if (!row) throw notFound();
    return row;
  };
  return {
    list: (filter: HistoryFilter = {}) => repo.list(kind, filter),
    get,
    async page(input: unknown) {
      const filter = historyQuery.parse(input);
      if (kind !== 'labs' && (filter.marker || filter.unit !== undefined))
        throw new AppError(
          400,
          'INVALID_FILTER',
          'Biomarker and unit filters apply to labs only',
        );
      const [rows, total] = await Promise.all([
        repo.list(kind, filter),
        repo.count(kind, filter),
      ]);
      return {
        data: rows.map(publicRecord),
        meta: {
          page: filter.page,
          limit: filter.limit,
          total,
          hasMore: filter.page * filter.limit < total,
        },
      };
    },
    async create(input: unknown, key: string) {
      if (!key || key.length > 1024)
        throw new AppError(
          400,
          'INVALID_IDEMPOTENCY_KEY',
          'An idempotency key is required',
        );
      const data = normalize(input);
      const saved = await repo.insert(kind, data, key);
      if (!saved) throw new AppError(409, 'CONFLICT', 'Unable to create record');
      if (
        Object.keys(schemas[kind].shape).some((field) => {
          const k = field as keyof HealthRecord;
          const expected = (data as Partial<HealthRecord>)[k] ?? null;
          return k === 'checkIn'
            ? JSON.stringify(saved.checkIn) !== JSON.stringify(expected)
            : saved[k] !== expected;
        })
      )
        throw new AppError(
          409,
          'IDEMPOTENCY_CONFLICT',
          'This idempotency key was already used for different data',
        );
      return saved;
    },
    async update(id: string, input: unknown) {
      const previous = await get(id);
      const optionalShape = Object.fromEntries(
        Object.entries(schemas[kind].shape).map(([k, v]) => [k, v.optional()]),
      );
      const parsed = z
        .object(optionalShape)
        .strict()
        .refine((v) => Object.keys(v).length > 0, 'Provide at least one field')
        .parse(input);
      const supplied = Object.fromEntries(
        Object.entries(parsed).filter(([k]) => Object.hasOwn(input as object, k)),
      );
      if (!Object.keys(supplied).length)
        throw new AppError(400, 'INVALID_INPUT', 'Provide at least one field');
      const current = Object.fromEntries(
        Object.keys(schemas[kind].shape).map((k) => [
          k,
          previous[k as keyof HealthRecord],
        ]),
      );
      const data = normalize({ ...current, ...supplied });
      const updated = await repo.update(
        kind,
        id,
        {
          ...data,
          ...(kind === 'labs' && data.measuredAt !== previous.measuredAt
            ? { sourceMedicalDate: null }
            : {}),
          ...(kind === 'labs' && previous.sourceType?.startsWith('report')
            ? { sourceType: 'report_edited' }
            : {}),
        },
        current,
      );
      if (!updated)
        throw new AppError(
          409,
          'RECORD_CHANGED',
          'The record changed. Reload before editing.',
        );
      return updated;
    },
    async remove(id: string) {
      resourceId.parse(id);
      if (!(await repo.remove(kind, id))) throw notFound();
      return { id };
    },
  };
}
export function fluidService(repo: Repository) {
  const r = records(repo, 'fluids');
  return {
    ...r,
    async compare(date: string, otherDate: string, zone: string) {
      const [first, second] = await Promise.all([
        r.list(calendarRange(z.iso.date().parse(date), zone)),
        r.list(calendarRange(z.iso.date().parse(otherDate), zone)),
      ]);
      const current = total(first, 'amountMl'),
        other = total(second, 'amountMl');
      return {
        date: otherDate,
        totalMl: other,
        entryCount: second.length,
        differenceMl: current === null || other === null ? null : current - other,
      };
    },
    async daily(date: string, zone: string) {
      const rows = await r.list(calendarRange(z.iso.date().parse(date), zone));
      return { totalMl: total(rows, 'amountMl'), entryCount: rows.length };
    },
    async weekly(date: string, zone: string) {
      const rows = await r.list(calendarRange(z.iso.date().parse(date), zone, true));
      return { totalMl: total(rows, 'amountMl'), entryCount: rows.length };
    },
    async totals(filter: HistoryFilter = {}) {
      const rows = await r.list(filter);
      return { totalMl: total(rows, 'amountMl'), entryCount: rows.length };
    },
  };
}
export function urinationService(repo: Repository) {
  const r = records(repo, 'urine');
  return {
    ...r,
    async daily(date: string, zone: string) {
      const rows = await r.list(calendarRange(z.iso.date().parse(date), zone));
      return {
        frequency: rows.length || null,
        recordedOutputMl: total(rows, 'volumeMl'),
        entryCount: rows.length,
      };
    },
    async totals(filter: HistoryFilter = {}) {
      const rows = await r.list(filter);
      return {
        frequency: rows.length || null,
        recordedOutputMl: total(rows, 'volumeMl'),
        measuredVolumeCount: rows.filter((r) => r.volumeMl !== null).length,
        entryCount: rows.length,
      };
    },
  };
}
export function bloodPressureService(repo: Repository) {
  const r = records(repo, 'blood-pressure');
  return {
    ...r,
    async latest(filter: HistoryFilter = {}) {
      return (await r.list({ ...filter, limit: 1, page: 1, order: 'desc' }))[0] ?? null;
    },
    async average(filter: HistoryFilter = {}) {
      const { count, systolic, diastolic } = await repo.bloodPressureStats(filter);
      if (systolic === null || diastolic === null) return null;
      return {
        systolic: Math.round(systolic * 100) / 100,
        diastolic: Math.round(diastolic * 100) / 100,
        count,
        unit: 'mmHg',
      };
    },
  };
}
export function laboratoryService(repo: Repository) {
  const r = records(repo, 'labs');
  return {
    ...r,
    async importConfirmed(
      reportId: string,
      token: string,
      selected: { input: unknown; source: ReportProvenance }[],
    ) {
      const validated = selected.map(({ input, source }) => {
        const data = schemas.labs.parse(input);
        return {
          ...data,
          measuredAt: new Date(data.measuredAt).toISOString(),
          ...source,
        };
      });
      const rows = await repo.writeConfirmedLabs(reportId, token, validated);
      const byExtraction = new Map(rows.map((row) => [row.reportExtractionId, row]));
      for (const item of validated) {
        const row = byExtraction.get(item.extractionId);
        if (!row)
          throw new AppError(
            409,
            'CONFIRMATION_STOPPED',
            'The report is no longer available for confirmation. Retry to resume safely.',
          );
        if (
          row.marker !== item.marker ||
          row.value !== item.value ||
          row.unit !== item.unit ||
          row.measuredAt !== item.measuredAt ||
          row.notes !== item.notes
        )
          throw new AppError(
            409,
            'IMPORT_CONFLICT',
            'This imported measurement was changed. Review it in Records.',
          );
      }
      return byExtraction;
    },
    async history(filter: HistoryFilter = {}) {
      return unitGroups(await r.list({ ...filter, order: 'asc', limit: undefined }));
    },
    async latest(filter: HistoryFilter = {}) {
      return (await repo.latestLabs(filter)).map(publicRecord);
    },
    async compare(
      marker: HistoryQuery['marker'],
      unit: string,
      filter: HistoryFilter = {},
    ) {
      if (!marker) throw new AppError(400, 'MARKER_REQUIRED', 'A biomarker is required');
      const rows = await r.list({ ...filter, marker, order: 'asc', limit: undefined });
      if (rows.some((r) => r.unit !== unit))
        throw new AppError(
          400,
          'INCOMPATIBLE_UNITS',
          'Select a single recorded unit before comparing results',
        );
      return rows;
    },
  };
}
export function profileService(repo: Repository) {
  const get = async (): Promise<Profile> => {
    const profile = await repo.profile();
    return {
      name: profile.name,
      timezone: profile.timezone,
      dateOfBirth: profile.dateOfBirth,
      medicalHistory: profile.medicalHistory,
      preferredLanguage: profile.preferredLanguage,
      prescribedFluidTargetMl: profile.prescribedFluidTargetMl,
      age: profile.age,
      gender: profile.gender,
      ckdStage: profile.ckdStage,
      country: profile.country,
      dailyLabMarkers: profile.dailyLabMarkers,
      onboardingCompletedAt: profile.onboardingCompletedAt,
    };
  };
  return {
    get,
    async update(input: unknown) {
      const patch = profileSchema
        .partial()
        .strict()
        .refine((v) => Object.keys(v).length > 0, 'Provide at least one field')
        .parse(input);
      await repo.saveProfile(patch);
      return get();
    },
    async completeOnboarding(input: unknown) {
      await repo.completeOnboarding(onboardingSchema.parse(input));
      return get();
    },
    remove: () => repo.removeProfile(),
  };
}
export function healthService(repo: Repository) {
  const fluids = fluidService(repo),
    urine = urinationService(repo),
    bloodPressure = bloodPressureService(repo),
    labs = laboratoryService(repo),
    logs = records(repo, 'logs'),
    profile = profileService(repo);
  const services = { fluids, urine, 'blood-pressure': bloodPressure, labs, logs };
  const summary = async (weekly = false, date?: string) => {
    const p = await profile.get();
    const zone = p.timezone || 'UTC';
    const anchor = z.iso.date().parse(date ?? dateKey(new Date().toISOString(), zone));
    const range = calendarRange(anchor, zone, weekly);
    const [f, u, bp, labRows, latestBloodPressure, latestLabs] = await Promise.all([
      fluids.list(range),
      urine.list(range),
      bloodPressure.average(range),
      labs.list(range),
      bloodPressure.latest({ to: range.to }),
      labs.latest({ to: range.to }),
    ]);
    const byDay = (rows: HealthRecord[]) => {
      const days = new Map<string, HealthRecord[]>();
      for (const row of rows) {
        const date = dateKey(row.measuredAt, zone);
        const group = days.get(date);
        if (group) group.push(row);
        else days.set(date, [row]);
      }
      return days;
    };
    const fluidsByDay = byDay(f),
      urineByDay = byDay(u);
    return {
      fluidTotal: total(f, 'amountMl'),
      fluidEntries: f.length,
      urinationCount: u.length || null,
      urineOutput: total(u, 'volumeMl'),
      urineVolumeEntries: u.filter((r) => r.volumeMl != null).length,
      bloodPressureAverage: bp,
      latestBloodPressure: latestBloodPressure ? publicRecord(latestBloodPressure) : null,
      latestLabs,
      labGroups: unitGroups(labRows),
      days: range.days,
      range: { from: range.from, to: range.to, timezone: zone },
      profile: p,
      daily: range.days.map((day) => {
        const fd = fluidsByDay.get(day) ?? [],
          ud = urineByDay.get(day) ?? [];
        return {
          date: day,
          fluidTotal: total(fd, 'amountMl'),
          fluidEntries: fd.length,
          urinationCount: ud.length || null,
          urineOutput: total(ud, 'volumeMl'),
        };
      }),
    };
  };
  return {
    fluids,
    urine,
    bloodPressure,
    labs,
    profiles: profile,
    forKind: (kind: Kind) => services[kind],
    list: (kind: Kind, filter: HistoryFilter = {}) => services[kind].list(filter),
    // Compatibility facade: the existing agent can reuse the same services unchanged.
    write: (kind: Kind, input: unknown, key: string, id?: string) => {
      schemas[kind].parse(input);
      return (
        id ? services[kind].update(id, input) : services[kind].create(input, key)
      ).then((r) => r.id);
    },
    remove: (kind: Kind, id: string) => services[kind].remove(id),
    profile: () => profile.get(),
    summary,
  };
}
