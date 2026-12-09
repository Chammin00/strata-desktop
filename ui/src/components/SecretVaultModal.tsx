import { useState } from 'react';
import { Lock, ShieldCheck, Unlock, X } from 'lucide-react';

interface SecretVaultModalProps {
  vaultPin: string;
  vaultNotes: string;
  onChangePin: (pin: string) => void;
  onChangeNotes: (notes: string) => void;
  onAction: (action: string) => void;
  onClose: () => void;
}

export function SecretVaultModal({
  vaultPin,
  vaultNotes,
  onChangePin,
  onChangeNotes,
  onAction,
  onClose,
}: SecretVaultModalProps) {
  const [unlocked, setUnlocked] = useState(false);
  const [entry, setEntry] = useState('');
  const [error, setError] = useState(false);
  const [newPinMode, setNewPinMode] = useState(false);

  const pressDigit = (d: string) => {
    setError(false);
    const next = (entry + d).slice(0, 4);
    setEntry(next);
    if (next.length === 4) {
      if (newPinMode) {
        onChangePin(next);
        setNewPinMode(false);
        setEntry('');
      } else if (next === vaultPin) {
        setUnlocked(true);
        setEntry('');
      } else {
        setError(true);
        window.setTimeout(() => setEntry(''), 320);
      }
    }
  };

  return (
    <div className="vault-modal" onClick={(e) => e.stopPropagation()}>
      <div className="vault-head">
        <span className="vault-brand">
          {unlocked ? <Unlock size={14} strokeWidth={2.2} /> : <Lock size={14} strokeWidth={2.2} />}
          <span>HYPEROS HIDDEN VAULT</span>
        </span>
        <button type="button" className="weather-mini-btn" onClick={onClose} aria-label="Close vault">
          <X size={13} strokeWidth={2.2} />
        </button>
      </div>

      {!unlocked || newPinMode ? (
        <div className="vault-keypad-wrap">
          <p className="vault-prompt">
            {newPinMode ? 'Enter new 4-digit Vault PIN' : `Enter 4-digit PIN (default: 1234)`}
          </p>
          <div className={`vault-pin-dots ${error ? 'shake' : ''}`} aria-hidden="true">
            {[0, 1, 2, 3].map((idx) => (
              <span key={idx} className={`vault-dot ${idx < entry.length ? 'filled' : ''}`} />
            ))}
          </div>
          <div className="vault-keypad">
            {['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', '←'].map((k) => (
              <button
                key={k}
                type="button"
                className="vault-key"
                onClick={() => {
                  if (k === 'C') setEntry('');
                  else if (k === '←') setEntry((e) => e.slice(0, -1));
                  else pressDigit(k);
                }}
              >
                {k}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="vault-unlocked-body">
          <div className="vault-quick-row">
            <button type="button" className="metal-btn primary" onClick={() => onAction('samsung-secure-folder')}>
              <ShieldCheck size={12} strokeWidth={2.2} />
              <span>Samsung Knox Vault</span>
            </button>
            <button type="button" className="metal-btn" onClick={() => setNewPinMode(true)}>
              Change PIN
            </button>
            <button type="button" className="metal-btn" onClick={() => setUnlocked(false)}>
              <Lock size={12} strokeWidth={2.2} />
              <span>Lock</span>
            </button>
          </div>
          <label className="vault-notes-label">
            <span>Private Vault Scratchpad</span>
            <textarea
              className="vault-notes-area"
              value={vaultNotes}
              onChange={(e) => onChangeNotes(e.target.value)}
              placeholder="Private notes, recovery codes, or personal reminders..."
              rows={6}
            />
          </label>
        </div>
      )}
    </div>
  );
}
