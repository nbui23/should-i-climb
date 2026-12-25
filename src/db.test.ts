import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import type { SQLiteDatabase } from 'expo-sqlite';
import { dayKey, getCheckin, importBackup, listCheckins, listOutcomes, logSession, migrate, saveCheckin } from './db.ts';
import type { Answers } from './scoring.ts';

const FRESH: Answers = { sharpPain: false, redFlag: false, soreness: 1, stiffness: 1, skin: 1, sleep: 1, fatigue: 1 };

/** The four expo-sqlite methods that db.ts uses, over Node's SQLite. */
async function open(path = ':memory:') {
  const raw = new DatabaseSync(path);
  const db = {
    execAsync: async (sql: string) => raw.exec(sql),
    runAsync: async (sql: string, ...args: any[]) => raw.prepare(sql).run(...args),
    getFirstAsync: async (sql: string, ...args: any[]) => raw.prepare(sql).get(...args) ?? null,
    getAllAsync: async (sql: string, ...args: any[]) => raw.prepare(sql).all(...args),
  } as unknown as SQLiteDatabase;
  await migrate(db);
  return db;
}
const march = (day: number) => new Date(2026, 2, day, 7);

test('a check-in saves, and a redo replaces it but keeps the session log', async () => {
  const db = await open();
  await migrate(db); // A second launch changes nothing.
  await saveCheckin(db, FRESH, null, march(1));
  await logSession(db, '2026-03-01', 'easy', ' slabs ');
  await saveCheckin(db, { ...FRESH, stiffness: 4 }, null, march(1));
  const row = await getCheckin(db, '2026-03-01');
  assert.deepEqual([row?.verdict, row?.reason, row?.did_intensity, row?.note], ['yellow', 'you rated stiffness 4 out of 5, where 5 is the worst', 'easy', 'slabs']);
  assert.equal((await listCheckins(db)).length, 1);
});

test('two hard days count only if they are the previous two', async () => {
  const db = await open();
  for (const day of [1, 2]) {
    await saveCheckin(db, FRESH, null, march(day));
    await logSession(db, dayKey(0, march(day)), 'hard', '');
  }
  assert.equal((await saveCheckin(db, FRESH, null, march(3))).call, 'yellow');
  assert.equal((await saveCheckin(db, FRESH, null, march(4))).call, 'green');
});

test('the baseline uses earlier tests of the same kind only', async () => {
  const db = await open();
  for (const day of [1, 2, 3, 4, 5]) await saveCheckin(db, FRESH, { kind: 'hang_s', value: 10 }, march(day));
  assert.equal((await saveCheckin(db, FRESH, { kind: 'tindeq_kg', value: 1 }, march(6))).call, 'green');
  assert.equal((await saveCheckin(db, FRESH, { kind: 'hang_s', value: 8 }, march(6))).call, 'red');
});

test('days roll over months and clock changes', () => {
  assert.equal(dayKey(-1, new Date(2026, 2, 1, 0, 5)), '2026-02-28');
  assert.equal(dayKey(1, new Date(2026, 2, 7, 23, 55)), '2026-03-08');
});

test('a backup restores everything, and never overwrites a day', async () => {
  const old = await open();
  await saveCheckin(old, FRESH, { kind: 'hang_s', value: 10.5 }, march(1));
  await logSession(old, '2026-03-01', 'hard', "it's \"fine\"");
  await saveCheckin(old, FRESH, null, march(2));
  const rows = await listCheckins(old);
  const backup = JSON.stringify(rows);

  const fresh = await open();
  assert.equal(await importBackup(fresh, backup), 2);
  const withoutId = (list: typeof rows) => list.map((row) => ({ ...row, id: 0 }));
  assert.deepEqual(withoutId(await listCheckins(fresh)), withoutId(rows));

  const used = await open();
  await saveCheckin(used, { ...FRESH, sharpPain: true }, null, march(2));
  assert.equal(await importBackup(used, backup), 1);
  assert.equal((await getCheckin(used, '2026-03-02'))?.verdict, 'red');
  assert.equal(await importBackup(used, backup), 0);
});

test('a bad backup is refused whole', async () => {
  const db = await open();
  await saveCheckin(db, FRESH, null, march(1));
  const good = { ...(await getCheckin(db, '2026-03-01')), day: '2026-03-02' };
  for (const change of [
    { day: '2026-02-30' }, { soreness: 6 }, { sleep: '3' }, { verdict: 'blue' }, { did_intensity: 'max' },
    { test_kind: 'hang_s' }, { test_kind: 'toString', test_value: 1 }, { note: 5 }, { created_at: undefined },
  ]) {
    await assert.rejects(importBackup(db, JSON.stringify([good, { ...good, day: '2026-03-03', ...change }])), /Check-in 2/);
  }
  for (const text of ['', '{}', 'null', 'hello']) await assert.rejects(importBackup(db, text), /not a Should I Climb backup/);
  assert.equal((await listCheckins(db)).length, 1);
});

test('outcomes count the morning after, and only when both days are known', async () => {
  const db = await open();
  await saveCheckin(db, FRESH, null, new Date(2026, 1, 28, 7));
  await logSession(db, '2026-02-28', 'hard', '');
  await saveCheckin(db, { ...FRESH, soreness: 4 }, null, march(1)); // Yellow, and sore after the hard day.
  await logSession(db, '2026-03-01', 'rest', '');
  await saveCheckin(db, FRESH, null, march(2)); // No session logged.
  await saveCheckin(db, FRESH, null, march(3));
  await logSession(db, '2026-03-03', 'hard', ''); // No check-in the next morning.
  const outcomes = (await listOutcomes(db)).map((row) => ({ ...row }));
  assert.deepEqual(outcomes, [
    { verdict: 'green', hard: 1, days: 1, sore: 1 },
    { verdict: 'yellow', hard: 0, days: 1, sore: 0 },
  ]);
});
