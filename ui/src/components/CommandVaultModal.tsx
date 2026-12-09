import { useEffect, useState } from 'react';
import { Copy, Plus, Terminal, Trash2, X } from 'lucide-react';
import { getApiBase } from '../utils/apiBase';
import { playBrassClick } from '../utils/soundFx';

interface VaultItem {
  id: string;
  label: string;
  body: string;
}

interface CommandVaultModalProps {
  onClose: () => void;
  onCopy: (text: string, label: string) => void;
}

const STORAGE_KEY = 'strata.pc.cmdVault.v1';

const DEFAULT_ITEMS: VaultItem[] = [
  { id: 'v1', label: 'SELinux Restorecon', body: 'restorecon -Rv /var/www/html' },
  { id: 'v2', label: 'Firewall Open Port', body: 'firewall-cmd --permanent --add-port=8080/tcp && firewall-cmd --reload' },
  { id: 'v3', label: 'Git Status Short', body: 'git status --short && git log -n 5 --oneline' },
  { id: 'v4', label: 'Update Strata UI', body: '.\\Update-Strata-UI.ps1' },
];

function loadVault(): VaultItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_ITEMS;
    const parsed = JSON.parse(raw) as VaultItem[];
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_ITEMS;
  } catch {
    return DEFAULT_ITEMS;
  }
}

export function CommandVaultModal({ onClose, onCopy }: CommandVaultModalProps) {
  const [items, setItems] = useState<VaultItem[]>(loadVault);
  const [label, setLabel] = useState('');
  const [body, setBody] = useState('');

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    // Best-effort sync into workspace-state.json on Google Drive
    fetch(`${getApiBase()}/api/state`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { state?: Record<string, unknown> | null } | null) => {
        const merged = { ...(data?.state ?? {}), commandVault: items };
        return fetch(`${getApiBase()}/api/state`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(merged),
        });
      })
      .catch(() => {});
  }, [items]);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!body.trim()) return;
    playBrassClick();
    setItems((prev) => [
      { id: `v-${Date.now()}`, label: label.trim() || 'Snippet', body: body.trim() },
      ...prev,
    ]);
    setLabel('');
    setBody('');
  };

  return (
    <div className="pc-modal-backdrop" onClick={onClose}>
      <div
        className="pc-drawer-modal"
        role="dialog"
        aria-label="Command and Clipboard Vault"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="pc-drawer-head">
          <span className="pc-drawer-title">
            <Terminal size={14} /> COMMAND &amp; CLIPBOARD VAULT
          </span>
          <button type="button" className="pc-mini-btn" onClick={onClose} aria-label="Close">
            <X size={12} />
          </button>
        </div>

        <form className="pc-vault-form" onSubmit={handleAdd}>
          <input
            className="pc-input"
            placeholder="Label (e.g. SSH RHEL Lab)"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
          />
          <input
            className="pc-input"
            placeholder="Command, SSH string, or prompt..."
            value={body}
            onChange={(e) => setBody(e.target.value)}
          />
          <button type="submit" className="pc-btn-gold">
            <Plus size={12} /> Save
          </button>
        </form>

        <div className="pc-vault-list">
          {items.map((item) => (
            <div key={item.id} className="pc-vault-row">
              <button
                type="button"
                className="pc-vault-copy-main"
                onClick={() => {
                  playBrassClick();
                  onCopy(item.body, item.label);
                }}
                title="Click to copy"
              >
                <span className="pc-vault-label">{item.label}</span>
                <code className="pc-vault-code">{item.body}</code>
              </button>
              <button
                type="button"
                className="pc-mini-btn"
                onClick={() => {
                  playBrassClick();
                  onCopy(item.body, item.label);
                }}
                aria-label={`Copy ${item.label}`}
              >
                <Copy size={11} />
              </button>
              <button
                type="button"
                className="pc-mini-btn"
                onClick={() => setItems((prev) => prev.filter((x) => x.id !== item.id))}
                aria-label={`Delete ${item.label}`}
              >
                <Trash2 size={11} />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
