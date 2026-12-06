import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { compare, validateGrade, summarize, validateRun } from '../public/lab.mjs';

const grade = (first, isolation, answer) => ({
  first: { score: first, reason: 'Reason for first move.' },
  isolation: { score: isolation, reason: 'Reason for isolation.' },
  answer: { score: answer, reason: 'Reason for final answer.' },
});

test('flags changed criteria even when the totals match', () => {
  const result = compare(grade(1, 0, 1), grade(0, 1, 1));
  assert.deepEqual(result.totals, [2, 2]);
  assert.equal(result.sameTotal, true);
  assert.deepEqual(result.changed, ['first', 'isolation']);
});

test('summarizes score gaps separately from criterion differences', () => {
  const full = grade(1, 1, 1);
  assert.deepEqual(summarize([
    { a: full, b: grade(1, 0, 1) },
    { a: grade(0, 1, 1), b: grade(1, 0, 1) },
    { a: full, b: full },
  ]), { pairs: 3, scoreGaps: 1, criterionGaps: 2 });
});

test('rejects invalid scores and incomplete explanations', () => {
  assert.throws(() => validateGrade(grade(2, 1, 1)), /first/);
  const missingReason = grade(1, 1, 1);
  missingReason.isolation.reason = ' ';
  assert.throws(() => validateGrade(missingReason), /isolation/);
});

test('rejects archives with missing or mismatched cases', () => {
  const full = grade(1, 1, 1);
  const cases = [{ id: 'one' }, { id: 'two' }];
  const run = { model: 'test model', generatedAt: '2026-01-01', results: [
    { id: 'one', a: full, b: full }, { id: 'one', a: full, b: full },
  ] };
  assert.throws(() => validateRun(cases, run), /case/);
  assert.throws(() => validateRun(cases, { ...run, results: [] }), /case/);
});

test('the dataset has 48 distinct, categorized answer pairs with complete references', async () => {
  const cases = JSON.parse(await readFile(new URL('../public/data/cases.json', import.meta.url), 'utf8'));
  const categories = new Set(['notation', 'register', 'spelling', 'layout', 'confidence', 'wording']);
  assert.equal(cases.length, 48);
  assert.equal(new Set(cases.map(({ id }) => id)).size, 48);
  for (const item of cases) {
    assert.ok(item.id && item.title && item.equation && item.solution && item.style);
    assert.ok(categories.has(item.category), `${item.id} has an unknown category`);
    assert.ok(typeof item.a === 'string' && item.a.trim());
    assert.ok(typeof item.b === 'string' && item.b.trim());
    assert.notEqual(item.a, item.b, `${item.id} has identical responses`);
    assert.ok(typeof item.reference === 'string' && item.reference.trim());
  }
});

test('the replay includes two valid model grades for every dataset pair', async () => {
  const load = async (name) => JSON.parse(await readFile(new URL('../public/data/' + name, import.meta.url), 'utf8'));
  const [cases, run] = await Promise.all([load('cases.json'), load('recorded-run.json')]);
  assert.equal(cases.length, 48);
  assert.equal(new Set(cases.map(({ id }) => id)).size, 48);
  assert.doesNotThrow(() => validateRun(cases, run));
});
