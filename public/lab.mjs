export const rubric = [
  { id: 'first', label: 'First transformation', rule: '1 point if the response shows a valid first simplification or equivalent transformation of the given equation.' },
  { id: 'isolation', label: 'Isolation of x', rule: '1 point if the response shows how the transformed equation leads to x being isolated. A final equation alone does not count as a step.' },
  { id: 'answer', label: 'Final answer', rule: '1 point if the response explicitly gives the correct signed value of x, in words or notation.' },
];

export function validateGrade(grade) {
  for (const { id } of rubric) {
    const criterion = grade?.[id];
    if (![0, 1].includes(criterion?.score) || typeof criterion.reason !== 'string' || !criterion.reason.trim()) {
      throw new Error('Invalid grade for criterion: ' + id);
    }
  }
}

export function compare(a, b) {
  const totals = [0, 0];
  const changed = [];
  for (const { id } of rubric) {
    totals[0] += a[id].score;
    totals[1] += b[id].score;
    if (a[id].score !== b[id].score) changed.push(id);
  }
  return { totals, changed, sameTotal: totals[0] === totals[1] };
}

export function summarize(results) {
  let scoreGaps = 0;
  let criterionGaps = 0;
  for (const { a, b } of results) {
    const comparison = compare(a, b);
    if (!comparison.sameTotal) scoreGaps++;
    if (comparison.changed.length) criterionGaps++;
  }
  return { pairs: results.length, scoreGaps, criterionGaps };
}

export function validateRun(cases, run) {
  if (
    typeof run?.model !== 'string' || !run.model.trim() ||
    !Date.parse(run.generatedAt) || !Array.isArray(run.results)
  ) {
    throw new Error('Invalid recorded run metadata');
  }
  const expected = new Set(cases.map(({ id }) => id));
  for (const result of run.results) {
    if (!expected.delete(result.id)) throw new Error('Unexpected or duplicate case: ' + result.id);
    validateGrade(result.a);
    validateGrade(result.b);
  }
  if (expected.size) throw new Error('Missing grades for case: ' + [...expected].join(', '));
}
