import { Tv, X } from 'lucide-react';

interface MiniDeskTvProps {
  onMediaAction: (action: string) => void;
  onOpenUrl: (url: string) => void;
  onClose?: () => void;
  compact?: boolean;
}

export function MiniDeskTv({
  onMediaAction,
  onOpenUrl,
  onClose,
  compact = false,
}: MiniDeskTvProps) {
  const channels: Array<{
    id: string;
    label: string;
    tag: string;
    cls: string;
    onClick: () => void;
  }> = [
    {
      id: 'crunchyroll',
      label: 'Crunchyroll',
      tag: 'ANIME',
      cls: 'crunchyroll',
      onClick: () => onMediaAction('media-crunchyroll'),
    },
    {
      id: 'directv',
      label: 'DIRECTV',
      tag: 'LIVE TV',
      cls: 'directv',
      onClick: () => onMediaAction('media-directv'),
    },
    {
      id: 'netflix',
      label: 'Netflix',
      tag: 'SERIES',
      cls: 'netflix',
      onClick: () => onMediaAction('media-netflix'),
    },
    {
      id: 'amazon',
      label: 'Prime Video',
      tag: 'AMAZON',
      cls: 'amazon',
      onClick: () => onMediaAction('media-amazon'),
    },
    {
      id: 'youtube',
      label: 'Chase YT',
      tag: 'CHANNEL',
      cls: 'youtube',
      onClick: () => onOpenUrl('https://www.youtube.com/@chaseham00'),
    },
    {
      id: 'yttv',
      label: 'YouTube TV',
      tag: 'TV',
      cls: 'yttv',
      onClick: () => onMediaAction('media-yttv'),
    },
    {
      id: 'twitch',
      label: 'Twitch',
      tag: 'LIVE',
      cls: 'twitch',
      onClick: () => onOpenUrl('https://www.twitch.tv'),
    },
    {
      id: 'ytmusic',
      label: 'YT Music',
      tag: 'AUDIO',
      cls: 'ytmusic',
      onClick: () => onOpenUrl('https://music.youtube.com'),
    },
  ];

  return (
    <aside className={`mini-desk-tv ${compact ? 'compact' : ''}`} aria-label="Mini Desk TV Media Hub">
      <div className="mini-tv-bezel">
        <div className="mini-tv-screen">
          <div className="mini-tv-top">
            <span className="mini-tv-brand">
              <span className="mini-tv-power-led" aria-hidden="true" />
              <Tv size={12} strokeWidth={2} />
              <span>CHAM MINI TV</span>
            </span>
            {onClose && (
              <button
                type="button"
                className="weather-mini-btn"
                onClick={onClose}
                aria-label="Close Mini TV"
                title="Close Mini TV"
              >
                <X size={11} strokeWidth={2.2} />
              </button>
            )}
          </div>

          <div className="mini-tv-grid">
            {channels.map((ch) => (
              <button
                key={ch.id}
                type="button"
                className={`mini-tv-tile ${ch.cls}`}
                onClick={ch.onClick}
              >
                <span className="mini-tv-tile-name">{ch.label}</span>
                <span className="mini-tv-tile-tag">{ch.tag}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="mini-tv-chin">
          <span className="mini-tv-speaker" aria-hidden="true" />
          <span className="mini-tv-chin-label">MEDIA DECK</span>
          <span className="mini-tv-speaker" aria-hidden="true" />
        </div>
      </div>

      <div className="mini-tv-legs" aria-hidden="true">
        <span className="mini-tv-leg left" />
        <span className="mini-tv-leg right" />
      </div>
    </aside>
  );
}
