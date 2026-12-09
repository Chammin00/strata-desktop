import { useCallback, useEffect, useState } from 'react';
import { Check, ExternalLink, Folder, FolderOpen, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { getApiBase } from '../utils/apiBase';
import { playBrassClick, playPageFlip } from '../utils/soundFx';

interface BillLink {
  id: string;
  name: string;
  url: string;
  folder: string;
  iconUrl: string | null;
  dueDay?: string;
  isCustom?: boolean;
}

interface BillsFolderWidgetProps {
  onOpenUrl: (url: string, label: string) => void;
}

const CUSTOM_BILLS_KEY = 'strata.pc.customBills.v1';
const HIDDEN_BILLS_KEY = 'strata.pc.hiddenBills.v1';

function monthKey(): string {
  const d = new Date();
  return `strata.pc.billsPaid.${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function BillsFolderWidget({ onOpenUrl }: BillsFolderWidgetProps) {
  const [scannedBills, setScannedBills] = useState<BillLink[]>([]);
  const [customBills, setCustomBills] = useState<BillLink[]>(() =>
    loadJson<BillLink[]>(CUSTOM_BILLS_KEY, [])
  );
  const [hiddenUrls, setHiddenUrls] = useState<string[]>(() =>
    loadJson<string[]>(HIDDEN_BILLS_KEY, [])
  );
  const [paidMap, setPaidMap] = useState<Record<string, boolean>>(() =>
    loadJson<Record<string, boolean>>(monthKey(), {})
  );
  const [folderOpen, setFolderOpen] = useState<boolean>(true);
  const [adding, setAdding] = useState<boolean>(false);
  const [draftName, setDraftName] = useState('');
  const [draftUrl, setDraftUrl] = useState('');
  const [draftDue, setDraftDue] = useState('');

  const fetchBills = useCallback(async () => {
    try {
      const res = await fetch(`${getApiBase()}/api/bills`);
      if (!res.ok) return;
      const data = (await res.json()) as { ok?: boolean; bills?: BillLink[] };
      if (data.ok && Array.isArray(data.bills)) {
        setScannedBills(data.bills);
      }
    } catch {
      // helper server offline
    }
  }, []);

  useEffect(() => {
    void fetchBills();
  }, [fetchBills]);

  useEffect(() => {
    localStorage.setItem(CUSTOM_BILLS_KEY, JSON.stringify(customBills));
  }, [customBills]);

  useEffect(() => {
    localStorage.setItem(HIDDEN_BILLS_KEY, JSON.stringify(hiddenUrls));
  }, [hiddenUrls]);

  useEffect(() => {
    localStorage.setItem(monthKey(), JSON.stringify(paidMap));
  }, [paidMap]);

  const hiddenSet = new Set(hiddenUrls.map((u) => u.toLowerCase()));
  const allBills = [
    ...customBills,
    ...scannedBills.filter((b) => !hiddenSet.has(b.url.toLowerCase())),
  ];
  const paidCount = allBills.filter((b) => paidMap[b.url]).length;

  const handleAddBill = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftName.trim() || !draftUrl.trim()) return;
    playBrassClick();
    const normUrl = /^https?:\/\//i.test(draftUrl.trim())
      ? draftUrl.trim()
      : `https://${draftUrl.trim()}`;
    let host = '';
    try {
      host = new URL(normUrl).hostname;
    } catch {
      host = '';
    }
    setCustomBills((prev) => [
      {
        id: `cbill-${Date.now()}`,
        name: draftName.trim(),
        url: normUrl,
        folder: 'Custom',
        dueDay: draftDue.trim() || undefined,
        iconUrl: host
          ? `https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=128`
          : null,
        isCustom: true,
      },
      ...prev,
    ]);
    setDraftName('');
    setDraftUrl('');
    setDraftDue('');
    setAdding(false);
  };

  return (
    <div className={`pc-bills-folder ${folderOpen ? 'open' : 'closed'}`} aria-label="Bills Due Folder">
      {/* Raised Manila Folder Tab */}
      <div className="pc-bills-tab-row">
        <button
          type="button"
          className="pc-bills-tab"
          onClick={() => {
            playPageFlip();
            setFolderOpen((o) => !o);
          }}
        >
          {folderOpen ? <FolderOpen size={13} /> : <Folder size={13} />}
          <span>BILLS DUE</span>
          <span className="pc-bills-count">
            {paidCount}/{allBills.length} PAID
          </span>
        </button>

        {folderOpen && (
          <div className="pc-bills-tab-tools">
            <button
              type="button"
              className="pc-bills-mini-btn"
              onClick={() => {
                playBrassClick();
                setAdding((a) => !a);
              }}
            >
              <Plus size={11} /> Add Bill
            </button>
            <button
              type="button"
              className="pc-bills-mini-btn"
              onClick={() => {
                playBrassClick();
                void fetchBills();
              }}
              title="Rescan browser bookmarks for bills"
              aria-label="Rescan bills"
            >
              <RefreshCw size={11} />
            </button>
          </div>
        )}
      </div>

      {folderOpen && (
        <div className="pc-bills-body">
          {adding && (
            <form className="pc-bills-add-form" onSubmit={handleAddBill}>
              <input
                className="pc-folio-input"
                placeholder="Bill name (e.g. TXU Electric)"
                value={draftName}
                onChange={(e) => setDraftName(e.target.value)}
              />
              <input
                className="pc-folio-input"
                placeholder="https://..."
                value={draftUrl}
                onChange={(e) => setDraftUrl(e.target.value)}
              />
              <input
                className="pc-folio-input"
                placeholder="Due (e.g. 15th)"
                value={draftDue}
                onChange={(e) => setDraftDue(e.target.value)}
              />
              <button type="submit" className="pc-btn-gold">
                Save
              </button>
            </form>
          )}

          {allBills.length === 0 ? (
            <div className="pc-bills-empty">
              No bill links detected yet — click <strong>+ Add Bill</strong> to pin payment portals.
            </div>
          ) : (
            <div className="pc-bills-grid">
              {allBills.map((bill) => {
                const isPaid = Boolean(paidMap[bill.url]);
                return (
                  <div key={bill.id} className={`pc-bill-row ${isPaid ? 'paid' : ''}`}>
                    <button
                      type="button"
                      className={`pc-bill-check ${isPaid ? 'checked' : ''}`}
                      onClick={() => {
                        playBrassClick();
                        setPaidMap((prev) => ({ ...prev, [bill.url]: !prev[bill.url] }));
                      }}
                      title={isPaid ? 'Mark unpaid' : 'Mark paid this month'}
                    >
                      {isPaid && <Check size={10} strokeWidth={3} />}
                    </button>

                    <button
                      type="button"
                      className="pc-bill-main"
                      onClick={() => {
                        playBrassClick();
                        onOpenUrl(bill.url, bill.name);
                      }}
                      title={bill.url}
                    >
                      <span className="pc-bill-icon">
                        {bill.iconUrl ? <img src={bill.iconUrl} alt="" loading="lazy" /> : <ExternalLink size={12} />}
                      </span>
                      <span className="pc-bill-name">{bill.name}</span>
                      {bill.dueDay && <span className="pc-bill-due">{bill.dueDay}</span>}
                    </button>

                    <button
                      type="button"
                      className="pc-folio-act"
                      onClick={() => {
                        playBrassClick();
                        if (bill.isCustom) {
                          setCustomBills((prev) => prev.filter((b) => b.id !== bill.id));
                        } else {
                          setHiddenUrls((prev) => [...prev, bill.url]);
                        }
                      }}
                      title="Remove from Bills Due"
                      aria-label={`Remove ${bill.name}`}
                    >
                      <Trash2 size={11} />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
