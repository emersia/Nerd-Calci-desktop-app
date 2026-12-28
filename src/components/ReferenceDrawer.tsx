import { useMemo, useState } from 'react';
import { Plus, Search, X } from 'lucide-react';
import { REFERENCE_CATEGORIES, REFERENCE_EXAMPLES } from '../data/referenceGuide';

interface ReferenceDrawerProps {
  open: boolean;
  onClose: () => void;
  onInsertExample: (snippet: string) => void;
}

export function ReferenceDrawer({ open, onClose, onInsertExample }: ReferenceDrawerProps) {
  const [category, setCategory] = useState<string>('All');
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return REFERENCE_EXAMPLES.filter((ex) => {
      if (category !== 'All' && ex.category !== category) return false;
      if (!q) return true;
      return (
        ex.label.toLowerCase().includes(q) ||
        ex.expression.toLowerCase().includes(q) ||
        ex.note.toLowerCase().includes(q) ||
        ex.category.toLowerCase().includes(q)
      );
    });
  }, [category, query]);

  return (
    <>
      {open && (
        <div
          className="fixed inset-0 z-30 bg-black/25 lg:hidden"
          aria-hidden="true"
          onClick={onClose}
        />
      )}
      <aside
        aria-label="Syntax reference guide"
        aria-hidden={!open}
        className={`fixed inset-y-0 right-0 z-40 flex w-[340px] max-w-[92vw] flex-col border-l border-[var(--outline)] bg-[var(--surface-elevated)] shadow-2xl transform nc-transition ${
          open ? 'translate-x-0' : 'translate-x-full pointer-events-none'
        }`}
      >
        <div className="flex h-14 shrink-0 items-center justify-between border-b border-[var(--outline)] px-4">
          <h2 className="text-sm font-semibold text-[var(--on-surface)]">Syntax guide</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close syntax guide"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--on-surface-variant)] hover:bg-[var(--surface-hover)] nc-transition"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="shrink-0 space-y-2.5 border-b border-[var(--outline)] p-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--on-surface-muted)]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search syntax…"
              aria-label="Search syntax examples"
              className="w-full rounded-xl border border-[var(--outline)] bg-[var(--surface-container)] py-2 pl-9 pr-3 text-sm text-[var(--on-surface)] placeholder:text-[var(--on-surface-muted)] focus:border-[var(--primary)] focus:outline-none"
            />
          </div>
          <div className="flex flex-wrap gap-1">
            {REFERENCE_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`rounded-lg px-2 py-1 text-xs font-medium whitespace-nowrap shrink-0 nc-transition ${
                  category === cat
                    ? 'bg-[var(--primary-container)] text-[var(--on-primary-container)]'
                    : 'text-[var(--on-surface-variant)] hover:bg-[var(--surface-hover)]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto nc-scroll p-3 space-y-2.5">
          {filtered.length === 0 ? (
            <p className="py-10 text-center text-sm text-[var(--on-surface-variant)]">
              No examples match “{query}”.
            </p>
          ) : (
            filtered.map((ex) => (
              <div
                key={`${ex.category}-${ex.label}`}
                className="rounded-xl border border-[var(--outline)] bg-[var(--surface-container)] p-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-xs font-semibold text-[var(--on-surface)]">{ex.label}</div>
                    <div className="text-[11px] text-[var(--on-surface-muted)]">{ex.category}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onInsertExample(ex.expression)}
                    aria-label={`Insert ${ex.label} example`}
                    className="inline-flex h-7 items-center gap-1 rounded-lg bg-[var(--surface-elevated)] border border-[var(--outline)] px-2 text-xs font-medium text-[var(--primary)] hover:bg-[var(--primary-container)] hover:border-transparent whitespace-nowrap shrink-0 nc-transition"
                  >
                    <Plus className="h-3 w-3" />
                    Insert
                  </button>
                </div>
                <pre className="mt-2 overflow-x-auto rounded-lg bg-[var(--surface-elevated)] px-2.5 py-2 font-mono text-xs leading-relaxed text-[var(--on-surface)]">
                  {ex.expression}
                </pre>
                <p className="mt-1.5 text-xs text-[var(--on-surface-variant)]">{ex.note}</p>
              </div>
            ))
          )}
        </div>
      </aside>
    </>
  );
}
