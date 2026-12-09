import {
  AudioLines,
  BatteryCharging,
  Bell,
  BookOpenText,
  Bot,
  CalendarDays,
  Car,
  Dices,
  Disc3,
  Eye,
  GraduationCap,
  Languages,
  Laptop,
  MapPin,
  Mic,
  Music2,
  PenTool,
  QrCode,
  Share2,
  SlidersHorizontal,
  Sparkles,
  Youtube,
  Zap,
} from 'lucide-react';
import type { NotificationSnapshot, SystemTelemetry } from '../types';

interface FlagshipBarProps {
  dateString: string;
  weatherSummary: string;
  telemetry: SystemTelemetry | null;
  notifications: NotificationSnapshot;
  onOpenNotifications: () => void;
  onOpenControlCenter: () => void;
  onOpenAutomations: () => void;
  onOpenAiDesk: () => void;
  onOpenAiCamera: () => void;
  onOpenVoiceAi: () => void;
  onOpenInterpreter: () => void;
  onOpenQrShare: () => void;
  onOpenCreatorDesk: () => void;
  onOpenPcBridge: () => void;
  onOpenDrivingDeck: () => void;
  onOpenParkingExpense: () => void;
  onOpenSketchPad: () => void;
  onOpenAudioViz: () => void;
  onOpenStudyQuiz: () => void;
  onOpenReaderTutor: () => void;
  onOpenDiceWheel: () => void;
  onQuickShare: () => void;
  onOpenCalendar: () => void;
  onSongSearch: () => void;
  onMediaPlayPause: () => void;
}

export function FlagshipBar({
  dateString,
  weatherSummary,
  telemetry,
  notifications,
  onOpenNotifications,
  onOpenControlCenter,
  onOpenAutomations,
  onOpenAiDesk,
  onOpenAiCamera,
  onOpenVoiceAi,
  onOpenInterpreter,
  onOpenQrShare,
  onOpenCreatorDesk,
  onOpenPcBridge,
  onOpenDrivingDeck,
  onOpenParkingExpense,
  onOpenSketchPad,
  onOpenAudioViz,
  onOpenStudyQuiz,
  onOpenReaderTutor,
  onOpenDiceWheel,
  onQuickShare,
  onOpenCalendar,
  onSongSearch,
  onMediaPlayPause,
}: FlagshipBarProps) {
  const unreadCount = notifications.items.filter((n) => !n.ongoing).length;
  const nowPlaying = notifications.nowPlaying;

  return (
    <div className="flagship-bar" aria-label="Pixel At a Glance, Samsung Now Bar, and Live Notifications">
      {/* Pixel "At a Glance" */}
      <button
        type="button"
        className="at-a-glance-pill"
        onClick={onOpenCalendar}
        title="Pixel At a Glance — Tap for Calendar"
      >
        <CalendarDays size={12} strokeWidth={2.2} className="glance-ico" />
        <span className="glance-date">{dateString}</span>
        {weatherSummary && (
          <>
            <span className="glance-dot">·</span>
            <span className="glance-wx">{weatherSummary}</span>
          </>
        )}
      </button>

      {/* Samsung "Now Bar" (Live Media or Charging Pill) */}
      {nowPlaying ? (
        <button
          type="button"
          className="now-bar-pill playing"
          onClick={onMediaPlayPause}
          title={`Now Playing: ${nowPlaying.title} — Tap to Play/Pause`}
        >
          <Disc3 size={12} strokeWidth={2.2} className="now-spin" />
          <span className="now-bar-text">
            {nowPlaying.title}
            {nowPlaying.artist ? ` · ${nowPlaying.artist}` : ''}
          </span>
        </button>
      ) : (
        <button
          type="button"
          className="now-bar-pill"
          onClick={onOpenControlCenter}
          title="Samsung Now Bar — Live System Status"
        >
          <BatteryCharging size={12} strokeWidth={2.2} />
          <span className="now-bar-text tabular">
            {telemetry?.batteryPercent != null
              ? `${telemetry.batteryPercent}%${telemetry.isCharging ? ' Charging' : ''}`
              : 'Live Ready'}
            {telemetry ? ` · RAM ${telemetry.memoryPercent}%` : ''}
          </span>
        </button>
      )}

      {/* Right Actions: Auto, Studio, Share, Song ID, Alerts, Control */}
      <div className="flagship-actions">
        <button
          type="button"
          className="flagship-chip accent"
          onClick={onOpenAiDesk}
          title="Desk AI Agent — Local Ollama & Gemini"
        >
          <Bot size={12} strokeWidth={2.2} />
          <span>AI</span>
        </button>

        <button
          type="button"
          className="flagship-chip accent"
          onClick={onOpenAiCamera}
          title="AI Vision Camera — Live Camera fused with Gemini, ★ Antigravity & Ollama"
        >
          <Eye size={12} strokeWidth={2.2} />
          <span>AI Cam</span>
        </button>

        <button
          type="button"
          className="flagship-chip accent"
          onClick={onOpenVoiceAi}
          title="Voice AI — Brain-Dump to Tasks & Voice-to-PC Commands"
        >
          <Mic size={12} strokeWidth={2.2} />
          <span>Voice AI</span>
        </button>

        <button
          type="button"
          className="flagship-chip"
          onClick={onOpenInterpreter}
          title="Z Fold 6 180° Face-to-Face Dual-Screen Live Interpreter"
        >
          <Languages size={12} strokeWidth={2.2} />
          <span>Interp</span>
        </button>

        <button
          type="button"
          className="flagship-chip"
          onClick={onOpenQrShare}
          title="1-Tap QR Code Generator (@chaseham00, GitHub, Wi-Fi, Custom)"
        >
          <QrCode size={12} strokeWidth={2.2} />
          <span>QR</span>
        </button>

        <button
          type="button"
          className="flagship-chip accent"
          onClick={onOpenAutomations}
          title="Automations, Morning AI Briefing, Shake-to-Camera, Smart Home"
        >
          <Zap size={12} strokeWidth={2.2} />
          <span>Auto</span>
        </button>

        <button
          type="button"
          className="flagship-chip"
          onClick={onOpenCreatorDesk}
          title="@chaseham00 YouTube Creator Desk & Live Teleprompter"
        >
          <Youtube size={12} strokeWidth={2.2} />
          <span>Studio</span>
        </button>

        <button
          type="button"
          className="flagship-chip"
          onClick={onOpenPcBridge}
          title="Z Fold 6 ↔ Windows 11 LAN Sync & Remote Control"
        >
          <Laptop size={12} strokeWidth={2.2} />
          <span>PC Link</span>
        </button>

        <button
          type="button"
          className="flagship-chip"
          onClick={onOpenDrivingDeck}
          title="Large-Touch Driving Deck"
        >
          <Car size={12} strokeWidth={2.2} />
          <span>Drive</span>
        </button>

        <button
          type="button"
          className="flagship-chip"
          onClick={onOpenParkingExpense}
          title="GPS Parking Spot Pin & Receipt/Expense Logger"
        >
          <MapPin size={12} strokeWidth={2.2} />
          <span>Park/$</span>
        </button>

        <button
          type="button"
          className="flagship-chip"
          onClick={onOpenSketchPad}
          title="S-Pen & Touch Sketch Pad (Beam PNG to PC)"
        >
          <PenTool size={12} strokeWidth={2.2} />
          <span>Sketch</span>
        </button>

        <button
          type="button"
          className="flagship-chip"
          onClick={onOpenAudioViz}
          title="Live Audio Visualizer & Real-Time Closed Captions"
        >
          <AudioLines size={12} strokeWidth={2.2} />
          <span>Viz</span>
        </button>

        <button
          type="button"
          className="flagship-chip"
          onClick={onOpenStudyQuiz}
          title="AI Study Flashcards & Quiz Deck (RHCSA / PowerShell / Security+)"
        >
          <GraduationCap size={12} strokeWidth={2.2} />
          <span>Quiz</span>
        </button>

        <button
          type="button"
          className="flagship-chip"
          onClick={onOpenReaderTutor}
          title="Split-Screen Book Reader + Live AI Tutor"
        >
          <BookOpenText size={12} strokeWidth={2.2} />
          <span>Reader</span>
        </button>

        <button
          type="button"
          className="flagship-chip"
          onClick={onOpenDiceWheel}
          title="Desk Dice Roller, Decision Wheel & Brass Coin Flip"
        >
          <Dices size={12} strokeWidth={2.2} />
          <span>Dice</span>
        </button>

        <button
          type="button"
          className="flagship-chip"
          onClick={onQuickShare}
          title="1-Tap Share Notes / Clipboard"
        >
          <Share2 size={12} strokeWidth={2.2} />
          <span>Share</span>
        </button>

        <button
          type="button"
          className="flagship-chip"
          onClick={onSongSearch}
          title="Pixel Hum-to-Search / Song ID"
        >
          <Music2 size={12} strokeWidth={2.2} />
          <span>Song ID</span>
        </button>

        <button
          type="button"
          className={`flagship-chip ${unreadCount > 0 ? 'has-unread' : ''}`}
          onClick={onOpenNotifications}
          title="Live Notifications Shade"
        >
          <Bell size={12} strokeWidth={2.2} />
          <span>Alerts</span>
          {unreadCount > 0 && <span className="notif-count-badge tabular">{unreadCount}</span>}
        </button>

        <button
          type="button"
          className="flagship-chip accent"
          onClick={onOpenControlCenter}
          title="HyperOS Control Center & Samsung App Pairs"
        >
          <SlidersHorizontal size={12} strokeWidth={2.2} />
          <span>Control</span>
          <Sparkles size={10} strokeWidth={2.2} />
        </button>
      </div>
    </div>
  );
}
