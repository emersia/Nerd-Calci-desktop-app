import { useMemo, useRef, useState } from 'react';
import {
  Copy,
  Download,
  Pin,
  PinOff,
  Plus,
  Search,
  Tag,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { CalcFile, NumberFormatMode } from '../engine';

interface FileDrawerProps {
  open: boolean;
  files: CalcFile[];
  activeFileId: string;
  precision: number;
  thousandsSeparator: boolean;
  numberFormat: NumberFormatMode;
  onClose: () => void;
  onSelectFile: (id: string) => void;
  onCreateFile: () => void;
  onTogglePin: (id: string) => void;
  onDuplicateFile: (id: string) => void;
  onEditTags: (file: CalcFile) => void;
  onRequestDelete: (file: CalcFile) => void;
  onBackupJson: () => void;
  onRestoreJsonFile: (file: File) => void;
  onChangePrecision: (precision: number) => void;
  onToggleThousands: () => void;
  onChangeNumberFormat: (format: NumberFormatMode) => void;
}

export function FileDrawer({
  open,
  files,
  activeFileId,
  precision,
  thousandsSeparator,
  numberFormat,
  onClose,
  onSelectFile,
  onCreateFile,
  onTogglePin,
  onDuplicateFile,
  onEditTags,
  onRequestDelete,
  onBackupJson,
  onRestoreJsonFile,
  onChangePrecision,
  onToggleThousands,
  onChangeNumberFormat,
}: FileDrawerProps) {
  const [search, setSearch] = useState('');
  const [activeTag, setActiveTag] = useState<string>('__all__');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const allTags = useMemo(() => {
    const set = new Set<string>();
    for (const f of files) {
      for (const t of f.tags) set.add(t);
    }
    return Array.from(set).sort();
  }, [files]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return files
      .filter((f) => {
        if (activeTag === '__pinned__' && !f.pinned) return false;
        if (activeTag !== '__all__' && activeTag !== '__pinned__' && !f.tags.includes(activeTag)) {
          return false;
        }
        if (!q) return true;
        return (
          f.name.toLowerCase().includes(q) ||
          f.tags.some((t) => t.toLowerCase().includes(q)) ||
          f.content.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
        return b.updatedAt - a.updatedAt;
      });
  }, [files, search, activeTag]);

  const pinnedFiles = filtered.filter((f) => f.pinned);
  const regularFiles = filtered.filter((f) => !f.pinned);

  const renderItem = (f: CalcFile) => {
    const isActive = f.id === activeFileId;
    const lineCount = f.content.split('\n').filter((l) => l.trim() && !l.trim().startsWith('#')).length;
    return (
      <div
        key={f.id}
        className={`group rounded-xl p-2.5 nc-transition ${
          isActive
            ? 'bg-[var(--primary-container)] text-[var(--on-primary-container)]'
            : 'hover:bg-[var(--surface-hover)] text-[var(--on-surface)]'
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <button
            type="button"
            onClick={() => onSelectFile(f.id)}
            className="min-w-0 flex-1 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)] rounded-lg"
          >
            <div className="flex items-center gap-1.5">
              {f.pinned && <Pin className="h-3 w-3 shrink-0 opacity-70" />}
              <span className="truncate text-sm font-medium">{f.name}</span>
            </div>
            <div
              className={`mt-0.5 flex items-center gap-1.5 text-xs truncate ${
                isActive ? 'text-[var(--on-primary-container)]/75' : 'text-[var(--on-surface-muted)]'
              }`}
            >
              <span>{lineCount} {lineCount === 1 ? 'expr' : 'exprs'}</span>
              {f.tags.length > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="truncate">{f.tags.join(', ')}</span>
                </>
              )}
            </div>
          </button>

          <div className="flex items-center gap-0.5 sm:hidden sm:group-hover:flex sm:group-focus-within:flex shrink-0">
            <button
              type="button"
              onClick={() => onTogglePin(f.id)}
              aria-label={f.pinned ? `Unpin ${f.name}` : `Pin ${f.name}`}
              title={f.pinned ? 'Unpin' : 'Pin'}
              className="rounded-lg p-1.5 hover:bg-black/10 dark:hover:bg-white/10 nc-transition"
            >
              {f.pinned ? <PinOff className="h-3.5 w-3.5" /> : <Pin className="h-3.5 w-3.5" />}
            </button>
            <button
              type="button"
              onClick={() => onEditTags(f)}
              aria-label={`Edit tags for ${f.name}`}
              title="Tags"
              className="rounded-lg p-1.5 hover:bg-black/10 dark:hover:bg-white/10 nc-transition"
            >
              <Tag className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onDuplicateFile(f.id)}
              aria-label={`Duplicate ${f.name}`}
              title="Duplicate"
              className="rounded-lg p-1.5 hover:bg-black/10 dark:hover:bg-white/10 nc-transition"
            >
              <Copy className="h-3.5 w-3.5" />
            </button>
            {files.length > 1 && (
              <button
                type="button"
                onClick={() => onRequestDelete(f)}
                aria-label={`Delete ${f.name}`}
                title="Delete"
                className="rounded-lg p-1.5 hover:bg-[var(--danger-container)] hover:text-[var(--danger)] nc-transition"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <>
      {open && (
        <div
          className="fixed inset-0 z-30 bg-black/35"
          aria-hidden="true"
          onClick={onClose}
        />
      )}
      <aside
        aria-label="Calculation sheets drawer"
        aria-hidden={!open}
        className={`fixed inset-y-0 left-0 z-40 flex w-[300px] max-w-[88vw] flex-col border-r border-[var(--outline)] bg-[var(--surface-elevated)] shadow-2xl transform nc-transition ${
          open ? 'translate-x-0' : '-translate-x-full pointer-events-none'
        }`}
      >
        {/* Header */}
        <div className="flex h-14 shrink-0 items-center justify-between border-b border-[var(--outline)] px-4">
          <h2 className="text-sm font-semibold text-[var(--on-surface)]">Sheets</h2>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onCreateFile}
              className="inline-flex h-8 items-center gap-1 rounded-lg bg-[var(--primary)] px-2.5 text-xs font-semibold text-[var(--on-primary)] hover:bg-[var(--primary-hover)] whitespace-nowrap shrink-0 nc-transition"
            >
              <Plus className="h-3.5 w-3.5" />
              New sheet
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close sheets drawer"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--on-surface-variant)] hover:bg-[var(--surface-hover)] nc-transition"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Search & Tag Filters */}
        <div className="shrink-0 space-y-2.5 border-b border-[var(--outline)] p-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--on-surface-muted)]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search sheets or tags…"
              aria-label="Search calculation sheets"
              className="w-full rounded-xl border border-[var(--outline)] bg-[var(--surface-container)] py-2 pl-9 pr-3 text-sm text-[var(--on-surface)] placeholder:text-[var(--on-surface-muted)] focus:border-[var(--primary)] focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap gap-1">
            <button
              type="button"
              onClick={() => setActiveTag('__all__')}
              className={`rounded-lg px-2.5 py-1 text-xs font-medium whitespace-nowrap shrink-0 nc-transition ${
                activeTag === '__all__'
                  ? 'bg-[var(--primary-container)] text-[var(--on-primary-container)]'
                  : 'text-[var(--on-surface-variant)] hover:bg-[var(--surface-hover)]'
              }`}
            >
              All
            </button>
            <button
              type="button"
              onClick={() => setActiveTag('__pinned__')}
              className={`rounded-lg px-2.5 py-1 text-xs font-medium whitespace-nowrap shrink-0 nc-transition ${
                activeTag === '__pinned__'
                  ? 'bg-[var(--primary-container)] text-[var(--on-primary-container)]'
                  : 'text-[var(--on-surface-variant)] hover:bg-[var(--surface-hover)]'
              }`}
            >
              Pinned
            </button>
            {allTags.map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => setActiveTag(tag)}
                className={`rounded-lg px-2.5 py-1 text-xs font-medium whitespace-nowrap shrink-0 nc-transition ${
                  activeTag === tag
                    ? 'bg-[var(--primary-container)] text-[var(--on-primary-container)]'
                    : 'text-[var(--on-surface-variant)] hover:bg-[var(--surface-hover)]'
                }`}
              >
                {tag}
              </button>
            ))}
          </div>
        </div>

        {/* File list */}
        <div className="flex-1 overflow-y-auto nc-scroll p-3 space-y-4">
          {filtered.length === 0 ? (
            <div className="py-10 text-center">
              <p className="text-sm text-[var(--on-surface-variant)]">No matching sheets.</p>
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setActiveTag('__all__');
                }}
                className="mt-2 text-xs font-medium text-[var(--primary)] hover:underline"
              >
                Clear filters
              </button>
            </div>
          ) : (
            <>
              {pinnedFiles.length > 0 && (
                <section>
                  <h3 className="mb-1.5 px-2 text-xs font-medium text-[var(--on-surface-muted)]">
                    Pinned
                  </h3>
                  <div className="space-y-1">{pinnedFiles.map(renderItem)}</div>
                </section>
              )}
              {regularFiles.length > 0 && (
                <section>
                  {pinnedFiles.length > 0 && (
                    <h3 className="mb-1.5 px-2 text-xs font-medium text-[var(--on-surface-muted)]">
                      All sheets
                    </h3>
                  )}
                  <div className="space-y-1">{regularFiles.map(renderItem)}</div>
                </section>
              )}
            </>
          )}
        </div>

        {/* Formatting & Backup footer */}
        <div className="shrink-0 space-y-2.5 border-t border-[var(--outline)] bg-[var(--surface-container)] p-3.5">
          <div className="flex items-center justify-between gap-2 text-xs">
            <label htmlFor="number-format-select" className="text-[var(--on-surface-variant)]">
              Number format
            </label>
            <select
              id="number-format-select"
              value={numberFormat}
              onChange={(e) => onChangeNumberFormat(e.target.value as NumberFormatMode)}
              className="rounded-lg border border-[var(--outline)] bg-[var(--surface-elevated)] px-2 py-1 text-xs text-[var(--on-surface)] focus:border-[var(--primary)] focus:outline-none"
            >
              <option value="international">1,000,000 (Intl)</option>
              <option value="indian">10,00,000 (Indian)</option>
            </select>
          </div>
          <div className="flex items-center justify-between gap-2 text-xs">
            <label htmlFor="precision-select" className="text-[var(--on-surface-variant)]">
              Max decimals
            </label>
            <select
              id="precision-select"
              value={precision}
              onChange={(e) => onChangePrecision(Number(e.target.value))}
              className="rounded-lg border border-[var(--outline)] bg-[var(--surface-elevated)] px-2 py-1 text-xs font-mono text-[var(--on-surface)] focus:border-[var(--primary)] focus:outline-none"
            >
              {[2, 4, 6, 8, 10].map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>
          <label className="flex cursor-pointer items-center justify-between gap-2 text-xs text-[var(--on-surface-variant)]">
            <span>Thousands separator</span>
            <input
              type="checkbox"
              checked={thousandsSeparator}
              onChange={onToggleThousands}
              className="h-4 w-4 accent-[var(--primary)]"
            />
          </label>

          <div className="grid grid-cols-2 gap-2 pt-1">
            <button
              type="button"
              onClick={onBackupJson}
              className="inline-flex h-8 items-center justify-center gap-1.5 rounded-lg border border-[var(--outline)] bg-[var(--surface-elevated)] px-2 text-xs font-medium text-[var(--on-surface)] hover:bg-[var(--surface-hover)] whitespace-nowrap nc-transition"
            >
              <Download className="h-3.5 w-3.5" />
              Backup JSON
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex h-8 items-center justify-center gap-1.5 rounded-lg border border-[var(--outline)] bg-[var(--surface-elevated)] px-2 text-xs font-medium text-[var(--on-surface)] hover:bg-[var(--surface-hover)] whitespace-nowrap nc-transition"
            >
              <Upload className="h-3.5 w-3.5" />
              Restore JSON
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) {
                  onRestoreJsonFile(file);
                  e.target.value = '';
                }
              }}
            />
          </div>
        </div>
      </aside>
    </>
  );
}
