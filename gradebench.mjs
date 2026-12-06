const DATA_URL = new URL('./data/gradebench.json', import.meta.url);

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

export async function renderGradeBench(container) {
  if (!container || typeof container.replaceChildren !== 'function') {
    throw new TypeError('renderGradeBench needs a DOM container');
  }
  const response = await fetch(DATA_URL);
  if (!response.ok) throw new Error(`Could not load GradeBench data (${response.status})`);
  const data = await response.json();

  const section = el('section', 'gradebench');
  section.setAttribute('aria-labelledby', 'gradebench-title');
  const header = el('header', 'gradebench__header');
  header.append(el('p', 'gradebench__eyebrow', `${data.benchmark} · Pensive · snapshot ${data.snapshotDate}`));
  header.append(el('h2', 'gradebench__title', 'Can models grade like instructors?'));
  header.append(el('p', 'gradebench__intro', `${data.population}. An exact rubric match means the model chose every grading item the instructor chose. Each bar is a five-run mean and the range shows the worst and best runs.`));
  section.append(header);

  const figure = el('figure', 'gradebench__figure');
  figure.setAttribute('aria-labelledby', 'gradebench-chart-title');
  figure.append(el('figcaption', 'gradebench__caption', `Exact rubric match · ${data.snapshotDate}`));
  const chartTitle = el('p', 'gradebench__sr-only', `${data.metric} across four models, on a shared zero to one hundred percent scale.`);
  chartTitle.id = 'gradebench-chart-title';
  figure.append(chartTitle);

  const axis = el('div', 'gradebench__axis');
  axis.setAttribute('aria-hidden', 'true');
  for (const tick of [0, 25, 50, 75, 100]) {
    const mark = el('span', '', `${tick}%`);
    mark.style.left = `${tick}%`;
    axis.append(mark);
  }
  figure.append(axis);

  const list = el('ol', 'gradebench__bars');
  for (const model of data.models) {
    const item = el('li', 'gradebench__row');
    const heading = el('div', 'gradebench__model');
    heading.append(el('span', 'gradebench__name', model.name));
    heading.append(el('span', 'gradebench__lab', model.lab));
    const score = el('span', 'gradebench__score', `${model.score.toFixed(1)}%`);
    score.setAttribute('aria-label', `${model.score.toFixed(1)} percent exact rubric match`);
    heading.append(score);
    item.append(heading);

    const track = el('div', 'gradebench__track');
    track.setAttribute('role', 'img');
    track.setAttribute('aria-label', `${model.name}: ${model.score.toFixed(1)} percent; five-run range ${model.low.toFixed(1)} to ${model.high.toFixed(1)} percent, on a zero to one hundred percent scale.`);
    const fill = el('span', 'gradebench__fill');
    fill.style.width = `${model.score}%`;
    const range = el('span', 'gradebench__range');
    range.style.left = `${model.low}%`;
    range.style.width = `${model.high - model.low}%`;
    range.setAttribute('aria-hidden', 'true');
    track.append(fill, range);
    item.append(track);

    const details = el('p', 'gradebench__range-label', `Five runs: ${model.low.toFixed(1)}–${model.high.toFixed(1)}%`);
    item.append(details);
    list.append(item);
  }
  figure.append(list);
  section.append(figure);

  const note = el('aside', 'gradebench__example');
  note.append(el('p', 'gradebench__eyebrow', 'A grading miss, in context'));
  note.append(el('h3', 'gradebench__example-title', data.example.title));
  note.append(el('p', 'gradebench__example-copy', data.example.text));
  const link = el('a', 'gradebench__source', 'Read the source example');
  link.href = data.example.source;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  note.append(link);
  note.append(el('p', 'gradebench__attribution', data.example.attribution));
  section.append(note);

  const source = el('p', 'gradebench__source-note');
  source.append(document.createTextNode('Data: '));
  const dataLink = el('a', '', 'GradeBench results snapshot');
  dataLink.href = data.source;
  dataLink.target = '_blank';
  dataLink.rel = 'noopener noreferrer';
  source.append(dataLink);
  section.append(source);
  container.replaceChildren(section);
  return section;
}
