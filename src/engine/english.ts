import type { NumberFormatMode } from './types';

const SMALL_NUMBERS: Record<string, number> = {
  zero: 0,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  thirteen: 13,
  fourteen: 14,
  fifteen: 15,
  sixteen: 16,
  seventeen: 17,
  eighteen: 18,
  nineteen: 19,
};

const TENS_NUMBERS: Record<string, number> = {
  twenty: 20,
  thirty: 30,
  forty: 40,
  fifty: 50,
  sixty: 60,
  seventy: 70,
  eighty: 80,
  ninety: 90,
};

const SCALE_NUMBERS: Record<string, number> = {
  hundred: 100,
  thousand: 1e3,
  million: 1e6,
  billion: 1e9,
  trillion: 1e12,
  lakh: 1e5,
  lakhs: 1e5,
  lac: 1e5,
  lacs: 1e5,
  crore: 1e7,
  crores: 1e7,
  arab: 1e9,
};

const GROUP_WORDS: Record<string, number> = {
  dozen: 12,
  dozens: 12,
  score: 20,
  scores: 20,
  gross: 144,
  pair: 2,
  pairs: 2,
  couple: 2,
};

export const ENGLISH_NUMBER_WORDS = new Set([
  ...Object.keys(SMALL_NUMBERS),
  ...Object.keys(TENS_NUMBERS),
  ...Object.keys(GROUP_WORDS),
  'half',
  'quarter',
]);

export const ENGLISH_MATH_WORDS = new Set([
  'plus',
  'add',
  'added',
  'minus',
  'subtract',
  'less',
  'times',
  'multiply',
  'multiplied',
  'divided',
  'divide',
  'over',
  'by',
  'double',
  'triple',
  'twice',
  'half',
  'quarter',
  'third',
  'square',
  'cube',
  'root',
  'percent',
  'pct',
  'split',
  'share',
  'shared',
  'into',
  'among',
  'with',
  'equally',
  'ways',
  'tip',
  'tax',
  'gst',
  'on',
  'for',
  'at',
  'each',
  'words',
  'indian',
  'international',
  'difference',
  'product',
  'average',
]);

const ONES_WORDS = [
  'zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine',
  'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen',
];

const TENS_WORDS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];

function threeDigitsToWords(n: number): string {
  const parts: string[] = [];
  if (n >= 100) {
    parts.push(`${ONES_WORDS[Math.floor(n / 100)]} hundred`);
    n %= 100;
  }
  if (n >= 20) {
    const tens = TENS_WORDS[Math.floor(n / 10)];
    const ones = n % 10;
    parts.push(ones > 0 ? `${tens}-${ONES_WORDS[ones]}` : tens);
  } else if (n > 0) {
    parts.push(ONES_WORDS[n]);
  }
  return parts.join(' ');
}

function twoDigitsToWords(n: number): string {
  if (n >= 20) {
    const tens = TENS_WORDS[Math.floor(n / 10)];
    const ones = n % 10;
    return ones > 0 ? `${tens}-${ONES_WORDS[ones]}` : tens;
  }
  return n > 0 ? ONES_WORDS[n] : '';
}

function intToInternationalWords(n: number): string {
  if (n === 0) return 'zero';
  const scales: Array<[number, string]> = [
    [1e12, 'trillion'],
    [1e9, 'billion'],
    [1e6, 'million'],
    [1e3, 'thousand'],
  ];
  const parts: string[] = [];
  let rem = n;
  for (const [value, label] of scales) {
    if (rem >= value) {
      const chunk = Math.floor(rem / value);
      parts.push(`${threeDigitsToWords(chunk)} ${label}`);
      rem %= value;
    }
  }
  if (rem > 0) {
    parts.push(threeDigitsToWords(rem));
  }
  return parts.join(' ');
}

function intToIndianWords(n: number): string {
  if (n === 0) return 'zero';
  const parts: string[] = [];
  let rem = n;
  // Arab = 10^9, Crore = 10^7, Lakh = 10^5, Thousand = 10^3
  if (rem >= 1e9) {
    const crores = Math.floor(rem / 1e7);
    parts.push(`${intToIndianWords(crores)} crore`);
    rem %= 1e7;
  } else if (rem >= 1e7) {
    const crores = Math.floor(rem / 1e7);
    parts.push(`${twoDigitsToWords(crores)} crore`);
    rem %= 1e7;
  }
  if (rem >= 1e5) {
    const lakhs = Math.floor(rem / 1e5);
    parts.push(`${twoDigitsToWords(lakhs)} lakh`);
    rem %= 1e5;
  }
  if (rem >= 1e3) {
    const thousands = Math.floor(rem / 1e3);
    parts.push(`${twoDigitsToWords(thousands)} thousand`);
    rem %= 1e3;
  }
  if (rem > 0) {
    parts.push(threeDigitsToWords(rem));
  }
  return parts.join(' ');
}

/** Converts any finite number into readable English words (international or Indian lakh/crore style) */
export function numberToEnglishWords(n: number, style: NumberFormatMode = 'international'): string {
  if (Number.isNaN(n)) return 'not a number';
  if (!Number.isFinite(n)) return n > 0 ? 'infinity' : 'minus infinity';

  const abs = Math.abs(n);
  if (abs >= 1e15) {
    return n.toString();
  }

  const signPrefix = n < 0 ? 'minus ' : '';
  const cleaned = Number(abs.toPrecision(12));
  const [intStr, decStr] = String(cleaned).split('.');
  const intVal = Number(intStr);

  const intWords =
    style === 'indian' ? intToIndianWords(intVal) : intToInternationalWords(intVal);

  if (!decStr) {
    return `${signPrefix}${intWords}`;
  }

  const decWords = decStr
    .split('')
    .map((d) => ONES_WORDS[Number(d)] ?? d)
    .join(' ');
  return `${signPrefix}${intWords} point ${decWords}`;
}

/** Format integer digit string with Indian grouping (e.g. 1500000 -> 15,00,000) */
export function formatIndianDigits(digits: string): string {
  if (digits.length <= 3) return digits;
  const lastThree = digits.slice(-3);
  const rest = digits.slice(0, -3);
  const groupedRest = rest.replace(/\B(?=(\d{2})+(?!\d))/g, ',');
  return `${groupedRest},${lastThree}`;
}

/** Parses a sequence of lowercase English number tokens starting at index 0 */
function parseNumberWordRun(tokens: string[]): { value: number; count: number } | null {
  let i = 0;
  let total = 0;
  let current = 0;
  let seenAny = false;
  let seenGroup = false;

  const isHyphenPair = (tok: string): number | null => {
    const parts = tok.split('-');
    if (parts.length === 2 && TENS_NUMBERS[parts[0]] !== undefined && SMALL_NUMBERS[parts[1]] !== undefined && SMALL_NUMBERS[parts[1]] < 10) {
      return TENS_NUMBERS[parts[0]] + SMALL_NUMBERS[parts[1]];
    }
    return null;
  };

  while (i < tokens.length) {
    const w = tokens[i];

    // Skip "and" inside a compound number word (e.g. "one hundred and twenty")
    if (w === 'and' && seenAny && i + 1 < tokens.length) {
      const next = tokens[i + 1];
      if (SMALL_NUMBERS[next] !== undefined || TENS_NUMBERS[next] !== undefined || isHyphenPair(next) !== null) {
        i++;
        continue;
      }
      break;
    }

    // Article "a" / "an" before a scale or group word ("a dozen", "a hundred")
    if ((w === 'a' || w === 'an') && !seenAny && i + 1 < tokens.length) {
      const next = tokens[i + 1];
      if (SCALE_NUMBERS[next] !== undefined || GROUP_WORDS[next] !== undefined) {
        current = 1;
        seenAny = true;
        i++;
        continue;
      }
      break;
    }

    const hyph = isHyphenPair(w);
    if (hyph !== null) {
      current += hyph;
      seenAny = true;
      i++;
      continue;
    }

    if (SMALL_NUMBERS[w] !== undefined) {
      // Avoid merging two standalone small numbers like "one two"
      if (seenAny && current > 0 && current < 100 && current % 10 !== 0) break;
      current += SMALL_NUMBERS[w];
      seenAny = true;
      i++;
      continue;
    }

    if (TENS_NUMBERS[w] !== undefined) {
      current += TENS_NUMBERS[w];
      seenAny = true;
      i++;
      continue;
    }

    if (w === 'hundred') {
      if (!seenAny) return null; // bare "hundred" handled as scale keyword
      current = (current === 0 ? 1 : current) * 100;
      i++;
      continue;
    }

    if (SCALE_NUMBERS[w] !== undefined) {
      if (!seenAny) return null; // bare "million"/"lakh"/"crore" after digits handled by unit parser
      const scale = SCALE_NUMBERS[w];
      total += (current === 0 ? 1 : current) * scale;
      current = 0;
      i++;
      continue;
    }

    if (GROUP_WORDS[w] !== undefined) {
      if (!seenAny) return null;
      const mult = GROUP_WORDS[w];
      current = (current === 0 ? 1 : current) * mult;
      seenGroup = true;
      i++;
      continue;
    }

    // Stop if we're right after a group word or unknown token
    if (seenGroup) break;
    break;
  }

  if (!seenAny) return null;
  return { value: total + current, count: i };
}

/** Replace English number words outside quotes with numeric literals while keeping scale words after digits intact */
function replaceEnglishNumberWords(input: string): string {
  // Split preserving quoted strings
  const segments: Array<{ isStr: boolean; text: string }> = [];
  let i = 0;
  while (i < input.length) {
    const ch = input[i];
    if (ch === '"' || ch === "'") {
      let j = i + 1;
      while (j < input.length) {
        if (input[j] === '\\') j += 2;
        else if (input[j] === ch) {
          j++;
          break;
        } else j++;
      }
      segments.push({ isStr: true, text: input.slice(i, j) });
      i = j;
    } else {
      let j = i;
      while (j < input.length && input[j] !== '"' && input[j] !== "'") j++;
      segments.push({ isStr: false, text: input.slice(i, j) });
      i = j;
    }
  }

  return segments
    .map((seg) => {
      if (seg.isStr) return seg.text;

      // Tokenize word runs vs non-word delimiters
      const wordRe = /[\p{L}_][\p{L}\p{M}\p{N}_-]*|\s+|[^\s\p{L}_]+/gu;
      const rawTokens = seg.text.match(wordRe) ?? [];
      const out: string[] = [];
      let idx = 0;

      while (idx < rawTokens.length) {
        const tok = rawTokens[idx];
        const lower = tok.toLowerCase();

        // Don't touch function names followed by '(' or variable assignments followed by '='
        if (/^[\p{L}_]/u.test(tok)) {
          // Check previous non-space token for '.' (cross-file member)
          const prevNonSpace = [...out].reverse().find((t) => !/^\s+$/.test(t));
          if (prevNonSpace === '.') {
            out.push(tok);
            idx++;
            continue;
          }

          // Special case: numeric literal followed by group word (e.g. "2 dozen", "3 gross", "2 pairs")
          if (GROUP_WORDS[lower] !== undefined && prevNonSpace && /[0-9]/.test(prevNonSpace)) {
            out.push(`* ${GROUP_WORDS[lower]}`);
            idx++;
            continue;
          }

          // Gather consecutive word tokens separated by single spaces
          const words: string[] = [];
          const tokenIndices: number[] = [];
          let j = idx;
          while (j < rawTokens.length) {
            if (/^[\p{L}_]/u.test(rawTokens[j])) {
              words.push(rawTokens[j].toLowerCase());
              tokenIndices.push(j);
              j++;
              if (j < rawTokens.length && /^\s+$/.test(rawTokens[j])) {
                j++;
              } else {
                break;
              }
            } else {
              break;
            }
          }

          const parsed = parseNumberWordRun(words);
          if (parsed && parsed.count > 0) {
            // Make sure we don't accidentally swallow a bare word followed by '='
            const lastConsumedTokenIdx = tokenIndices[parsed.count - 1];
            const afterIdx = lastConsumedTokenIdx + 1;
            let nextNonSpace = '';
            for (let k = afterIdx; k < rawTokens.length; k++) {
              if (!/^\s+$/.test(rawTokens[k])) {
                nextNonSpace = rawTokens[k];
                break;
              }
            }
            // Don't replace if it's a single word being assigned or called like `one = 5` or `five()`
            if (parsed.count === 1 && (nextNonSpace === '=' || nextNonSpace === '(')) {
              out.push(tok);
              idx++;
              continue;
            }
            out.push(String(parsed.value));
            idx = lastConsumedTokenIdx + 1;
            continue;
          }
        }

        out.push(tok);
        idx++;
      }

      return out.join('');
    })
    .join('');
}

const KNOWN_RESERVED_LEAD_WORDS = new Set([
  'today',
  'now',
  'tomorrow',
  'yesterday',
  'days',
  'day',
  'hours',
  'hour',
  'minutes',
  'minute',
  'mins',
  'seconds',
  'second',
  'secs',
  'weeks',
  'week',
  'months',
  'month',
  'years',
  'year',
  'total',
  'avg',
  'average',
  'sum',
  'count',
  'prev',
  'last',
  'sqrt',
  'cbrt',
  'abs',
  'round',
  'floor',
  'ceil',
  'sin',
  'cos',
  'tan',
  'log',
  'ln',
  'exp',
  'pow',
  'min',
  'max',
  'file',
  'date',
  'datetime',
  'datetimez',
  'half',
  'quarter',
  'third',
  'double',
  'triple',
  'twice',
  'split',
  'divide',
  'tip',
  'tax',
  'gst',
  'square',
  'cube',
  'product',
  'difference',
  'pi',
  'tau',
  'phi',
]);

export interface EnglishPreprocessResult {
  expr: string;
  wordsFormat?: 'auto' | 'international' | 'indian';
  consumedLabel?: boolean;
}

/** Preprocesses natural English math syntax into canonical NerdCalci syntax (never mutates quoted strings) */
export function preprocessEnglishSyntax(
  rawStmt: string,
  knownVars: Set<string>,
  knownFns: Set<string>
): EnglishPreprocessResult {
  let s = rawStmt.trim();
  if (!s) return { expr: s };

  // Don't rewrite function definitions or variable assignments on the LHS
  let assignPrefix = '';
  const fnDefMatch = /^([\p{L}_][\p{L}\p{M}\p{N}_]*\s*\([^)]*\)\s*=\s*)([\s\S]+)$/u.exec(s);
  if (fnDefMatch) {
    return { expr: s };
  }
  const assignMatch = /^([\p{L}_][\p{L}\p{M}\p{N}_]*\s*(?:\+=|-=|\*=|\/=|%=|\^=|=)\s*)([\s\S]+)$/u.exec(s);
  if (assignMatch) {
    assignPrefix = assignMatch[1];
    s = assignMatch[2].trim();
  }

  // Detect trailing `as words` / `to words` / `in words` / `as indian words` / `as international words`
  let wordsFormat: 'auto' | 'international' | 'indian' | undefined;
  const wordsMatch = /\s+(?:as|to|in)\s+(?:(indian|international)\s+)?words$/i.exec(s);
  if (wordsMatch) {
    wordsFormat = wordsMatch[1]
      ? (wordsMatch[1].toLowerCase() as 'indian' | 'international')
      : 'auto';
    s = s.slice(0, wordsMatch.index).trim();
  }

  // Strip currency symbols ($ ₹ € £) directly before numbers or digits
  s = s.replace(/[$₹€£]\s*(?=[0-9.])/g, '');

  // Natural phrases (prefix): `split/share X between/among/by/into/with Y [people|ways|friends|members|guests]`
  s = s.replace(
    /^(?:split|share)\s+(.+?)\s+(?:equally\s+)?(?:between|among|by|into|with)\s+(.+?)(?:\s+(?:equal\s+)?(?:people|persons|ways|friends|members|guests|shares|parts))?$/i,
    '($1) / ($2)'
  );
  // Natural phrases (infix/postfix): `4750 split into 4`, `4750 divided into 4`, `4750 shared between 4 people`
  // Keep `divided by` excluded here so `100 minus 25 divided by 5` preserves operator precedence.
  s = s.replace(
    /^(.+?)\s+(?:split|shared)\s+(?:equally\s+)?(?:between|among|by|into|with)\s+(.+?)(?:\s+(?:equal\s+)?(?:people|persons|ways|friends|members|guests|shares|parts))?$/i,
    '($1) / ($2)'
  );
  s = s.replace(
    /^(.+?)\s+divided\s+(?:equally\s+)?(?:between|among|into|with)\s+(.+?)(?:\s+(?:equal\s+)?(?:people|persons|ways|friends|members|guests|shares|parts))?$/i,
    '($1) / ($2)'
  );
  // `4750 split 4 ways` / `split 4750 4 ways`
  s = s.replace(
    /^split\s+(.+?)\s+([0-9]+(?:\.[0-9]+)?|[a-z-]+)\s+ways$/i,
    '($1) / ($2)'
  );
  s = s.replace(
    /^(.+?)\s+split\s+([0-9]+(?:\.[0-9]+)?|[a-z-]+)\s+ways$/i,
    '($1) / ($2)'
  );

  // `divide X by Y`
  s = s.replace(/^divide\s+(.+?)\s+by\s+(.+)$/i, '($1) / ($2)');

  // `tip 15% on 100` / `15% tip on 100` / `tax 18% on 1000` / `gst 18% on 1000`
  s = s.replace(
    /^(?:tip|tax|gst)\s+(\d+(?:\.\d+)?)\s*(?:%|percent|pct)\s+(?:on|of)\s+(.+)$/i,
    '$1% of ($2)'
  );
  s = s.replace(
    /^(\d+(?:\.\d+)?)\s*(?:%|percent|pct)\s+(?:tip|tax|gst)\s+(?:on|of)\s+(.+)$/i,
    '$1% of ($2)'
  );

  // Trailing word `tip`/`tax`/`gst` on percentage: `100 + 15% tip` -> `100 + 15%`
  s = s.replace(/(\d+(?:\.\d+)?\s*(?:%|percent|pct))\s+(?:tip|tax|gst)\b/gi, '$1');

  // `X for N months/days/weeks/years/items/people at P [each|per month]`
  s = s.replace(
    /^(?:[\p{L}][\p{L}\s]*?\s+for\s+)?([0-9]+(?:\.[0-9]+)?|[a-z-]+)\s+(?:months?|days?|weeks?|years?|hours?|items?|units?|tickets?|nights?|people|copies|seats?|meals?|pcs?)\s+at\s+(.+?)(?:\s+(?:each|per\s+\w+))?$/iu,
    '($1) * ($2)'
  );

  // `N items at P [each]` (handled above too) & `square root of X` / `cube root of X`
  s = s.replace(/\bsquare\s+root\s+of\s+([^,;]+)/gi, 'sqrt($1)');
  s = s.replace(/\bcube\s+root\s+of\s+([^,;]+)/gi, 'cbrt($1)');
  s = s.replace(/\bsquare\s+of\s+([^,;]+)/gi, '(($1) ^ 2)');
  s = s.replace(/\bcube\s+of\s+([^,;]+)/gi, '(($1) ^ 3)');

  // `sum of A and B`, `average of A and B`, `product of A and B`, `difference between A and B`
  s = s.replace(/\bdifference\s+between\s+(.+?)\s+and\s+(.+)$/i, 'abs(($1) - ($2))');
  s = s.replace(/\bproduct\s+of\s+(.+?)\s+and\s+(.+)$/i, '($1) * ($2)');
  s = s.replace(/\bsum\s+of\s+(.+?)\s+and\s+(.+)$/i, '($1) + ($2)');
  s = s.replace(/\b(?:average|avg)\s+of\s+(.+?)\s+and\s+(.+)$/i, '(($1) + ($2)) / 2');

  // `half of X`, `quarter of X`, `third of X`, `double X`, `triple X`, `twice X`
  s = s.replace(/\bhalf\s+of\s+(.+)$/i, '(0.5 * ($1))');
  s = s.replace(/\bquarter\s+of\s+(.+)$/i, '(0.25 * ($1))');
  s = s.replace(/\b(?:one[- ]?)?third\s+of\s+(.+)$/i, '(($1) / 3)');
  s = s.replace(/\b(?:double|twice)\s+(?:of\s+)?(.+)$/i, '(2 * ($1))');
  s = s.replace(/\btriple\s+(?:of\s+)?(.+)$/i, '(3 * ($1))');

  // Convert word `percent` / `pct` to `%`
  s = s.replace(/\b(?:percent|pct)\b/gi, '%');

  // Replace English number words (outside quoted strings)
  s = replaceEnglishNumberWords(s);

  // Clean operator words (outside quoted strings)
  const parts = s.split(/("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')/g);
  s = parts
    .map((part, idx) => {
      if (idx % 2 === 1) return part; // quoted string literal
      let p = part;
      // Preserve `<unit> between ... and ...`
      p = p.replace(/\bto\s+the\s+power\s+of\b/gi, '^');
      p = p.replace(/\braised\s+to\b/gi, '^');
      p = p.replace(/\bmultiplied\s+by\b/gi, '*');
      p = p.replace(/\bdivided\s+by\b/gi, '/');
      p = p.replace(/\badded\s+to\b/gi, '+');
      p = p.replace(/\bplus\b/gi, '+');
      p = p.replace(/\bminus\b/gi, '-');
      p = p.replace(/\btimes\b/gi, '*');
      p = p.replace(/\bmodulo\b/gi, '%');
      // Only turn standalone "over" into "/" when surrounded by expressions
      p = p.replace(/\s+over\s+/gi, ' / ');
      // Only turn standalone "add" at start like `add 5 and 10`
      p = p.replace(/^add\s+(.+?)\s+(?:and|to)\s+(.+)$/i, '($1) + ($2)');
      p = p.replace(/^subtract\s+(.+?)\s+from\s+(.+)$/i, '($2) - ($1)');
      p = p.replace(/^multiply\s+(.+?)\s+by\s+(.+)$/i, '($1) * ($2)');
      // Clean accidental space before % created by "20 percent" -> "20 %"
      p = p.replace(/(\d)\s+%/g, '$1%');
      return p;
    })
    .join('');

  // Labeled conversational lines: e.g. `coffee 4.50`, `dinner bill 1200 + 15%`, `uber ride 240`
  // Only apply when there is NO assignment prefix and the leading words are clearly prose labels
  // (never known vars, functions, keywords, or followed by binary operator like `missing_var + 1`).
  let consumedLabel = false;
  if (!assignPrefix) {
    const labelMatch = /^([\p{L}][\p{L}\s'-]*?)\s+([0-9(][\s\S]*)$/u.exec(s);
    if (labelMatch) {
      const candidateLabel = labelMatch[1].trim();
      const tail = labelMatch[2].trim();
      const labelWords = candidateLabel.split(/\s+/);
      const firstLower = labelWords[0].toLowerCase();
      const allPlainWords = labelWords.every(
        (w) =>
          !knownVars.has(w) &&
          !knownFns.has(w) &&
          !KNOWN_RESERVED_LEAD_WORDS.has(w.toLowerCase()) &&
          !ENGLISH_MATH_WORDS.has(w.toLowerCase()) &&
          !ENGLISH_NUMBER_WORDS.has(w.toLowerCase())
      );
      // Avoid rewriting phrases like `days between ...` or `20% of 500`
      if (
        allPlainWords &&
        !candidateLabel.includes('(') &&
        firstLower !== 'a' &&
        firstLower !== 'an' &&
        !/^[0-9]+$/.test(candidateLabel)
      ) {
        s = tail;
        consumedLabel = true;
      }
    }
  }

  return {
    expr: `${assignPrefix}${s}`,
    wordsFormat,
    consumedLabel,
  };
}
