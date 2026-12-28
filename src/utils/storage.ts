import { createSeedFiles } from '../data/seedFiles';
import type { AppSettings, CalcFile, NumberFormatMode, ThemeMode } from '../engine';

const FILES_KEY = 'nerdcalci_files_v1';
const SETTINGS_KEY = 'nerdcalci_settings_v1';

export interface BackupPayload {
  version: 1;
  exportedAt: string;
  app: 'NerdCalci Web';
  files: CalcFile[];
}

export function loadFiles(): CalcFile[] {
  try {
    const raw = localStorage.getItem(FILES_KEY);
    if (!raw) {
      const seed = createSeedFiles();
      saveFiles(seed);
      return seed;
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return createSeedFiles();
    }
    return parsed.filter(isValidCalcFile);
  } catch {
    return createSeedFiles();
  }
}

export function saveFiles(files: CalcFile[]): void {
  try {
    localStorage.setItem(FILES_KEY, JSON.stringify(files));
  } catch {
    // Storage quota full or unavailable
  }
}

export function loadSettings(fallbackFileId: string): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) {
      return {
        theme: 'system',
        activeFileId: fallbackFileId,
        numberPrecision: 6,
        thousandsSeparator: true,
        numberFormat: 'international',
      };
    }
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    const theme: ThemeMode =
      parsed.theme === 'light' || parsed.theme === 'dark' || parsed.theme === 'system'
        ? parsed.theme
        : 'system';
    const numberFormat: NumberFormatMode =
      parsed.numberFormat === 'indian' ? 'indian' : 'international';
    return {
      theme,
      activeFileId: typeof parsed.activeFileId === 'string' ? parsed.activeFileId : fallbackFileId,
      numberPrecision:
        typeof parsed.numberPrecision === 'number'
          ? Math.max(0, Math.min(10, parsed.numberPrecision))
          : 6,
      thousandsSeparator:
        typeof parsed.thousandsSeparator === 'boolean' ? parsed.thousandsSeparator : true,
      numberFormat,
    };
  } catch {
    return {
      theme: 'system',
      activeFileId: fallbackFileId,
      numberPrecision: 6,
      thousandsSeparator: true,
      numberFormat: 'international',
    };
  }
}

export function saveSettings(settings: AppSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore
  }
}

export function isValidCalcFile(item: unknown): item is CalcFile {
  if (!item || typeof item !== 'object') return false;
  const f = item as Record<string, unknown>;
  return (
    typeof f.id === 'string' &&
    typeof f.name === 'string' &&
    typeof f.content === 'string' &&
    Array.isArray(f.tags) &&
    typeof f.pinned === 'boolean'
  );
}

export function downloadJsonBackup(files: CalcFile[]): void {
  const payload: BackupPayload = {
    version: 1,
    exportedAt: new Date().toISOString(),
    app: 'NerdCalci Web',
    files,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const stamp = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = `nerdcalci-backup-${stamp}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

export function parseJsonBackup(jsonText: string): CalcFile[] {
  const parsed = JSON.parse(jsonText) as unknown;
  let candidates: unknown[] = [];
  if (Array.isArray(parsed)) {
    candidates = parsed;
  } else if (parsed && typeof parsed === 'object' && Array.isArray((parsed as BackupPayload).files)) {
    candidates = (parsed as BackupPayload).files;
  } else {
    throw new Error('Invalid backup format. Expected a NerdCalci JSON backup file.');
  }

  const valid = candidates.filter(isValidCalcFile).map((f) => ({
    ...f,
    createdAt: typeof f.createdAt === 'number' ? f.createdAt : Date.now(),
    updatedAt: typeof f.updatedAt === 'number' ? f.updatedAt : Date.now(),
    tags: f.tags.filter((t): t is string => typeof t === 'string'),
  }));

  if (valid.length === 0) {
    throw new Error('Backup contains no valid calculation sheets.');
  }
  return valid;
}

export function createFileId(): string {
  return `sheet-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}
