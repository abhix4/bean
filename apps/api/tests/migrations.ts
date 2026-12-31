import { readdirSync, readFileSync } from 'node:fs';

/** Apply the actual patient migrations to a disposable D1 fixture in file order. */
export async function migratePatientFixture(db: D1Database) {
  const migrations = readdirSync('apps/api/migrations')
    .filter((file) => file.endsWith('.sql'))
    .sort();
  for (const file of migrations) {
    const statements = readFileSync('apps/api/migrations/' + file, 'utf8')
      .split('--> statement-breakpoint')
      .filter((statement) => statement.trim())
      .map((statement) => db.prepare(statement));
    await db.batch(statements);
  }
}
