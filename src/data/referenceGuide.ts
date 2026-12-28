export interface ReferenceExample {
  category: string;
  label: string;
  expression: string;
  note: string;
}

export const REFERENCE_CATEGORIES = [
  'All',
  'Basics',
  'English',
  'Percentages',
  'Units & Rates',
  'Dates & Time',
  'Functions',
  'Cross-File',
  'Bases',
] as const;

export const REFERENCE_EXAMPLES: ReferenceExample[] = [
  {
    category: 'Basics',
    label: 'Variables & Unicode',
    expression: 'δ = 5\nprice = 120\nprice * δ',
    note: 'Supports Unicode, Greek symbols, and underscores.',
  },
  {
    category: 'Basics',
    label: 'Block total & average',
    expression: 'item_a = 45.50\nitem_b = 120\nitem_c = 94.50\ntotal\navg',
    note: 'Blank lines start a new block for total, avg, count, and prev.',
  },
  {
    category: 'Basics',
    label: 'Composite updates',
    expression: 'score = 10\nscore += 5\nscore++\nscore /= 4',
    note: 'Supports +=, -=, *=, /=, %=, ^=, ++, and --.',
  },
  {
    category: 'Basics',
    label: 'Numeral scales',
    expression: '1.5 crore\n2.5 lakh\n5 million',
    note: 'Indian & Western words scale numbers automatically.',
  },
  {
    category: 'Percentages',
    label: 'Percent of value',
    expression: '20% of 50000',
    note: 'Compute a percentage portion.',
  },
  {
    category: 'Percentages',
    label: 'Discount off value',
    expression: '15% off 1000',
    note: 'Subtract a percentage discount.',
  },
  {
    category: 'Percentages',
    label: 'Add / subtract percent',
    expression: '50000 + 10%\n50000 - 10%',
    note: 'Apply tax or markdown directly.',
  },
  {
    category: 'Percentages',
    label: 'Percentage ratio',
    expression: '25 is what % of 200',
    note: 'Find what percentage one value is of another.',
  },
  {
    category: 'Units & Rates',
    label: 'Mix & convert length',
    expression: '10km + 500m\n5 mi to km',
    note: 'Mix compatible units freely.',
  },
  {
    category: 'Units & Rates',
    label: 'Mass & volume',
    expression: '5 kg to g\n2 gal to L',
    note: 'Convert with "to" or "as".',
  },
  {
    category: 'Units & Rates',
    label: 'Temperature',
    expression: '100 °C as °F\n32 °F to °C',
    note: 'Accurate affine conversions between °C, °F, and K.',
  },
  {
    category: 'Units & Rates',
    label: 'Rates & cancellation',
    expression: '100 km / 2 hours\n50 MB/s * 10 s\n500 MB / 25 MB/s',
    note: 'Units combine and cancel dimensionally.',
  },
  {
    category: 'Dates & Time',
    label: 'Calendar math',
    expression: 'today + 3 weeks\nnow - 4 hours 30 mins\n3 days ago',
    note: 'Calendar-aware month and year addition included.',
  },
  {
    category: 'Dates & Time',
    label: 'Date differences',
    expression: 'days between today and date(2027, 1, 1)\ntoday through tomorrow in hours',
    note: 'Supports days, hours, minutes, weeks, months, years.',
  },
  {
    category: 'Dates & Time',
    label: 'Timezones',
    expression: 'now in "Tokyo"\ndatetimeZ(2026, 6, 1, 12, 0, 0, "UTC") in "India"',
    note: 'Accepts city/country aliases or any IANA timezone.',
  },
  {
    category: 'Dates & Time',
    label: 'Date formatting',
    expression: 'today as iso8601\nnow as timestamp',
    note: 'Format dates as iso8601, timestamp, date, or time.',
  },
  {
    category: 'Functions',
    label: 'Built-in math & trig',
    expression: 'sqrt(16)\nsin(PI / 2)\nsin(45°)\nround(3.14159, 2)',
    note: 'Radians by default; add ° for degrees.',
  },
  {
    category: 'Functions',
    label: 'Custom single-line',
    expression: 'sq(x) = x ^ 2\nsq(9)',
    note: 'Define reusable parameterized functions.',
  },
  {
    category: 'Functions',
    label: 'Multi-statement body',
    expression: 'salary(h) = base = h * 50; bonus = base * 0.1; base + bonus\nsalary(160)',
    note: 'Separate local statements with semicolons (;).',
  },
  {
    category: 'Cross-File',
    label: 'Reference another sheet',
    expression: 'f = file("Monthly Budget")\nf.total * 1.1',
    note: 'Reads variables and dynamic total from another sheet.',
  },
  {
    category: 'Cross-File',
    label: 'Call cross-file function',
    expression: 'file("Calculations").taxFunc(1000)',
    note: 'Invoke functions defined inside other sheets.',
  },
  {
    category: 'English',
    label: 'Math words',
    expression: '20 plus 15 times 2\nhalf of 500\nsquare root of 144\n20 percent of 5000',
    note: 'Use plus, minus, times, divided by, half of, double, and percent.',
  },
  {
    category: 'English',
    label: 'Number words',
    expression: 'five hundred plus twenty-five\ntwo dozen plus three\nthree lakh fifty thousand',
    note: 'Parses English numbers, hyphens, and dozen/pair/score.',
  },
  {
    category: 'English',
    label: 'Conversational phrases',
    expression: 'split 1200 between 4 people\ncoffee $4.50 + 15% tip\ntax 18% on 2500',
    note: 'Ignore expense labels and compute bills, splits, tips, and taxes.',
  },
  {
    category: 'English',
    label: 'Numbers as words',
    expression: '12500 as words\n150000 as indian words\n1,50,000 + 25,000',
    note: 'Spell results in international or Indian lakh/crore words.',
  },
  {
    category: 'Bases',
    label: 'Hex, binary & octal',
    expression: '0xFF\n0b1010\n255 as hex\n10 as bin\n63 as oct',
    note: 'Convert seamlessly between base 2, 8, 10, and 16.',
  },
];
