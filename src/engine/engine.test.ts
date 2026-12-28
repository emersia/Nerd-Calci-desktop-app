import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateSheet } from './evaluator';
import type { CalcFile } from './types';

const FIXED_NOW = Date.UTC(2026, 5, 15, 12, 0, 0); // 2026-06-15T12:00:00Z

function evalLines(code: string, extraFiles: CalcFile[] = [], currentFile?: { id: string; name: string }) {
  return evaluateSheet(
    code,
    {
      allFiles: extraFiles,
      nowMs: FIXED_NOW,
      timezone: 'UTC',
      precision: 6,
      thousandsSeparator: true,
    },
    currentFile
  ).lines;
}

test('basic arithmetic, precedence, exponents, and comments', () => {
  const lines = evalLines([
    '2 + 3 * 4 # precedence',
    '(2 + 3) * 4',
    '2 ^ 3 ^ 2',
    '0.1 + 0.2',
    '10 % 3',
  ].join('\n'));

  assert.equal(lines[0].resultText, '14');
  assert.equal(lines[1].resultText, '20');
  assert.equal(lines[2].resultText, '512');
  assert.equal(lines[3].resultText, '0.3');
  assert.equal(lines[4].resultText, '1');
});

test('variables, Unicode/Greek names, and composite assignments', () => {
  const lines = evalLines([
    'a = 100',
    'b = 200',
    'δ = 5',
    'घर_खर्च = 15000',
    'a + b + δ + घर_खर्च',
    'score = 10',
    'score += 5',
    'score++',
    'score /= 4',
  ].join('\n'));

  assert.equal(lines[4].resultText, '15,305');
  assert.equal(lines[5].resultText, '10');
  assert.equal(lines[6].resultText, '15');
  assert.equal(lines[7].resultText, '16');
  assert.equal(lines[8].resultText, '4');
});

test('dynamic variables total, avg, count, prev', () => {
  const lines = evalLines([
    'groceries = 45.50',
    'utilities = 120',
    'rent = 950',
    'total',
    '',
    'feb = 200',
    'mar = 300',
    'avg',
    'count',
    'prev',
  ].join('\n'));

  assert.equal(lines[3].resultText, '1,115.5');
  assert.equal(lines[7].resultText, '250');
  assert.equal(lines[8].resultText, '2');
  assert.equal(lines[9].resultText, '2');
});

test('natural percentages', () => {
  const lines = evalLines([
    '20% of 50000',
    '15% off 1000',
    '50000 + 10%',
    '50000 - 10%',
    '25 is what % of 200',
  ].join('\n'));

  assert.equal(lines[0].resultText, '10,000');
  assert.equal(lines[1].resultText, '850');
  assert.equal(lines[2].resultText, '55,000');
  assert.equal(lines[3].resultText, '45,000');
  assert.equal(lines[4].resultText, '12.5%');
});

test('units, affine temperature, rates, cancellation, and numeral scales', () => {
  const lines = evalLines([
    '10km + 500m',
    '5 kg to g',
    '100 °C as °F',
    '32 °F to °C',
    '1.5 crore',
    '5 million',
    '2.5 lakh',
    '100 km / 2 hours',
    '50 MB/s * 10 s',
    '500 MB / 25 MB/s',
    '10 kg/day * 1 week',
  ].join('\n'));

  assert.equal(lines[0].resultText, '10,500 m');
  assert.equal(lines[1].resultText, '5,000 g');
  assert.equal(lines[2].resultText, '212 °F');
  assert.equal(lines[3].resultText, '0 °C');
  assert.equal(lines[4].resultText, '15,000,000');
  assert.equal(lines[5].resultText, '5,000,000');
  assert.equal(lines[6].resultText, '250,000');
  assert.equal(lines[7].resultText, '50 km/h');
  assert.equal(lines[8].resultText, '500 MB');
  assert.equal(lines[9].resultText, '20 s');
  assert.equal(lines[10].resultText, '70 kg');
});

test('radix literals and base conversions', () => {
  const lines = evalLines([
    '0xFF',
    '0b1010',
    '255 as hex',
    '10 as bin',
    '63 as oct',
  ].join('\n'));

  assert.equal(lines[0].resultText, '255');
  assert.equal(lines[1].resultText, '10');
  assert.equal(lines[2].resultText, '0xff');
  assert.equal(lines[3].resultText, '0b1010');
  assert.equal(lines[4].resultText, '0o77');
});

test('calendar-aware dates, durations, timezones, and formatting', () => {
  const lines = evalLines([
    'today + 3 weeks',
    'date(2025, 1, 31) + 1 month',
    'days between date(2026, 6, 1) and date(2026, 6, 15)',
    'today through tomorrow in hours',
    'now - 4 hours 30 mins',
    'datetimeZ(2024, 1, 1, 12, 0, 0, "UTC") in "Tokyo"',
    'today as iso8601',
    'now as timestamp',
    '3 days ago',
    '2 days from now',
  ].join('\n'));

  assert.equal(lines[0].resultText, 'Jul 6, 2026');
  assert.equal(lines[1].resultText, 'Feb 28, 2025');
  assert.equal(lines[2].resultText, '14 day');
  assert.equal(lines[3].resultText, '24 h');
  assert.equal(lines[4].resultText, 'Jun 15, 2026, 07:30');
  assert.equal(lines[5].resultText, 'Jan 1, 2024, 21:00 (Tokyo)');
  assert.equal(lines[6].resultText, '2026-06-15');
  assert.equal(lines[7].resultText, String(Math.floor(FIXED_NOW / 1000)));
  assert.equal(lines[8].resultText, 'Jun 12, 2026, 12:00');
  assert.equal(lines[9].resultText, 'Jun 17, 2026, 12:00');
});

test('built-in math functions and degrees', () => {
  const lines = evalLines([
    'sqrt(16)',
    'sin(PI / 2)',
    'sin(45°)',
    'round(3.14159, 2)',
    'factorial(5)',
    'max(4, 19, 2)',
  ].join('\n'));

  assert.equal(lines[0].resultText, '4');
  assert.equal(lines[1].resultText, '1');
  assert.equal(lines[2].resultText, '0.707107');
  assert.equal(lines[3].resultText, '3.14');
  assert.equal(lines[4].resultText, '120');
  assert.equal(lines[5].resultText, '19');
});

test('user-defined single and multi-statement functions with scope isolation', () => {
  const lines = evalLines([
    'base = 999',
    'sq(x) = x ^ 2',
    'sq(5)',
    'salary(hours) = base = hours * 50; bonus = base * 0.1; base + bonus',
    'salary(160)',
    'base',
  ].join('\n'));

  assert.equal(lines[2].resultText, '25');
  assert.equal(lines[4].resultText, '8,800');
  assert.equal(lines[5].resultText, '999'); // outer scope untouched!
});

test('cross-file references and circular dependency detection', () => {
  const files: CalcFile[] = [
    {
      id: 'f-summary',
      name: 'Summary',
      content: 'rent = 1000\nfood = 500\ntotal = rent + food',
      tags: ['finance'],
      pinned: false,
      createdAt: 0,
      updatedAt: 0,
    },
    {
      id: 'f-calc',
      name: 'Calculations',
      content: 'taxFunc(x) = x * 1.18',
      tags: [],
      pinned: false,
      createdAt: 0,
      updatedAt: 0,
    },
    {
      id: 'f-cycle-a',
      name: 'CycleA',
      content: 'x = file("CycleB").y + 1',
      tags: [],
      pinned: false,
      createdAt: 0,
      updatedAt: 0,
    },
    {
      id: 'f-cycle-b',
      name: 'CycleB',
      content: 'y = file("CycleA").x + 1',
      tags: [],
      pinned: false,
      createdAt: 0,
      updatedAt: 0,
    },
  ];

  const lines = evalLines([
    'f = file("Summary")',
    'total_cost = f.total * 1.1',
    'file("Calculations").taxFunc(1000)',
  ].join('\n'), files);

  assert.equal(lines[1].resultText, '1,650');
  assert.equal(lines[2].resultText, '1,180');

  const cycleLines = evalLines('x = file("CycleB").y + 1', files, { id: 'f-cycle-a', name: 'CycleA' });
  assert.equal(cycleLines[0].resultKind, 'error');
  assert.match(cycleLines[0].error || '', /circular/i);
});

test('cross-file f.total prefers explicit total line over whole-sheet sum', () => {
  const files: CalcFile[] = [
    {
      id: 'f-budget',
      name: 'Monthly Budget',
      content: 'rent = 1200\ngroceries = 380\nutilities = 145\ntransit = 90\nsubscriptions = 42\ntotal\n\nincome = 3800\nsavings = income - 1857',
      tags: ['finance'],
      pinned: true,
      createdAt: 0,
      updatedAt: 0,
    },
  ];
  const lines = evalLines('budget = file("Monthly Budget")\nbudget.total * 12', files);
  assert.equal(lines[1].resultText, '22,284');
});

test('error diagnostics provide friendly messages and hints', () => {
  const lines = evalLines([
    '10 / 0',
    '5 km + 3 kg',
    'missing_var + 1',
  ].join('\n'));

  assert.equal(lines[0].resultKind, 'error');
  assert.ok(lines[0].errorHint);
  assert.equal(lines[1].resultKind, 'error');
  assert.ok(lines[1].errorHint);
  assert.equal(lines[2].resultKind, 'error');
  assert.ok(lines[2].errorHint);
});

test('English math words and percent word', () => {
  const lines = evalLines([
    '20 plus 15 times 2',
    '100 minus 25 divided by 5',
    'half of 500',
    'quarter of 400',
    'double 35',
    'triple 12',
    'square root of 144',
    '20 percent of 5000',
    '15 percent off 1000',
    '25 is what percent of 200',
  ].join('\n'));

  assert.equal(lines[0].resultText, '50');
  assert.equal(lines[1].resultText, '95');
  assert.equal(lines[2].resultText, '250');
  assert.equal(lines[3].resultText, '100');
  assert.equal(lines[4].resultText, '70');
  assert.equal(lines[5].resultText, '36');
  assert.equal(lines[6].resultText, '12');
  assert.equal(lines[7].resultText, '1,000');
  assert.equal(lines[8].resultText, '850');
  assert.equal(lines[9].resultText, '12.5%');
});

test('English number words and grouping words', () => {
  const lines = evalLines([
    'five hundred plus twenty-five',
    'two dozen plus three',
    'a dozen',
    'one hundred and twenty',
    'three lakh fifty thousand',
    '2 dozen',
  ].join('\n'));

  assert.equal(lines[0].resultText, '525');
  assert.equal(lines[1].resultText, '27');
  assert.equal(lines[2].resultText, '12');
  assert.equal(lines[3].resultText, '120');
  assert.equal(lines[4].resultText, '350,000');
  assert.equal(lines[5].resultText, '24');
});

test('conversational expense phrases and labels', () => {
  const lines = evalLines([
    'split 1200 between 4 people',
    '4750 split into 4',
    '4750 split equally between 4 people',
    '4750 divided into 4',
    '4750 split 4 ways',
    '5000 shared among four friends',
    'tip 15% on 200',
    'tax 18% on 1000',
    '3 months at 1200',
    '',
    'coffee $4.50 + 15% tip',
    'bus ticket 25',
    'total',
  ].join('\n'));

  assert.equal(lines[0].resultText, '300');
  assert.equal(lines[1].resultText, '1,187.5');
  assert.equal(lines[2].resultText, '1,187.5');
  assert.equal(lines[3].resultText, '1,187.5');
  assert.equal(lines[4].resultText, '1,187.5');
  assert.equal(lines[5].resultText, '1,250');
  assert.equal(lines[6].resultText, '30');
  assert.equal(lines[7].resultText, '180');
  assert.equal(lines[8].resultText, '3,600');
  assert.equal(lines[10].resultText, '5.175');
  assert.equal(lines[11].resultText, '25');
  assert.equal(lines[12].resultText, '30.175');
});

test('convert numbers to English words', () => {
  const lines = evalLines([
    '12500 as words',
    '150000 as indian words',
    '150000 as international words',
    '-42 as words',
    '0 as words',
    '3.14 as words',
  ].join('\n'));

  assert.equal(lines[0].resultText, 'twelve thousand five hundred');
  assert.equal(lines[1].resultText, 'one lakh fifty thousand');
  assert.equal(lines[2].resultText, 'one hundred fifty thousand');
  assert.equal(lines[3].resultText, 'minus forty-two');
  assert.equal(lines[4].resultText, 'zero');
  assert.equal(lines[5].resultText, 'three point one four');
});

test('Indian numbering format input and output (lakh/crore commas)', () => {
  const sheet = evaluateSheet(
    ['1,50,000 + 25,000', '1.5 crore', '2.5 lakh', '12345678.5', '150000 as words'].join('\n'),
    {
      numberFormat: 'indian',
      thousandsSeparator: true,
      precision: 6,
      nowMs: FIXED_NOW,
      timezone: 'UTC',
    }
  );

  assert.equal(sheet.lines[0].resultText, '1,75,000');
  assert.equal(sheet.lines[1].resultText, '1,50,00,000');
  assert.equal(sheet.lines[2].resultText, '2,50,000');
  assert.equal(sheet.lines[3].resultText, '1,23,45,678.5');
  assert.equal(sheet.lines[4].resultText, 'one lakh fifty thousand');
});
