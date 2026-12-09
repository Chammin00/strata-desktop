import { Copy, Share2, X } from 'lucide-react';

interface DeskNotepadProps {
  value: string;
  onChange: (next: string) => void;
  onShare?: (text: string) => void;
  onClose: () => void;
}

export function DeskNotepad({ value, onChange, onShare, onClose }: DeskNotepadProps) {
  const handleCopy = () => {
    if (!value.trim()) return;
    try {
      void navigator.clipboard.writeText(value);
    } catch {
      // ignore
    }
  };

  return (
    <aside className="desk-notepad" aria-label="Desk Notepad">
      <div className="notepad-binding">
        <span className="binding-rivet" aria-hidden="true" />
        <label htmlFor="workbench-notepad" className="notepad-title">
          DESK PAD
        </label>
        <div className="notepad-actions">
          <button
            type="button"
            className="notepad-close"
            onClick={handleCopy}
            aria-label="Copy notes"
            title="Copy notes"
          >
            <Copy size={11} strokeWidth={2} />
          </button>
          {onShare && (
            <button
              type="button"
              className="notepad-close"
              onClick={() => onShare(value)}
              aria-label="Share notes"
              title="Share notes"
            >
              <Share2 size={11} strokeWidth={2} />
            </button>
          )}
          <button
            type="button"
            className="notepad-close"
            onClick={onClose}
            aria-label="Hide desk notepad"
            title="Hide desk notepad"
          >
            <X size={12} strokeWidth={2} />
          </button>
        </div>
      </div>
      <div className="notepad-paper">
        <div className="notepad-margin-line" aria-hidden="true" />
        <textarea
          id="workbench-notepad"
          className="notepad-textarea"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="Notes, studio ideas, quick commands..."
        />
      </div>
    </aside>
  );
}
