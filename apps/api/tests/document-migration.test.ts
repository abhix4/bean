import { readFileSync, readdirSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { expect, it } from 'vitest';

it('backfills only missing document rows and preserves existing classifications and revisions', () => {
  const db = new DatabaseSync(':memory:');
  const dir = 'apps/api/migrations/';
  const file = '0011_document_ownership.sql';
  try {
    for (const name of readdirSync(dir)
      .filter((name) => name.endsWith('.sql') && name < file)
      .sort())
      db.exec(readFileSync(dir + name, 'utf8'));
    db.exec(`
      INSERT INTO users(id,name,timezone,created_at,updated_at) VALUES ('owner','Synthetic','UTC','start','end');
      INSERT INTO medical_reports(id,user_id,original_filename,object_key,mime_type,size_bytes,file_hash,page_count,created_at,updated_at)
      VALUES ('old','owner','old.pdf','o','application/pdf',128,'o',1,'start','end'),
      ('existing','owner','rx.pdf','e','application/pdf',128,'e',1,'start','end');
      INSERT INTO medical_documents(id,user_id,document_type,revision,created_at,updated_at)
      VALUES ('existing','owner','prescription',3,'start','end');
    `);
    db.exec(readFileSync(dir + file, 'utf8'));
    expect(
      db
        .prepare(
          'SELECT id,user_id,document_type,type_confirmed,revision FROM medical_documents ORDER BY id',
        )
        .all(),
    ).toEqual([
      {
        id: 'existing',
        user_id: 'owner',
        document_type: 'prescription',
        type_confirmed: 0,
        revision: 3,
      },
      {
        id: 'old',
        user_id: 'owner',
        document_type: 'laboratory_report',
        type_confirmed: 1,
        revision: 0,
      },
    ]);
    expect(db.prepare('PRAGMA foreign_key_check').all()).toEqual([]);
  } finally {
    db.close();
  }
});

it('seeds a migrated database twice without duplicating or replacing demo data', () => {
  const db = new DatabaseSync(':memory:');
  try {
    const dir = 'apps/api/migrations/';
    for (const file of readdirSync(dir)
      .filter((name) => name.endsWith('.sql'))
      .sort())
      db.exec(readFileSync(dir + file, 'utf8'));
    const seed = readFileSync('apps/api/seed.sql', 'utf8');
    db.exec(seed);
    db.exec("UPDATE users SET name='Edited' WHERE id='demo'");
    db.exec(seed);
    expect(
      db.prepare("SELECT name,report_extract_count FROM users WHERE id='demo'").get(),
    ).toEqual({
      name: 'Edited',
      report_extract_count: 0,
    });
    expect(
      db.prepare("SELECT count(*) AS n FROM fluid_logs WHERE user_id='demo'").get(),
    ).toEqual({ n: 3 });
    expect(
      db
        .prepare(
          "SELECT marker,value FROM lab_results WHERE user_id='demo' ORDER BY marker",
        )
        .all(),
    ).toEqual([
      { marker: 'Creatinine', value: 1.1 },
      { marker: 'eGFR', value: 82 },
    ]);
    expect(db.prepare('PRAGMA foreign_key_check').all()).toEqual([]);
  } finally {
    db.close();
  }
});
