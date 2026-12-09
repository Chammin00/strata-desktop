import {
  Car,
  MapPin,
  MessageSquare,
  Music,
  Navigation,
  Phone,
  Play,
  SkipBack,
  SkipForward,
  X,
} from 'lucide-react';

interface DrivingDeckModalProps {
  onAction: (action: string) => void;
  onOpenParking: () => void;
  onClose: () => void;
}

export function DrivingDeckModal({
  onAction,
  onOpenParking,
  onClose,
}: DrivingDeckModalProps) {
  return (
    <div className="driving-modal" onClick={(e) => e.stopPropagation()}>
      <div className="auto-head">
        <span className="auto-brand">
          <Car size={15} strokeWidth={2.4} />
          <span>DRIVING DECK · LARGE TOUCH MODE</span>
        </span>
        <button type="button" className="weather-mini-btn" onClick={onClose} aria-label="Exit Driving Deck">
          <X size={14} strokeWidth={2.4} />
        </button>
      </div>

      {/* 4 Giant Thumb-Safe Driving Tiles */}
      <div className="driving-grid">
        <button type="button" className="driving-tile maps" onClick={() => onAction('google-maps')}>
          <Navigation size={30} strokeWidth={2.2} />
          <span>Google Maps</span>
        </button>
        <button type="button" className="driving-tile music" onClick={() => onAction('music-ytmusic')}>
          <Music size={30} strokeWidth={2.2} />
          <span>YT Music</span>
        </button>
        <button type="button" className="driving-tile msg" onClick={() => onAction('voice-assistant')}>
          <MessageSquare size={30} strokeWidth={2.2} />
          <span>Voice Reply</span>
        </button>
        <button type="button" className="driving-tile call" onClick={() => onAction('phone')}>
          <Phone size={30} strokeWidth={2.2} />
          <span>Calls</span>
        </button>
      </div>

      {/* Big Media Transport + Parking Pin */}
      <div className="driving-transport">
        <button type="button" className="driving-ctrl" onClick={() => onAction('media-prev')} aria-label="Previous">
          <SkipBack size={20} strokeWidth={2.2} />
        </button>
        <button type="button" className="driving-ctrl play" onClick={() => onAction('media-play-pause')} aria-label="Play Pause">
          <Play size={22} strokeWidth={2.2} />
        </button>
        <button type="button" className="driving-ctrl" onClick={() => onAction('media-next')} aria-label="Next">
          <SkipForward size={20} strokeWidth={2.2} />
        </button>
        <button type="button" className="driving-pin-btn" onClick={onOpenParking}>
          <MapPin size={16} strokeWidth={2.2} />
          <span>Park Pin</span>
        </button>
      </div>
    </div>
  );
}
