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
  assert.equal(run({ sharpPain: true }), 'red: sharp or local pain');
  assert.equal(run({ redFlag: true }), 'red: pop, swelling or bruising');
});

test('score bands', () => {
  assert.equal(run(), 'green: score 0 of 28');
  assert.equal(run({ sleep: 4, fatigue: 4 }), 'green: score 6 of 28');
  assert.equal(run({ sleep: 5, fatigue: 4 }), 'yellow: score 7 of 28');
  assert.equal(run({ soreness: 2, sleep: 5, fatigue: 5, skin: 4 }), 'yellow: score 13 of 28');
  assert.equal(run({ soreness: 3, sleep: 5, fatigue: 5, skin: 3 }), 'red: score 14 of 28');
});

test('caps for a single bad item', () => {
  assert.equal(run({ soreness: 5 }), 'red: soreness 5');
  assert.equal(run({ stiffness: 5 }), 'red: stiffness 5');
  assert.equal(run({ soreness: 4 }), 'yellow: soreness 4');
  assert.equal(run({ stiffness: 4 }), 'yellow: stiffness 4');
  assert.equal(run({ skin: 5 }), 'yellow: skin 5');
  assert.equal(run({ skin: 4 }), 'green: score 3 of 28');
});

test('finger test bands, with both edges', () => {
  const at = (value: number, answers = {}) => run(answers, { test: value, previousTests: TENS });
  assert.equal(at(9.3), 'green: score 0 of 28');
  assert.equal(at(9.2), 'yellow: test 8% below baseline');
  assert.equal(at(8.5), 'yellow: test 15% below baseline');
  assert.equal(at(8.4), 'red: test 16% below baseline');
  assert.equal(at(9, { stiffness: 4 }), 'red: test 10% below baseline, on top of stiffness 4');
  assert.equal(at(20, { stiffness: 4 }), 'yellow: stiffness 4');
});

test('the baseline is the median of the last 10 tests, from 5 tests on', () => {
  assert.equal(run({}, { test: 1, previousTests: [10, 10, 10, 10] }), 'green: score 0 of 28');
  // Newest first: the median of the first ten is 15, and the 99s are too old to count.
  const previousTests = [10, 20, 10, 20, 10, 20, 10, 20, 10, 20, 99, 99, 99];
  assert.equal(run({}, { test: 14, previousTests }), 'green: score 0 of 28');
  assert.equal(run({}, { test: 13.9, previousTests }), 'yellow: test 7% below baseline');
});

test('two hard days cap the call at yellow', () => {
  assert.equal(run({}, { twoHardDays: true }), 'yellow: hard sessions on the last two days');
  assert.equal(run({ soreness: 5 }, { twoHardDays: true }), 'red: soreness 5');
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
