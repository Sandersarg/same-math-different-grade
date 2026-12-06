import { compare, rubric, summarize, validateRun } from './lab.mjs';

const select = (id) => document.getElementById(id);
const panel = select('case-panel');
const caseList = select('case-list');
const summarySection = select('summary');
const revealed = new Map();

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function action(label, onClick, primary = false) {
  const button = element('button', label, primary ? 'btn primary' : 'btn');
  button.type = 'button';
  button.addEventListener('click', onClick);
  return button;
}

function answerCard(label, answer, score) {
  const card = element('article', undefined, 'answer-card');
  const header = element('header');
  header.append(element('h3', 'Answer ' + label));
  if (score !== undefined) header.append(element('span', score + ' / 3', 'score'));
  card.append(header, element('p', answer));
  return card;
}

function resultDetails(item, grades, comparison, prediction, instructions) {
  const { sameTotal, changed } = comparison;
  const section = element('section', undefined, 'result');
  const banner = element('div', undefined, sameTotal ? 'result-banner' : 'result-banner is-gap');
  const title = element('h3', sameTotal ? 'Same total score' : 'Different total scores');
  title.id = 'result-heading';
  title.tabIndex = -1;
  banner.append(title, element('p', prediction === sameTotal ? 'Your prediction matched the recorded run.' : 'The recorded run went the other way.'));
  section.append(banner, element('p', 'Writing styles: ' + item.style, 'style-note'));

  const check = element('p', undefined, 'learning-check');
  check.append(
    element('strong', 'Check the evidence. '),
    changed.length
      ? 'Pick a rule marked “Scored differently.” Does each explanation match what the student wrote?'
      : 'Pick one rule and find the part of each answer that supports the model’s explanation.',
  );
  section.append(check);

  const criteria = element('div', undefined, 'criteria');
  for (const { id, label, rule } of rubric) {
    const differs = changed.includes(id);
    const criterion = element('section', undefined, differs ? 'criterion is-gap' : 'criterion');
    const heading = element('h4', label);
    if (differs) heading.append(element('span', 'Scored differently', 'criterion-note'));
    const columns = element('div', undefined, 'grades');
    for (const variant of ['a', 'b']) {
      const { score, reason } = grades[variant][id];
      const evidence = element('div', undefined, 'grade-evidence' + (differs && score === 0 ? ' is-lost' : ''));
      const evidenceHead = element('strong');
      evidenceHead.append(element('span', 'Answer ' + variant.toUpperCase()), element('span', score + ' / 1'));
      evidence.append(evidenceHead, element('p', reason));
      columns.append(evidence);
    }
    criterion.append(heading, element('p', rule, 'criterion-rule'), columns);
    criteria.append(criterion);
  }

  const reference = element('p', undefined, 'reference reference-check');
  reference.append(element('strong', 'Math check. '), item.reference);
  section.append(criteria, reference);
  if (typeof instructions === 'string' && instructions.trim()) {
    const input = element('details', undefined, 'lesson-details grader-input');
    input.append(
      element('summary', 'See the instructions the model received'),
      element('p', 'For each answer, the model also received the problem ' + item.equation + ' and the answer key ' + item.solution + '.'),
      element('pre', instructions),
    );
    section.append(input);
  }
  return section;
}

async function loadJSON(file) {
  const response = await fetch(new URL('./data/' + file, import.meta.url));
  if (!response.ok) throw new Error('Could not load ' + file);
  return response.json();
}

function initialize(cases, run) {
  const grades = new Map(run.results.map((result) => [result.id, result]));
  const gapIds = new Set(run.results.filter((result) => !compare(result.a, result.b).sameTotal).map((result) => result.id));
  const categories = new Map();
  const categoryOf = (item) => typeof item.category === 'string' && item.category.trim() ? item.category.trim() : 'General cases';
  for (const item of cases) {
    const category = categoryOf(item);
    if (!categories.has(category)) categories.set(category, []);
    categories.get(category).push(grades.get(item.id));
  }
  const sortedCategories = [...categories].sort(([a], [b]) => a.localeCompare(b));
  let current = cases[0]?.id;
  let summaryViewed = false;
  let gapOnly = false;

  const categoryFilter = select('category-filter');
  categoryFilter.options[0].textContent = 'All categories · ' + cases.length;
  for (const [category, categoryGrades] of sortedCategories) {
    const option = element('option', category + ' · ' + categoryGrades.length);
    option.value = category;
    categoryFilter.append(option);
  }

  const statistics = summarize(run.results);
  const summaryContent = select('summary-content');
  const statGrid = element('div', undefined, 'stats');
  for (const [number, label] of [
    [cases.length, 'Answer pairs in this dataset'],
    [statistics.scoreGaps, 'Pairs with different total scores'],
    [statistics.criterionGaps, 'Pairs with a changed criterion'],
  ]) {
    const stat = element('div', undefined, 'stat');
    stat.append(element('strong', String(number)), element('span', label));
    statGrid.append(stat);
  }
  const summaryActions = element('div', undefined, 'summary-actions');
  summaryActions.append(action('Browse cases with score gaps', () => {
    gapOnly = true;
    select('gap-filter').setAttribute('aria-pressed', 'true');
    select('case-search').value = '';
    categoryFilter.value = 'all';
    refreshCases();
    select('case-search').focus();
  }, true));
  summaryContent.append(statGrid, element('p', 'A pair can have the same total even when the grader awards points for different criteria.'), summaryActions);
  if (sortedCategories.length > 1) {
    const breakdown = element('table', undefined, 'category-breakdown');
    breakdown.append(element('caption', 'Score differences by writing style'));
    const header = breakdown.createTHead().insertRow();
    for (const label of ['Category', 'Pairs', 'Different totals', 'Changed criteria']) {
      const heading = element('th', label);
      heading.scope = 'col';
      header.append(heading);
    }
    const body = breakdown.createTBody();
    for (const [category, categoryGrades] of sortedCategories) {
      const counts = summarize(categoryGrades);
      const row = body.insertRow();
      const heading = element('th', category);
      heading.scope = 'row';
      row.append(heading, ...[counts.pairs, counts.scoreGaps, counts.criterionGaps].map((count) => element('td', String(count))));
    }
    summaryContent.append(breakdown);
  }

  function showSummary() {
    summaryViewed = true;
    summarySection.hidden = false;
    select('gap-filter').hidden = false;
    select('gap-count').textContent = String(gapIds.size);
    refreshCases();
    select('summary-heading').focus();
  }

  function filteredCases() {
    const normalize = (text) => text.toLowerCase().replaceAll('−', '-');
    const query = normalize(select('case-search').value.trim());
    const equationQuery = /[=+*/÷×-]/.test(query) ? query.replace(/\s/g, '') : '';
    const category = categoryFilter.value;
    return cases.filter((item) => {
      if (category !== 'all' && categoryOf(item) !== category) return false;
      if (gapOnly && !gapIds.has(item.id)) return false;
      const searchable = normalize([item.title, item.equation, item.style, categoryOf(item), item.a, item.b].join(' '));
      const equation = normalize(item.equation).replace(/\s/g, '');
      return !query || searchable.includes(query) || (equationQuery && equation.includes(equationQuery));
    });
  }

  function refreshCases(focusId) {
    const visible = filteredCases();
    if (!visible.some((item) => item.id === current)) current = visible[0]?.id;
    caseList.replaceChildren();
    for (const item of visible) {
      const originalIndex = cases.findIndex((entry) => entry.id === item.id);
      const button = element('button', undefined, 'case-link' + (gapIds.has(item.id) && summaryViewed ? ' has-gap' : ''));
      button.type = 'button';
      button.dataset.caseId = item.id;
      button.setAttribute('aria-current', item.id === current ? 'true' : 'false');
      const number = element('span', String(originalIndex + 1).padStart(2, '0'), 'number');
      const titleWrap = element('span', undefined, 'case-link-title');
      titleWrap.append(element('span', item.title), element('span', categoryOf(item), 'case-category'));
      const marker = element('span', gapIds.has(item.id) && summaryViewed ? 'GAP' : '', 'gap-mark');
      const check = element('span', revealed.has(item.id) ? '✓' : '', 'check');
      check.setAttribute('aria-hidden', 'true');
      const state = element('span', revealed.has(item.id) ? ' Revealed' : '', 'visually-hidden');
      button.append(number, titleWrap, marker, check, state);
      button.addEventListener('click', () => { current = item.id; render('case-heading'); });
      caseList.append(button);
    }
    select('empty-cases').hidden = visible.length > 0;
    select('case-count').textContent = 'Showing ' + visible.length + ' of ' + cases.length + ' cases' + (gapOnly ? ' · score gaps' : '');
    if (!visible.length) {
      panel.replaceChildren(element('p', 'No case selected', 'case-kicker'), element('p', 'Adjust the search or filters to continue browsing.', 'reference'));
    } else {
      render(focusId);
    }
  }

  function render(focusId) {
    const item = cases.find((entry) => entry.id === current);
    if (!item) return;
    const pair = grades.get(item.id);
    const seen = revealed.has(item.id);
    const comparison = seen ? compare(pair.a, pair.b) : undefined;
    const visible = filteredCases();
    const position = Math.max(0, visible.findIndex((entry) => entry.id === item.id)) + 1;

    const kicker = element('p', 'CASE ' + String(cases.indexOf(item) + 1).padStart(2, '0') + '  /  ' + cases.length, 'case-kicker');
    const title = element('h2', item.title, 'case-title');
    title.id = 'case-heading';
    title.tabIndex = -1;
    const titleRow = element('div', undefined, 'case-heading-row');
    titleRow.append(title, element('span', categoryOf(item), 'category-tag'));
    const problem = element('div', undefined, 'problem');
    problem.append(element('span', 'Solve for x'), element('strong', item.equation));

    const answers = element('div', undefined, 'answers');
    answers.append(answerCard('A', item.a, comparison?.totals[0]), answerCard('B', item.b, comparison?.totals[1]));
    const body = seen ? resultDetails(item, pair, comparison, revealed.get(item.id), run.instructions) : element('section', undefined, 'vote');
    const actions = element('div', undefined, 'actions');
    if (seen) {
      const next = visible[position];
      if (next) actions.append(action('Next pair', () => { current = next.id; render('case-heading'); }, true));
      actions.append(action('View run summary', showSummary));
    } else {
      body.append(element('h3', 'Will the grader give them the same score?'));
      function reveal(prediction) {
        revealed.set(item.id, prediction);
        refreshCases('result-heading');
      }
      actions.append(action('Same score', () => reveal(true), true), action('Different scores', () => reveal(false)));
    }
    body.append(actions);
    if (!seen) {
      const guide = element('details', undefined, 'lesson-details');
      const rules = select('rubric').cloneNode(true);
      rules.removeAttribute('id');
      guide.append(element('summary', 'See what earns a point'), rules);
      body.append(guide);
    }
    panel.replaceChildren(kicker, titleRow, problem, answers, body);
    select('progress').textContent = revealed.size + ' / ' + cases.length + ' opened';
    for (const button of caseList.children) {
      button.setAttribute('aria-current', String(button.dataset.caseId === current));
    }
    if (focusId) select(focusId)?.focus();
  }

  select('case-search').addEventListener('input', () => refreshCases());
  categoryFilter.addEventListener('change', () => refreshCases());
  select('gap-filter').addEventListener('click', () => {
    gapOnly = !gapOnly;
    select('gap-filter').setAttribute('aria-pressed', String(gapOnly));
    refreshCases();
  });
  for (const { rule } of rubric) select('rubric').append(element('li', rule));
  const formattedDate = new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(run.generatedAt));
  select('provenance').textContent = 'Recorded model: ' + run.model + ' · ' + run.engine + ' · ' + formattedDate + ' UTC';
  select('summary-link').addEventListener('click', (event) => { event.preventDefault(); showSummary(); });
  select('summary-link').hidden = false;
  const categoryLabel = categories.size === 1 ? ' category' : ' categories';
  select('dataset-count').textContent = cases.length + ' cases · ' + categories.size + categoryLabel;
  select('footer-count').textContent = cases.length + ' pairs · ' + rubric.length + ' rubric criteria · 1 recorded model';
  select('loading').hidden = true;
  select('workbench').hidden = false;
  refreshCases();
  if (location.hash === '#summary') showSummary();
}

try {
  const [cases, run] = await Promise.all([loadJSON('cases.json'), loadJSON('recorded-run.json')]);
  validateRun(cases, run);
  initialize(cases, run);
} catch (error) {
  select('loading').textContent = 'The recorded run couldn’t load. Refresh the page to try again.';
  console.error(error);
}
