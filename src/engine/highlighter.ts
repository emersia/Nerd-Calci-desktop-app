import type { SyntaxToken, TokenKind } from './types';
import { ENGLISH_MATH_WORDS, ENGLISH_NUMBER_WORDS } from './english';
import { isKnownUnitToken, NUMERAL_SCALES } from './units';

export const BUILTIN_FUNCTIONS = new Set([
  'sqrt',
  'cbrt',
  'abs',
  'round',
  'floor',
  'ceil',
  'trunc',
  'log',
  'log2',
  'ln',
  'exp',
  'pow',
  'min',
  'max',
  'clamp',
  'sin',
  'cos',
  'tan',
  'asin',
  'acos',
  'atan',
  'atan2',
  'sinh',
  'cosh',
  'tanh',
  'deg',
  'rad',
  'sign',
  'mod',
  'fact',
  'factorial',
  'sum',
  'avg',
  'mean',
  'date',
  'datetime',
  'datetimeZ',
  'file',
]);

export const KEYWORDS = new Set([
  'of',
  'off',
  'to',
  'as',
  'in',
  'from',
  'now',
  'today',
  'tomorrow',
  'yesterday',
  'ago',
  'between',
  'and',
  'through',
  'is',
  'what',
  'iso8601',
  'iso',
  'timestamp',
  'epoch',
  'bin',
  'binary',
  'hex',
  'hexadecimal',
  'oct',
  'octal',
  'dec',
  'decimal',
]);

export const DYNAMIC_VARS = new Set(['total', 'avg', 'average', 'sum', 'count', 'prev', 'last']);

export const MATH_CONSTANTS = new Set(['pi', 'PI', 'π', 'e', 'E', 'tau', 'phi']);

export function splitComment(raw: string): { code: string; comment: string } {
  let quote: string | null = null;
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (quote) {
      if (ch === '\\') {
        i++;
      } else if (ch === quote) {
        quote = null;
      }
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
    } else if (ch === '#') {
      return {
        code: raw.slice(0, i),
        comment: raw.slice(i),
      };
    }
  }
  return { code: raw, comment: '' };
}

export function tokenizeForHighlight(
  raw: string,
  userFunctions: Set<string> = new Set()
): SyntaxToken[] {
  const { code, comment } = splitComment(raw);
  const tokens: SyntaxToken[] = [];

  const push = (kind: TokenKind, text: string) => {
    if (!text) return;
    const prev = tokens[tokens.length - 1];
    if (prev && prev.kind === kind) {
      prev.text += text;
    } else {
      tokens.push({ kind, text });
    }
  };

  let i = 0;
  const n = code.length;
  const identStart = /[\p{L}_]/u;
  const identPart = /[\p{L}\p{M}\p{N}_]/u;

  while (i < n) {
    const ch = code[i];

    // Whitespace
    if (/\s/.test(ch)) {
      let j = i + 1;
      while (j < n && /\s/.test(code[j])) j++;
      push('plain', code.slice(i, j));
      i = j;
      continue;
    }

    // String literal
    if (ch === '"' || ch === "'") {
      let j = i + 1;
      while (j < n) {
        if (code[j] === '\\') {
          j += 2;
        } else if (code[j] === ch) {
          j++;
          break;
        } else {
          j++;
        }
      }
      push('string', code.slice(i, j));
      i = j;
      continue;
    }

    // Hex / Binary / Octal number
    if (ch === '0' && i + 1 < n && /[xXbBoO]/.test(code[i + 1])) {
      let j = i + 2;
      while (j < n && /[0-9a-fA-F_]/.test(code[j])) j++;
      push('number', code.slice(i, j));
      i = j;
      continue;
    }

    // Number literal (including decimals and scientific notation)
    if (/[0-9]/.test(ch) || (ch === '.' && i + 1 < n && /[0-9]/.test(code[i + 1]))) {
      let j = i;
      while (j < n && /[0-9_]/.test(code[j])) j++;
      if (j < n && code[j] === '.' && j + 1 < n && /[0-9]/.test(code[j + 1])) {
        j++;
        while (j < n && /[0-9_]/.test(code[j])) j++;
      }
      if (j < n && (code[j] === 'e' || code[j] === 'E')) {
        const expStart = j;
        j++;
        if (j < n && (code[j] === '+' || code[j] === '-')) j++;
        if (j < n && /[0-9]/.test(code[j])) {
          while (j < n && /[0-9]/.test(code[j])) j++;
        } else {
          j = expStart;
        }
      }
      push('number', code.slice(i, j));
      i = j;

      // Attached degree temperature (°C / °F) or °
      if (i < n && code[i] === '°') {
        if (i + 1 < n && /[cCfF]/.test(code[i + 1])) {
          push('unit', code.slice(i, i + 2));
          i += 2;
        } else {
          push('unit', '°');
          i += 1;
        }
      } else if (i < n && code[i] === '%') {
        push('operator', '%');
        i += 1;
      }
      continue;
    }

    // Standalone °C / °F / °
    if (ch === '°') {
      if (i + 1 < n && /[cCfF]/.test(code[i + 1])) {
        push('unit', code.slice(i, i + 2));
        i += 2;
      } else {
        push('unit', '°');
        i += 1;
      }
      continue;
    }

    // Compound operators
    const two = code.slice(i, i + 2);
    if (['+=', '-=', '*=', '/=', '%=', '^=', '++', '--'].includes(two)) {
      push('operator', two);
      i += 2;
      continue;
    }

    // Single operators
    if ('+-*/^%='.includes(ch)) {
      push('operator', ch);
      i += 1;
      continue;
    }

    // Punctuation
    if ('(),.;:'.includes(ch)) {
      push('punctuation', ch);
      i += 1;
      continue;
    }

    // Identifiers / Unicode / Greek / units / keywords / functions
    if (identStart.test(ch)) {
      let j = i + 1;
      while (j < n && identPart.test(code[j])) j++;
      // Optional superscript 2 for area units (m², km², cm², ft²)
      if (j < n && code[j] === '²') j++;

      const word = code.slice(i, j);
      const lower = word.toLowerCase();

      // Look ahead skipping whitespace for '(' to detect function call or definition
      let k = j;
      while (k < n && /\s/.test(code[k])) k++;
      const isFollowedByParen = k < n && code[k] === '(';

      if (isFollowedByParen && (BUILTIN_FUNCTIONS.has(word) || BUILTIN_FUNCTIONS.has(lower) || userFunctions.has(word))) {
        push('function', word);
      } else if (isFollowedByParen) {
        push('function', word);
      } else if (DYNAMIC_VARS.has(lower)) {
        push('dynamic', word);
      } else if (KEYWORDS.has(lower) || ENGLISH_MATH_WORDS.has(lower)) {
        push('keyword', word);
      } else if (NUMERAL_SCALES[lower] !== undefined) {
        push('unit', word);
      } else if (MATH_CONSTANTS.has(word) || ENGLISH_NUMBER_WORDS.has(lower)) {
        push('number', word);
      } else if (isKnownUnitToken(word)) {
        // Only color single-letter or unit words as unit if preceded by number/to/as/in/of/slash or known multi-char unit
        const prevNonSpace = [...tokens].reverse().find((t) => t.kind !== 'plain' || t.text.trim().length > 0);
        const afterNumberOrConv =
          prevNonSpace &&
          (prevNonSpace.kind === 'number' ||
            prevNonSpace.kind === 'unit' ||
            (prevNonSpace.kind === 'keyword' && ['to', 'as', 'in'].includes(prevNonSpace.text.toLowerCase())) ||
            (prevNonSpace.kind === 'operator' && prevNonSpace.text === '/'));
        if (word.length > 1 || afterNumberOrConv) {
          push('unit', word);
        } else {
          push('variable', word);
        }
      } else {
        push('variable', word);
      }
      i = j;
      continue;
    }

    push('plain', ch);
    i += 1;
  }

  if (comment) {
    push('comment', comment);
  }

  return tokens;
}
