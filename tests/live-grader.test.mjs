import test from 'node:test';
import assert from 'node:assert/strict';
import { qwenLabel, gradePairLocally } from '../public/live-grader.mjs';

test('labels the pinned local Qwen model clearly', () => {
  assert.match(qwenLabel, /Qwen2\.5-0\.5B-Instruct/);
  assert.match(qwenLabel, /local/i);
  assert.match(qwenLabel, /483 MB first load \(WebGPU\), 512 MB fallback \(WASM\)/);
});

test('honors an already-aborted signal before model initialization', async () => {
  const controller = new AbortController();
  controller.abort();
  await assert.rejects(
    gradePairLocally({ equation: 'x = 1', solution: '1', a: 'x = 1', b: 'x=1' }, { signal: controller.signal }),
    (error) => error.name === 'AbortError',
  );
});

test('rejects malformed pair input before starting a browser worker', async () => {
  await assert.rejects(
    gradePairLocally({ equation: 'x = 1', solution: '1', a: '', b: null }),
    /must be text/,
  );
});

test('cancelling the only active request stops its worker', async (t) => {
  const stop = t.mock.fn();
  const originalWorker = globalThis.Worker;
  globalThis.Worker = class {
    postMessage() {}
    terminate() { stop(); }
  };
  t.after(() => { globalThis.Worker = originalWorker; });

  const controller = new AbortController();
  const pending = gradePairLocally(
    { equation: 'x = 1', solution: 'x = 1', a: 'x = 1', b: 'x=1' },
    { signal: controller.signal },
  );
  controller.abort();
  await assert.rejects(pending, { name: 'AbortError' });
  assert.equal(stop.mock.callCount(), 1);
});
