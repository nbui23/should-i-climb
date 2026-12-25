import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import type { SQLiteDatabase } from 'expo-sqlite';
import { dayKey, getCheckin, listCheckins, logSession, migrate, saveCheckin } from './db.ts';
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
  assert.deepEqual([row?.verdict, row?.reason, row?.did_intensity, row?.note], ['yellow', 'stiffness 4', 'easy', 'slabs']);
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
