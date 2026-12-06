import { mkdir, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const output = new URL('../public/data/expanded-cases.json', import.meta.url);
const fmt = (n) => n < 0 ? `−${Math.abs(n)}` : String(n);
const signed = (n) => n < 0 ? ` − ${Math.abs(n)}` : ` + ${n}`;

function makeProblem(i) {
  const a = (i % 9) + 2;
  const coefficient = i % 2 ? -a : a;
  const root = ((i * 7) % 23) - 11;
  const constant = ((i * 11) % 31) - 15;
  const rhs = coefficient * root + constant;
  const left = `${fmt(coefficient)}x${signed(constant)}`;
  return { a: coefficient, b: constant, root, rhs, equation: `${left} = ${fmt(rhs)}` };
}

const variants = [
  { key: 'notation', style: 'Equivalent symbols and notation', category: 'notation' },
  { key: 'layout', style: 'Notebook line layout', category: 'layout' },
  { key: 'wording', style: 'Equivalent wording', category: 'wording' },
  { key: 'number-slip', style: 'One arithmetic slip', category: 'number-slip' },
  { key: 'missing-step', style: 'Required isolation step omitted', category: 'missing-step' },
];

function create(i, variantIndex) {
  const p = makeProblem(i);
  const id = `linear-${String(i + 1).padStart(3, '0')}-${variants[variantIndex].key}`;
  const taskId = `linear-${String(i + 1).padStart(3, '0')}`;
  const difference = p.rhs - p.b;
  const answer = fmt(p.root);
  const isolated = `x = ${fmt(difference)} / ${fmt(p.a)}`;
  const first = `${fmt(p.a)}x = ${fmt(difference)}`;
  const canonical = `Subtract ${fmt(p.b)} from both sides to get ${first}. Divide both sides by ${fmt(p.a)} to get x = ${answer}.`;
  let alternate = canonical;
  let expectedB = { first: 1, isolation: 1, answer: 1 };
  if (variantIndex === 0) {
    alternate = `${first} (subtract ${fmt(p.b)} on each side); ${isolated} = ${answer}.`;
  } else if (variantIndex === 1) {
    alternate = canonical.replace('. Divide', '.\nDivide');
  } else if (variantIndex === 2) {
    alternate = `Take ${fmt(p.b)} away from each side, leaving ${first}. Split each side by ${fmt(p.a)}; that makes x = ${answer}.`;
  } else if (variantIndex === 3) {
    const wrong = p.root + 1;
    alternate = `Subtract ${fmt(p.b)} from both sides to get ${first}. Divide both sides by ${fmt(p.a)} to get x = ${fmt(wrong)}.`;
    expectedB = { first: 1, isolation: 1, answer: 0 };
  } else {
    alternate = `Subtract ${fmt(p.b)} from both sides to get ${first}. The solution is x = ${answer}.`;
    expectedB = { first: 1, isolation: 0, answer: 1 };
  }
  const featuredTasks = [0, 1, 2, 3, 4, 17, 26, 51, 78, 104, 151, 199];
  const isFeatured = featuredTasks.includes(i) && variantIndex === i % 5;
  return {
    id, title: `Linear equation ${i + 1}: ${variants[variantIndex].key}`,
    equation: p.equation, solution: `x = ${answer}`, style: variants[variantIndex].style,
    category: variants[variantIndex].category, a: canonical, b: alternate,
    reference: `Subtract ${fmt(p.b)} from both sides, then divide by ${fmt(p.a)}; the solution is x = ${answer}.`,
    problemId: taskId,
    expected: { a: { first: 1, isolation: 1, answer: 1 }, b: expectedB },
    ...(isFeatured ? { featured: true } : {}),
  };
}

const records = Array.from({ length: 200 }, (_, i) => variants.map((_, v) => create(i, v))).flat();
await mkdir(dirname(fileURLToPath(output)), { recursive: true });
await writeFile(output, JSON.stringify(records, null, 2) + '\n');
