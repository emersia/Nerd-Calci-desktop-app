export type DimensionName =
  | 'length'
  | 'mass'
  | 'time'
  | 'data'
  | 'volume'
  | 'area'
  | 'energy'
  | 'power'
  | 'pressure'
  | 'angle'
  | 'temperature';

export type DimensionMap = Partial<Record<DimensionName, number>>;

export interface UnitDef {
  symbol: string;
  aliases: string[];
  dimension: DimensionName;
  /** Factor to convert 1 unit into base SI/canonical unit of its dimension */
  toBase: number;
  /** Optional affine temperature conversion */
  affine?: {
    toKelvin: (v: number) => number;
    fromKelvin: (k: number) => number;
  };
}

export interface Quantity {
  /** Numeric value in display unit (when single unit) or canonical SI product */
  value: number;
  /** Map of canonical dimensions to exponents (e.g. { length: 1, time: -1 }) */
  dims: DimensionMap;
  /** Preferred display label (e.g. 'km', '°F', 'MB/s', 'm') */
  displayUnit: string;
  /** Multiplier from canonical base value to display value (only for linear units) */
  displayScale: number;
  /** Canonical base value (for exact arithmetic & unit cancellation) */
  baseValue: number;
  /** If affine temperature, holds kelvin value & unit symbol */
  temperatureUnit?: 'C' | 'F' | 'K';
  /** Formatted suffix hint like '%' */
  isPercent?: boolean;
  /** Optional radix formatting override */
  radix?: 2 | 8 | 10 | 16;
  /** Optional English words output override */
  wordsFormat?: 'auto' | 'international' | 'indian';
}

export interface DateTimeValue {
  kind: 'datetime';
  /** UTC epoch milliseconds */
  epochMs: number;
  /** IANA timezone name for display */
  timezone: string;
  /** True when originally created as a date-only value (today, date(...)) */
  dateOnly: boolean;
  /** Formatting override */
  format?: 'default' | 'iso8601' | 'timestamp' | 'date' | 'time';
}

export interface NumberValue {
  kind: 'number';
  qty: Quantity;
}

export interface StringValue {
  kind: 'string';
  value: string;
}

export interface FileRefValue {
  kind: 'file';
  fileName: string;
  fileId?: string;
}

export interface FunctionValue {
  kind: 'function';
  name: string;
  params: string[];
  body: string;
  closureVars: Map<string, RuntimeValue>;
  closureFns: Map<string, FunctionValue>;
}

export type RuntimeValue = NumberValue | DateTimeValue | StringValue | FileRefValue | FunctionValue;

export type TokenKind =
  | 'comment'
  | 'number'
  | 'string'
  | 'keyword'
  | 'unit'
  | 'operator'
  | 'variable'
  | 'function'
  | 'dynamic'
  | 'punctuation'
  | 'plain';

export interface SyntaxToken {
  kind: TokenKind;
  text: string;
}

export interface LineEvaluation {
  lineNumber: number; // 1-indexed
  raw: string;
  /** Clean expression without comment */
  code: string;
  comment: string;
  resultText: string;
  /** Raw clean value string useful for copy-on-click */
  copyText: string;
  resultKind: 'number' | 'unit' | 'percent' | 'date' | 'string' | 'function' | 'file' | 'empty' | 'error';
  value?: RuntimeValue;
  assignedName?: string;
  error?: string;
  errorHint?: string;
  tokens: SyntaxToken[];
}

export interface SheetEvaluation {
  lines: LineEvaluation[];
  variables: Map<string, RuntimeValue>;
  functions: Map<string, FunctionValue>;
  dynamicTotal?: RuntimeValue;
  dynamicAvg?: RuntimeValue;
  definedVariables: string[];
  definedFunctions: Array<{ name: string; params: string[] }>;
}

export interface CalcFile {
  id: string;
  name: string;
  content: string;
  tags: string[];
  pinned: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface AutocompleteItem {
  label: string;
  insertText: string;
  kind: 'variable' | 'function' | 'dynamic' | 'unit' | 'keyword' | 'file' | 'scale';
  detail: string;
}

export type ThemeMode = 'light' | 'dark' | 'system';

export type NumberFormatMode = 'international' | 'indian';

export interface AppSettings {
  theme: ThemeMode;
  activeFileId: string;
  numberPrecision: number;
  thousandsSeparator: boolean;
  numberFormat: NumberFormatMode;
}
