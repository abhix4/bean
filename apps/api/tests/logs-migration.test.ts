import { describe, expect, it } from 'vitest';
import { Miniflare, convertV4MiniflareOptions } from 'miniflare';
import { readFileSync, readdirSync } from 'node:fs';
import { repository } from '../src/repositories/health';
import { healthService } from '../src/services/health';

const renameMigration = '0008_rename_symptoms_to_logs.sql';
async function migrate(db: D1Database, file: string) {
  for (const statement of readFileSync('apps/api/migrations/' + file, 'utf8').split(
    '--> statement-breakpoint',
  ))
    if (statement.trim()) await db.prepare(statement).run();
}
describe('health logs migration', () => {
  it('preserves existing entries, ownership, optional fields and duplicate protection', async () => {
    const mf = new Miniflare(
      convertV4MiniflareOptions({
        modules: true,
        script: 'export default {fetch(){return new Response("test")}}',
        d1Databases: ['DB'],
      }),
    );
    try {
      const db = (await mf.getD1Database('DB')) as unknown as D1Database;
      for (const file of readdirSync('apps/api/migrations')
        .filter((name) => name.endsWith('.sql') && name < renameMigration)
        .sort())
        await migrate(db, file);
      const user = crypto.randomUUID();
      const at = '2026-12-22T08:00:00.000Z';
      await db.batch([
        db
          .prepare(
            'INSERT INTO users (id,name,timezone,created_at,updated_at) VALUES (?,?,?,?,?)',
          )
          .bind(user, 'Synthetic migration user', 'UTC', at, at),
        db
          .prepare('INSERT INTO health_profiles (id,user_id,updated_at) VALUES (?,?,?)')
          .bind(user, user, at),
      ]);
      await db
        .prepare(
          'INSERT INTO symptom_logs (id,user_id,symptom,severity,body_location,duration,notes,measured_at,created_at,idempotency_key) VALUES (?,?,?,?,?,?,?,?,?,?)',
        )
        .bind(
          'old-entry',
          user,
          'Headache',
          4,
          'Forehead',
          '20 minutes',
          'User-reported',
          at,
          at,
          'original-key',
        )
        .run();
      await db
        .prepare(
          'INSERT INTO symptom_logs (id,user_id,symptom,measured_at,created_at,idempotency_key) VALUES (?,?,?,?,?,?)',
        )
        .bind('optional-entry', user, 'Dehydration', at, at, 'optional-key')
        .run();
      await migrate(db, renameMigration);
      await migrate(db, '0009_profile_onboarding.sql');
      await migrate(db, '0010_daily_check_ins.sql');
      const health = healthService(repository(db, user));
      expect(await health.profile()).toMatchObject({
        name: 'Synthetic migration user',
        dailyLabMarkers: null,
        onboardingCompletedAt: at,
      });
      expect(await health.forKind('logs').get('old-entry')).toMatchObject({
        id: 'old-entry',
        userId: user,
        description: 'Headache',
        checkIn: null,
        intensity: 4,
        location: 'Forehead',
        duration: '20 minutes',
        notes: 'User-reported',
        measuredAt: at,
        createdAt: at,
        idempotencyKey: 'original-key',
      });
      expect(await health.forKind('logs').get('optional-entry')).toMatchObject({
        description: 'Dehydration',
        intensity: null,
        location: null,
        duration: null,
        notes: '',
      });
      const saved = await health
        .forKind('logs')
        .create({ description: 'Feeling tired', measuredAt: at }, 'new-log-key');
      expect(saved.description).toBe('Feeling tired');
      const logs = health.forKind('logs');
      const checkIn = {
        description: 'Check-in · Excited',
        measuredAt: at,
        intensity: 7,
        checkIn: { mood: 'Excited', factors: ['Sleep', 'Walking'] },
        notes: 'Good day',
      };
      const first = await logs.create(checkIn, 'daily-key');
      expect(await logs.create(checkIn, 'daily-key')).toEqual(first);
      await expect(
        logs.create(
          { ...checkIn, checkIn: { ...checkIn.checkIn, factors: [] } },
          'daily-key',
        ),
      ).rejects.toMatchObject({ code: 'IDEMPOTENCY_CONFLICT' });
      expect(await logs.update(first.id, { notes: 'A morning walk' })).toMatchObject({
        ...checkIn,
        notes: 'A morning walk',
      });
      await expect(logs.update(first.id, { notes: 'x'.repeat(201) })).rejects.toThrow();
      await expect(
        logs.update(first.id, { checkIn: { mood: 'Unknown', factors: [] } }),
      ).rejects.toThrow();
      await expect(
        db
          .prepare(
            'INSERT INTO health_logs (id,user_id,description,measured_at,created_at,idempotency_key) VALUES (?,?,?,?,?,?)',
          )
          .bind('duplicate', user, 'Duplicate', at, at, 'original-key')
          .run(),
      ).rejects.toThrow();
      expect(
        await healthService(repository(db, crypto.randomUUID())).forKind('logs').list(),
      ).toEqual([]);
      expect(
        await db
          .prepare(
            "SELECT name FROM sqlite_master WHERE type='table' AND name='symptom_logs'",
          )
          .first(),
      ).toBeNull();
      await db.prepare('DELETE FROM users WHERE id=?').bind(user).run();
      expect(
        await db.prepare('SELECT id FROM health_logs WHERE user_id=?').bind(user).first(),
      ).toBeNull();
    } finally {
      await mf.dispose();
    }
  }, 30000);
});
