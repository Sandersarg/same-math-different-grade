import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const loadData = async () => JSON.parse(await readFile(new URL('../public/data/gradebench.json', import.meta.url), 'utf8'));

test('GradeBench chart data is pinned to source snapshot and exact five-run values', async () => {
  const data = await loadData();
  assert.equal(data.snapshotDate, '2026-12-06');
  assert.equal(data.source, 'https://gradebench.com/data.js');
  assert.equal(data.metric, 'Exact rubric match');
  assert.equal(data.population, '464 handwritten university STEM responses');
  assert.equal(data.runs, 5);
  assert.deepEqual(data.models.map(({ name, score, low, high }) => [name, score, low, high]), [
    ['Claude Fable 5.2', 57.3, 55.8, 58.6],
    ['GPT-6.2 Astra', 56.3, 56.0, 56.9],
    ['GPT-6.2 Sol', 55.5, 54.3, 56.3],
    ['Claude Opus 5.5', 53.5, 53.0, 53.9],
  ]);
  for (const model of data.models) {
    assert.ok(model.low <= model.score && model.score <= model.high, `${model.name} range contains its mean`);
    assert.ok(model.low >= 0 && model.high <= 100);
  }
});

test('published example links to GradeBench and preserves its model attribution', async () => {
  const { example } = await loadData();
  assert.equal(example.source, 'https://gradebench.com/#failure-case-1-capability-failures');
  assert.match(example.text, /Claude Fable 5\.2 and Gemini 4 Argon/);
  assert.match(example.text, /Gemini 4 Carbon and GPT-6 Astra matched the instructor/);
  assert.match(example.attribution, /GradeBench by Pensive/);
});

test('renderer is self-contained and exposes accessible scale, values, and visible ranges', async () => {
  const source = await readFile(new URL('../public/gradebench.mjs', import.meta.url), 'utf8');
  const css = await readFile(new URL('../public/gradebench.css', import.meta.url), 'utf8');
  assert.match(source, /export async function renderGradeBench\(container\)/);
  assert.match(source, /aria-label/);
  assert.match(source, /model\.low\.toFixed\(1\).*model\.high\.toFixed\(1\)/s);
  assert.match(source, /replaceChildren/);
  assert.match(css, /\.gradebench__range/);
  assert.match(css, /@media \(max-width:/);
});
