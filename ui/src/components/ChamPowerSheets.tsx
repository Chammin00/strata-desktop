import { useRef, useState, type ChangeEvent, type CSSProperties } from 'react';
import {
  AlertTriangle,
  Car,
  Check,
  CheckCircle2,
  Clipboard,
  Copy,
  EyeOff,
  Gamepad2,
  HardDrive,
  Headphones,
  HelpCircle,
  Image as ImageIcon,
  Layers,
  Monitor,
  Music,
  Plus,
  Radio,
  RefreshCw,
  Send,
  Share2,
  Shield,
  ShieldCheck,
  Smartphone,
  Trash2,
  Tv,
  Wrench,
  X,
} from 'lucide-react';
import type { DeviceHealthReport } from '../types';

export interface SuperHubItem {
  id: string;
  kind: 'clip' | 'link' | 'note' | 'file';
  title: string;
  content: string;
  addedAt: number;
  selected: boolean;
}

export interface ChamFeatureTip {
  id: string;
  category: 'hubs' | 'multitask' | 'privacy' | 'gestures';
  title: string;
  where: string;
  summary: string;
  actionLabel: string;
  actionId: string;
}

export const CHAM_FEATURE_GUIDE: ChamFeatureTip[] = [
  {
    id: 'device-care',
    category: 'privacy',
    title: 'Device Care Health Check & Auto-Repair',
    where: 'Smart Stack (Device Care tab) or Quick Panel → Health Check',
    summary: 'Scans battery temp, RAM, storage cache, wake-locks, Auto-Dock services, and icon integrity with 1-tap repair.',
    actionLabel: 'Open Health Check',
    actionId: 'open-device-care',
  },
  {
    id: 'superhub',
    category: 'hubs',
    title: 'SuperHub Multi-Item Shelf (Phone ↔ PC)',
    where: 'Quick Panel → SuperHub (or Super Device Orb)',
    summary: 'Stash multiple clipboard snippets, links, and files, then batch-copy, share, or beam directly to your Windows PC.',
    actionLabel: 'Open SuperHub',
    actionId: 'open-superhub',
  },
  {
    id: 'super-device',
    category: 'hubs',
    title: 'Super Device Radial Control Orb',
    where: 'Quick Panel → Super Device',
    summary: 'Tap any satellite bubble around your Z Fold 6 orb to Wake PC, launch Moonlight, Cast TV, switch Buds, or start Car HUD.',
    actionLabel: 'Open Orb',
    actionId: 'open-super-device',
  },
  {
    id: 'stealth-shield',
    category: 'privacy',
    title: 'Super Privacy & Anti-Peep Stealth Shield',
    where: 'Top Control Bar shield icon or Quick Panel → Stealth',
    summary: 'Instantly blurs notification previews, OTPs, and calendar titles, seals all 3 vaults, and exposes Mic/Cam kill switches.',
    actionLabel: 'Toggle Stealth',
    actionId: 'toggle-stealth',
  },
  {
    id: 'google-photos',
    category: 'multitask',
    title: 'Google Photos Full-Fit Slideshow',
    where: 'Home Page 1 (Right side)',
    summary: 'Shows 100% of every photo upright over a color-matched ambient glow. Link any Google Photos shared album or pick cloud photos.',
    actionLabel: 'Go to Home',
    actionId: 'jump-home',
  },
  {
    id: 'music-games',
    category: 'multitask',
    title: 'Music (Page 2) & Games Lounge (Page 3)',
    where: 'Swipe right once for Music, twice for Games',
    summary: 'Instant Braun Hi-Fi YouTube Music deck with DK/Diddy Boombox CRTs on Page 2, and OLED Console + Moonlight Lounge on Page 3.',
    actionLabel: 'Jump to Games',
    actionId: 'jump-games',
  },
  {
    id: 'equal-split',
    category: 'multitask',
    title: 'Equal 50/50 & 3-Way Auto-Dock Split',
    where: 'Home Page 1 (Right top card)',
    summary: 'Switch between Side by Side (L|R) and Top/Bottom (T/B) equal splits or 3-Way tri-screen presets with 1-tap Close Split.',
    actionLabel: 'Go to Split',
    actionId: 'jump-home',
  },
  {
    id: 'ai-drive-gate',
    category: 'privacy',
    title: 'Fingerprint Lock for Antigravity, Drive & Gemini',
    where: 'Quick Panel → AI & Drive Fingerprint Lock + Bridge Token',
    summary: 'Prompts your Z Fold 6 fingerprint sensor before launching Antigravity, Google Drive, or Gemini (Every Tap or 5-Min Pass) and signs PC Bridge calls with a local token.',
    actionLabel: 'Open Quick Panel',
    actionId: 'open-quick-panel',
  },
  {
    id: 'vaults',
    category: 'privacy',
    title: 'Fingerprint Vaults (Finance, Social, Shop)',
    where: 'Pages 11, 12, and 13',
    summary: 'Protected app pages unlocked via fingerprint scan that auto-relock the instant you swipe away and stay hidden from All Apps.',
    actionLabel: 'Open Finance',
    actionId: 'jump-finance',
  },
  {
    id: 'flex-standby',
    category: 'multitask',
    title: 'Half-Fold StandBy & Huawei Flex-Stop Deck',
    where: 'Half-fold Z Fold 6 horizontally into L-shape',
    summary: 'Turns top half into Bedside Night OLED Clock, Google Photos Desk Frame, Hi-Fi Boombox, or Hover Tripod — bottom half becomes a swipe gesture pad + sliders.',
    actionLabel: 'Flex Mode',
    actionId: 'preview-flex',
  },
  {
    id: 'gestures',
    category: 'gestures',
    title: 'Hidden Gestures & Notification Peeks',
    where: 'Anywhere on Home & Dock icons',
    summary: 'Double-tap empty space to lock · Shake for quick action · Chop-chop for Flashlight · Face-down for Zen Mute · Hold Phone/Messages/Gmail to peek last 2 alerts.',
    actionLabel: 'Lock / Test Tip',
    actionId: 'open-quick-panel',
  },
];

interface DeviceCareSheetProps {
  report: DeviceHealthReport;
  scanning: boolean;
  repairing: boolean;
  onRunCheck: () => void;
  onAutoRepair: () => void;
  onFixAction: (action: string) => void;
  onClose: () => void;
}

export function DeviceCareSheet({
  report,
  scanning,
  repairing,
  onRunCheck,
  onAutoRepair,
  onFixAction,
  onClose,
}: DeviceCareSheetProps) {
  const issuesCount = report.items.filter((i) => i.status !== 'ok').length;
  const ringColor =
    report.score >= 90 ? '#34d399' : report.score >= 75 ? '#f59e0b' : '#f87171';

  return (
    <div
      className="oneui-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="Device Care Health Check and Repair"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="cham-power-sheet">
        <div className="cham-sheet-head">
          <div className="cham-sheet-title-wrap">
            <span className="cham-sheet-badge is-teal">
              <ShieldCheck size={15} />
            </span>
            <div>
              <div className="cham-sheet-title">Device Care · Health Check</div>
              <div className="cham-sheet-sub">
                Z Fold 6 live diagnostics · {issuesCount === 0 ? 'All 7 systems optimal' : `${issuesCount} item${issuesCount > 1 ? 's' : ''} need attention`}
              </div>
            </div>
          </div>
          <button type="button" className="oneui-icon-hit" onClick={onClose} aria-label="Close Device Care">
            <X size={18} />
          </button>
        </div>

        <div className="cham-health-hero">
          <div
            className="cham-health-score-ring"
            style={{ '--pct': report.score, '--ring-color': ringColor } as CSSProperties}
          >
            <div className="cham-health-score-core">
              <span className="cham-health-score-num oneui-tabular">{report.score}</span>
              <span className="cham-health-score-grade">{report.grade}</span>
            </div>
          </div>
          <div className="cham-health-hero-body">
            <div className="cham-health-hero-stats">
              <span>{report.batteryTempF ? `${report.batteryTempF}°F` : 'Cool'}</span>
              <span>·</span>
              <span>{typeof report.cacheMb === 'number' ? `${report.cacheMb} MB cache` : 'Cache clean'}</span>
            </div>
            <div className="cham-health-hero-actions">
              <button
                type="button"
                className="cham-sheet-cta-primary"
                onClick={onAutoRepair}
                disabled={repairing}
              >
                <Wrench size={13} />
                {repairing ? 'Repairing...' : 'Auto-Repair'}
              </button>
              <button
                type="button"
                className="cham-sheet-cta-sec"
                onClick={onRunCheck}
                disabled={scanning}
              >
                <RefreshCw size={12} />
                {scanning ? 'Scanning...' : 'Re-Check'}
              </button>
            </div>
          </div>
        </div>

        {report.lastRepairSummary && (
          <div className="cham-health-repair-note" role="status">
            <CheckCircle2 size={14} color="#34d399" style={{ flexShrink: 0 }} />
            <span>{report.lastRepairSummary}</span>
          </div>
        )}

        <div className="cham-health-list">
          {report.items.map((item) => (
            <div key={item.id} className={`cham-health-row is-${item.status}`}>
              <span className={`cham-health-dot is-${item.status}`} aria-hidden="true">
                {item.status === 'ok' ? <Check size={11} /> : <AlertTriangle size={11} />}
              </span>
              <div className="cham-health-row-body">
                <div className="cham-health-row-top">
                  <span className="cham-health-row-title">{item.title}</span>
                  <span className="cham-health-row-val oneui-tabular">{item.value}</span>
                </div>
                <div className="cham-health-row-detail">{item.detail}</div>
              </div>
              {item.fixAction && item.fixLabel && (
                <button
                  type="button"
                  className={`cham-health-fix-btn${item.status !== 'ok' ? ' is-highlight' : ''}`}
                  onClick={() => onFixAction(item.fixAction!)}
                >
                  {item.fixLabel}
                </button>
              )}
            </div>
          ))}
        </div>

        <div className="cham-sheet-footer-row">
          <button
            type="button"
            className="cham-sheet-cta-sec"
            onClick={() => onFixAction('roomba-cleanup')}
          >
            <HardDrive size={12} /> Samsung Device Care
          </button>
          <button
            type="button"
            className="cham-sheet-cta-sec"
            onClick={() => onFixAction('open-system-update')}
          >
            <RefreshCw size={12} /> System Update
          </button>
        </div>
      </div>
    </div>
  );
}

interface SuperHubSheetProps {
  items: SuperHubItem[];
  clipboardText: string;
  onAddItem: (kind: SuperHubItem['kind'], title: string, content: string) => void;
  onToggleSelect: (id: string) => void;
  onRemoveItem: (id: string) => void;
  onClearAll: () => void;
  onCopyText: (text: string) => void;
  onShareText: (text: string) => void;
  onBeamToPc: (text: string) => void;
  onClose: () => void;
}

export function SuperHubSheet({
  items,
  clipboardText,
  onAddItem,
  onToggleSelect,
  onRemoveItem,
  onClearAll,
  onCopyText,
  onShareText,
  onBeamToPc,
  onClose,
}: SuperHubSheetProps) {
  const [draft, setDraft] = useState('');
  const fileRef = useRef<HTMLInputElement | null>(null);

  const selectedItems = items.filter((i) => i.selected);
  const batchItems = selectedItems.length > 0 ? selectedItems : items;
  const batchPayload = batchItems.map((i) => i.content).join('\n\n');

  const handleAddDraft = () => {
    const clean = draft.trim();
    if (!clean) return;
    const isLink = /^https?:\/\//i.test(clean);
    onAddItem(isLink ? 'link' : 'note', isLink ? 'Saved Link' : 'Quick Snippet', clean);
    setDraft('');
  };

  const handleFilePick = (e: ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files ? Array.from(e.target.files) : [];
    for (const f of files.slice(0, 6)) {
      const kb = Math.max(1, Math.round(f.size / 1024));
      onAddItem('file', f.name, `File staged: ${f.name} (${kb} KB)`);
    }
    e.target.value = '';
  };

  return (
    <div
      className="oneui-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="SuperHub Multi-Item Shelf"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="cham-power-sheet">
        <div className="cham-sheet-head">
          <div className="cham-sheet-title-wrap">
            <span className="cham-sheet-badge is-gold">
              <Layers size={15} />
            </span>
            <div>
              <div className="cham-sheet-title">SuperHub · Staging Shelf</div>
              <div className="cham-sheet-sub">
                {items.length} staged item{items.length === 1 ? '' : 's'} · Batch share or beam to PC
              </div>
            </div>
          </div>
          <button type="button" className="oneui-icon-hit" onClick={onClose} aria-label="Close SuperHub">
            <X size={18} />
          </button>
        </div>

        <input
          ref={fileRef}
          type="file"
          multiple
          onChange={handleFilePick}
          className="oneui-sr-only"
          aria-label="Stage files into SuperHub"
        />

        <div className="cham-hub-composer">
          <input
            type="text"
            className="cham-hub-input"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleAddDraft();
              }
            }}
            placeholder="Drop a note, link, or command to stage..."
            aria-label="Add snippet or link to SuperHub"
          />
          <button type="button" className="cham-sheet-cta-primary" onClick={handleAddDraft}>
            <Plus size={12} /> Stage
          </button>
        </div>

        <div className="cham-hub-quick-row">
          <button
            type="button"
            className="cham-sheet-cta-sec"
            onClick={() => {
              const clip = clipboardText.trim();
              onAddItem(
                'clip',
                'Clipboard Grab',
                clip || 'Z Fold 6 clipboard snippet ready to share'
              );
            }}
          >
            <Clipboard size={12} /> + Clipboard
          </button>
          <button
            type="button"
            className="cham-sheet-cta-sec"
            onClick={() => fileRef.current?.click()}
          >
            <ImageIcon size={12} /> + File / Photo
          </button>
          {items.length > 0 && (
            <button type="button" className="cham-sheet-cta-sec" onClick={onClearAll}>
              <Trash2 size={12} /> Clear Shelf
            </button>
          )}
        </div>

        <div className="cham-hub-list">
          {items.length === 0 ? (
            <div className="cham-hub-empty">
              Stage notes, links, clipboard grabs, or files here — then send them all at once to any app or straight to your Windows PC.
            </div>
          ) : (
            items.map((item) => (
              <div key={item.id} className={`cham-hub-card${item.selected ? ' is-selected' : ''}`}>
                <button
                  type="button"
                  className={`cham-hub-check${item.selected ? ' is-on' : ''}`}
                  onClick={() => onToggleSelect(item.id)}
                  aria-label={`Select ${item.title}`}
                >
                  {item.selected && <Check size={10} />}
                </button>
                <div className="cham-hub-card-body">
                  <div className="cham-hub-card-top">
                    <span className="cham-hub-kind">{item.kind.toUpperCase()}</span>
                    <span className="cham-hub-card-title">{item.title}</span>
                  </div>
                  <div className="cham-hub-card-text">{item.content}</div>
                </div>
                <div className="cham-hub-card-actions">
                  <button
                    type="button"
                    className="oneui-photo-mini-btn"
                    onClick={() => onCopyText(item.content)}
                    aria-label="Copy item"
                  >
                    <Copy size={11} />
                  </button>
                  <button
                    type="button"
                    className="oneui-photo-mini-btn"
                    onClick={() => onRemoveItem(item.id)}
                    aria-label="Remove item"
                  >
                    <Trash2 size={11} />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="cham-sheet-footer-row">
          <button
            type="button"
            className="cham-sheet-cta-primary"
            disabled={batchItems.length === 0}
            onClick={() => onBeamToPc(batchPayload)}
          >
            <Send size={12} /> Beam to PC ({batchItems.length})
          </button>
          <button
            type="button"
            className="cham-sheet-cta-sec"
            disabled={batchItems.length === 0}
            onClick={() => onShareText(batchPayload)}
          >
            <Share2 size={12} /> Share
          </button>
          <button
            type="button"
            className="cham-sheet-cta-sec"
            disabled={batchItems.length === 0}
            onClick={() => onCopyText(batchPayload)}
          >
            <Copy size={12} /> Copy
          </button>
        </div>
      </div>
    </div>
  );
}

interface SuperDeviceOrbSheetProps {
  batteryPct: number;
  healthScore: number;
  superHubCount: number;
  onAction: (action: string) => void;
  onClose: () => void;
}

const ORB_NODES = [
  {
    id: 'pc',
    label: 'Windows PC',
    sub: 'Wake PC · Moonlight 120Hz',
    x: 50,
    y: 13,
    primaryLabel: 'Wake PC',
    primaryAction: 'wake-pc',
    secondaryLabel: 'Moonlight',
    secondaryAction: 'launch-moonlight',
  },
  {
    id: 'tv',
    label: 'Smart TV',
    sub: 'Smart View · Magic Remote',
    x: 84,
    y: 31,
    primaryLabel: 'Cast Screen',
    primaryAction: 'samsung-smart-view',
    secondaryLabel: 'TV Remote',
    secondaryAction: 'magic-remote',
  },
  {
    id: 'audio',
    label: 'Buds / Audio',
    sub: 'Bluetooth Output · Dolby',
    x: 84,
    y: 69,
    primaryLabel: 'Bluetooth',
    primaryAction: 'bluetooth',
    secondaryLabel: 'Dolby Atmos',
    secondaryAction: 'samsung-dolby',
  },
  {
    id: 'car',
    label: 'Car HUD',
    sub: 'Drive Routine · Maps + Music',
    x: 50,
    y: 87,
    primaryLabel: 'Start Drive',
    primaryAction: 'run-drive',
    secondaryLabel: 'YouTube Music',
    secondaryAction: 'music-ytmusic',
  },
  {
    id: 'hub',
    label: 'SuperHub',
    sub: 'Phone <-> PC Shelf',
    x: 16,
    y: 69,
    primaryLabel: 'Open Shelf',
    primaryAction: 'open-superhub',
    secondaryLabel: 'Link Windows',
    secondaryAction: 'samsung-link-windows',
  },
  {
    id: 'care',
    label: 'Device Care',
    sub: '7-Point Scan & Repair',
    x: 16,
    y: 31,
    primaryLabel: 'Health Check',
    primaryAction: 'open-device-care',
    secondaryLabel: 'Auto-Repair',
    secondaryAction: 'run-auto-repair',
  },
] as const;

export function SuperDeviceOrbSheet({
  batteryPct,
  healthScore,
  superHubCount,
  onAction,
  onClose,
}: SuperDeviceOrbSheetProps) {
  const [activeNodeId, setActiveNodeId] = useState<(typeof ORB_NODES)[number]['id']>('pc');
  const activeNode = ORB_NODES.find((n) => n.id === activeNodeId) || ORB_NODES[0];

  const renderNodeIcon = (id: (typeof ORB_NODES)[number]['id']) => {
    switch (id) {
      case 'pc': return <Monitor size={16} />;
      case 'tv': return <Tv size={16} />;
      case 'audio': return <Headphones size={16} />;
      case 'car': return <Car size={16} />;
      case 'hub': return <Layers size={16} />;
      case 'care': return <ShieldCheck size={16} />;
    }
  };

  return (
    <div
      className="oneui-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="Super Device Radial Control Orb"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="cham-power-sheet">
        <div className="cham-sheet-head">
          <div className="cham-sheet-title-wrap">
            <span className="cham-sheet-badge is-gold">
              <Radio size={15} />
            </span>
            <div>
              <div className="cham-sheet-title">Super Device · Ecosystem Orb</div>
              <div className="cham-sheet-sub">
                Tap any device around your Z Fold 6 to connect, wake, or cast
              </div>
            </div>
          </div>
          <button type="button" className="oneui-icon-hit" onClick={onClose} aria-label="Close Super Device Orb">
            <X size={18} />
          </button>
        </div>

        <div className="cham-orb-stage">
          <svg className="cham-orb-svg" viewBox="0 0 100 100" aria-hidden="true">
            <circle cx="50" cy="50" r="37" className="cham-orb-ring" />
            <circle cx="50" cy="50" r="24" className="cham-orb-ring is-inner" />
            <line
              x1="50"
              y1="50"
              x2={activeNode.x}
              y2={activeNode.y}
              className="cham-orb-beam"
            />
          </svg>

          <div className="cham-orb-center">
            <Smartphone size={18} color="#f0dfb8" />
            <span className="cham-orb-center-name">Z Fold 6</span>
            <span className="cham-orb-center-meta oneui-tabular">
              {batteryPct}% · {healthScore} HP
            </span>
          </div>

          {ORB_NODES.map((node) => {
            const isActive = node.id === activeNode.id;
            return (
              <button
                key={node.id}
                type="button"
                className={`cham-orb-node${isActive ? ' is-active' : ''}`}
                style={{ left: `${node.x}%`, top: `${node.y}%` }}
                onClick={() => setActiveNodeId(node.id)}
                aria-label={`Select ${node.label}`}
              >
                <span className="cham-orb-node-icon">{renderNodeIcon(node.id)}</span>
                <span className="cham-orb-node-label">
                  {node.id === 'hub' && superHubCount > 0 ? `Hub (${superHubCount})` : node.label}
                </span>
              </button>
            );
          })}
        </div>

        <div className="cham-orb-detail-card">
          <div>
            <div className="cham-orb-detail-title">{activeNode.label}</div>
            <div className="cham-orb-detail-sub">{activeNode.sub}</div>
          </div>
          <div className="cham-orb-detail-actions">
            <button
              type="button"
              className="cham-sheet-cta-primary"
              onClick={() => onAction(activeNode.primaryAction)}
            >
              {activeNode.primaryLabel}
            </button>
            <button
              type="button"
              className="cham-sheet-cta-sec"
              onClick={() => onAction(activeNode.secondaryAction)}
            >
              {activeNode.secondaryLabel}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

interface FeatureGuideSheetProps {
  dailyTipsEnabled: boolean;
  onToggleDailyTips: () => void;
  onRunGuideAction: (actionId: string) => void;
  onClose: () => void;
}

export function FeatureGuideSheet({
  dailyTipsEnabled,
  onToggleDailyTips,
  onRunGuideAction,
  onClose,
}: FeatureGuideSheetProps) {
  const [filter, setFilter] = useState<'all' | ChamFeatureTip['category']>('all');

  const visible =
    filter === 'all'
      ? CHAM_FEATURE_GUIDE
      : CHAM_FEATURE_GUIDE.filter((item) => item.category === filter);

  const renderCategoryIcon = (cat: ChamFeatureTip['category']) => {
    switch (cat) {
      case 'hubs': return <Layers size={13} color="#e6c88a" />;
      case 'multitask': return <Gamepad2 size={13} color="#60a5fa" />;
      case 'privacy': return <Shield size={13} color="#34d399" />;
      case 'gestures': return <Music size={13} color="#f472b6" />;
    }
  };

  return (
    <div
      className="oneui-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="Cham Feature Guide and Reminders"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="cham-power-sheet">
        <div className="cham-sheet-head">
          <div className="cham-sheet-title-wrap">
            <span className="cham-sheet-badge is-gold">
              <HelpCircle size={15} />
            </span>
            <div>
              <div className="cham-sheet-title">Cham Guide · Feature Reminders</div>
              <div className="cham-sheet-sub">
                Tap any card to try it immediately — always 1 tap from the top bar
              </div>
            </div>
          </div>
          <button type="button" className="oneui-icon-hit" onClick={onClose} aria-label="Close Feature Guide">
            <X size={18} />
          </button>
        </div>

        <div className="cham-guide-reminder-row">
          <div>
            <div style={{ fontSize: 12, fontWeight: 700 }}>Daily Feature Tip in Quick Panel</div>
            <div style={{ fontSize: 10.5, color: 'var(--oneui-text-secondary)' }}>
              Shows 1 quiet rotating shortcut reminder each day when you pull down Quick Panel
            </div>
          </div>
          <button
            type="button"
            className={dailyTipsEnabled ? 'cham-sheet-cta-primary' : 'cham-sheet-cta-sec'}
            onClick={onToggleDailyTips}
          >
            {dailyTipsEnabled ? 'Reminders ON' : 'Reminders OFF'}
          </button>
        </div>

        <div className="cham-guide-tabs">
          {(
            [
              { id: 'all', label: 'All (11)' },
              { id: 'hubs', label: 'Super Hubs' },
              { id: 'multitask', label: 'Fold & Media' },
              { id: 'privacy', label: 'Privacy & Care' },
              { id: 'gestures', label: 'Gestures' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              className={`oneui-preview-chip${filter === tab.id ? ' is-on-chip' : ''}`}
              onClick={() => setFilter(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="cham-guide-list">
          {visible.map((tip) => (
            <div key={tip.id} className="cham-guide-card">
              <div className="cham-guide-card-top">
                <span className="cham-guide-card-title">
                  {renderCategoryIcon(tip.category)}
                  {tip.title}
                </span>
                <button
                  type="button"
                  className="cham-health-fix-btn is-highlight"
                  onClick={() => onRunGuideAction(tip.actionId)}
                >
                  {tip.actionLabel}
                </button>
              </div>
              <div className="cham-guide-where">{tip.where}</div>
              <div className="cham-guide-summary">{tip.summary}</div>
            </div>
          ))}
        </div>

        <div className="cham-sheet-footer-row">
          <button
            type="button"
            className="cham-sheet-cta-sec"
            onClick={() => onRunGuideAction('toggle-stealth')}
          >
            <EyeOff size={12} /> Stealth Shield
          </button>
          <button
            type="button"
            className="cham-sheet-cta-sec"
            onClick={() => onRunGuideAction('open-privacy-sensors')}
          >
            <Shield size={12} /> Mic / Cam Kill Switches
          </button>
        </div>
      </div>
    </div>
  );
}
