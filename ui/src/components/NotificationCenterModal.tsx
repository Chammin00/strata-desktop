import { useState } from 'react';
import { Bell, BellRing, CheckCheck, ExternalLink, Sparkles, Trash2, X } from 'lucide-react';
import type { NotificationSnapshot } from '../types';

interface NotificationCenterModalProps {
  isAndroid: boolean;
  pcUrl: string;
  notifications: NotificationSnapshot;
  onDismiss: (key: string) => void;
  onClearAll: () => void;
  onOpenPackage: (pkg: string) => void;
  onEnableAccess: () => void;
  onClose: () => void;
}

function formatAge(postTime: number): string {
  if (!postTime) return 'Now';
  const mins = Math.max(0, Math.floor((Date.now() - postTime) / 60000));
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

export function NotificationCenterModal({
  isAndroid,
  pcUrl,
  notifications,
  onDismiss,
  onClearAll,
  onOpenPackage,
  onEnableAccess,
  onClose,
}: NotificationCenterModalProps) {
  const { connected, items } = notifications;
  const [digest, setDigest] = useState<string>('');
  const [summarizing, setSummarizing] = useState<boolean>(false);

  const runAiDigest = async () => {
    if (items.length === 0) return;
    setSummarizing(true);
    const summaryText = items
      .slice(0, 15)
      .map((n) => `[${n.appName}] ${n.title}: ${n.text}`)
      .join('\n');
    const base = isAndroid ? pcUrl.replace(/\/+$/, '') : 'http://127.0.0.1:8787';
    try {
      const res = await fetch(`${base}/api/ollama`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: 'llama3.2',
          prompt: `Triage these phone notifications into 3 ultra-short bullets (Urgent, Worth Checking, Noise):\n${summaryText}`,
        }),
      });
      const data = (await res.json()) as { response?: string };
      if (res.ok && data.response) {
        setDigest(data.response.trim());
        setSummarizing(false);
        return;
      }
    } catch {
      // Fallback to instant local triage
    }
    const comms = items.filter((n) => /message|phone|mail|whatsapp|discord|slack/i.test(n.appName));
    const home = items.filter((n) => /nest|blink|home|ring|camera/i.test(n.appName));
    const otherCount = Math.max(0, items.length - comms.length - home.length);
    setDigest(
      `• Priority Comms (${comms.length}): ${comms.slice(0, 2).map((c) => `${c.appName} (${c.title})`).join(', ') || 'None'}\n• Smart Home (${home.length}): ${home[0]?.title ?? 'All clear'}\n• Background / Other: ${otherCount} notifications`
    );
    setSummarizing(false);
  };

  return (
    <div className="notif-modal" onClick={(e) => e.stopPropagation()}>
      <div className="notif-modal-head">
        <div className="notif-title-wrap">
          <BellRing size={15} strokeWidth={2.2} className="notif-head-ico" />
          <span className="notif-head-title">LIVE NOTIFICATIONS</span>
          <span className="notif-pill-count tabular">{items.length}</span>
        </div>
        <div className="notif-head-actions">
          {isAndroid && !connected && (
            <button type="button" className="metal-btn primary" onClick={onEnableAccess}>
              Enable Live Sync
            </button>
          )}
          {items.length > 0 && (
            <>
              <button
                type="button"
                className="metal-btn primary"
                onClick={runAiDigest}
                disabled={summarizing}
              >
                <Sparkles size={11} strokeWidth={2.2} />
                <span>{summarizing ? 'Triaging...' : 'AI Digest'}</span>
              </button>
              <button type="button" className="metal-btn" onClick={onClearAll}>
                <CheckCheck size={12} strokeWidth={2.2} />
                <span>Clear All</span>
              </button>
            </>
          )}
          <button type="button" className="weather-mini-btn" onClick={onClose} aria-label="Close notifications">
            <X size={13} strokeWidth={2.2} />
          </button>
        </div>
      </div>

      {!connected && isAndroid && (
        <div className="notif-banner">
          <Bell size={14} strokeWidth={2} />
          <span>
            Turn on <strong>Cham GUI Live Notifications</strong> in Android Notification Access to stream live alerts, unread badges, and Samsung Now Bar media here.
          </span>
          <button type="button" className="metal-btn primary" onClick={onEnableAccess}>
            Open Settings
          </button>
        </div>
      )}

      {digest && (
        <div className="ai-answer-box">
          <pre className="ai-answer-text">{digest}</pre>
        </div>
      )}

      <div className="notif-list">
        {items.length === 0 ? (
          <div className="notif-empty">
            <Bell size={24} strokeWidth={1.6} />
            <p>All caught up — no active notifications.</p>
          </div>
        ) : (
          items.map((item) => (
            <div key={item.key} className={`notif-card ${item.ongoing ? 'ongoing' : ''}`}>
              <button
                type="button"
                className="notif-card-main"
                onClick={() => onOpenPackage(item.packageName)}
              >
                <div className="notif-card-top">
                  <span className="notif-app-name">{item.appName}</span>
                  <span className="notif-time tabular">{formatAge(item.postTime)}</span>
                </div>
                {item.title && <div className="notif-card-title">{item.title}</div>}
                {item.text && <div className="notif-card-text">{item.text}</div>}
              </button>
              <div className="notif-card-btns">
                <button
                  type="button"
                  className="notif-icon-btn"
                  onClick={() => onOpenPackage(item.packageName)}
                  title="Open app"
                >
                  <ExternalLink size={12} strokeWidth={2.1} />
                </button>
                {!item.ongoing && (
                  <button
                    type="button"
                    className="notif-icon-btn danger"
                    onClick={() => onDismiss(item.key)}
                    title="Dismiss notification"
                  >
                    <Trash2 size={12} strokeWidth={2.1} />
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
