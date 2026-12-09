import {
  Bluetooth,
  Play,
  Radio,
  SkipBack,
  SkipForward,
  Sliders,
  Volume1,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';

interface DeskRadioProps {
  isAndroid: boolean;
  onAction: (action: string) => void;
  onOpenUrl: (url: string) => void;
  onClose?: () => void;
  compact?: boolean;
}

export function DeskRadio({
  isAndroid,
  onAction,
  onOpenUrl,
  onClose,
  compact = false,
}: DeskRadioProps) {
  const stations: Array<{
    id: string;
    label: string;
    freq: string;
    cls: string;
    onClick: () => void;
  }> = [
    {
      id: 'ytmusic',
      label: 'YT Music',
      freq: '98.5 FM',
      cls: 'ytm',
      onClick: () => onAction('music-ytmusic'),
    },
    {
      id: 'spotify',
      label: 'Spotify',
      freq: '101.3 FM',
      cls: 'spotify',
      onClick: () => onAction('music-spotify'),
    },
    {
      id: 'soundcloud',
      label: 'SoundCloud',
      freq: '104.7 FM',
      cls: 'sc',
      onClick: () => onAction('music-soundcloud'),
    },
    {
      id: 'flow',
      label: 'Flow Music',
      freq: '107.9 FM',
      cls: 'flow',
      onClick: () => onOpenUrl('https://music.youtube.com'),
    },
  ];

  return (
    <aside className={`desk-radio ${compact ? 'compact' : ''}`} aria-label="Cham Desk Radio Music Hub">
      <div className="radio-cabinet">
        <div className="radio-top-strip">
          <span className="radio-brand">
            <span className="radio-stereo-led" aria-hidden="true" />
            <Radio size={12} strokeWidth={2} />
            <span>CHAM HI-FI RADIO</span>
          </span>
          {onClose && (
            <button
              type="button"
              className="weather-mini-btn"
              onClick={onClose}
              aria-label="Close Desk Radio"
              title="Close Desk Radio"
            >
              <X size={11} strokeWidth={2.2} />
            </button>
          )}
        </div>

        {/* Backlit Amber Tuner Scale */}
        <div className="radio-tuner-window" aria-hidden="true">
          <span className="tuner-freq tabular">88</span>
          <span className="tuner-freq tabular">94</span>
          <span className="tuner-freq tabular">100</span>
          <span className="tuner-freq tabular">108</span>
          <span className="tuner-needle" />
        </div>

        {/* Music App Station Presets */}
        <div className="radio-presets-grid">
          {stations.map((st) => (
            <button
              key={st.id}
              type="button"
              className={`radio-preset-btn ${st.cls}`}
              onClick={st.onClick}
            >
              <span className="radio-preset-freq tabular">{st.freq}</span>
              <span className="radio-preset-name">{st.label}</span>
            </button>
          ))}
        </div>

        {/* Live Media Transport + Audio EQ / Bluetooth */}
        <div className="radio-controls-row">
          <button
            type="button"
            className="hw-key"
            onClick={() => onAction('media-prev')}
            aria-label="Previous track"
            title="Previous track"
          >
            <SkipBack size={12} strokeWidth={2} />
          </button>
          <button
            type="button"
            className="hw-key"
            onClick={() => onAction('media-play-pause')}
            aria-label="Play or pause"
            title="Play / Pause"
          >
            <Play size={12} strokeWidth={2} />
          </button>
          <button
            type="button"
            className="hw-key"
            onClick={() => onAction('media-next')}
            aria-label="Next track"
            title="Next track"
          >
            <SkipForward size={12} strokeWidth={2} />
          </button>
          <button
            type="button"
            className="hw-key"
            onClick={() => onAction('volume-down')}
            aria-label="Volume down"
            title="Volume down"
          >
            <Volume1 size={12} strokeWidth={2} />
          </button>
          <button
            type="button"
            className="hw-key"
            onClick={() => onAction('volume-up')}
            aria-label="Volume up"
            title="Volume up"
          >
            <Volume2 size={12} strokeWidth={2} />
          </button>
          <button
            type="button"
            className="hw-key"
            onClick={() => onAction('volume-mute')}
            aria-label="Mute"
            title="Mute"
          >
            <VolumeX size={12} strokeWidth={2} />
          </button>
          <button
            type="button"
            className="hw-key wide"
            onClick={() => onAction(isAndroid ? 'samsung-dolby' : 'sound-settings')}
            title="Equalizer & Dolby Atmos"
          >
            <Sliders size={11} strokeWidth={2} />
            <span>EQ</span>
          </button>
          {isAndroid && (
            <button
              type="button"
              className="hw-key wide"
              onClick={() => onAction('bt-settings')}
              title="Bluetooth Speakers & Earbuds"
            >
              <Bluetooth size={11} strokeWidth={2} />
              <span>BT</span>
            </button>
          )}
        </div>

        {/* Woven Speaker Grille Bottom */}
        <div className="radio-grille" aria-hidden="true" />
      </div>
    </aside>
  );
}
