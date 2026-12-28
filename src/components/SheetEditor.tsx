import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, Check, Copy, Plus, Tag, X } from 'lucide-react';
import {
  getAutocompleteSuggestions,
  getWordAtCaret,
  type AutocompleteItem,
  type CalcFile,
  type LineEvaluation,
  type SheetEvaluation,
  type TokenKind,
} from '../engine';

interface SheetEditorProps {
  file: CalcFile;
  allFiles: CalcFile[];
  evaluation: SheetEvaluation;
  lastSavedLabel: string;
  onChangeContent: (content: string) => void;
  onRenameFile: (name: string) => void;
  onEditTags: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onCopyText: (text: string, label?: string) => void;
  onInsertStarter: (snippet: string) => void;
}

const TOKEN_CLASS: Record<TokenKind, string> = {
  comment: 'nc-tok-comment',
  number: 'nc-tok-number',
  string: 'nc-tok-string',
  keyword: 'nc-tok-keyword',
  unit: 'nc-tok-unit',
  operator: 'nc-tok-operator',
  variable: 'nc-tok-variable',
  function: 'nc-tok-function',
  dynamic: 'nc-tok-dynamic',
  punctuation: 'nc-tok-punctuation',
  plain: '',
};

const STARTER_SNIPPETS = [
  { label: 'Budget block', code: 'rent = 1200\nfood = 420\nutilities = 140\ntotal\navg' },
  { label: 'Unit conversions', code: '10km + 500m\n5 kg to g\n100 °C as °F\n50 MB/s * 10 s' },
  { label: 'Date & timezone', code: 'today + 3 weeks\ndays between today and date(2027, 1, 1)\nnow in "Tokyo"' },
];

export function SheetEditor({
  file,
  allFiles,
  evaluation,
  lastSavedLabel,
  onChangeContent,
  onRenameFile,
  onEditTags,
  onUndo,
  onRedo,
  onCopyText,
  onInsertStarter,
}: SheetEditorProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [titleDraft, setTitleDraft] = useState(file.name);
  const [activeLine, setActiveLine] = useState(1);
  const [copiedLine, setCopiedLine] = useState<number | null>(null);
  const [openErrorLine, setOpenErrorLine] = useState<number | null>(null);
  const [caretPos, setCaretPos] = useState(0);
  const [acDismissed, setAcDismissed] = useState(false);
  const [acIndex, setAcIndex] = useState(0);

  useEffect(() => {
    setTitleDraft(file.name);
    setOpenErrorLine(null);
    setAcDismissed(true);
  }, [file.id, file.name]);

  const wordCtx = useMemo(
    () => getWordAtCaret(file.content, caretPos),
    [file.content, caretPos]
  );

  const suggestions = useMemo(() => {
    if (acDismissed || wordCtx.word.length < 2) return [];
    // Skip autocomplete inside comment lines
    const beforeCaret = file.content.slice(0, caretPos);
    const currentLineStart = beforeCaret.lastIndexOf('\n') + 1;
    const currentLinePrefix = beforeCaret.slice(currentLineStart);
    if (currentLinePrefix.includes('#')) return [];
    return getAutocompleteSuggestions(wordCtx.word, evaluation, allFiles, file.id);
  }, [acDismissed, wordCtx.word, file.content, caretPos, evaluation, allFiles, file.id]);

  useEffect(() => {
    setAcIndex(0);
  }, [wordCtx.word]);

  const commitTitle = () => {
    const clean = titleDraft.trim();
    if (!clean) {
      setTitleDraft(file.name);
      return;
    }
    if (clean !== file.name) {
      onRenameFile(clean);
    }
  };

  const syncCaretAndLine = (el: HTMLTextAreaElement) => {
    const pos = el.selectionStart ?? 0;
    setCaretPos(pos);
    const lineNum = el.value.slice(0, pos).split('\n').length;
    setActiveLine(lineNum);
  };

  const applyAutocomplete = (item: AutocompleteItem) => {
    const el = textareaRef.current;
    const before = file.content.slice(0, wordCtx.start);
    const after = file.content.slice(caretPos);
    const next = `${before}${item.insertText}${after}`;
    onChangeContent(next);
    setAcDismissed(true);
    const nextCaret = before.length + item.insertText.length;
    requestAnimationFrame(() => {
      if (el) {
        el.focus();
        el.setSelectionRange(nextCaret, nextCaret);
        setCaretPos(nextCaret);
      }
    });
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
      e.preventDefault();
      onUndo();
      return;
    }
    if (
      ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && e.shiftKey) ||
      ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y')
    ) {
      e.preventDefault();
      onRedo();
      return;
    }

    if (suggestions.length > 0) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setAcIndex((prev) => (prev + 1) % suggestions.length);
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setAcIndex((prev) => (prev - 1 + suggestions.length) % suggestions.length);
        return;
      }
      if (e.key === 'Tab' || e.key === 'Enter') {
        e.preventDefault();
        applyAutocomplete(suggestions[acIndex] ?? suggestions[0]);
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        setAcDismissed(true);
        return;
      }
    }

    if (e.key === 'Tab') {
      e.preventDefault();
      const el = e.currentTarget;
      const start = el.selectionStart;
      const end = el.selectionEnd;
      const next = `${file.content.slice(0, start)}  ${file.content.slice(end)}`;
      onChangeContent(next);
      requestAnimationFrame(() => {
        el.setSelectionRange(start + 2, start + 2);
        setCaretPos(start + 2);
      });
    }
  };

  const handleResultClick = (line: LineEvaluation) => {
    if (line.resultKind === 'error') {
      setOpenErrorLine((prev) => (prev === line.lineNumber ? null : line.lineNumber));
      return;
    }
    if (!line.copyText) return;
    onCopyText(line.copyText, `Copied ${line.resultText}`);
    setCopiedLine(line.lineNumber);
    window.setTimeout(() => {
      setCopiedLine((cur) => (cur === line.lineNumber ? null : cur));
    }, 1200);
  };

  const exprCount = evaluation.lines.filter((l) => l.code.trim()).length;
  const errorCount = evaluation.lines.filter((l) => l.resultKind === 'error').length;
  const isBlank = file.content.trim().length === 0;
  const activeErrorObj =
    openErrorLine !== null
      ? evaluation.lines.find((l) => l.lineNumber === openErrorLine && l.resultKind === 'error')
      : undefined;

  // Approximate vertical top of autocomplete popup near active line
  const acTopPx = Math.max(36, activeLine * 28 + 8);
  const minLinesHeight = Math.max(evaluation.lines.length, 16) * 28 + 64;

  return (
    <main className="flex-1 overflow-y-auto nc-scroll bg-[var(--surface)]">
      <div className="mx-auto w-full max-w-[1120px] px-3 py-5 sm:px-6 sm:py-7">
        {/* Sheet Header */}
        <div className="mb-4 px-1">
          <input
            type="text"
            value={titleDraft}
            onChange={(e) => setTitleDraft(e.target.value)}
            onBlur={commitTitle}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.currentTarget.blur();
              } else if (e.key === 'Escape') {
                setTitleDraft(file.name);
                e.currentTarget.blur();
              }
            }}
            aria-label="Sheet title"
            className="w-full bg-transparent text-2xl sm:text-[26px] font-semibold tracking-tight text-[var(--on-surface)] focus:outline-none focus:ring-0 border-b border-transparent focus:border-[var(--primary)] pb-0.5 nc-transition"
          />

          {/* Quiet unboxed metadata strip (zero-pill discipline) */}
          <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[var(--on-surface-muted)]">
            <span>{exprCount} {exprCount === 1 ? 'expression' : 'expressions'}</span>
            <span className="inline-flex items-center gap-2">
              <span aria-hidden="true">·</span>
              <span>{evaluation.definedVariables.length} {evaluation.definedVariables.length === 1 ? 'variable' : 'variables'}</span>
            </span>
            {evaluation.definedFunctions.length > 0 && (
              <span className="inline-flex items-center gap-2">
                <span aria-hidden="true">·</span>
                <span>{evaluation.definedFunctions.length} {evaluation.definedFunctions.length === 1 ? 'function' : 'functions'}</span>
              </span>
            )}
            {errorCount > 0 && (
              <span className="inline-flex items-center gap-2">
                <span aria-hidden="true">·</span>
                <span className="text-[var(--danger)] font-medium">
                  {errorCount} {errorCount === 1 ? 'error' : 'errors'}
                </span>
              </span>
            )}
            <span className="inline-flex items-center gap-2">
              <span aria-hidden="true">·</span>
              <span>{lastSavedLabel}</span>
            </span>
            <span className="inline-flex items-center gap-2">
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={onEditTags}
                className="inline-flex items-center gap-1 text-[var(--on-surface-variant)] hover:text-[var(--primary)] nc-transition"
              >
                <Tag className="h-3 w-3" />
                <span>{file.tags.length > 0 ? file.tags.join(', ') : 'Add tags'}</span>
              </button>
            </span>
          </div>
        </div>

        {/* Focused Sheet Card */}
        <section
          aria-label="Calculation sheet editor"
          className="relative rounded-2xl border border-[var(--outline)] bg-[var(--surface-elevated)] overflow-hidden"
        >
          {/* Sheet column labels */}
          <div className="flex items-center justify-between border-b border-[var(--outline)] bg-[var(--surface-container)] px-4 py-2 text-[11px] font-medium text-[var(--on-surface-muted)]">
            <div className="flex items-center gap-4">
              <span className="w-6 text-right">#</span>
              <span>Expression</span>
            </div>
            <span>Result</span>
          </div>

          {/* Synchronized Editor Grid */}
          <div className="relative flex w-full" style={{ minHeight: `${minLinesHeight}px` }}>
            {/* Active line subtle band */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bg-[var(--primary-container)]/30 nc-transition"
              style={{
                top: `${16 + (activeLine - 1) * 28}px`,
                height: '28px',
              }}
            />

            {/* Line Number Gutter */}
            <div
              aria-hidden="true"
              className="relative z-10 w-8 sm:w-12 shrink-0 select-none border-r border-[var(--outline)] bg-[var(--surface-container)]/40 py-4 pr-1.5 sm:pr-3 text-right nc-editor-metrics text-[var(--on-surface-muted)]"
            >
              {evaluation.lines.map((line) => (
                <div
                  key={line.lineNumber}
                  className={line.lineNumber === activeLine ? 'text-[var(--primary)] font-medium' : ''}
                >
                  {line.lineNumber}
                </div>
              ))}
            </div>

            {/* Syntax Highlighted Input Column */}
            <div className="relative min-w-0 flex-1 py-4 overflow-x-auto nc-scroll">
              {/* Highlighted mirror layer */}
              <div
                aria-hidden="true"
                className="pointer-events-none px-3 sm:px-5 nc-editor-metrics whitespace-pre"
                style={{ minHeight: `${minLinesHeight - 32}px` }}
              >
                {evaluation.lines.map((line) => (
                  <div
                    key={line.lineNumber}
                    className={`h-[28px] ${line.resultKind === 'error' ? 'nc-tok-error-line' : ''}`}
                  >
                    {line.tokens.length === 0 ? (
                      '\u200B'
                    ) : (
                      line.tokens.map((tok, i) => (
                        <span key={i} className={TOKEN_CLASS[tok.kind]}>
                          {tok.text}
                        </span>
                      ))
                    )}
                  </div>
                ))}
              </div>

              {/* Native transparent textarea */}
              <textarea
                ref={textareaRef}
                value={file.content}
                onChange={(e) => {
                  onChangeContent(e.target.value);
                  syncCaretAndLine(e.currentTarget);
                  setAcDismissed(false);
                }}
                onKeyUp={(e) => syncCaretAndLine(e.currentTarget)}
                onClick={(e) => syncCaretAndLine(e.currentTarget)}
                onKeyDown={handleKeyDown}
                spellCheck={false}
                autoCapitalize="off"
                autoCorrect="off"
                autoComplete="off"
                aria-label="Calculation expressions"
                placeholder="Type an expression like 20% of 50000 or 10km + 500m…"
                className="nc-editor-textarea nc-editor-metrics absolute inset-0 h-full w-full px-3 sm:px-5 py-4"
                style={{ minHeight: `${minLinesHeight}px` }}
              />

              {/* Context-aware Autocomplete Popover */}
              {suggestions.length > 0 && (
                <div
                  role="listbox"
                  aria-label="Suggestions"
                  className="absolute left-3 sm:left-5 z-30 w-64 max-w-[90%] rounded-xl border border-[var(--outline-strong)] bg-[var(--surface-elevated)] p-1 shadow-xl"
                  style={{ top: `${acTopPx}px` }}
                >
                  {suggestions.map((item, idx) => (
                    <button
                      key={`${item.kind}-${item.label}`}
                      type="button"
                      role="option"
                      aria-selected={idx === acIndex}
                      onMouseDown={(e) => {
                        e.preventDefault();
                        applyAutocomplete(item);
                      }}
                      className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs nc-transition ${
                        idx === acIndex
                          ? 'bg-[var(--primary-container)] text-[var(--on-primary-container)]'
                          : 'text-[var(--on-surface)] hover:bg-[var(--surface-hover)]'
                      }`}
                    >
                      <span className="font-mono truncate">{item.label}</span>
                      <span className="text-[10px] opacity-70 shrink-0">{item.detail}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Live Result Gutter */}
            <div
              data-testid="result-gutter"
              className="relative z-10 w-[108px] sm:w-[260px] lg:w-[320px] shrink-0 border-l border-[var(--outline)] bg-[var(--surface-container)]/30 py-4 px-1.5 sm:px-4 text-right nc-editor-metrics"
            >
              {evaluation.lines.map((line) => {
                if (line.resultKind === 'empty' || !line.resultText) {
                  return <div key={line.lineNumber} className="h-[28px]" aria-hidden="true" />;
                }

                if (line.resultKind === 'error') {
                  return (
                    <div key={line.lineNumber} className="flex h-[28px] items-center justify-end">
                      <button
                        type="button"
                        onClick={() => handleResultClick(line)}
                        aria-label={`Show error on line ${line.lineNumber}: ${line.error}`}
                        title={line.error}
                        className="inline-flex h-6 items-center gap-1 rounded-md px-1.5 text-xs font-medium text-[var(--danger)] hover:bg-[var(--danger-container)] nc-transition"
                      >
                        <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                        <span>Error</span>
                      </button>
                    </div>
                  );
                }

                const isCopied = copiedLine === line.lineNumber;
                const colorClass =
                  line.resultKind === 'date'
                    ? 'text-[var(--result-date)]'
                    : line.resultKind === 'string'
                    ? 'text-[var(--result-string)]'
                    : line.resultKind === 'function' || line.resultKind === 'file'
                    ? 'text-[var(--on-surface-variant)]'
                    : 'text-[var(--result-accent)]';

                return (
                  <div key={line.lineNumber} className="flex h-[28px] items-center justify-end">
                    <button
                      type="button"
                      onClick={() => handleResultClick(line)}
                      title={`Click to copy ${line.resultText}`}
                      aria-label={`Copy result for line ${line.lineNumber}: ${line.resultText}`}
                      className={`group inline-flex max-w-full items-center gap-1.5 rounded-md px-1.5 text-right font-medium hover:bg-[var(--surface-hover)] nc-transition ${colorClass}`}
                    >
                      {isCopied ? (
                        <Check className="h-3.5 w-3.5 shrink-0 text-[var(--success)]" />
                      ) : (
                        <Copy className="h-3 w-3 shrink-0 opacity-0 group-hover:opacity-60 hidden sm:inline" />
                      )}
                      <span className="truncate">{line.resultText}</span>
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Empty State Helper */}
          {isBlank && (
            <div className="border-t border-[var(--outline)] bg-[var(--surface-container)]/50 px-5 py-4">
              <p className="text-xs text-[var(--on-surface-variant)]">
                Start typing above, or try one of these working examples:
              </p>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {STARTER_SNIPPETS.map((s) => (
                  <button
                    key={s.label}
                    type="button"
                    onClick={() => onInsertStarter(s.code)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--outline)] bg-[var(--surface-elevated)] px-3 py-1.5 text-xs font-medium text-[var(--on-surface)] hover:border-[var(--primary)] hover:text-[var(--primary)] nc-transition"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    {s.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Smart Diagnostic Explanation Panel */}
          {activeErrorObj && (
            <div
              role="alert"
              className="flex items-start justify-between gap-3 border-t border-[var(--danger)]/30 bg-[var(--danger-container)] px-4 py-3 text-sm"
            >
              <div className="flex items-start gap-2.5 min-w-0">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--danger)]" />
                <div className="min-w-0">
                  <div className="font-semibold text-[var(--danger)]">
                    Line {activeErrorObj.lineNumber}: {activeErrorObj.error}
                  </div>
                  {activeErrorObj.errorHint && (
                    <p className="mt-0.5 text-xs text-[var(--on-surface)]/80">
                      {activeErrorObj.errorHint}
                    </p>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOpenErrorLine(null)}
                aria-label="Dismiss error explanation"
                className="rounded-lg p-1 text-[var(--danger)] hover:bg-black/10 nc-transition shrink-0"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}
        </section>

        {/* Quiet keyboard shortcut hint */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-[var(--on-surface-muted)]">
          <span>Click any result to copy · Tab accepts autocomplete</span>
          <span>Saved offline in this browser</span>
        </div>
      </div>
    </main>
  );
}
