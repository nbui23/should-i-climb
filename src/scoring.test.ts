import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { CALLS, judge, type Answers, type Context } from './scoring.ts';

const FRESH: Answers = { sharpPain: false, redFlag: false, soreness: 1, stiffness: 1, skin: 1, sleep: 1, fatigue: 1 };
const TENS = Array<number>(5).fill(10);
const run = (answers: Partial<Answers> = {}, context: Partial<Context> = {}) => {
  const { call, reason } = judge(
    { ...FRESH, ...answers },
    { test: null, previousTests: [], twoHardDays: false, ...context },
  );
  return `${call}: ${reason}`;
};

test('hard stops are red', () => {
  assert.equal(run({ sharpPain: true }), 'red: you have sharp or local pain');
  assert.equal(run({ redFlag: true }), 'red: you had a pop, swelling or bruising');
});

test('score bands', () => {
  assert.equal(run(), 'green: your strain score is 0 out of 28, where lower is better');
  assert.equal(run({ sleep: 4, fatigue: 4 }), 'green: your strain score is 6 out of 28, where lower is better');
  assert.equal(run({ sleep: 5, fatigue: 4 }), 'yellow: your strain score is 7 out of 28, where lower is better');
  assert.equal(run({ soreness: 2, sleep: 5, fatigue: 5, skin: 4 }), 'yellow: your strain score is 13 out of 28, where lower is better');
  assert.equal(run({ soreness: 3, sleep: 5, fatigue: 5, skin: 3 }), 'red: your strain score is 14 out of 28, where lower is better');
});

test('caps for a single bad item', () => {
  assert.equal(run({ soreness: 5 }), 'red: you rated soreness 5 out of 5, where 5 is the worst');
  assert.equal(run({ stiffness: 5 }), 'red: you rated stiffness 5 out of 5, where 5 is the worst');
  assert.equal(run({ soreness: 4 }), 'yellow: you rated soreness 4 out of 5, where 5 is the worst');
  assert.equal(run({ stiffness: 4 }), 'yellow: you rated stiffness 4 out of 5, where 5 is the worst');
  assert.equal(run({ skin: 5 }), 'yellow: you rated skin 5 out of 5, where 5 is the worst');
  assert.equal(run({ skin: 4 }), 'green: your strain score is 3 out of 28, where lower is better');
});

test('finger test bands, with both edges', () => {
  const at = (value: number, answers = {}) => run(answers, { test: value, previousTests: TENS });
  assert.equal(at(9.3), 'green: your strain score is 0 out of 28, where lower is better');
  assert.equal(at(9.2), 'yellow: your finger test is 8% below your usual');
  assert.equal(at(8.5), 'yellow: your finger test is 15% below your usual');
  assert.equal(at(8.4), 'red: your finger test is 16% below your usual');
  assert.equal(at(9, { stiffness: 4 }), 'red: your finger test is 10% below your usual, and you rated stiffness 4 out of 5, where 5 is the worst');
  assert.equal(at(20, { stiffness: 4 }), 'yellow: you rated stiffness 4 out of 5, where 5 is the worst');
});

test('the baseline is the median of the last 10 tests, from 5 tests on', () => {
  assert.equal(run({}, { test: 1, previousTests: [10, 10, 10, 10] }), 'green: your strain score is 0 out of 28, where lower is better');
  // Newest first: the median of the first ten is 15, and the 99s are too old to count.
  const previousTests = [10, 20, 10, 20, 10, 20, 10, 20, 10, 20, 99, 99, 99];
  assert.equal(run({}, { test: 14, previousTests }), 'green: your strain score is 0 out of 28, where lower is better');
  assert.equal(run({}, { test: 13.9, previousTests }), 'yellow: your finger test is 7% below your usual');
});

test('two hard days cap the call at yellow', () => {
  assert.equal(run({}, { twoHardDays: true }), 'yellow: you climbed hard on the last two days');
  assert.equal(run({ soreness: 5 }, { twoHardDays: true }), 'red: you rated soreness 5 out of 5, where 5 is the worst');
});

test('every answer gives the same call as the proved rules', () => {
  // rattle/Table.antt has the order. These are its tests, in units instead of tenths.
  const tests = [null, 20, 9.3, 9.2, 8.5, 8.4];
  const scale = [1, 2, 3, 4, 5];
  let ours = '';
  for (const soreness of scale) for (const stiffness of scale) for (const skin of scale)
    for (const sleep of scale) for (const fatigue of scale) for (const twoHardDays of [false, true])
      for (const test of tests) {
        const answers = { sharpPain: false, redFlag: false, soreness, stiffness, skin, sleep, fatigue };
        const { call } = judge(answers, { test, previousTests: TENS, twoHardDays });
        ours += CALLS.indexOf(call);
        for (const stop of [{ sharpPain: true }, { redFlag: true }]) {
          assert.equal(judge({ ...answers, ...stop }, { test, previousTests: TENS, twoHardDays }).call, 'red');
        }
      }
  assert.equal(ours.length, 37_500);
  assert.ok(ours === readFileSync(new URL('../rattle/reference.txt', import.meta.url), 'utf8'));
});
