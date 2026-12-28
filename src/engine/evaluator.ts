import {
  addCalendarDuration,
  diffDateTimes,
  formatDateTime,
  getLocalTimezone,
  makeDate,
  makeDateTime,
  makeNow,
  makeToday,
  resolveTimezone,
} from './datetime';
import { formatIndianDigits, numberToEnglishWords, preprocessEnglishSyntax } from './english';
import { DYNAMIC_VARS, splitComment, tokenizeForHighlight } from './highlighter';
import type {
  CalcFile,
  DateTimeValue,
  FileRefValue,
  FunctionValue,
  LineEvaluation,
  NumberFormatMode,
  NumberValue,
  Quantity,
  RuntimeValue,
  SheetEvaluation,
} from './types';
import {
  addQuantities,
  convertQuantity,
  divideQuantities,
  isDimensionless,
  lookupUnit,
  makeQuantity,
  makeScalarQuantity,
  multiplyQuantities,
  NUMERAL_SCALES,
  parseUnitSpec,
} from './units';

export interface EvalOptions {
  allFiles?: CalcFile[];
  precision?: number;
  thousandsSeparator?: boolean;
  numberFormat?: NumberFormatMode;
  /** Fixed clock for deterministic testing */
  nowMs?: number;
  timezone?: string;
}

interface InternalContext {
  vars: Map<string, RuntimeValue>;
  fns: Map<string, FunctionValue>;
  allFiles: CalcFile[];
  activeFiles: Set<string>;
  precision: number;
  thousandsSeparator: boolean;
  numberFormat: NumberFormatMode;
  nowMs: number;
  timezone: string;
  callDepth: number;
  dynamicValues: RuntimeValue[];
  prevValue?: RuntimeValue;
}

const MAX_CALL_DEPTH = 32;

const CONSTANTS: Record<string, number> = {
  pi: Math.PI,
  PI: Math.PI,
  π: Math.PI,
  e: Math.E,
  E: Math.E,
  tau: Math.PI * 2,
  phi: (1 + Math.sqrt(5)) / 2,
};

function cleanFloat(n: number): number {
  if (!Number.isFinite(n)) return n;
  if (Math.abs(n) < 1e-12) return 0;
  // Eliminate classic IEEE-754 noise like 0.30000000000000004
  const rounded = Number(n.toPrecision(12));
  return Object.is(rounded, -0) ? 0 : rounded;
}

export function formatNumber(
  n: number,
  precision = 6,
  thousandsSeparator = true,
  numberFormat: NumberFormatMode = 'international'
): string {
  if (Number.isNaN(n)) return 'NaN';
  if (!Number.isFinite(n)) return n > 0 ? '∞' : '-∞';

  const cleaned = cleanFloat(n);
  if (Math.abs(cleaned) >= 1e15 || (cleaned !== 0 && Math.abs(cleaned) < 1e-9)) {
    return cleaned.toExponential(Math.min(precision, 6));
  }

  const fixed = Number(cleaned.toFixed(Math.max(0, Math.min(precision, 10))));
  const str = String(fixed);
  const [intPart, decPart] = str.split('.');

  if (!thousandsSeparator) {
    return decPart ? `${intPart}.${decPart}` : intPart;
  }

  const sign = intPart.startsWith('-') ? '-' : '';
  const digits = sign ? intPart.slice(1) : intPart;
  const formattedInt =
    numberFormat === 'indian'
      ? formatIndianDigits(digits)
      : digits.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return decPart ? `${sign}${formattedInt}.${decPart}` : `${sign}${formattedInt}`;
}

export function formatValue(
  val: RuntimeValue,
  precision = 6,
  thousandsSeparator = true,
  numberFormat: NumberFormatMode = 'international'
): { text: string; copyText: string; kind: LineEvaluation['resultKind'] } {
  switch (val.kind) {
    case 'number': {
      const q = val.qty;
      if (q.wordsFormat) {
        const style: NumberFormatMode =
          q.wordsFormat === 'auto' ? numberFormat : q.wordsFormat;
        const words = numberToEnglishWords(q.value, style);
        const unitSuffix = q.isPercent
          ? ' percent'
          : q.displayUnit
          ? ` ${q.displayUnit}`
          : '';
        const text = `${words}${unitSuffix}`;
        return { text, copyText: text, kind: 'string' };
      }
      if (q.radix && Number.isFinite(q.value)) {
        const intVal = Math.trunc(q.value);
        const prefix = q.radix === 16 ? '0x' : q.radix === 2 ? '0b' : q.radix === 8 ? '0o' : '';
        const sign = intVal < 0 ? '-' : '';
        const body = Math.abs(intVal).toString(q.radix);
        const text = `${sign}${prefix}${body}`;
        return { text, copyText: text, kind: 'number' };
      }
      const numStr = formatNumber(q.value, precision, thousandsSeparator, numberFormat);
      const rawNumStr = formatNumber(q.value, precision, false, numberFormat);
      if (q.isPercent) {
        return { text: `${numStr}%`, copyText: `${rawNumStr}%`, kind: 'percent' };
      }
      if (q.displayUnit) {
        const spacer = q.displayUnit === '°' ? '' : ' ';
        return {
          text: `${numStr}${spacer}${q.displayUnit}`,
          copyText: `${rawNumStr}${spacer}${q.displayUnit}`,
          kind: 'unit',
        };
      }
      return { text: numStr, copyText: rawNumStr, kind: 'number' };
    }
    case 'datetime': {
      const text = formatDateTime(val);
      return { text, copyText: text, kind: 'date' };
    }
    case 'string':
      return { text: val.value, copyText: val.value, kind: 'string' };
    case 'file':
      return { text: `file("${val.fileName}")`, copyText: val.fileName, kind: 'file' };
    case 'function': {
      const text = `${val.name}(${val.params.join(', ')})`;
      return { text, copyText: text, kind: 'function' };
    }
  }
}

function makeErrorHint(message: string): string | undefined {
  if (/unknown variable|not defined/i.test(message)) {
    return 'Define it above first, e.g. x = 100, or check for a typo.';
  }
  if (/incompatible units|cannot convert/i.test(message)) {
    return 'Ensure both sides share the same dimension (e.g. km + m, kg to g, °C as °F).';
  }
  if (/division by zero/i.test(message)) {
    return 'Check that your denominator does not evaluate to 0.';
  }
  if (/circular/i.test(message)) {
    return 'Two sheets reference each other in a loop. Break the cycle by moving shared values to a third sheet.';
  }
  if (/file ".*" not found/i.test(message)) {
    return 'Match the exact sheet name shown in the Files drawer.';
  }
  if (/expected '\)'/i.test(message)) {
    return 'Add a closing parenthesis ")" to match the opening "(".';
  }
  if (/timezone/i.test(message)) {
    return 'Use a city/country like "Tokyo", "India", "London", "New York", or an IANA zone like "UTC".';
  }
  return undefined;
}

type TokType = 'num' | 'str' | 'id' | 'op' | 'punct' | 'eof';
interface LexTok {
  type: TokType;
  value: string;
  numValue?: number;
  unitSuffix?: string;
}

function lexExpression(input: string): LexTok[] {
  const toks: LexTok[] = [];
  let i = 0;
  const n = input.length;
  const identStart = /[\p{L}_]/u;
  const identPart = /[\p{L}\p{M}\p{N}_]/u;

  while (i < n) {
    const ch = input[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }

    // String
    if (ch === '"' || ch === "'") {
      let j = i + 1;
      let str = '';
      while (j < n) {
        if (input[j] === '\\' && j + 1 < n) {
          str += input[j + 1];
          j += 2;
        } else if (input[j] === ch) {
          j++;
          break;
        } else {
          str += input[j];
          j++;
        }
      }
      toks.push({ type: 'str', value: str });
      i = j;
      continue;
    }

    // Hex / Binary / Octal literal
    if (ch === '0' && i + 1 < n && /[xXbBoO]/.test(input[i + 1])) {
      const prefix = input[i + 1].toLowerCase();
      let j = i + 2;
      while (j < n && /[0-9a-fA-F_]/.test(input[j])) j++;
      const digits = input.slice(i + 2, j).replace(/_/g, '');
      const base = prefix === 'x' ? 16 : prefix === 'b' ? 2 : 8;
      const parsed = parseInt(digits, base);
      if (Number.isNaN(parsed)) {
        throw new Error(`Invalid base-${base} literal "${input.slice(i, j)}".`);
      }
      toks.push({ type: 'num', value: input.slice(i, j), numValue: parsed });
      i = j;
      continue;
    }

    // Decimal / scientific number (supports both international 1,500,000 and Indian 15,00,000 grouping)
    if (/[0-9]/.test(ch) || (ch === '.' && i + 1 < n && /[0-9]/.test(input[i + 1]))) {
      let j = i;
      const indianGroupMatch = /^[0-9]{1,2}(?:,[0-9]{2})+,[0-9]{3}(?![0-9])/.exec(input.slice(i));
      const intlGroupMatch = /^[0-9]{1,3}(?:,[0-9]{3})+(?![0-9])/.exec(input.slice(i));
      const prevTok = toks[toks.length - 1];
      const insideFuncCallFirstArg = prevTok && prevTok.value === '(';

      if (indianGroupMatch && !insideFuncCallFirstArg) {
        j = i + indianGroupMatch[0].length;
      } else if (intlGroupMatch && !insideFuncCallFirstArg) {
        j = i + intlGroupMatch[0].length;
      } else {
        while (j < n) {
          if (/[0-9_]/.test(input[j])) {
            j++;
          } else if (
            input[j] === ',' &&
            !insideFuncCallFirstArg &&
            j + 3 < n &&
            /[0-9]{3}/.test(input.slice(j + 1, j + 4)) &&
            (j + 4 >= n || !/[0-9]/.test(input[j + 4]))
          ) {
            j += 4;
          } else {
            break;
          }
        }
      }
      if (j < n && input[j] === '.' && j + 1 < n && /[0-9]/.test(input[j + 1])) {
        j++;
        while (j < n && /[0-9_]/.test(input[j])) j++;
      }
      if (j < n && (input[j] === 'e' || input[j] === 'E')) {
        const save = j;
        j++;
        if (j < n && (input[j] === '+' || input[j] === '-')) j++;
        if (j < n && /[0-9]/.test(input[j])) {
          while (j < n && /[0-9]/.test(input[j])) j++;
        } else {
          j = save;
        }
      }
      const rawNum = input.slice(i, j).replace(/[,_]/g, '');
      toks.push({ type: 'num', value: rawNum, numValue: Number(rawNum) });
      i = j;

      // Immediately attached °C / °F / °
      if (i < n && input[i] === '°') {
        if (i + 1 < n && /[cCfF]/.test(input[i + 1])) {
          toks.push({ type: 'id', value: '°' + input[i + 1].toUpperCase() });
          i += 2;
        } else {
          toks.push({ type: 'id', value: '°' });
          i += 1;
        }
      }
      continue;
    }

    // Standalone °C / °F / °
    if (ch === '°') {
      if (i + 1 < n && /[cCfF]/.test(input[i + 1])) {
        toks.push({ type: 'id', value: '°' + input[i + 1].toUpperCase() });
        i += 2;
      } else {
        toks.push({ type: 'id', value: '°' });
        i += 1;
      }
      continue;
    }

    // Multi-char operators
    const two = input.slice(i, i + 2);
    if (['+=', '-=', '*=', '/=', '%=', '^=', '++', '--'].includes(two)) {
      toks.push({ type: 'op', value: two });
      i += 2;
      continue;
    }

    if ('+-*/^%='.includes(ch)) {
      toks.push({ type: 'op', value: ch });
      i += 1;
      continue;
    }

    if ('(),.;'.includes(ch)) {
      toks.push({ type: 'punct', value: ch });
      i += 1;
      continue;
    }

    if (identStart.test(ch)) {
      let j = i + 1;
      while (j < n && identPart.test(input[j])) j++;
      if (j < n && input[j] === '²') j++;
      toks.push({ type: 'id', value: input.slice(i, j) });
      i = j;
      continue;
    }

    throw new Error(`Unexpected character "${ch}".`);
  }

  toks.push({ type: 'eof', value: '' });
  return toks;
}

function asNumber(val: RuntimeValue, contextLabel = 'expression'): NumberValue {
  if (val.kind !== 'number') {
    throw new Error(`Expected a number for ${contextLabel}.`);
  }
  return val;
}

function asDateTime(val: RuntimeValue, contextLabel = 'date expression'): DateTimeValue {
  if (val.kind !== 'datetime') {
    throw new Error(`Expected a date/time for ${contextLabel}.`);
  }
  return val;
}

function qtyToCalendarUnit(qty: Quantity): 'ms' | 's' | 'min' | 'h' | 'day' | 'week' | 'month' | 'year' | null {
  const keys = Object.keys(qty.dims);
  if (keys.length === 1 && qty.dims.time === 1) {
    const sym = qty.displayUnit.toLowerCase();
    if (sym === 'month' || sym === 'months' || sym === 'mo') return 'month';
    if (sym === 'year' || sym === 'years' || sym === 'yr') return 'year';
    if (sym === 'week' || sym === 'weeks' || sym === 'wk') return 'week';
    if (sym === 'day' || sym === 'days' || sym === 'd') return 'day';
    if (sym === 'h' || sym === 'hr' || sym === 'hour' || sym === 'hours') return 'h';
    if (sym === 'min' || sym === 'mins' || sym === 'minute' || sym === 'minutes') return 'min';
    if (sym === 's' || sym === 'sec' || sym === 'second' || sym === 'seconds') return 's';
    if (sym === 'ms' || sym === 'millisecond' || sym === 'milliseconds') return 'ms';
    return 's';
  }
  return null;
}

function normalizeDiffUnit(word: string): 's' | 'min' | 'h' | 'day' | 'week' | 'month' | 'year' | null {
  const l = word.toLowerCase();
  if (['s', 'sec', 'secs', 'second', 'seconds'].includes(l)) return 's';
  if (['min', 'mins', 'minute', 'minutes'].includes(l)) return 'min';
  if (['h', 'hr', 'hrs', 'hour', 'hours'].includes(l)) return 'h';
  if (['d', 'day', 'days'].includes(l)) return 'day';
  if (['wk', 'wks', 'week', 'weeks'].includes(l)) return 'week';
  if (['mo', 'mos', 'month', 'months'].includes(l)) return 'month';
  if (['yr', 'yrs', 'year', 'years'].includes(l)) return 'year';
  return null;
}

function applyDurationToDate(dt: DateTimeValue, durQty: Quantity, sign: 1 | -1): DateTimeValue {
  const unit = qtyToCalendarUnit(durQty);
  if (!unit) {
    throw new Error(`Cannot ${sign > 0 ? 'add' : 'subtract'} "${durQty.displayUnit || 'number'}" to a date.`);
  }
  return addCalendarDuration(dt, sign * durQty.value, unit);
}

function computeDynamicAggregate(kind: string, ctx: InternalContext): RuntimeValue {
  const k = kind.toLowerCase();
  const vals = ctx.dynamicValues;

  if (k === 'prev' || k === 'last') {
    if (!ctx.prevValue) {
      throw new Error(`"${kind}" has no preceding value yet.`);
    }
    return ctx.prevValue;
  }

  if (k === 'count') {
    return { kind: 'number', qty: makeScalarQuantity(vals.length) };
  }

  const nums = vals.filter((v): v is NumberValue => v.kind === 'number');
  if (nums.length === 0) {
    return { kind: 'number', qty: makeScalarQuantity(0) };
  }

  let acc = nums[0].qty;
  for (let i = 1; i < nums.length; i++) {
    acc = addQuantities(acc, nums[i].qty, false);
  }

  if (k === 'avg' || k === 'average') {
    return { kind: 'number', qty: divideQuantities(acc, makeScalarQuantity(nums.length)) };
  }

  return { kind: 'number', qty: acc };
}

function callBuiltin(name: string, args: RuntimeValue[], ctx: InternalContext): RuntimeValue | undefined {
  const lower = name.toLowerCase();

  if (lower === 'date') {
    if (args.length !== 3) throw new Error('date() expects 3 arguments: date(year, month, day).');
    const y = asNumber(args[0], 'year').qty.value;
    const m = asNumber(args[1], 'month').qty.value;
    const d = asNumber(args[2], 'day').qty.value;
    return makeDate(y, m, d, ctx.timezone);
  }

  if (lower === 'datetime') {
    if (args.length < 3 || args.length > 6) {
      throw new Error('datetime() expects 3 to 6 arguments: datetime(y, m, d, [h, min, s]).');
    }
    const y = asNumber(args[0]).qty.value;
    const m = asNumber(args[1]).qty.value;
    const d = asNumber(args[2]).qty.value;
    const h = args[3] ? asNumber(args[3]).qty.value : 0;
    const min = args[4] ? asNumber(args[4]).qty.value : 0;
    const s = args[5] ? asNumber(args[5]).qty.value : 0;
    return makeDateTime(y, m, d, h, min, s, ctx.timezone);
  }

  if (lower === 'datetimez') {
    if (args.length !== 7) {
      throw new Error('datetimeZ() expects 7 arguments: datetimeZ(y, m, d, h, min, s, "Timezone").');
    }
    const y = asNumber(args[0]).qty.value;
    const m = asNumber(args[1]).qty.value;
    const d = asNumber(args[2]).qty.value;
    const h = asNumber(args[3]).qty.value;
    const min = asNumber(args[4]).qty.value;
    const s = asNumber(args[5]).qty.value;
    if (args[6].kind !== 'string') throw new Error('Timezone must be a quoted string, e.g. "UTC".');
    const tz = resolveTimezone(args[6].value);
    return makeDateTime(y, m, d, h, min, s, tz);
  }

  if (lower === 'file') {
    if (args.length !== 1 || args[0].kind !== 'string') {
      throw new Error('file() expects a sheet name string, e.g. file("Summary").');
    }
    const requestedName = args[0].value.trim();
    const target = ctx.allFiles.find(
      (f) => f.name.toLowerCase() === requestedName.toLowerCase()
    );
    if (!target) {
      throw new Error(`File "${requestedName}" not found.`);
    }
    return { kind: 'file', fileName: target.name, fileId: target.id };
  }

  // Trig functions: accept radians by default, or explicit degrees (e.g. sin(45°))
  const angleArg = (a: RuntimeValue) => {
    const q = asNumber(a, name).qty;
    if (q.dims.angle === 1) return q.baseValue; // radians
    return q.value;
  };

  switch (lower) {
    case 'sin':
      return { kind: 'number', qty: makeScalarQuantity(Math.sin(angleArg(args[0]))) };
    case 'cos':
      return { kind: 'number', qty: makeScalarQuantity(Math.cos(angleArg(args[0]))) };
    case 'tan':
      return { kind: 'number', qty: makeScalarQuantity(Math.tan(angleArg(args[0]))) };
    case 'asin':
      return { kind: 'number', qty: makeScalarQuantity(Math.asin(asNumber(args[0]).qty.value)) };
    case 'acos':
      return { kind: 'number', qty: makeScalarQuantity(Math.acos(asNumber(args[0]).qty.value)) };
    case 'atan':
      return { kind: 'number', qty: makeScalarQuantity(Math.atan(asNumber(args[0]).qty.value)) };
    case 'atan2':
      return { kind: 'number', qty: makeScalarQuantity(Math.atan2(asNumber(args[0]).qty.value, asNumber(args[1]).qty.value)) };
    case 'sinh':
      return { kind: 'number', qty: makeScalarQuantity(Math.sinh(asNumber(args[0]).qty.value)) };
    case 'cosh':
      return { kind: 'number', qty: makeScalarQuantity(Math.cosh(asNumber(args[0]).qty.value)) };
    case 'tanh':
      return { kind: 'number', qty: makeScalarQuantity(Math.tanh(asNumber(args[0]).qty.value)) };
    case 'deg':
      return { kind: 'number', qty: makeScalarQuantity((asNumber(args[0]).qty.value * 180) / Math.PI) };
    case 'rad':
      return { kind: 'number', qty: makeScalarQuantity((asNumber(args[0]).qty.value * Math.PI) / 180) };
    case 'sqrt': {
      const n = asNumber(args[0], 'sqrt').qty.value;
      if (n < 0) throw new Error('Cannot take square root of a negative number.');
      return { kind: 'number', qty: makeScalarQuantity(Math.sqrt(n)) };
    }
    case 'cbrt':
      return { kind: 'number', qty: makeScalarQuantity(Math.cbrt(asNumber(args[0]).qty.value)) };
    case 'abs': {
      const q = asNumber(args[0]).qty;
      return { kind: 'number', qty: { ...q, value: Math.abs(q.value), baseValue: Math.abs(q.baseValue) } };
    }
    case 'round': {
      const q = asNumber(args[0]).qty;
      const decimals = args[1] ? Math.max(0, Math.trunc(asNumber(args[1]).qty.value)) : 0;
      const factor = 10 ** decimals;
      const val = Math.round(q.value * factor) / factor;
      return { kind: 'number', qty: { ...q, value: val, baseValue: val * q.displayScale } };
    }
    case 'floor': {
      const q = asNumber(args[0]).qty;
      const val = Math.floor(q.value);
      return { kind: 'number', qty: { ...q, value: val, baseValue: val * q.displayScale } };
    }
    case 'ceil': {
      const q = asNumber(args[0]).qty;
      const val = Math.ceil(q.value);
      return { kind: 'number', qty: { ...q, value: val, baseValue: val * q.displayScale } };
    }
    case 'trunc': {
      const q = asNumber(args[0]).qty;
      const val = Math.trunc(q.value);
      return { kind: 'number', qty: { ...q, value: val, baseValue: val * q.displayScale } };
    }
    case 'sign':
      return { kind: 'number', qty: makeScalarQuantity(Math.sign(asNumber(args[0]).qty.value)) };
    case 'log': {
      const v = asNumber(args[0]).qty.value;
      const base = args[1] ? asNumber(args[1]).qty.value : 10;
      if (v <= 0) throw new Error('log() input must be positive.');
      return { kind: 'number', qty: makeScalarQuantity(Math.log(v) / Math.log(base)) };
    }
    case 'log2': {
      const v = asNumber(args[0]).qty.value;
      if (v <= 0) throw new Error('log2() input must be positive.');
      return { kind: 'number', qty: makeScalarQuantity(Math.log2(v)) };
    }
    case 'ln': {
      const v = asNumber(args[0]).qty.value;
      if (v <= 0) throw new Error('ln() input must be positive.');
      return { kind: 'number', qty: makeScalarQuantity(Math.log(v)) };
    }
    case 'exp':
      return { kind: 'number', qty: makeScalarQuantity(Math.exp(asNumber(args[0]).qty.value)) };
    case 'pow':
      return { kind: 'number', qty: makeScalarQuantity(Math.pow(asNumber(args[0]).qty.value, asNumber(args[1]).qty.value)) };
    case 'mod':
      return { kind: 'number', qty: makeScalarQuantity(asNumber(args[0]).qty.value % asNumber(args[1]).qty.value) };
    case 'fact':
    case 'factorial': {
      const v = asNumber(args[0]).qty.value;
      if (v < 0 || !Number.isInteger(v) || v > 170) throw new Error('factorial() expects an integer between 0 and 170.');
      let res = 1;
      for (let i = 2; i <= v; i++) res *= i;
      return { kind: 'number', qty: makeScalarQuantity(res) };
    }
    case 'min': {
      if (args.length === 0) throw new Error('min() expects at least one argument.');
      let best = asNumber(args[0]).qty;
      for (let i = 1; i < args.length; i++) {
        const cand = asNumber(args[i]).qty;
        if (cand.baseValue < best.baseValue) best = cand;
      }
      return { kind: 'number', qty: best };
    }
    case 'max': {
      if (args.length === 0) throw new Error('max() expects at least one argument.');
      let best = asNumber(args[0]).qty;
      for (let i = 1; i < args.length; i++) {
        const cand = asNumber(args[i]).qty;
        if (cand.baseValue > best.baseValue) best = cand;
      }
      return { kind: 'number', qty: best };
    }
    case 'clamp': {
      if (args.length !== 3) throw new Error('clamp() expects 3 arguments: clamp(value, min, max).');
      const v = asNumber(args[0]).qty.value;
      const lo = asNumber(args[1]).qty.value;
      const hi = asNumber(args[2]).qty.value;
      return { kind: 'number', qty: makeScalarQuantity(Math.min(hi, Math.max(lo, v))) };
    }
    case 'sum': {
      if (args.length === 0) return { kind: 'number', qty: makeScalarQuantity(0) };
      let acc = asNumber(args[0]).qty;
      for (let i = 1; i < args.length; i++) acc = addQuantities(acc, asNumber(args[i]).qty, false);
      return { kind: 'number', qty: acc };
    }
    case 'avg':
    case 'mean': {
      if (args.length === 0) throw new Error(`${name}() expects at least one argument.`);
      let acc = asNumber(args[0]).qty;
      for (let i = 1; i < args.length; i++) acc = addQuantities(acc, asNumber(args[i]).qty, false);
      return { kind: 'number', qty: divideQuantities(acc, makeScalarQuantity(args.length)) };
    }
    default:
      return undefined;
  }
}

function resolveCrossFileSheet(fileRef: FileRefValue, ctx: InternalContext): SheetEvaluation {
  const key = (fileRef.fileId || fileRef.fileName).toLowerCase();
  if (ctx.activeFiles.has(key)) {
    throw new Error(`Circular cross-file reference involving "${fileRef.fileName}".`);
  }
  const target = ctx.allFiles.find(
    (f) => (fileRef.fileId && f.id === fileRef.fileId) || f.name.toLowerCase() === fileRef.fileName.toLowerCase()
  );
  if (!target) {
    throw new Error(`File "${fileRef.fileName}" not found.`);
  }
  const nextActive = new Set(ctx.activeFiles);
  nextActive.add(key);
  nextActive.add(target.id.toLowerCase());
  nextActive.add(target.name.toLowerCase());

  return evaluateSheetInternal(
    target.content,
    {
      allFiles: ctx.allFiles,
      precision: ctx.precision,
      thousandsSeparator: ctx.thousandsSeparator,
      numberFormat: ctx.numberFormat,
      nowMs: ctx.nowMs,
      timezone: ctx.timezone,
    },
    nextActive,
    true
  );
}

function invokeUserFunction(fn: FunctionValue, args: RuntimeValue[], ctx: InternalContext): RuntimeValue {
  if (ctx.callDepth >= MAX_CALL_DEPTH) {
    throw new Error(`Maximum recursion depth reached calling "${fn.name}".`);
  }
  const localVars = new Map(fn.closureVars);
  const localFns = new Map(fn.closureFns);
  // Allow self-recursion
  localFns.set(fn.name, fn);
  // Also make newer functions from caller visible only if not shadowed
  for (let i = 0; i < fn.params.length; i++) {
    if (i >= args.length) {
      throw new Error(`Function "${fn.name}" expects ${fn.params.length} argument(s), got ${args.length}.`);
    }
    localVars.set(fn.params[i], args[i]);
  }
  if (args.length > fn.params.length) {
    throw new Error(`Function "${fn.name}" expects ${fn.params.length} argument(s), got ${args.length}.`);
  }

  const localCtx: InternalContext = {
    ...ctx,
    vars: localVars,
    fns: localFns,
    callDepth: ctx.callDepth + 1,
    dynamicValues: [],
  };

  const statements = splitStatements(fn.body);
  let lastResult: RuntimeValue = { kind: 'number', qty: makeScalarQuantity(0) };
  for (const stmt of statements) {
    const trimmed = stmt.trim();
    if (!trimmed) continue;
    const res = evalStatement(trimmed, localCtx);
    lastResult = res.value;
    localCtx.prevValue = lastResult;
    if (res.value.kind === 'number') {
      localCtx.dynamicValues.push(res.value);
    }
  }
  return lastResult;
}

function splitStatements(code: string): string[] {
  const parts: string[] = [];
  let quote: string | null = null;
  let depth = 0;
  let start = 0;
  for (let i = 0; i < code.length; i++) {
    const ch = code[i];
    if (quote) {
      if (ch === '\\') i++;
      else if (ch === quote) quote = null;
      continue;
    }
    if (ch === '"' || ch === "'") quote = ch;
    else if (ch === '(') depth++;
    else if (ch === ')') depth = Math.max(0, depth - 1);
    else if (ch === ';' && depth === 0) {
      parts.push(code.slice(start, i));
      start = i + 1;
    }
  }
  parts.push(code.slice(start));
  return parts;
}

class Parser {
  private toks: LexTok[];
  private pos = 0;
  private ctx: InternalContext;

  constructor(toks: LexTok[], ctx: InternalContext) {
    this.toks = toks;
    this.ctx = ctx;
  }

  private peek(offset = 0): LexTok {
    return this.toks[this.pos + offset] ?? { type: 'eof', value: '' };
  }

  private next(): LexTok {
    const t = this.peek();
    this.pos++;
    return t;
  }

  private matchId(word: string): boolean {
    const t = this.peek();
    if (t.type === 'id' && t.value.toLowerCase() === word.toLowerCase()) {
      this.pos++;
      return true;
    }
    return false;
  }

  private matchOp(op: string): boolean {
    const t = this.peek();
    if (t.type === 'op' && t.value === op) {
      this.pos++;
      return true;
    }
    return false;
  }

  private readUnitSpecText(): string {
    const first = this.next();
    if (first.type !== 'id') {
      throw new Error(`Expected unit name, got "${first.value || 'end of line'}".`);
    }
    let spec = first.value;
    // Allow compound unit like km/h, MB/s, kg/day
    if (this.peek().type === 'op' && this.peek().value === '/' && this.peek(1).type === 'id') {
      const candidate = `${spec}/${this.peek(1).value}`;
      if (parseUnitSpec(candidate)) {
        this.next(); // '/'
        spec = `${spec}/${this.next().value}`;
      }
    }
    return spec;
  }

  parseFull(): RuntimeValue {
    const val = this.parseNatural();
    if (this.peek().type !== 'eof') {
      throw new Error(`Unexpected token "${this.peek().value}".`);
    }
    return val;
  }

  private parseNatural(): RuntimeValue {
    // Handle: `<unit> between <expr> and <expr>` (e.g. days between today and date(2025, 1, 1))
    if (this.peek().type === 'id' && this.peek(1).type === 'id' && this.peek(1).value.toLowerCase() === 'between') {
      const unitWord = this.next().value;
      const diffUnit = normalizeDiffUnit(unitWord);
      if (!diffUnit) {
        throw new Error(`Unknown time unit "${unitWord}" in "between" expression.`);
      }
      this.next(); // 'between'
      const startVal = this.parseAddSub();
      if (!this.matchId('and')) {
        throw new Error('Expected "and" in "between" expression.');
      }
      const endVal = this.parseAddSub();
      const d1 = asDateTime(startVal, 'start date');
      const d2 = asDateTime(endVal, 'end date');
      const diff = diffDateTimes(d1, d2, diffUnit);
      const spec = parseUnitSpec(diffUnit)!;
      return { kind: 'number', qty: makeQuantity(diff, spec) };
    }

    let left = this.parseAddSub();

    // Handle: `<expr> is what % of <expr>`
    if (
      this.peek().type === 'id' &&
      this.peek().value.toLowerCase() === 'is' &&
      this.peek(1).type === 'id' &&
      this.peek(1).value.toLowerCase() === 'what'
    ) {
      this.next(); // is
      this.next(); // what
      if (this.peek().type === 'op' && this.peek().value === '%') {
        this.next();
      } else {
        this.matchId('percent');
      }
      this.matchId('of');
      const whole = this.parseAddSub();
      const a = asNumber(left).qty;
      const b = asNumber(whole).qty;
      if (b.baseValue === 0) throw new Error('Division by zero.');
      return { kind: 'number', qty: makeScalarQuantity((a.baseValue / b.baseValue) * 100, true) };
    }

    // Handle: `<date> through <date> [in <unit>]`
    if (this.matchId('through')) {
      const endVal = this.parseAddSub();
      const d1 = asDateTime(left, 'start date');
      const d2 = asDateTime(endVal, 'end date');
      let targetUnit: 's' | 'min' | 'h' | 'day' | 'week' | 'month' | 'year' = 'day';
      if (this.peek().type === 'id' && (this.peek().value.toLowerCase() === 'in' || this.peek().value.toLowerCase() === 'to' || this.peek().value.toLowerCase() === 'as')) {
        this.next();
        const uWord = this.next().value;
        const parsed = normalizeDiffUnit(uWord);
        if (!parsed) throw new Error(`Unknown duration unit "${uWord}".`);
        targetUnit = parsed;
      }
      const diff = diffDateTimes(d1, d2, targetUnit);
      return { kind: 'number', qty: makeQuantity(diff, parseUnitSpec(targetUnit)!) };
    }

    // Handle: `3 days ago` / `2 weeks from now`
    if (left.kind === 'number' && this.peek().type === 'id') {
      const kw = this.peek().value.toLowerCase();
      if (kw === 'ago') {
        this.next();
        return applyDurationToDate(makeNow(this.ctx.nowMs, this.ctx.timezone), left.qty, -1);
      }
      if (kw === 'from' && this.peek(1).type === 'id' && this.peek(1).value.toLowerCase() === 'now') {
        this.next(); // from
        this.next(); // now
        return applyDurationToDate(makeNow(this.ctx.nowMs, this.ctx.timezone), left.qty, 1);
      }
    }

    // Handle conversions / timezone / formatting chains: `to <unit>`, `as <unit|format|radix>`, `in "Timezone"|unit`
    while (this.peek().type === 'id') {
      const kw = this.peek().value.toLowerCase();
      if (kw === 'to' || kw === 'as' || kw === 'in') {
        this.next();
        const nextTok = this.peek();

        // Timezone conversion: `<datetime> in "Japan"`
        if (kw === 'in' && nextTok.type === 'str') {
          const tzName = this.next().value;
          const dt = asDateTime(left, 'timezone conversion');
          left = { ...dt, timezone: resolveTimezone(tzName) };
          continue;
        }

        // Date format conversion
        if (nextTok.type === 'id') {
          const fmt = nextTok.value.toLowerCase();
          if (left.kind === 'datetime') {
            if (fmt === 'iso8601' || fmt === 'iso') {
              this.next();
              left = { ...left, format: 'iso8601' };
              continue;
            }
            if (fmt === 'timestamp' || fmt === 'epoch') {
              this.next();
              left = { ...left, format: 'timestamp' };
              continue;
            }
            if (fmt === 'date') {
              this.next();
              left = { ...left, format: 'date' };
              continue;
            }
            if (fmt === 'time') {
              this.next();
              left = { ...left, format: 'time' };
              continue;
            }
            if (kw === 'in') {
              const tzName = this.next().value;
              left = { ...left, timezone: resolveTimezone(tzName) };
              continue;
            }
          }

          // Radix conversion: `as hex | bin | oct | dec`
          if (left.kind === 'number') {
            if (fmt === 'hex' || fmt === 'hexadecimal') {
              this.next();
              left = { kind: 'number', qty: { ...left.qty, radix: 16 } };
              continue;
            }
            if (fmt === 'bin' || fmt === 'binary') {
              this.next();
              left = { kind: 'number', qty: { ...left.qty, radix: 2 } };
              continue;
            }
            if (fmt === 'oct' || fmt === 'octal') {
              this.next();
              left = { kind: 'number', qty: { ...left.qty, radix: 8 } };
              continue;
            }
            if (fmt === 'dec' || fmt === 'decimal') {
              this.next();
              left = { kind: 'number', qty: { ...left.qty, radix: undefined } };
              continue;
            }
          }
        }

        // Unit conversion
        const targetSpec = this.readUnitSpecText();
        const num = asNumber(left, 'unit conversion');
        left = { kind: 'number', qty: convertQuantity(num.qty, targetSpec) };
        continue;
      }
      break;
    }

    return left;
  }

  private parseAddSub(): RuntimeValue {
    let left = this.parseMulDiv();

    while (this.peek().type === 'op' && (this.peek().value === '+' || this.peek().value === '-')) {
      const op = this.next().value;
      const isSub = op === '-';

      // Peek for natural percentage adjustment: `50000 + 10%` or `50000 - 10%`
      const savePos = this.pos;
      let right = this.parseMulDiv();

      if (left.kind === 'datetime' && right.kind === 'number') {
        let dt = applyDurationToDate(left, right.qty, isSub ? -1 : 1);
        // Support compound durations like `now - 4 hours 30 mins`
        while (this.peek().type === 'num') {
          const extra = this.parsePrimaryWithUnit();
          if (extra.kind === 'number' && qtyToCalendarUnit(extra.qty)) {
            dt = applyDurationToDate(dt, extra.qty, isSub ? -1 : 1);
          } else {
            break;
          }
        }
        left = dt;
        continue;
      }

      if (left.kind === 'datetime' && right.kind === 'datetime' && isSub) {
        const days = diffDateTimes(right, left, 'day');
        left = { kind: 'number', qty: makeQuantity(days, parseUnitSpec('day')!) };
        continue;
      }

      if (left.kind === 'number' && right.kind === 'number') {
        // Check if RHS was literally written as a percentage (`<expr>%`) rather than multiplied
        if (right.qty.isPercent && !left.qty.isPercent) {
          const factor = isSub ? 1 - right.qty.value / 100 : 1 + right.qty.value / 100;
          left = { kind: 'number', qty: multiplyQuantities(left.qty, makeScalarQuantity(factor)) };
          continue;
        }
        // Special case: `50000 + 10%` when savePos matched `<num>%`
        if (
          this.toks[savePos]?.type === 'num' &&
          this.toks[savePos + 1]?.type === 'op' &&
          this.toks[savePos + 1]?.value === '%' &&
          savePos + 2 === this.pos &&
          !left.qty.isPercent
        ) {
          const pct = this.toks[savePos].numValue!;
          const factor = isSub ? 1 - pct / 100 : 1 + pct / 100;
          left = { kind: 'number', qty: multiplyQuantities(left.qty, makeScalarQuantity(factor)) };
          continue;
        }

        // Handle compound duration addition: `4 hours + 30 mins`
        left = { kind: 'number', qty: addQuantities(left.qty, right.qty, isSub) };
        continue;
      }

      // String concatenation with +
      if (!isSub && (left.kind === 'string' || right.kind === 'string')) {
        const lStr = formatValue(left, this.ctx.precision, this.ctx.thousandsSeparator).text;
        const rStr = formatValue(right, this.ctx.precision, this.ctx.thousandsSeparator).text;
        left = { kind: 'string', value: lStr + rStr };
        continue;
      }

      throw new Error(`Cannot apply "${op}" to these values.`);
    }

    return left;
  }

  private parseMulDiv(): RuntimeValue {
    let left = this.parsePercentPhrase();

    while (true) {
      const t = this.peek();
      if (t.type === 'op' && (t.value === '*' || t.value === '/' || t.value === '%')) {
        const op = this.next().value;
        const right = this.parsePercentPhrase();
        const lNum = asNumber(left, op);
        const rNum = asNumber(right, op);
        if (op === '*') {
          left = { kind: 'number', qty: multiplyQuantities(lNum.qty, rNum.qty) };
        } else if (op === '/') {
          left = { kind: 'number', qty: divideQuantities(lNum.qty, rNum.qty) };
        } else {
          if (rNum.qty.value === 0) throw new Error('Modulo by zero.');
          left = { kind: 'number', qty: makeScalarQuantity(lNum.qty.value % rNum.qty.value) };
        }
      } else {
        break;
      }
    }

    return left;
  }

  private parsePercentPhrase(): RuntimeValue {
    const left = this.parsePower();

    // `20% of 50000` / `15% off 1000`
    if (left.kind === 'number' && this.peek().type === 'id') {
      const kw = this.peek().value.toLowerCase();
      if (kw === 'of' && left.qty.isPercent) {
        this.next();
        const base = asNumber(this.parsePower(), 'percentage "of"').qty;
        return { kind: 'number', qty: multiplyQuantities(base, makeScalarQuantity(left.qty.value / 100)) };
      }
      if (kw === 'off' && left.qty.isPercent) {
        this.next();
        const base = asNumber(this.parsePower(), 'percentage "off"').qty;
        return { kind: 'number', qty: multiplyQuantities(base, makeScalarQuantity(1 - left.qty.value / 100)) };
      }
    }

    return left;
  }

  private parsePower(): RuntimeValue {
    const base = this.parseUnary();
    if (this.matchOp('^')) {
      const exp = this.parsePower(); // right-associative
      const b = asNumber(base, '^').qty;
      const e = asNumber(exp, '^').qty;
      if (!isDimensionless(b.dims) && Number.isInteger(e.value)) {
        const nextDims: Record<string, number> = {};
        for (const [k, v] of Object.entries(b.dims)) {
          if (v) nextDims[k] = v * e.value;
        }
        return {
          kind: 'number',
          qty: {
            value: Math.pow(b.value, e.value),
            baseValue: Math.pow(b.baseValue, e.value),
            dims: nextDims,
            displayUnit: e.value === 1 ? b.displayUnit : `${b.displayUnit}^${e.value}`,
            displayScale: Math.pow(b.displayScale, e.value),
          },
        };
      }
      return { kind: 'number', qty: makeScalarQuantity(Math.pow(b.value, e.value)) };
    }
    return base;
  }

  private parseUnary(): RuntimeValue {
    if (this.matchOp('-')) {
      const v = asNumber(this.parseUnary(), 'unary minus').qty;
      return { kind: 'number', qty: { ...v, value: -v.value, baseValue: -v.baseValue } };
    }
    if (this.matchOp('+')) {
      return this.parseUnary();
    }
    return this.parsePostfixAndMember();
  }

  private parsePostfixAndMember(): RuntimeValue {
    let val = this.parsePrimaryWithUnit();

    while (true) {
      // Member access: `f.total` or `file("Calculations").taxFunc(1000)`
      if (this.peek().type === 'punct' && this.peek().value === '.') {
        this.next(); // '.'
        const memberTok = this.next();
        if (memberTok.type !== 'id') {
          throw new Error('Expected variable or function name after ".".');
        }
        if (val.kind !== 'file') {
          throw new Error(`Cannot read property ".${memberTok.value}" on non-file value.`);
        }
        const sheet = resolveCrossFileSheet(val, this.ctx);

        // Method call on file: `file("X").fn(arg)`
        if (this.peek().type === 'punct' && this.peek().value === '(') {
          this.next(); // '('
          const args: RuntimeValue[] = [];
          if (!(this.peek().type === 'punct' && this.peek().value === ')')) {
            do {
              args.push(this.parseNatural());
            } while (this.peek().type === 'punct' && this.peek().value === ',' && this.next());
          }
          if (!(this.peek().type === 'punct' && this.peek().value === ')')) {
            throw new Error("Expected ')' after function arguments.");
          }
          this.next(); // ')'
          const fn = sheet.functions.get(memberTok.value);
          if (!fn) {
            throw new Error(`Function "${memberTok.value}" not found in file "${val.fileName}".`);
          }
          val = invokeUserFunction(fn, args, this.ctx);
          continue;
        }

        // Variable or dynamic aggregate on file
        const varVal = sheet.variables.get(memberTok.value);
        if (varVal) {
          val = varVal;
        } else if (memberTok.value.toLowerCase() === 'total' && sheet.dynamicTotal) {
          val = sheet.dynamicTotal;
        } else if (
          (memberTok.value.toLowerCase() === 'avg' || memberTok.value.toLowerCase() === 'average') &&
          sheet.dynamicAvg
        ) {
          val = sheet.dynamicAvg;
        } else {
          throw new Error(`Variable "${memberTok.value}" not found in file "${val.fileName}".`);
        }
        continue;
      }

      // Percentage suffix: `20%`
      if (this.peek().type === 'op' && this.peek().value === '%' && val.kind === 'number') {
        // Distinguish postfix % from binary modulo `%` (if next token after % is number/paren/identifier NOT 'of'/'off')
        const afterPct = this.peek(1);
        const isBinaryMod =
          afterPct.type === 'num' ||
          (afterPct.type === 'punct' && afterPct.value === '(') ||
          (afterPct.type === 'id' && !['of', 'off', 'to', 'as', 'in', 'is'].includes(afterPct.value.toLowerCase()));
        if (!isBinaryMod) {
          this.next(); // '%'
          val = { kind: 'number', qty: makeScalarQuantity(val.qty.value, true) };
          continue;
        }
      }

      // Implicit multiplication: `2(3+4)` or `(2)(3)` or `2pi`
      if (
        val.kind === 'number' &&
        ((this.peek().type === 'punct' && this.peek().value === '(') ||
          (this.peek().type === 'id' && CONSTANTS[this.peek().value] !== undefined))
      ) {
        const rhs = asNumber(this.parsePrimaryWithUnit(), 'implicit multiplication').qty;
        val = { kind: 'number', qty: multiplyQuantities(val.qty, rhs) };
        continue;
      }

      break;
    }

    return val;
  }

  private parsePrimaryWithUnit(): RuntimeValue {
    let val = this.parsePrimary();

    // Attach numeral scale and/or unit suffix to a number (e.g. `1.5 crore`, `10km`, `50 MB/s`, `100 °C`, `45°`)
    while (val.kind === 'number' && this.peek().type === 'id') {
      const nextId = this.peek().value;
      const lower = nextId.toLowerCase();

      // Skip natural keywords
      if (['of', 'off', 'to', 'as', 'in', 'from', 'ago', 'and', 'between', 'through', 'is', 'what'].includes(lower)) {
        break;
      }

      // Numeral scales (thousand, million, billion, lakh, crore, etc.)
      if (NUMERAL_SCALES[lower] !== undefined) {
        this.next();
        const factor = NUMERAL_SCALES[lower];
        val = {
          kind: 'number',
          qty: {
            ...val.qty,
            value: val.qty.value * factor,
            baseValue: val.qty.baseValue * factor,
          },
        };
        continue;
      }

      // Check rate unit first: e.g. `50 MB/s`, `10 kg/day`
      if (this.peek(1).type === 'op' && this.peek(1).value === '/' && this.peek(2).type === 'id') {
        const rateCandidate = `${nextId}/${this.peek(2).value}`;
        const rateSpec = parseUnitSpec(rateCandidate);
        if (rateSpec) {
          this.next(); // num unit
          this.next(); // '/'
          this.next(); // den unit
          val = { kind: 'number', qty: makeQuantity(val.qty.value, rateSpec) };
          continue;
        }
      }

      // Single unit: avoid treating a defined user variable as a unit unless it's clearly a multi-char unit or °
      const isUserVar = this.ctx.vars.has(nextId);
      const spec = parseUnitSpec(nextId);
      if (spec && (!isUserVar || nextId.startsWith('°') || nextId === '°')) {
        // Guard single-letter `C`/`F` without `°` and avoid grabbing `e`
        if ((nextId === 'C' || nextId === 'F') && !isUserVar) {
          break;
        }
        // Only swallow unit if current value is dimensionless
        if (isDimensionless(val.qty.dims)) {
          this.next();
          val = { kind: 'number', qty: makeQuantity(val.qty.value, spec) };
          continue;
        }
      }

      break;
    }

    return val;
  }

  private parsePrimary(): RuntimeValue {
    const t = this.peek();

    if (t.type === 'num') {
      this.next();
      return { kind: 'number', qty: makeScalarQuantity(t.numValue ?? Number(t.value)) };
    }

    if (t.type === 'str') {
      this.next();
      return { kind: 'string', value: t.value };
    }

    if (t.type === 'punct' && t.value === '(') {
      this.next();
      const inner = this.parseNatural();
      if (!(this.peek().type === 'punct' && this.peek().value === ')')) {
        throw new Error("Expected ')' to close expression.");
      }
      this.next();
      return inner;
    }

    if (t.type === 'id') {
      const name = this.next().value;
      const lower = name.toLowerCase();

      // Date keywords
      if (lower === 'today') return makeToday(this.ctx.nowMs, this.ctx.timezone);
      if (lower === 'now') return makeNow(this.ctx.nowMs, this.ctx.timezone);
      if (lower === 'tomorrow') return addCalendarDuration(makeToday(this.ctx.nowMs, this.ctx.timezone), 1, 'day');
      if (lower === 'yesterday') return addCalendarDuration(makeToday(this.ctx.nowMs, this.ctx.timezone), -1, 'day');

      // Function call
      if (this.peek().type === 'punct' && this.peek().value === '(') {
        this.next(); // '('
        const args: RuntimeValue[] = [];
        if (!(this.peek().type === 'punct' && this.peek().value === ')')) {
          do {
            args.push(this.parseNatural());
          } while (this.peek().type === 'punct' && this.peek().value === ',' && this.next());
        }
        if (!(this.peek().type === 'punct' && this.peek().value === ')')) {
          throw new Error("Expected ')' after function arguments.");
        }
        this.next(); // ')'

        const userFn = this.ctx.fns.get(name);
        if (userFn) {
          return invokeUserFunction(userFn, args, this.ctx);
        }
        const builtinRes = callBuiltin(name, args, this.ctx);
        if (builtinRes !== undefined) {
          return builtinRes;
        }
        throw new Error(`Unknown function "${name}()".`);
      }

      // User-defined variable (takes priority over dynamic vars if explicitly assigned)
      const userVar = this.ctx.vars.get(name);
      if (userVar !== undefined) {
        return userVar;
      }

      // Dynamic aggregates
      if (DYNAMIC_VARS.has(lower)) {
        return computeDynamicAggregate(lower, this.ctx);
      }

      // Constants
      if (CONSTANTS[name] !== undefined) {
        return { kind: 'number', qty: makeScalarQuantity(CONSTANTS[name]) };
      }

      // Allow bare unit in phrases like `1 hour` handled above, otherwise report clearly
      if (lookupUnit(name) && !this.ctx.vars.has(name)) {
        throw new Error(`Unit "${name}" needs a number before it (e.g. 5 ${name}).`);
      }

      throw new Error(`Unknown variable "${name}".`);
    }

    throw new Error(t.type === 'eof' ? 'Incomplete expression.' : `Unexpected token "${t.value}".`);
  }
}

function evalExpressionString(expr: string, ctx: InternalContext): RuntimeValue {
  const toks = lexExpression(expr);
  const parser = new Parser(toks, ctx);
  return parser.parseFull();
}

function evalStatement(
  stmt: string,
  ctx: InternalContext
): { value: RuntimeValue; assignedName?: string; isDynamicRead?: boolean; isFuncDef?: boolean } {
  const rawTrimmed = stmt.trim();
  const prep = preprocessEnglishSyntax(
    rawTrimmed,
    new Set(ctx.vars.keys()),
    new Set(ctx.fns.keys())
  );
  const trimmed = prep.expr;
  const attachWords = (val: RuntimeValue): RuntimeValue => {
    if (prep.wordsFormat && val.kind === 'number') {
      return { kind: 'number', qty: { ...val.qty, wordsFormat: prep.wordsFormat } };
    }
    return val;
  };

  // Check for increment / decrement: `score++`, `score--`, `++score`, `--score`
  const postInc = /^([\p{L}_][\p{L}\p{M}\p{N}_]*)\s*(\+\+|--)$/u.exec(trimmed);
  if (postInc) {
    const [, name, op] = postInc;
    const current = ctx.vars.get(name);
    if (!current || current.kind !== 'number') {
      throw new Error(`Variable "${name}" must be a numeric variable before using "${op}".`);
    }
    const delta = op === '++' ? 1 : -1;
    const nextVal: NumberValue = { kind: 'number', qty: addQuantities(current.qty, makeScalarQuantity(delta)) };
    ctx.vars.set(name, nextVal);
    return { value: nextVal, assignedName: name };
  }
  const preInc = /^(\+\+|--)\s*([\p{L}_][\p{L}\p{M}\p{N}_]*)$/u.exec(trimmed);
  if (preInc) {
    const [, op, name] = preInc;
    const current = ctx.vars.get(name);
    if (!current || current.kind !== 'number') {
      throw new Error(`Variable "${name}" must be a numeric variable before using "${op}".`);
    }
    const delta = op === '++' ? 1 : -1;
    const nextVal: NumberValue = { kind: 'number', qty: addQuantities(current.qty, makeScalarQuantity(delta)) };
    ctx.vars.set(name, nextVal);
    return { value: nextVal, assignedName: name };
  }

  // Check for user-defined function definition: `name(p1, p2) = body`
  const fnMatch = /^([\p{L}_][\p{L}\p{M}\p{N}_]*)\s*\(([^)]*)\)\s*=\s*([\s\S]+)$/u.exec(trimmed);
  if (fnMatch) {
    const [, fnName, rawParams, body] = fnMatch;
    const params = rawParams
      .split(',')
      .map((p) => p.trim())
      .filter(Boolean);
    // Validate parameter names
    for (const p of params) {
      if (!/^[\p{L}_][\p{L}\p{M}\p{N}_]*$/u.test(p)) {
        throw new Error(`Invalid parameter name "${p}" in function "${fnName}".`);
      }
    }
    const fnVal: FunctionValue = {
      kind: 'function',
      name: fnName,
      params,
      body: body.trim(),
      closureVars: new Map(ctx.vars),
      closureFns: new Map(ctx.fns),
    };
    ctx.fns.set(fnName, fnVal);
    return { value: fnVal, assignedName: fnName, isFuncDef: true };
  }

  // Check for compound assignment: `name += expr`, etc.
  const compoundMatch = /^([\p{L}_][\p{L}\p{M}\p{N}_]*)\s*(\+=|-=|\*=|\/=|%=|\^=)\s*([\s\S]+)$/u.exec(trimmed);
  if (compoundMatch) {
    const [, name, op, rhsExpr] = compoundMatch;
    const current = ctx.vars.get(name);
    if (!current) {
      throw new Error(`Variable "${name}" is not defined before using "${op}".`);
    }
    const rhs = evalExpressionString(rhsExpr, ctx);
    let nextVal: RuntimeValue;
    if (current.kind === 'datetime' && rhs.kind === 'number' && (op === '+=' || op === '-=')) {
      nextVal = applyDurationToDate(current, rhs.qty, op === '+=' ? 1 : -1);
    } else if (current.kind === 'number' && rhs.kind === 'number') {
      switch (op) {
        case '+=':
          nextVal = { kind: 'number', qty: addQuantities(current.qty, rhs.qty, false) };
          break;
        case '-=':
          nextVal = { kind: 'number', qty: addQuantities(current.qty, rhs.qty, true) };
          break;
        case '*=':
          nextVal = { kind: 'number', qty: multiplyQuantities(current.qty, rhs.qty) };
          break;
        case '/=':
          nextVal = { kind: 'number', qty: divideQuantities(current.qty, rhs.qty) };
          break;
        case '%=':
          if (rhs.qty.value === 0) throw new Error('Modulo by zero.');
          nextVal = { kind: 'number', qty: makeScalarQuantity(current.qty.value % rhs.qty.value) };
          break;
        case '^=':
          nextVal = { kind: 'number', qty: makeScalarQuantity(Math.pow(current.qty.value, rhs.qty.value)) };
          break;
        default:
          throw new Error(`Unsupported operator "${op}".`);
      }
    } else {
      throw new Error(`Cannot apply "${op}" to these value types.`);
    }
    ctx.vars.set(name, nextVal);
    return { value: nextVal, assignedName: name };
  }

  // Check for simple assignment: `name = expr`
  const assignMatch = /^([\p{L}_][\p{L}\p{M}\p{N}_]*)\s*=\s*([\s\S]+)$/u.exec(trimmed);
  if (assignMatch && !trimmed.startsWith('=')) {
    const [, name, rhsExpr] = assignMatch;
    const val = attachWords(evalExpressionString(rhsExpr, ctx));
    ctx.vars.set(name, val);
    return { value: val, assignedName: name };
  }

  const isDynamicRead = DYNAMIC_VARS.has(trimmed.toLowerCase()) && !ctx.vars.has(trimmed);
  const val = attachWords(evalExpressionString(trimmed, ctx));
  return { value: val, isDynamicRead };
}

function evaluateSheetInternal(
  content: string,
  options: EvalOptions,
  activeFiles: Set<string>,
  isNested = false
): SheetEvaluation {
  const precision = options.precision ?? 6;
  const thousandsSeparator = options.thousandsSeparator ?? true;
  const numberFormat: NumberFormatMode = options.numberFormat ?? 'international';
  const nowMs = options.nowMs ?? Date.now();
  const timezone = options.timezone ?? getLocalTimezone();

  const ctx: InternalContext = {
    vars: new Map(),
    fns: new Map(),
    allFiles: options.allFiles ?? [],
    activeFiles,
    precision,
    thousandsSeparator,
    numberFormat,
    nowMs,
    timezone,
    callDepth: 0,
    dynamicValues: [],
  };

  const allNumbersForFileTotal: RuntimeValue[] = [];
  let explicitDynamicTotal: RuntimeValue | undefined;
  let explicitDynamicAvg: RuntimeValue | undefined;
  const rawLines = content.replace(/\r\n/g, '\n').split('\n');
  const lines: LineEvaluation[] = [];

  for (let idx = 0; idx < rawLines.length; idx++) {
    const raw = rawLines[idx];
    const { code, comment } = splitComment(raw);
    const trimmed = code.trim();
    const userFnNames = new Set(ctx.fns.keys());

    if (!trimmed) {
      // Blank line resets the current dynamic block (unless it's just a comment line)
      if (!comment.trim()) {
        ctx.dynamicValues = [];
      }
      lines.push({
        lineNumber: idx + 1,
        raw,
        code,
        comment,
        resultText: '',
        copyText: '',
        resultKind: 'empty',
        tokens: tokenizeForHighlight(raw, userFnNames),
      });
      continue;
    }

    try {
      const isFuncDefLine = /^[\p{L}_][\p{L}\p{M}\p{N}_]*\s*\([^)]*\)\s*=/u.test(trimmed);
      const statements = isFuncDefLine ? [trimmed] : splitStatements(trimmed);
      let lastRes: ReturnType<typeof evalStatement> | undefined;
      for (const s of statements) {
        if (!s.trim()) continue;
        lastRes = evalStatement(s, ctx);
        ctx.prevValue = lastRes.value;
      }

      if (!lastRes) {
        lines.push({
          lineNumber: idx + 1,
          raw,
          code,
          comment,
          resultText: '',
          copyText: '',
          resultKind: 'empty',
          tokens: tokenizeForHighlight(raw, new Set(ctx.fns.keys())),
        });
        continue;
      }

      const { value, assignedName, isDynamicRead, isFuncDef } = lastRes;
      if (isDynamicRead) {
        const key = trimmed.toLowerCase();
        if (key === 'total' || key === 'sum') {
          explicitDynamicTotal = value;
        } else if (key === 'avg' || key === 'average') {
          explicitDynamicAvg = value;
        }
      }
      if (!isDynamicRead && !isFuncDef && value.kind === 'number') {
        ctx.dynamicValues.push(value);
        allNumbersForFileTotal.push(value);
      }

      const formatted = formatValue(value, precision, thousandsSeparator, numberFormat);
      lines.push({
        lineNumber: idx + 1,
        raw,
        code,
        comment,
        resultText: isFuncDef ? `fn ${formatted.text}` : formatted.text,
        copyText: formatted.copyText,
        resultKind: formatted.kind,
        value,
        assignedName,
        tokens: tokenizeForHighlight(raw, new Set(ctx.fns.keys())),
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      if (isNested && /circular/i.test(message)) {
        throw err;
      }
      lines.push({
        lineNumber: idx + 1,
        raw,
        code,
        comment,
        resultText: 'Error',
        copyText: '',
        resultKind: 'error',
        error: message,
        errorHint: makeErrorHint(message),
        tokens: tokenizeForHighlight(raw, new Set(ctx.fns.keys())),
      });
    }
  }

  // Compute sheet-level dynamic total/avg for cross-file f.total / f.avg access
  let dynamicTotal: RuntimeValue | undefined = explicitDynamicTotal;
  let dynamicAvg: RuntimeValue | undefined = explicitDynamicAvg;
  if (!dynamicTotal || !dynamicAvg) {
    const nums = allNumbersForFileTotal.filter((v): v is NumberValue => v.kind === 'number');
    if (nums.length > 0) {
      try {
        let acc = nums[0].qty;
        for (let i = 1; i < nums.length; i++) {
          acc = addQuantities(acc, nums[i].qty, false);
        }
        if (!dynamicTotal) dynamicTotal = { kind: 'number', qty: acc };
        if (!dynamicAvg) dynamicAvg = { kind: 'number', qty: divideQuantities(acc, makeScalarQuantity(nums.length)) };
      } catch {
        // Mixed incompatible units across different blocks; skip auto sheet total
      }
    }
  }

  return {
    lines,
    variables: ctx.vars,
    functions: ctx.fns,
    dynamicTotal,
    dynamicAvg,
    definedVariables: Array.from(ctx.vars.keys()),
    definedFunctions: Array.from(ctx.fns.values()).map((f) => ({
      name: f.name,
      params: f.params,
    })),
  };
}

export function evaluateSheet(
  content: string,
  options: EvalOptions = {},
  currentFile?: { id: string; name: string }
): SheetEvaluation {
  const active = new Set<string>();
  if (currentFile) {
    active.add(currentFile.id.toLowerCase());
    active.add(currentFile.name.toLowerCase());
  }
  return evaluateSheetInternal(content, options, active);
}
