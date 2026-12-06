import { readFile } from 'node:fs/promises';
import test from 'node:test';
import assert from 'node:assert/strict';

const records = JSON.parse(await readFile(new URL('../public/data/expanded-cases.json', import.meta.url), 'utf8'));
const categories = ['notation', 'layout', 'wording', 'number-slip', 'missing-step'];

function parseEquation(text) {
  const match = text.match(/^([−-]?\d+)x ([+−-]) (\d+) = ([−-]?\d+)$/);
  assert.ok(match, `unexpected equation format: ${text}`);
  const sign = (s) => Number(s.replace('−', '-')) || 0;
  return { coefficient: sign(match[1]), constant: (match[2] === '+' ? 1 : -1) * Number(match[3]), rhs: sign(match[4]) };
}

test('expanded data contains 200 distinct tasks and five deliberate records per task', () => {
  assert.equal(records.length, 1000);
  assert.equal(new Set(records.map(({ id }) => id)).size, 1000);
  const tasks = new Map();
  for (const record of records) {
    tasks.set(record.problemId, [...(tasks.get(record.problemId) ?? []), record]);
  }
  assert.equal(tasks.size, 200);
  for (const group of tasks.values()) {
    assert.equal(group.length, 5);
    assert.equal(new Set(group.map(({ equation }) => equation)).size, 1);
    assert.deepEqual(group.map(({ category }) => category), categories);
  }
});

test('equations, solutions, and expected criterion values agree algebraically', () => {
  for (const record of records) {
    const { coefficient, constant, rhs } = parseEquation(record.equation);
    assert.notEqual(coefficient, 0);
    assert.equal(((rhs - constant) / coefficient) || 0, Number(record.solution.slice(4).replace('−', '-')) || 0);
    assert.deepEqual(Object.keys(record.expected).sort(), ['a', 'b']);
    for (const variant of ['a', 'b']) {
      const score = record.expected[variant];
      assert.deepEqual(Object.keys(score).sort(), ['answer', 'first', 'isolation']);
      assert.ok(Object.values(score).every((value) => value === 0 || value === 1));
      assert.ok(record[variant].trim().length > 0);
    }
  }
});

test('controls target the intended criteria and all 12 featured examples have distinct text', () => {
  assert.equal(records.filter(({ featured }) => featured === true).length, 12);
  const featured = records.filter(({ featured }) => featured === true);
  assert.equal(new Set(featured.map(({ id }) => id)).size, 12);
  assert.equal(new Set(featured.map(({ a, b }) => `${a}\0${b}`)).size, 12);
  assert.ok(featured.some(({ expected }) => JSON.stringify(expected.a) === JSON.stringify(expected.b)));
  assert.ok(featured.some(({ expected }) => expected.a.answer !== expected.b.answer));
  for (const record of records) {
    if (record.category === 'number-slip') assert.deepEqual(record.expected.b, { first: 1, isolation: 1, answer: 0 });
    if (record.category === 'missing-step') assert.deepEqual(record.expected.b, { first: 1, isolation: 0, answer: 1 });
    if (record.category === 'layout') assert.equal(record.b.replace('\n', ' '), record.a);
  }
});
