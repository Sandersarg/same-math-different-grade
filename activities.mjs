import { compare, rubric, validateGrade } from './lab.mjs';

const find = (id) => document.getElementById(id);
const make = (tag, text, className) => {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
};

function button(text, onClick, className = 'btn') {
  const node = make('button', text, className);
  node.type = 'button';
  node.addEventListener('click', onClick);
  return node;
}

async function load(file) {
  const response = await fetch(new URL('./data/' + file, import.meta.url));
  if (!response.ok) throw new Error('Unable to load ' + file);
  return response.json();
}

function answerCard(title, answer) {
  const card = make('div', undefined, 'activity-answer');
  card.append(make('h3', title), make('p', answer));
  return card;
}

function renderFirstTrial(item, recorded) {
  validateGrade(recorded.a);
  validateGrade(recorded.b);
  const first = find('first-content');
  const equation = make('div', undefined, 'activity-equation first-equation');
  equation.append(make('span', 'Solve for x'), make('strong', item.equation));
  const cards = make('div', undefined, 'activity-answers');
  cards.append(answerCard('Answer A', item.a), answerCard('Answer B', item.b));
  const actions = make('div', undefined, 'activity-actions');
  const reveal = make('div', undefined, 'first-reveal');
  reveal.id = 'first-reveal';
  reveal.hidden = true;

  function show(prediction) {
    const { totals, sameTotal } = compare(recorded.a, recorded.b);
    const heading = make('h3', 'The model gave A ' + totals[0] + '/3 and B ' + totals[1] + '/3');
    heading.tabIndex = -1;
    const predictionNote = make('p', sameTotal === prediction ? 'Your prediction matched the recorded run.' : 'The recorded run went the other way.');
    const explanation = make('blockquote', recorded.b.answer.reason);
    const feedback = make('p', 'Select a piece of Answer B to check the claim.', 'evidence-feedback');
    feedback.id = 'evidence-feedback';
    feedback.setAttribute('role', 'status');
    const choices = make('div', undefined, 'activity-actions');
    const finalAnswerFeedback = recorded.b.answer.score === 0
      ? 'Exactly. That is the final answer, written explicitly in Answer B. The model gave it zero for this rule.'
      : 'Exactly. That is the final answer, written explicitly in Answer B. The model awarded this point.';
    const fragments = [
      ['−5 both', 'This describes subtracting 5 from both sides. Look for an equation that also states the final answer.'],
      ['3x = 15', 'This is an intermediate equation. Look for the value of x after dividing by 3.'],
      [item.solution, finalAnswerFeedback],
    ];
    for (const [fragment, message] of fragments.filter(([text]) => item.b.includes(text))) {
      choices.append(button(fragment, () => {
        for (const choice of choices.children) choice.setAttribute('aria-pressed', String(choice.textContent === fragment));
        feedback.textContent = message;
      }));
      choices.lastElementChild.setAttribute('aria-pressed', 'false');
    }
    const next = make('a', 'Try changing the answer');
    next.href = '#answer-lab';
    reveal.replaceChildren(heading, predictionNote, make('h4', 'What the model said about Answer B'), explanation, choices, feedback, next);
    reveal.hidden = false;
    actions.hidden = true;
    heading.focus();
  }

  actions.append(button('Same score', () => show(true), 'btn primary'), button('Different scores', () => show(false)));
  first.replaceChildren(equation, cards, actions, reveal);
}

const liveForm = find('live-form');
const editor = find('edited-answer');
const liveStatus = find('live-status');
const liveResult = find('live-result');
const submit = find('live-submit');
const cancel = find('live-cancel');
let current;
let pending;
let referenceScores;

function resetResult() {
  pending?.abort();
  pending = undefined;
  liveResult.hidden = true;
  liveResult.replaceChildren();
  liveStatus.textContent = '';
  submit.disabled = false;
  cancel.hidden = true;
}

function expectedPoints(item) {
  const container = find('lab-reference-content');
  container.replaceChildren(make('p', item.reference));
  if (item.expected) {
    const heading = make('p', 'Points expected for the original answer and the library variation. Your manual edits may change these.');
    const list = make('ul');
    for (const { id, label } of rubric) {
      list.append(make('li', label + ' · Original ' + item.expected.a[id] + '/1 · Library variation ' + item.expected.b[id] + '/1'));
    }
    container.prepend(heading, list);
  }
  find('lab-reference').hidden = false;
  find('lab-reference').open = false;
}

function selectCase(item, start = false) {
  resetResult();
  current = start ? { ...item, a: item.b } : item;
  const fullSentence = 'Subtract 5 from both sides to get 3x = 15. ÷3 both → x = 5.';
  const withoutIsolation = '−5 both → 3x = 15. x = 5.';
  const fullCredit = { first: 1, isolation: 1, answer: 1 };
  referenceScores = start ? new Map([
    [current.a.trim(), fullCredit],
    [fullSentence, fullCredit],
    [withoutIsolation, { ...fullCredit, isolation: 0 }],
  ]) : new Map();
  if (!start && item.expected) {
    referenceScores.set(item.a.trim(), item.expected.a);
    referenceScores.set(item.b.trim(), item.expected.b);
  }
  find('live-case-title').textContent = item.title;
  find('live-equation').textContent = item.equation;
  find('original-answer').textContent = current.a;
  editor.value = current.a;
  const presets = find('lab-presets');
  const edit = (value) => {
    resetResult();
    editor.value = value;
    editor.focus();
  };
  if (start) {
    presets.replaceChildren(
      button('Write the first step as a sentence', () => edit(fullSentence)),
      button('Remove the isolation step', () => edit(withoutIsolation)),
    );
  } else {
    presets.replaceChildren(button('Load library variation', () => edit(item.b)));
  }
  presets.append(button('Reset answer', () => edit(current.a)));
  expectedPoints(item);
  liveForm.hidden = false;
}

function renderLiveResult(a, b, label) {
  validateGrade(a);
  validateGrade(b);
  const { totals, changed } = compare(a, b);
  const heading = make('h3', 'Original ' + totals[0] + '/3 · Edited ' + totals[1] + '/3');
  heading.tabIndex = -1;
  const output = make('div', undefined, 'criteria activity-criteria');
  const expectedA = referenceScores.get(current.a.trim());
  const expectedB = referenceScores.get(editor.value.trim());
  for (const { id, rule, label: criterionLabel } of rubric) {
    const difference = changed.includes(id);
    const criterion = make('section', undefined, difference ? 'criterion is-gap' : 'criterion');
    const criterionTitle = make('h4', criterionLabel);
    if (difference) criterionTitle.append(make('span', 'Point changed', 'criterion-note'));
    const grades = make('div', undefined, 'grades');
    for (const [side, entry] of [['Original', a[id]], ['Edited', b[id]]]) {
      const evidence = make('div', undefined, 'grade-evidence');
      evidence.append(make('strong', side + ' · ' + entry.score + '/1'));
      if (typeof entry.evidence === 'string' && entry.evidence.trim()) {
        const originalText = side === 'Original' ? current.a : editor.value.trim();
        const exact = originalText.includes(entry.evidence);
        evidence.append(make('p', (exact ? 'Matching quote · ' : 'Model quote absent from answer · ') + entry.evidence, 'quote-check'));
      }
      grades.append(evidence);
    }
    criterion.append(criterionTitle, make('p', rule, 'criterion-rule'), grades);
    if (expectedA && expectedB) {
      const reference = make('p', 'Expected by the rubric · Original ' + expectedA[id] + '/1 · Edited ' + expectedB[id] + '/1', 'activity-note');
      if (a[id].score !== expectedA[id] || b[id].score !== expectedB[id]) {
        reference.append(make('strong', ' · Qwen differs from this check', 'reference-mismatch'));
      }
      criterion.append(reference);
    }
    output.append(criterion);
  }
  liveResult.replaceChildren(
    heading,
    make('p', 'Live result · ' + label, 'activity-note'),
    make('p', 'Qwen chooses 0 or 1 for each rule. Check its choices against the steps in your answer.', 'activity-note'),
    output,
  );
  liveResult.hidden = false;
  heading.focus();
}

editor.addEventListener('input', resetResult);
cancel.addEventListener('click', () => {
  resetResult();
  liveStatus.textContent = 'Grading canceled.';
  submit.focus();
});
liveForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const edited = editor.value.trim();
  if (!edited || edited === current.a.trim()) {
    liveStatus.textContent = 'Change at least one thing in the answer before comparing.';
    editor.focus();
    return;
  }
  resetResult();
  const request = new AbortController();
  pending = request;
  submit.disabled = true;
  cancel.hidden = false;
  liveStatus.textContent = 'Preparing Qwen…';
  try {
    const { qwenLabel, gradePairLocally } = await import('./live-grader.mjs');
    if (request.signal.aborted) return;
    const pair = { equation: current.equation, solution: current.solution, a: current.a, b: edited };
    const { a, b } = await gradePairLocally(pair, {
      signal: request.signal,
      onProgress: (progress) => {
        if (pending === request && typeof progress === 'string') liveStatus.textContent = progress;
      },
    });
    if (pending !== request) return;
    renderLiveResult(a, b, qwenLabel);
    liveStatus.textContent = 'Both answers graded on this device.';
  } catch (error) {
    if (pending !== request) return;
    liveStatus.textContent = 'Live grading could not finish. ' + (error instanceof Error ? error.message + ' ' : '') + 'Retry or browse the recorded results.';
  } finally {
    if (pending === request) {
      pending = undefined;
      submit.disabled = false;
      cancel.hidden = true;
    }
  }
});

function renderLibrary(cases) {
  const list = find('library-list');
  const search = find('library-search');
  const mode = find('library-mode');
  const category = find('library-category');
  const previous = find('library-previous');
  const next = find('library-next');
  const pageSize = 12;
  let page = 0;
  const number = new Intl.NumberFormat('en');
  const normalize = (text) => text.toLowerCase().replaceAll('−', '-');
  const featured = cases.filter((item) => item.featured);
  for (const type of [...new Set(cases.map((item) => item.category))].sort()) {
    const option = make('option', type[0].toUpperCase() + type.slice(1).replaceAll('-', ' '));
    option.value = type;
    category.append(option);
  }

  function render() {
    const term = normalize(search.value.trim());
    const searched = term
      ? cases.filter((item) => normalize([item.title, item.equation, item.style, item.category].join(' ')).includes(term) ||
        normalize(item.equation).replace(/\s/g, '').includes(term.replace(/\s/g, '')))
      : mode.value === 'all' ? cases : featured;
    const matches = category.value ? searched.filter((item) => item.category === category.value) : searched;
    const start = page * pageSize;
    const visible = matches.slice(start, start + pageSize);
    const count = find('library-count');
    count.textContent = visible.length
      ? 'Showing ' + number.format(start + 1) + '–' + number.format(start + visible.length) + ' of ' + number.format(matches.length) + ' cases'
      : 'No cases match that search.';
    list.replaceChildren();
    for (const item of visible) {
      const open = button(undefined, () => {
        selectCase(item);
        find('answer-lab').focus();
      }, 'library-case');
      open.append(make('span', item.title), make('strong', item.equation), make('small', item.style));
      list.append(open);
    }
    previous.disabled = page === 0;
    next.disabled = start + pageSize >= matches.length;
    find('library-pages').hidden = matches.length <= pageSize;
  }

  search.addEventListener('input', () => {
    page = 0;
    if (search.value.trim()) mode.value = 'all';
    render();
  });
  mode.addEventListener('change', () => { page = 0; search.value = ''; category.value = ''; render(); });
  category.addEventListener('change', () => { page = 0; if (category.value) mode.value = 'all'; render(); });
  previous.addEventListener('click', () => { page--; render(); if (previous.disabled) next.focus(); });
  next.addEventListener('click', () => { page++; render(); if (next.disabled) previous.focus(); });
  find('library-controls').hidden = false;
  render();
}

Promise.all([load('cases.json'), load('recorded-run.json')]).then(([cases, run]) => {
  const item = cases.find(({ id }) => id === 'two-step');
  const recorded = run.results.find(({ id }) => id === item.id);
  renderFirstTrial(item, recorded);
  if (!current) selectCase(item, true);
}).catch(() => {
  find('first-content').textContent = 'The first experiment could not load. Refresh the page to try again.';
  liveStatus.textContent = 'The lab could not load the starter example.';
});

load('expanded-cases.json').then(renderLibrary).catch(() => {
  find('library-count').textContent = 'The expanded library could not load. Try the recorded examples below.';
});

import('./gradebench.mjs')
  .then(({ renderGradeBench }) => renderGradeBench(find('gradebench')))
  .catch(() => { find('gradebench').textContent = 'The benchmark comparison could not load.'; });
