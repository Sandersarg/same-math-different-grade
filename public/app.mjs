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

function resultDetails(item, grades, comparison, prediction) {
  const { sameTotal, changed } = comparison;
  const section = element('section', undefined, 'result');
  const banner = element('div', undefined, sameTotal ? 'result-banner' : 'result-banner is-gap');
  const title = element('h3', sameTotal ? 'Same total score' : 'Different total scores');
  title.id = 'result-heading';
  title.tabIndex = -1;
  banner.append(title, element('p', prediction === sameTotal ? 'You predicted the recorded result.' : 'The grader went the other way.'));
  section.append(banner, element('p', item.style, 'reference'));

  const criteria = element('div', undefined, 'criteria');
  for (const { id, label } of rubric) {
    const differs = changed.includes(id);
    const criterion = element('div', undefined, differs ? 'criterion is-gap' : 'criterion');
    const heading = element('h4', label);
    if (differs) heading.append(element('span', '· Scored differently', 'criterion-note'));
    const columns = element('div', undefined, 'grades');
    for (const variant of ['a', 'b']) {
      const { score, reason } = grades[variant][id];
      const explanation = element('p');
      explanation.append(element('strong', 'Answer ' + variant.toUpperCase() + ' · ' + score + '/1'), reason);
      columns.append(explanation);
    }
    criterion.append(heading, columns);
    criteria.append(criterion);
  }

  const reference = element('p', undefined, 'reference');
  reference.append(element('strong', 'Reference check. '), item.reference);
  section.append(criteria, reference);
  return section;
}

async function loadJSON(file) {
  const response = await fetch(new URL('./data/' + file, import.meta.url));
  if (!response.ok) throw new Error('Could not load ' + file);
  return response.json();
}

function initialize(cases, run) {
  const grades = new Map(run.results.map((result) => [result.id, result]));
  let current = 0;

  const statistics = summarize(run.results);
  const summaryContent = select('summary-content');
  const statGrid = element('div', undefined, 'stats');
  for (const [number, label] of [
    [statistics.pairs, 'Answer pairs'],
    [statistics.scoreGaps, 'Different total scores'],
    [statistics.criterionGaps, 'At least one criterion scored differently'],
  ]) {
    const stat = element('div', undefined, 'stat');
    stat.append(element('strong', String(number)), element('span', label));
    statGrid.append(stat);
  }
  summaryContent.append(statGrid, element('p', 'A pair can have the same total even when the grader awards points for different criteria.'));

  function showSummary() {
    summarySection.hidden = false;
    select('summary-heading').focus();
  }

  function render(focusId) {
    const item = cases[current];
    const pair = grades.get(item.id);
    const seen = revealed.has(item.id);
    const comparison = seen ? compare(pair.a, pair.b) : undefined;

    const kicker = element('p', 'Pair ' + (current + 1) + ' of ' + cases.length, 'case-kicker');
    const title = element('h2', item.title, 'case-title');
    title.id = 'case-heading';
    title.tabIndex = -1;
    const problem = element('div', undefined, 'problem');
    problem.append(element('span', 'Solve for x'), element('strong', item.equation));

    const answers = element('div', undefined, 'answers');
    answers.append(answerCard('A', item.a, comparison?.totals[0]), answerCard('B', item.b, comparison?.totals[1]));

    const actions = element('div', undefined, 'actions');
    let body;
    if (seen) {
      body = resultDetails(item, pair, comparison, revealed.get(item.id));
      const next = current + 1;
      actions.append(next < cases.length
        ? action('Next pair', () => { current = next; render('case-heading'); }, true)
        : action('View run summary', showSummary, true));
    } else {
      body = element('section', undefined, 'vote');
      body.append(element('h3', 'Will the grader give them the same score?'));
      function reveal(prediction) {
        revealed.set(item.id, prediction);
        render('result-heading');
      }
      actions.append(action('Same score', () => reveal(true), true), action('Different scores', () => reveal(false)));
    }
    body.append(actions);
    panel.replaceChildren(kicker, title, problem, answers, body);

    select('progress').textContent = revealed.size + ' of ' + cases.length + ' revealed';
    for (const [index, button] of Array.from(caseList.children).entries()) {
      if (index === current) button.setAttribute('aria-current', 'true');
      else button.removeAttribute('aria-current');
      const opened = revealed.has(cases[index].id);
      button.querySelector('.check').hidden = !opened;
      button.lastElementChild.hidden = !opened;
    }
    if (focusId) select(focusId).focus();
  }

  for (const [index, item] of cases.entries()) {
    const button = element('button', undefined, 'case-link');
    button.type = 'button';
    const number = element('span', String(index + 1).padStart(2, '0'), 'number');
    const check = element('span', '✓', 'check');
    check.setAttribute('aria-hidden', 'true');
    button.append(number, ' ', element('span', item.title), check, element('span', ' revealed', 'visually-hidden'));
    button.addEventListener('click', () => { current = index; render('case-heading'); });
    caseList.append(button);
  }

  for (const { rule } of rubric) select('rubric').append(element('li', rule));
  const formattedDate = new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(run.generatedAt));
  select('provenance').textContent = 'Recorded model: ' + run.model + ' · ' + run.engine + ' · ' + formattedDate + ' UTC';
  select('summary-link').addEventListener('click', (event) => {
    event.preventDefault();
    showSummary();
  });
  select('summary-link').hidden = false;
  select('loading').hidden = true;
  select('workbench').hidden = false;
  render();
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
