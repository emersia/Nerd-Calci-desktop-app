import {
  BookOpen,
  Menu,
  Monitor,
  Moon,
  Redo2,
  Sun,
  Undo2,
} from 'lucide-react';
import type { ThemeMode } from '../engine';
import { ExportMenu } from './ExportMenu';

interface TopBarProps {
  drawerOpen: boolean;
  onToggleDrawer: () => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  theme: ThemeMode;
  onCycleTheme: () => void;
  refOpen: boolean;
  onToggleRef: () => void;
  onCopyWithResults: () => void;
  onExportPng: () => void;
  onExportPdf: () => void;
  onBackupJson: () => void;
}

export function TopBar({
  drawerOpen,
  onToggleDrawer,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  theme,
  onCycleTheme,
  refOpen,
  onToggleRef,
  onCopyWithResults,
  onExportPng,
  onExportPdf,
  onBackupJson,
}: TopBarProps) {
  const themeLabel =
    theme === 'light' ? 'Light theme' : theme === 'dark' ? 'Dark theme' : 'System theme';
  const ThemeIcon = theme === 'light' ? Sun : theme === 'dark' ? Moon : Monitor;

  return (
    <header className="flex h-14 shrink-0 items-center justify-between gap-4 border-b border-[var(--outline)] bg-[var(--surface-elevated)] px-3 sm:px-5">
      {/* Zone 1: Menu + Wordmark */}
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={onToggleDrawer}
          aria-label={drawerOpen ? 'Close files drawer' : 'Open files drawer'}
          aria-expanded={drawerOpen}
          className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-[var(--on-surface-variant)] hover:bg-[var(--surface-hover)] hover:text-[var(--on-surface)] nc-transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
        >
          <Menu className="h-5 w-5" />
        </button>
        <span className="text-base font-bold tracking-tight text-[var(--on-surface)] whitespace-nowrap shrink-0">
          NerdCalci
        </span>
      </div>

      {/* Zone 2: Quiet utility controls */}
      <nav aria-label="Sheet tools" className="flex items-center gap-1 sm:gap-1.5">
        <button
          type="button"
          onClick={onUndo}
          disabled={!canUndo}
          aria-label="Undo"
          title="Undo (Ctrl+Z)"
          className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-[var(--on-surface-variant)] hover:bg-[var(--surface-hover)] hover:text-[var(--on-surface)] disabled:opacity-35 disabled:pointer-events-none nc-transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
        >
          <Undo2 className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={onRedo}
          disabled={!canRedo}
          aria-label="Redo"
          title="Redo (Ctrl+Shift+Z)"
          className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-[var(--on-surface-variant)] hover:bg-[var(--surface-hover)] hover:text-[var(--on-surface)] disabled:opacity-35 disabled:pointer-events-none nc-transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
        >
          <Redo2 className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={onToggleRef}
          aria-label="Toggle syntax reference guide"
          aria-pressed={refOpen}
          title="Syntax guide"
          className={`inline-flex h-9 items-center gap-1.5 rounded-xl px-2.5 text-sm font-medium whitespace-nowrap shrink-0 nc-transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)] ${
            refOpen
              ? 'bg-[var(--primary-container)] text-[var(--on-primary-container)]'
              : 'text-[var(--on-surface-variant)] hover:bg-[var(--surface-hover)] hover:text-[var(--on-surface)]'
          }`}
        >
          <BookOpen className="h-4 w-4" />
          <span className="hidden md:inline">Guide</span>
        </button>
        <button
          type="button"
          onClick={onCycleTheme}
          aria-label={`Switch theme (current: ${themeLabel})`}
          title={themeLabel}
          className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-[var(--on-surface-variant)] hover:bg-[var(--surface-hover)] hover:text-[var(--on-surface)] nc-transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
        >
          <ThemeIcon className="h-4 w-4" />
        </button>
      </nav>

      {/* Zone 3: Primary action */}
      <ExportMenu
        onCopyWithResults={onCopyWithResults}
        onExportPng={onExportPng}
        onExportPdf={onExportPdf}
        onBackupJson={onBackupJson}
      />
    </header>
  );
}
