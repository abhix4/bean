import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const directory = 'apps/api/knowledge-migrations';
const statements = readdirSync(directory)
  .filter((file) => file.endsWith('.sql'))
  .sort()
  .flatMap((file) =>
    readFileSync(join(directory, file), 'utf8').split('--> statement-breakpoint'),
  )
  .filter((sql) => sql.trim());

/** Execute every migration in order, with one Miniflare round trip per fixture. */
export async function migrateKnowledge(db: D1Database) {
  await db.batch(statements.map((sql) => db.prepare(sql)));
}
