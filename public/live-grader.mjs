export const qwenLabel = 'Qwen2.5-0.5B-Instruct · local · 483 MB first load (WebGPU), 512 MB fallback (WASM)';

let worker;
let nextId = 1;
const pending = new Map();

export async function gradePairLocally({ equation, solution, a, b }, { onProgress, signal } = {}) {
  if (signal?.aborted) throw abortError();
  if (![equation, solution, a, b].every((value) => typeof value === 'string')) {
    throw new Error('Equation, answer key, and both responses must be text.');
  }
  if (typeof Worker === 'undefined') throw new Error('This browser does not support local model workers.');

  const activeWorker = getWorker();
  const id = nextId++;
  onProgress?.('Starting the local Qwen model…');
  return new Promise((resolve, reject) => {
    const cleanup = () => {
      signal?.removeEventListener('abort', handleAbort);
      pending.delete(id);
    };
    const handleAbort = () => {
      cleanup();
      reject(abortError());
    };
    pending.set(id, { onProgress, resolve, reject, cleanup });
    signal?.addEventListener('abort', handleAbort, { once: true });
    if (signal?.aborted) return handleAbort();
    activeWorker.postMessage({ id, equation, solution, a, b });
  });
}

function getWorker() {
  if (worker) return worker;
  worker = new Worker(new URL('./qwen-worker.mjs', import.meta.url), { type: 'module' });
  worker.onmessage = ({ data }) => {
    const task = pending.get(data.id);
    if (!task) return;
    if (data.type === 'progress') task.onProgress?.(data.message);
    else {
      task.cleanup();
      if (data.type === 'result') task.resolve(data.grades);
      else task.reject(new Error(data.message));
    }
  };
  worker.onerror = () => {
    const failedWorker = worker;
    worker = undefined;
    failedWorker?.terminate();
    for (const task of pending.values()) {
      task.cleanup();
      task.reject(new Error('The local model worker stopped unexpectedly.'));
    }
  };
  return worker;
}

function abortError() {
  return new DOMException('Grading was cancelled.', 'AbortError');
}
