import type { SQLiteDatabase } from 'expo-sqlite';
import { CALLS, judge, MAX_TESTS, RATINGS, SCORING_VERSION, type Answers, type Call, type Verdict } from './scoring.ts';

export type TestKind = 'hang_s' | 'tindeq_kg';
export const UNIT: Record<TestKind, string> = { hang_s: 's', tindeq_kg: 'kg' };

export const INTENSITIES = ['rest', 'easy', 'moderate', 'hard'] as const;
export type Intensity = (typeof INTENSITIES)[number];

export type Checkin = {
  id: number;
  day: string;
  created_at: number;
  sharp_pain: 0 | 1;
  red_flag: 0 | 1;
  soreness: number;
  stiffness: number;
  skin: number;
  sleep: number;
  fatigue: number;
  test_kind: TestKind | null;
  test_value: number | null;
  score: number;
  verdict: Call;
  reason: string;
  scoring_version: number;
  did_intensity: Intensity | null;
  note: string | null;
};

/** The local calendar day, as YYYY-MM-DD, `offset` days from now. */
export function dayKey(offset = 0, from = new Date()): string {
  // Noon, so that a clock change can't move the day.
  const d = new Date(from.getFullYear(), from.getMonth(), from.getDate() + offset, 12);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export const parseDay = (day: string) => new Date(`${day}T12:00:00`);

export async function migrate(db: SQLiteDatabase) {
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  if ((row?.user_version ?? 0) < 1) {
    await db.execAsync(`
      BEGIN;
      CREATE TABLE checkins (
        id INTEGER PRIMARY KEY,
        day TEXT NOT NULL UNIQUE,
        created_at INTEGER NOT NULL,
        sharp_pain INTEGER NOT NULL,
        red_flag INTEGER NOT NULL,
        soreness INTEGER NOT NULL,
        stiffness INTEGER NOT NULL,
        skin INTEGER NOT NULL,
        sleep INTEGER NOT NULL,
        fatigue INTEGER NOT NULL,
        test_kind TEXT,
        test_value REAL,
        score INTEGER NOT NULL,
        verdict TEXT NOT NULL,
        reason TEXT NOT NULL,
        scoring_version INTEGER NOT NULL,
        did_intensity TEXT,
        note TEXT
      );
      PRAGMA user_version = 1;
      COMMIT;
    `);
  }
}

export const getCheckin = (db: SQLiteDatabase, day: string) =>
  db.getFirstAsync<Checkin>('SELECT * FROM checkins WHERE day = ?', day);

export const listCheckins = (db: SQLiteDatabase) =>
  db.getAllAsync<Checkin>('SELECT * FROM checkins ORDER BY day DESC');

/** Scores and saves a check-in. A second one on the same day replaces the answers and keeps the session log. */
export async function saveCheckin(
  db: SQLiteDatabase,
  answers: Answers,
  test: { kind: TestKind; value: number } | null,
  now = new Date(),
): Promise<Verdict> {
  const day = dayKey(0, now);
  const previous = test
    ? await db.getAllAsync<{ test_value: number }>(
        'SELECT test_value FROM checkins WHERE test_kind = ? AND day < ? ORDER BY day DESC LIMIT ?',
        test.kind, day, MAX_TESTS,
      )
    : [];
  const hard = await db.getFirstAsync<{ n: number }>(
    "SELECT COUNT(*) AS n FROM checkins WHERE did_intensity = 'hard' AND day IN (?, ?)",
    dayKey(-1, now), dayKey(-2, now),
  );
  const verdict = judge(answers, {
    test: test?.value ?? null,
    previousTests: previous.map((row) => row.test_value),
    twoHardDays: hard?.n === 2,
  });
  await db.runAsync(
    `INSERT INTO checkins (day, created_at, sharp_pain, red_flag, soreness, stiffness, skin, sleep, fatigue,
       test_kind, test_value, score, verdict, reason, scoring_version)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT (day) DO UPDATE SET created_at = excluded.created_at, sharp_pain = excluded.sharp_pain,
       red_flag = excluded.red_flag, soreness = excluded.soreness, stiffness = excluded.stiffness,
       skin = excluded.skin, sleep = excluded.sleep, fatigue = excluded.fatigue, test_kind = excluded.test_kind,
       test_value = excluded.test_value, score = excluded.score, verdict = excluded.verdict,
       reason = excluded.reason, scoring_version = excluded.scoring_version`,
    day, now.getTime(), Number(answers.sharpPain), Number(answers.redFlag), answers.soreness, answers.stiffness,
    answers.skin, answers.sleep, answers.fatigue, test?.kind ?? null, test?.value ?? null, verdict.score,
    verdict.call, verdict.reason, SCORING_VERSION,
  );
  return verdict;
}

export const logSession = (db: SQLiteDatabase, day: string, intensity: Intensity | null, note: string) =>
  db.runAsync('UPDATE checkins SET did_intensity = ?, note = ? WHERE day = ?', intensity, note.trim() || null, day);

const COLUMNS = [
  'day', 'created_at', 'sharp_pain', 'red_flag', ...RATINGS, 'test_kind', 'test_value', 'score', 'verdict', 'reason',
  'scoring_version', 'did_intensity', 'note',
] as const;

function isCheckin(row: any): row is Checkin {
  const whole = (value: unknown, min: number, max = Number.MAX_SAFE_INTEGER) =>
    Number.isInteger(value) && (value as number) >= min && (value as number) <= max;
  return (
    typeof row?.day === 'string' && /^\d{4}-\d\d-\d\d$/.test(row.day) && dayKey(0, parseDay(row.day)) === row.day &&
    whole(row.created_at, 0) && whole(row.sharp_pain, 0, 1) && whole(row.red_flag, 0, 1) &&
    RATINGS.every((item) => whole(row[item], 1, 5)) &&
    (row.test_kind === null
      ? row.test_value === null
      : Object.hasOwn(UNIT, row.test_kind) && Number.isFinite(row.test_value) && row.test_value > 0) &&
    whole(row.score, 0, 28) && CALLS.includes(row.verdict) && typeof row.reason === 'string' &&
    whole(row.scoring_version, 1) && (row.did_intensity === null || INTENSITIES.includes(row.did_intensity)) &&
    (row.note === null || typeof row.note === 'string')
  );
}

/** Adds the days of an exported backup that this phone does not have. Returns how many. Any bad row refuses the whole file. */
export async function importBackup(db: SQLiteDatabase, json: string): Promise<number> {
  let rows: unknown;
  try {
    rows = JSON.parse(json);
  } catch {}
  if (!Array.isArray(rows)) throw new Error('This file is not a Should I Climb backup.');
  const bad = rows.findIndex((row) => !isCheckin(row));
  if (bad >= 0) throw new Error(`Check-in ${bad + 1} in this file is not valid. Nothing was imported.`);
  // One statement, so that it adds everything or nothing.
  const result = await db.runAsync(
    `INSERT INTO checkins (${COLUMNS.join(', ')})
     SELECT ${COLUMNS.map((column) => `json_extract(value, '$.${column}')`).join(', ')} FROM json_each(?)
     WHERE true ON CONFLICT (day) DO NOTHING`,
    JSON.stringify(rows),
  );
  return result.changes;
}

export type Outcome = { verdict: Call; hard: 0 | 1; days: number; sore: number };

/** How the fingers felt the morning after, for each call and kind of session. Uses calls from the current rules only. */
export const listOutcomes = (db: SQLiteDatabase) =>
  db.getAllAsync<Outcome>(
    `SELECT today.verdict, today.did_intensity = 'hard' AS hard, COUNT(*) AS days,
       SUM(next.soreness >= 4 OR next.stiffness >= 4 OR next.sharp_pain OR next.red_flag) AS sore
     FROM checkins today JOIN checkins next ON next.day = date(today.day, '+1 day')
     WHERE today.did_intensity IS NOT NULL AND today.scoring_version = ?
     GROUP BY 1, 2`,
    SCORING_VERSION,
  );
