import { useState } from 'react';
import {
  Bell,
  ChevronLeft,
  ChevronRight,
  ClipboardCopy,
  Cpu,
  Sparkles,
} from 'lucide-react';
import type { NotificationSnapshot, SystemTelemetry } from '../types';

export interface PredictedAppItem {
  id: string;
  name: string;
  tag: string;
  onClick: () => void;
}

interface SmartWidgetStackProps {
  predictions: PredictedAppItem[];
  notifications: NotificationSnapshot;
  clipboardHistory: string[];
  telemetry: SystemTelemetry | null;
  onOpenNotifications: () => void;
  onCopyClip: (text: string) => void;
  onRoombaBoost: () => void;
}

const SLIDE_LABELS = ['AI Predictions', 'Live Alerts', 'Clipboard', 'System'];

export function SmartWidgetStack({
  predictions,
  notifications,
  clipboardHistory,
  telemetry,
  onOpenNotifications,
  onCopyClip,
  onRoombaBoost,
}: SmartWidgetStackProps) {
  const [slide, setSlide] = useState(0);

  const step = (dir: -1 | 1) => {
    setSlide((s) => (s + dir + SLIDE_LABELS.length) % SLIDE_LABELS.length);
  };

  return (
    <aside className="smart-widget-stack" aria-label="Samsung Smart Widget Stack">
      <div className="stack-head">
        <span className="stack-title">{SLIDE_LABELS[slide]}</span>
        <div className="stack-nav">
          <button type="button" className="stack-arrow" onClick={() => step(-1)} aria-label="Previous widget">
            <ChevronLeft size={12} strokeWidth={2.2} />
          </button>
          <div className="stack-dots" aria-hidden="true">
            {SLIDE_LABELS.map((lbl, idx) => (
              <button
                key={lbl}
                type="button"
                className={`stack-dot ${idx === slide ? 'active' : ''}`}
                onClick={() => setSlide(idx)}
                aria-label={lbl}
              />
            ))}
          </div>
          <button type="button" className="stack-arrow" onClick={() => step(1)} aria-label="Next widget">
            <ChevronRight size={12} strokeWidth={2.2} />
          </button>
        </div>
      </div>

      <div className="stack-body">
        {slide === 0 && (
          <div className="stack-predictions">
            {predictions.slice(0, 5).map((app) => (
              <button key={app.id} type="button" className="stack-pred-chip" onClick={app.onClick}>
                <Sparkles size={10} strokeWidth={2.2} className="pred-ico" />
                <span className="pred-name">{app.name}</span>
                <span className="pred-tag">{app.tag}</span>
              </button>
            ))}
          </div>
        )}

        {slide === 1 && (
          <div className="stack-alerts">
            {notifications.items.length === 0 ? (
              <button type="button" className="stack-empty-btn" onClick={onOpenNotifications}>
                <Bell size={14} strokeWidth={2} />
                <span>No unread alerts · Tap to configure</span>
              </button>
            ) : (
              notifications.items.slice(0, 3).map((n) => (
                <button key={n.key} type="button" className="stack-alert-row" onClick={onOpenNotifications}>
                  <span className="stack-alert-app">{n.appName}</span>
                  <span className="stack-alert-text">{n.title || n.text}</span>
                </button>
              ))
            )}
          </div>
        )}

        {slide === 2 && (
          <div className="stack-clips">
            {clipboardHistory.length === 0 ? (
              <span className="stack-empty-text">Copied text appears here automatically.</span>
            ) : (
              clipboardHistory.slice(0, 3).map((clip, i) => (
                <button key={`${i}-${clip.slice(0, 12)}`} type="button" className="stack-clip-row" onClick={() => onCopyClip(clip)}>
                  <ClipboardCopy size={11} strokeWidth={2} />
                  <span>{clip}</span>
                </button>
              ))
            )}
          </div>
        )}

        {slide === 3 && (
          <div className="stack-sys">
            <div className="stack-sys-row">
              <Cpu size={13} strokeWidth={2} />
              <span className="tabular">
                RAM {telemetry?.memoryPercent ?? 0}% · Storage {telemetry?.storagePercent ?? 0}%
                {telemetry?.batteryPercent != null ? ` · Bat ${telemetry.batteryPercent}%` : ''}
              </span>
            </div>
            <button type="button" className="metal-btn primary" onClick={onRoombaBoost}>
              <Sparkles size={11} strokeWidth={2.2} />
              <span>Roomba RAM Boost</span>
            </button>
          </div>
        )}
      </div>
    </aside>
  );
}
