/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ConfirmDialog } from './components/ConfirmDialog';
import { FileDrawer } from './components/FileDrawer';
import { ReferenceDrawer } from './components/ReferenceDrawer';
import { SheetEditor } from './components/SheetEditor';
import { TagEditorDialog } from './components/TagEditorDialog';
import { TopBar } from './components/TopBar';
import { evaluateSheet, type AppSettings, type CalcFile, type ThemeMode } from './engine';
import { buildCopyWithResultsText, exportSheetToPdf, exportSheetToPng } from './utils/export';
import {
  createFileId,
  downloadJsonBackup,
  loadFiles,
  loadSettings,
  parseJsonBackup,
  saveFiles,
  saveSettings,
} from './utils/storage';

const MAX_HISTORY = 30;

interface HistoryStack {
  past: string[];
  future: string[];
}

export default function App() {
  const [files, setFiles] = useState<CalcFile[]>(() => loadFiles());
  const [settings, setSettings] = useState<AppSettings>(() => {
    const initialFiles = loadFiles();
    const s = loadSettings(initialFiles[0]?.id ?? '');
    const exists = initialFiles.some((f) => f.id === s.activeFileId);
    return exists ? s : { ...s, activeFileId: initialFiles[0]?.id ?? '' };
  });

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [refOpen, setRefOpen] = useState(false);
  const [tagTarget, setTagTarget] = useState<CalcFile | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<CalcFile | null>(null);
  const [pendingRestore, setPendingRestore] = useState<CalcFile[] | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [lastSavedAt, setLastSavedAt] = useState<number>(Date.now());
  const [systemDark, setSystemDark] = useState<boolean>(() =>
    typeof window !== 'undefined' && window.matchMedia
      ? window.matchMedia('(prefers-color-scheme: dark)').matches
      : false
  );

  // Per-file Undo/Redo stacks (up to 30 snapshots per file)
  const [histories, setHistories] = useState<Record<string, HistoryStack>>({});
  const toastTimerRef = useRef<number | null>(null);
  const lastPushTimeRef = useRef<number>(0);

  const activeFile = useMemo(
    () => files.find((f) => f.id === settings.activeFileId) ?? files[0],
    [files, settings.activeFileId]
  );

  const isDark =
    settings.theme === 'dark' || (settings.theme === 'system' && systemDark);

  // Sync .dark class on <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
  }, [isDark]);

  // Listen to OS theme preference
  useEffect(() => {
    if (!window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  // Persist files & settings automatically
  useEffect(() => {
    const id = window.setTimeout(() => {
      saveFiles(files);
      setLastSavedAt(Date.now());
    }, 180);
    return () => window.clearTimeout(id);
  }, [files]);

  useEffect(() => {
    saveSettings(settings);
  }, [settings]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2200);
  }, []);

  // Global keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        setDrawerOpen((v) => !v);
      } else if ((e.metaKey || e.ctrlKey) && e.key === '/') {
        e.preventDefault();
        setRefOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Evaluate active sheet live
  const evaluation = useMemo(() => {
    if (!activeFile) {
      return evaluateSheet('', {
        allFiles: [],
        precision: settings.numberPrecision,
        thousandsSeparator: settings.thousandsSeparator,
        numberFormat: settings.numberFormat,
      });
    }
    return evaluateSheet(
      activeFile.content,
      {
        allFiles: files,
        precision: settings.numberPrecision,
        thousandsSeparator: settings.thousandsSeparator,
        numberFormat: settings.numberFormat,
      },
      { id: activeFile.id, name: activeFile.name }
    );
  }, [
    activeFile,
    files,
    settings.numberPrecision,
    settings.thousandsSeparator,
    settings.numberFormat,
  ]);

  const activeHistory = activeFile ? histories[activeFile.id] : undefined;
  const canUndo = Boolean(activeHistory && activeHistory.past.length > 0);
  const canRedo = Boolean(activeHistory && activeHistory.future.length > 0);

  const updateFileContent = useCallback(
    (newContent: string, forceSnapshot = false) => {
      if (!activeFile) return;
      const prevContent = activeFile.content;
      if (newContent === prevContent) return;

      const now = Date.now();
      const shouldPush =
        forceSnapshot ||
        now - lastPushTimeRef.current > 700 ||
        Math.abs(newContent.length - prevContent.length) > 1;
      lastPushTimeRef.current = now;

      if (shouldPush) {
        setHistories((prev) => {
          const cur = prev[activeFile.id] ?? { past: [], future: [] };
          const past = [...cur.past, prevContent].slice(-MAX_HISTORY);
          return { ...prev, [activeFile.id]: { past, future: [] } };
        });
      }

      setFiles((prev) =>
        prev.map((f) =>
          f.id === activeFile.id ? { ...f, content: newContent, updatedAt: now } : f
        )
      );
    },
    [activeFile]
  );

  const handleUndo = useCallback(() => {
    if (!activeFile) return;
    const cur = histories[activeFile.id];
    if (!cur || cur.past.length === 0) return;
    const previous = cur.past[cur.past.length - 1];
    const remaining = cur.past.slice(0, -1);

    setHistories((prev) => ({
      ...prev,
      [activeFile.id]: {
        past: remaining,
        future: [activeFile.content, ...cur.future].slice(0, MAX_HISTORY),
      },
    }));
    setFiles((prev) =>
      prev.map((f) =>
        f.id === activeFile.id ? { ...f, content: previous, updatedAt: Date.now() } : f
      )
    );
  }, [activeFile, histories]);

  const handleRedo = useCallback(() => {
    if (!activeFile) return;
    const cur = histories[activeFile.id];
    if (!cur || cur.future.length === 0) return;
    const next = cur.future[0];
    const remaining = cur.future.slice(1);

    setHistories((prev) => ({
      ...prev,
      [activeFile.id]: {
        past: [...cur.past, activeFile.content].slice(-MAX_HISTORY),
        future: remaining,
      },
    }));
    setFiles((prev) =>
      prev.map((f) =>
        f.id === activeFile.id ? { ...f, content: next, updatedAt: Date.now() } : f
      )
    );
  }, [activeFile, histories]);

  const handleCreateFile = () => {
    const existingNames = new Set(files.map((f) => f.name.toLowerCase()));
    let num = files.length + 1;
    let name = `Sheet ${num}`;
    while (existingNames.has(name.toLowerCase())) {
      num++;
      name = `Sheet ${num}`;
    }
    const now = Date.now();
    const created: CalcFile = {
      id: createFileId(),
      name,
      content: '',
      tags: [],
      pinned: false,
      createdAt: now,
      updatedAt: now,
    };
    setFiles((prev) => [created, ...prev]);
    setSettings((prev) => ({ ...prev, activeFileId: created.id }));
    setDrawerOpen(false);
    showToast(`Created "${created.name}"`);
  };

  const handleRenameFile = (name: string) => {
    if (!activeFile) return;
    setFiles((prev) =>
      prev.map((f) => (f.id === activeFile.id ? { ...f, name, updatedAt: Date.now() } : f))
    );
  };

  const handleTogglePin = (id: string) => {
    setFiles((prev) =>
      prev.map((f) => (f.id === id ? { ...f, pinned: !f.pinned } : f))
    );
  };

  const handleDuplicateFile = (id: string) => {
    const source = files.find((f) => f.id === id);
    if (!source) return;
    const now = Date.now();
    const copy: CalcFile = {
      ...source,
      id: createFileId(),
      name: `${source.name} (Copy)`,
      pinned: false,
      createdAt: now,
      updatedAt: now,
    };
    setFiles((prev) => [copy, ...prev]);
    setSettings((prev) => ({ ...prev, activeFileId: copy.id }));
    setDrawerOpen(false);
    showToast(`Duplicated "${source.name}"`);
  };

  const handleSaveTags = (fileId: string, tags: string[]) => {
    setFiles((prev) =>
      prev.map((f) => (f.id === fileId ? { ...f, tags, updatedAt: Date.now() } : f))
    );
  };

  const handleConfirmDelete = () => {
    if (!deleteTarget || files.length <= 1) {
      setDeleteTarget(null);
      return;
    }
    const nextFiles = files.filter((f) => f.id !== deleteTarget.id);
    setFiles(nextFiles);
    if (settings.activeFileId === deleteTarget.id) {
      setSettings((prev) => ({ ...prev, activeFileId: nextFiles[0].id }));
    }
    setHistories((prev) => {
      const copy = { ...prev };
      delete copy[deleteTarget.id];
      return copy;
    });
    showToast(`Deleted "${deleteTarget.name}"`);
    setDeleteTarget(null);
  };

  const handleCycleTheme = () => {
    const order: ThemeMode[] = ['light', 'dark', 'system'];
    const next = order[(order.indexOf(settings.theme) + 1) % order.length];
    setSettings((prev) => ({ ...prev, theme: next }));
    showToast(`Theme: ${next[0].toUpperCase()}${next.slice(1)}`);
  };

  const handleCopyText = async (text: string, label = 'Copied') => {
    try {
      await navigator.clipboard.writeText(text);
      showToast(label);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      showToast(label);
    }
  };

  const handleCopyWithResults = () => {
    const text = buildCopyWithResultsText(evaluation);
    handleCopyText(text, 'Copied sheet with results');
  };

  const handleExportPng = async () => {
    if (!activeFile) return;
    await exportSheetToPng(activeFile, evaluation, isDark);
    showToast('Exported PNG image');
  };

  const handleExportPdf = () => {
    if (!activeFile) return;
    exportSheetToPdf(activeFile, evaluation);
    showToast('Exported PDF document');
  };

  const handleBackupJson = () => {
    downloadJsonBackup(files);
    showToast('Downloaded JSON backup');
  };

  const handleRestoreJsonFile = async (file: File) => {
    try {
      const text = await file.text();
      const imported = parseJsonBackup(text);
      setPendingRestore(imported);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not read backup file.');
    }
  };

  const applyRestoreMerge = () => {
    if (!pendingRestore) return;
    const byId = new Map(files.map((f) => [f.id, f]));
    for (const incoming of pendingRestore) {
      byId.set(incoming.id, incoming);
    }
    const merged = Array.from(byId.values());
    setFiles(merged);
    setPendingRestore(null);
    setDrawerOpen(false);
    showToast(`Merged ${pendingRestore.length} sheet(s)`);
  };

  const applyRestoreReplace = () => {
    if (!pendingRestore) return;
    setFiles(pendingRestore);
    setSettings((prev) => ({ ...prev, activeFileId: pendingRestore[0].id }));
    setHistories({});
    setPendingRestore(null);
    setDrawerOpen(false);
    showToast(`Restored ${pendingRestore.length} sheet(s)`);
  };

  const handleInsertSnippet = (snippet: string) => {
    if (!activeFile) return;
    const sep = activeFile.content.trim().length === 0 ? '' : '\n\n';
    updateFileContent(`${activeFile.content.trimEnd()}${sep}${snippet}`, true);
    showToast('Inserted example');
  };

  const allExistingTags = useMemo(() => {
    const set = new Set<string>();
    for (const f of files) {
      for (const t of f.tags) set.add(t);
    }
    return Array.from(set).sort();
  }, [files]);

  const lastSavedLabel = useMemo(() => {
    const d = new Date(lastSavedAt);
    return `Saved ${d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
  }, [lastSavedAt]);

  if (!activeFile) return null;

  return (
    <div className="flex h-full w-full flex-col bg-[var(--surface)] text-[var(--on-surface)] overflow-hidden">
      <TopBar
        drawerOpen={drawerOpen}
        onToggleDrawer={() => setDrawerOpen((v) => !v)}
        canUndo={canUndo}
        canRedo={canRedo}
        onUndo={handleUndo}
        onRedo={handleRedo}
        theme={settings.theme}
        onCycleTheme={handleCycleTheme}
        refOpen={refOpen}
        onToggleRef={() => setRefOpen((v) => !v)}
        onCopyWithResults={handleCopyWithResults}
        onExportPng={handleExportPng}
        onExportPdf={handleExportPdf}
        onBackupJson={handleBackupJson}
      />

      <SheetEditor
        file={activeFile}
        allFiles={files}
        evaluation={evaluation}
        lastSavedLabel={lastSavedLabel}
        onChangeContent={(val) => updateFileContent(val, false)}
        onRenameFile={handleRenameFile}
        onEditTags={() => setTagTarget(activeFile)}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onCopyText={handleCopyText}
        onInsertStarter={(code) => updateFileContent(code, true)}
      />

      <FileDrawer
        open={drawerOpen}
        files={files}
        activeFileId={activeFile.id}
        precision={settings.numberPrecision}
        thousandsSeparator={settings.thousandsSeparator}
        numberFormat={settings.numberFormat}
        onClose={() => setDrawerOpen(false)}
        onSelectFile={(id) => {
          setSettings((prev) => ({ ...prev, activeFileId: id }));
          setDrawerOpen(false);
        }}
        onCreateFile={handleCreateFile}
        onTogglePin={handleTogglePin}
        onDuplicateFile={handleDuplicateFile}
        onEditTags={(f) => setTagTarget(f)}
        onRequestDelete={(f) => setDeleteTarget(f)}
        onBackupJson={handleBackupJson}
        onRestoreJsonFile={handleRestoreJsonFile}
        onChangePrecision={(p) => setSettings((prev) => ({ ...prev, numberPrecision: p }))}
        onToggleThousands={() =>
          setSettings((prev) => ({ ...prev, thousandsSeparator: !prev.thousandsSeparator }))
        }
        onChangeNumberFormat={(fmt) =>
          setSettings((prev) => ({ ...prev, numberFormat: fmt }))
        }
      />

      <ReferenceDrawer
        open={refOpen}
        onClose={() => setRefOpen(false)}
        onInsertExample={handleInsertSnippet}
      />

      <TagEditorDialog
        open={tagTarget !== null}
        fileName={tagTarget?.name ?? ''}
        tags={tagTarget?.tags ?? []}
        allExistingTags={allExistingTags}
        onSave={(tags) => {
          if (tagTarget) handleSaveTags(tagTarget.id, tags);
        }}
        onClose={() => setTagTarget(null)}
      />

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Delete sheet?"
        description={`"${deleteTarget?.name ?? ''}" will be permanently removed from this browser. Other sheets referencing it will show a missing-file error.`}
        confirmLabel="Delete"
        destructive
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />

      <ConfirmDialog
        open={pendingRestore !== null}
        title="Restore backup?"
        description={`Found ${pendingRestore?.length ?? 0} calculation sheet(s) in this JSON file. Merge them with your existing sheets, or replace everything currently saved?`}
        confirmLabel="Merge sheets"
        secondaryLabel="Replace all"
        onConfirm={applyRestoreMerge}
        onSecondary={applyRestoreReplace}
        onCancel={() => setPendingRestore(null)}
      />

      {/* Quiet transient toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 left-1/2 z-50 -translate-x-1/2 rounded-xl border border-[var(--outline)] bg-[var(--on-surface)] px-4 py-2 text-xs font-medium text-[var(--surface)] shadow-lg nc-transition"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
