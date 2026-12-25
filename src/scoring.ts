// The scoring rules. Pure: no React and no database, so the tests can run it in plain Node.
// The reference is rattle/specs/Lib.antt. Change both together, and bump SCORING_VERSION.

export const SCORING_VERSION = 1;

export const CALLS = ['green', 'yellow', 'red'] as const;
export type Call = (typeof CALLS)[number];

export const RATINGS = ['soreness', 'stiffness', 'skin', 'sleep', 'fatigue'] as const;
export type Rating = (typeof RATINGS)[number];
const WEIGHTS: Record<Rating, number> = { soreness: 2, stiffness: 2, skin: 1, sleep: 1, fatigue: 1 };

/** Ratings run from 1 (fresh) to 5 (bad). */
export type Answers = Record<Rating, number> & { sharpPain: boolean; redFlag: boolean };

export type Context = {
  /** Today's finger test, or null if skipped. */
  test: number | null;
  /** Earlier tests of the same kind, newest first. Only the first 10 count. */
  previousTests: number[];
  /** Hard sessions on both of the previous two days. */
  twoHardDays: boolean;
};

export type Verdict = { call: Call; score: number; reason: string };

export const MIN_TESTS = 5;
export const MAX_TESTS = 10;

export function scoreOf(answers: Answers): number {
  return RATINGS.reduce((sum, item) => sum + (answers[item] - 1) * WEIGHTS[item], 0);
}

/** Twice the median, in tenths of a unit. It is a whole number, so the bands compare exactly. */
export function doubledBaseline(previousTests: number[]): number | null {
  const tests = previousTests.slice(0, MAX_TESTS).map(tenths).sort((a, b) => a - b);
  if (tests.length < MIN_TESTS) return null;
  return tests[Math.floor((tests.length - 1) / 2)] + tests[Math.floor(tests.length / 2)];
}

const tenths = (value: number) => Math.round(value * 10);

export function judge(answers: Answers, context: Context): Verdict {
  const score = scoreOf(answers);
  let level = 0;
  // Each reason reads on from "Red: ".
  const total = `your strain score is ${score} out of 28, where lower is better`;
  const rated = (item: Rating) => `you rated ${item} ${answers[item]} out of 5, where 5 is the worst`;
  let reason = total;
  // Only a strictly worse level replaces the reason, so the first rule to reach the final call is shown.
  const atLeast = (floor: number, why: string) => {
    if (floor > level) {
      level = floor;
      reason = why;
    }
  };

  if (answers.sharpPain) atLeast(2, 'you have sharp or local pain');
  if (answers.redFlag) atLeast(2, 'you had a pop, swelling or bruising');

  if (answers.soreness >= 5) atLeast(2, rated('soreness'));
  if (answers.stiffness >= 5) atLeast(2, rated('stiffness'));
  if (score >= 14) atLeast(2, total);
  if (answers.soreness >= 4) atLeast(1, rated('soreness'));
  if (answers.stiffness >= 4) atLeast(1, rated('stiffness'));
  if (answers.skin >= 5) atLeast(1, rated('skin'));
  if (score >= 7) atLeast(1, total);

  const baseline = doubledBaseline(context.previousTests);
  if (context.test !== null && baseline !== null) {
    const test = 200 * tenths(context.test); // 200, since the baseline is doubled and the bands are in percent
    const below = `your finger test is ${Math.round(100 - test / baseline)}% below your usual`;
    if (test < 85 * baseline) atLeast(2, below);
    else if (test < 93 * baseline) atLeast(Math.min(2, level + 1), level === 0 ? below : `${below}, and ${reason}`);
  }

  if (context.twoHardDays) atLeast(1, 'you climbed hard on the last two days');

  return { call: CALLS[level], score, reason };
}

export const HEADLINE: Record<Call, string> = {
  green: 'Climb hard',
  yellow: 'Climb easy',
  red: 'Do not climb',
};

export function suggestedSession(call: Call, hardStop: boolean): string {
  if (hardStop) {
    return 'Stay off your fingers. Rest, mobility or easy cardio only. See a physio if it lasts more than a few days.';
  }
  return {
    green: 'Limit boulders, max hangs or a board session. Full warm-up first.',
    yellow: 'Volume and technique below your limit. No max hangs, no small crimps. Stop if pain shows up.',
    red: 'Rest, mobility, antagonist work or easy cardio.',
  }[call];
}
