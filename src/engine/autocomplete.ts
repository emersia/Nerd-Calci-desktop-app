import { BUILTIN_FUNCTIONS, DYNAMIC_VARS, KEYWORDS } from './highlighter';
import type { AutocompleteItem, CalcFile, SheetEvaluation } from './types';
import { ALL_UNIT_NAMES, NUMERAL_SCALES } from './units';

export function getAutocompleteSuggestions(
  prefix: string,
  evaluation: SheetEvaluation,
  allFiles: CalcFile[],
  activeFileId?: string
): AutocompleteItem[] {
  const q = prefix.trim().toLowerCase();
  if (!q) return [];

  const items: AutocompleteItem[] = [];
  const seen = new Set<string>();

  const push = (item: AutocompleteItem) => {
    const key = `${item.kind}:${item.label.toLowerCase()}`;
    if (seen.has(key)) return;
    seen.add(key);
    items.push(item);
  };

  // User-defined variables
  for (const v of evaluation.definedVariables) {
    if (v.toLowerCase().startsWith(q) && v.toLowerCase() !== q) {
      push({ label: v, insertText: v, kind: 'variable', detail: 'Variable' });
    }
  }

  // User-defined functions
  for (const fn of evaluation.definedFunctions) {
    if (fn.name.toLowerCase().startsWith(q)) {
      push({
        label: `${fn.name}(${fn.params.join(', ')})`,
        insertText: `${fn.name}(`,
        kind: 'function',
        detail: 'Custom function',
      });
    }
  }

  // Dynamic aggregates
  for (const d of DYNAMIC_VARS) {
    if (d.startsWith(q) && d !== q) {
      push({ label: d, insertText: d, kind: 'dynamic', detail: 'Dynamic variable' });
    }
  }

  // Built-in functions
  for (const fn of BUILTIN_FUNCTIONS) {
    if (fn.toLowerCase().startsWith(q)) {
      push({ label: `${fn}()`, insertText: `${fn}(`, kind: 'function', detail: 'Built-in function' });
    }
  }

  // Other sheet names if typing `file`
  if ('file'.startsWith(q)) {
    for (const f of allFiles) {
      if (f.id === activeFileId) continue;
      push({
        label: `file("${f.name}")`,
        insertText: `file("${f.name}")`,
        kind: 'file',
        detail: 'Cross-file reference',
      });
    }
  }

  // Numeral scales
  for (const scale of Object.keys(NUMERAL_SCALES)) {
    if (scale.startsWith(q) && scale !== q) {
      push({ label: scale, insertText: scale, kind: 'scale', detail: 'Numeral scale' });
    }
  }

  // Keywords
  for (const kw of KEYWORDS) {
    if (kw.startsWith(q) && kw !== q) {
      push({ label: kw, insertText: kw, kind: 'keyword', detail: 'Keyword' });
    }
  }

  // Units (strict prefix match)
  for (const u of ALL_UNIT_NAMES) {
    if (u.toLowerCase().startsWith(q) && u.toLowerCase() !== q) {
      push({ label: u, insertText: u, kind: 'unit', detail: 'Unit' });
    }
  }

  return items.slice(0, 8);
}

/** Extract the word immediately before the caret for autocomplete */
export function getWordAtCaret(text: string, caretIndex: number): { word: string; start: number } {
  let start = caretIndex;
  const identChar = /[\p{L}\p{M}\p{N}_°]/u;
  while (start > 0 && identChar.test(text[start - 1])) {
    start--;
  }
  return {
    word: text.slice(start, caretIndex),
    start,
  };
}
