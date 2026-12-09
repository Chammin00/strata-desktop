import {
  Camera,
  Eye,
  Gamepad2,
  Laptop,
  Monitor,
  Play,
  Sparkles,
  Star,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';

interface FlexStreamDeckProps {
  pcUrl: string;
  onAction: (action: string) => void;
  onOpenAiCamera: () => void;
  onOpenPcBridge: () => void;
  onGameMode: () => void;
  onToast: (msg: string) => void;
  onClose?: () => void;
}

export function FlexStreamDeck({
  pcUrl,
  onAction,
  onOpenAiCamera,
  onOpenPcBridge,
  onGameMode,
  onToast,
  onClose,
}: FlexStreamDeckProps) {
  const base = pcUrl.replace(/\/+$/, '');

  const sendPc = async (action: string, label: string) => {
    try {
      await fetch(`${base}/api/action`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
      });
      onToast(`Stream-Deck → PC: ${label}`);
    } catch {
      onAction(action);
      onToast(`Stream-Deck: ${label}`);
    }
  };

  return (
    <section className="flex-stream-deck" aria-label="90-Degree Flex Mode PC Stream-Deck">
      <div className="flex-deck-head">
        <span className="auto-brand">
          <Laptop size={13} strokeWidth={2.4} />
          <span>90° FLEX STREAM-DECK · PC & STUDIO MACRO PAD</span>
        </span>
        {onClose && (
          <button type="button" className="weather-mini-btn" onClick={onClose} aria-label="Close Flex Deck">
            <X size={12} strokeWidth={2.2} />
          </button>
        )}
      </div>

      <div className="flex-deck-grid">
        <button type="button" className="stream-key gold" onClick={() => sendPc('antigravity', '★ Antigravity')}>
          <Star size={18} strokeWidth={2.2} fill="currentColor" />
          <span>★ Antigravity</span>
        </button>
        <button type="button" className="stream-key" onClick={() => sendPc('media-play-pause', 'Play / Pause')}>
          <Play size={18} strokeWidth={2.2} />
          <span>Play / Pause</span>
        </button>
        <button type="button" className="stream-key" onClick={() => sendPc('volume-mute', 'Mute Audio')}>
          <VolumeX size={18} strokeWidth={2.2} />
          <span>Mute</span>
        </button>
        <button type="button" className="stream-key" onClick={() => sendPc('volume-up', 'Volume +')}>
          <Volume2 size={18} strokeWidth={2.2} />
          <span>Vol +</span>
        </button>
        <button type="button" className="stream-key" onClick={onOpenPcBridge}>
          <Monitor size={18} strokeWidth={2.2} />
          <span>PC Screen</span>
        </button>
        <button type="button" className="stream-key" onClick={onOpenAiCamera}>
          <Eye size={18} strokeWidth={2.2} />
          <span>AI Vision</span>
        </button>
        <button type="button" className="stream-key" onClick={() => onAction('camera-video')}>
          <Camera size={18} strokeWidth={2.2} />
          <span>Record</span>
        </button>
        <button type="button" className="stream-key green" onClick={onGameMode}>
          <Gamepad2 size={18} strokeWidth={2.2} />
          <span>Game Mode</span>
        </button>
        <button type="button" className="stream-key" onClick={() => onAction('roomba-cleanup')}>
          <Sparkles size={18} strokeWidth={2.2} />
          <span>Roomba</span>
        </button>
      </div>
    </section>
  );
}
