import { useEffect, useState } from 'react';
import { Plus, X } from 'lucide-react';

interface TagEditorDialogProps {
  open: boolean;
  fileName: string;
  tags: string[];
  allExistingTags: string[];
  onSave: (tags: string[]) => void;
  onClose: () => void;
}

export function TagEditorDialog({
  open,
  fileName,
  tags,
  allExistingTags,
  onSave,
  onClose,
}: TagEditorDialogProps) {
  const [draft, setDraft] = useState<string[]>(tags);
  const [input, setInput] = useState('');

  useEffect(() => {
    if (open) {
      setDraft(tags);
      setInput('');
    }
  }, [open, tags]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const addTag = (raw: string) => {
    const clean = raw.trim().toLowerCase().replace(/\s+/g, '-');
    if (!clean || draft.includes(clean)) return;
    setDraft([...draft, clean]);
    setInput('');
  };

  const removeTag = (tag: string) => {
    setDraft(draft.filter((t) => t !== tag));
  };

  const suggestions = allExistingTags.filter((t) => !draft.includes(t));

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tag-dialog-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-[var(--outline)] bg-[var(--surface-elevated)] p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2
              id="tag-dialog-title"
              className="text-lg font-semibold tracking-tight text-[var(--on-surface)]"
            >
              Manage tags
            </h2>
            <p className="mt-1 text-xs text-[var(--on-surface-variant)] truncate max-w-[300px]">
              {fileName}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close tag editor"
            className="rounded-lg p-1.5 text-[var(--on-surface-variant)] hover:bg-[var(--surface-hover)] nc-transition"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form
          className="mt-4 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            addTag(input);
          }}
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Add a tag (e.g. finance, travel)"
            aria-label="New tag name"
            className="flex-1 rounded-xl border border-[var(--outline)] bg-[var(--surface-container)] px-3 py-2 text-sm text-[var(--on-surface)] placeholder:text-[var(--on-surface-muted)] focus:border-[var(--primary)] focus:outline-none"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--primary-container)] px-3.5 py-2 text-sm font-medium text-[var(--on-primary-container)] hover:opacity-90 whitespace-nowrap shrink-0 nc-transition"
          >
            <Plus className="h-4 w-4" />
            Add
          </button>
        </form>

        <div className="mt-4 min-h-[36px] flex flex-wrap gap-2">
          {draft.length === 0 ? (
            <span className="text-xs text-[var(--on-surface-muted)]">No tags yet.</span>
          ) : (
            draft.map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => removeTag(tag)}
                aria-label={`Remove tag ${tag}`}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--outline)] bg-[var(--surface-container)] px-2.5 py-1 text-xs font-medium text-[var(--on-surface)] hover:border-[var(--danger)] hover:text-[var(--danger)] nc-transition"
              >
                <span>{tag}</span>
                <X className="h-3 w-3" />
              </button>
            ))
          )}
        </div>

        {suggestions.length > 0 && (
          <div className="mt-4 border-t border-[var(--outline)] pt-3">
            <p className="text-xs text-[var(--on-surface-muted)] mb-2">Existing tags</p>
            <div className="flex flex-wrap gap-1.5">
              {suggestions.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => addTag(tag)}
                  className="rounded-lg px-2.5 py-1 text-xs text-[var(--on-surface-variant)] bg-[var(--surface-container)] hover:bg-[var(--surface-container-high)] hover:text-[var(--on-surface)] nc-transition"
                >
                  + {tag}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="mt-6 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl px-4 py-2 text-sm font-medium text-[var(--on-surface-variant)] hover:bg-[var(--surface-hover)] nc-transition"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              onSave(draft);
              onClose();
            }}
            className="rounded-xl bg-[var(--primary)] px-4 py-2 text-sm font-semibold text-[var(--on-primary)] hover:bg-[var(--primary-hover)] nc-transition"
          >
            Save tags
          </button>
        </div>
      </div>
    </div>
  );
}
