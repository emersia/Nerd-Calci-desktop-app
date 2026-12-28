import { useEffect, useRef, useState } from 'react';
import { Copy, Download, FileImage, FileText, ChevronDown } from 'lucide-react';

interface ExportMenuProps {
  onCopyWithResults: () => void;
  onExportPng: () => void;
  onExportPdf: () => void;
  onBackupJson: () => void;
}

export function ExportMenu({
  onCopyWithResults,
  onExportPng,
  onExportPdf,
  onBackupJson,
}: ExportMenuProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const handle = (fn: () => void) => {
    setOpen(false);
    fn();
  };

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="menu"
        className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[var(--primary)] px-3.5 text-sm font-medium text-[var(--on-primary)] hover:bg-[var(--primary-hover)] whitespace-nowrap shrink-0 nc-transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
      >
        <Download className="h-4 w-4" />
        <span className="hidden sm:inline">Export</span>
        <ChevronDown className="h-3.5 w-3.5 opacity-80" />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 mt-2 w-56 rounded-2xl border border-[var(--outline)] bg-[var(--surface-elevated)] p-1.5 shadow-lg z-40"
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => handle(onCopyWithResults)}
            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm text-[var(--on-surface)] hover:bg-[var(--surface-hover)] nc-transition"
          >
            <Copy className="h-4 w-4 text-[var(--on-surface-variant)]" />
            <span>Copy with results</span>
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => handle(onExportPng)}
            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm text-[var(--on-surface)] hover:bg-[var(--surface-hover)] nc-transition"
          >
            <FileImage className="h-4 w-4 text-[var(--on-surface-variant)]" />
            <span>Export as PNG image</span>
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => handle(onExportPdf)}
            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm text-[var(--on-surface)] hover:bg-[var(--surface-hover)] nc-transition"
          >
            <FileText className="h-4 w-4 text-[var(--on-surface-variant)]" />
            <span>Export as PDF</span>
          </button>
          <div className="my-1 border-t border-[var(--outline)]" />
          <button
            type="button"
            role="menuitem"
            onClick={() => handle(onBackupJson)}
            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm text-[var(--on-surface)] hover:bg-[var(--surface-hover)] nc-transition"
          >
            <Download className="h-4 w-4 text-[var(--on-surface-variant)]" />
            <span>Backup all sheets (JSON)</span>
          </button>
        </div>
      )}
    </div>
  );
}
