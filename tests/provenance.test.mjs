import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import assert from 'node:assert/strict';

test('the recorded grades match the exact shipped answer texts and answer keys', async () => {
  const casesFile = new URL('../public/data/cases.json', import.meta.url);
  const runFile = new URL('../public/data/recorded-run.json', import.meta.url);
  const [casesText, runText] = await Promise.all([
    readFile(casesFile, 'utf8'),
    readFile(runFile, 'utf8'),
  ]);
  const digest = createHash('sha256').update(JSON.stringify(JSON.parse(casesText))).digest('hex');
  assert.equal(JSON.parse(runText).datasetSha256, digest);
});
