import type { SQLiteDatabase } from 'expo-sqlite';
import { judge, MAX_TESTS, SCORING_VERSION, type Answers, type Call, type Verdict } from './scoring.ts';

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
