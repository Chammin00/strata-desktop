import { useState } from 'react';
import {
  Aperture,
  Bell,
  Camera,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Flashlight,
  Image,
  Plus,
  ScanLine,
  Sparkles,
  SwitchCamera,
  Video,
  X,
} from 'lucide-react';

export interface CameraFeed {
  id: string;
  name: string;
  brand: 'nest' | 'blink' | 'custom';
  location: string;
  action: string;
  webUrl: string;
  streamUrl?: string;
}

interface CameraWidgetProps {
  onLaunchCamera: (feed: CameraFeed) => void;
  onSmartHomeAction?: (action: string) => void;
  onCameraAction?: (action: string) => void;
  torchEnabled?: boolean;
  keepAwake?: boolean;
  isAndroid?: boolean;
  onClose?: () => void;
  compact?: boolean;
}

const CAMERAS_STORAGE_KEY = 'cham.cameras.v1';

const DEFAULT_CAMERAS: CameraFeed[] = [
  {
    id: 'nest-doorbell',
    name: 'Google Nest Doorbell',
    brand: 'nest',
    location: 'Front Door',
    action: 'nest-camera',
    webUrl: 'https://home.google.com/cameras',
  },
  {
    id: 'blink-cam',
    name: 'Blink Camera',
    brand: 'blink',
    location: 'Yard / Driveway',
    action: 'blink-camera',
    webUrl: 'https://www.amazon.com/blink',
  },
];

function loadCameras(): CameraFeed[] {
  try {
    const raw = window.localStorage.getItem(CAMERAS_STORAGE_KEY);
    if (!raw) return DEFAULT_CAMERAS;
    const parsed = JSON.parse(raw) as CameraFeed[];
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_CAMERAS;
  } catch {
    return DEFAULT_CAMERAS;
  }
}

export function CameraWidget({
  onLaunchCamera,
  onSmartHomeAction,
  onCameraAction,
  torchEnabled = false,
  keepAwake = false,
  isAndroid = false,
  onClose,
  compact = false,
}: CameraWidgetProps) {
  const [feeds, setFeeds] = useState<CameraFeed[]>(loadCameras);
  const [activeIndex, setActiveIndex] = useState(0);
  const [adding, setAdding] = useState(false);
  const [editingStream, setEditingStream] = useState(false);
  const [streamInput, setStreamInput] = useState('');
  const [draftName, setDraftName] = useState('');
  const [draftLocation, setDraftLocation] = useState('');
  const [draftUrl, setDraftUrl] = useState('');

  const activeFeed = feeds[activeIndex] ?? feeds[0];

  const persistFeeds = (next: CameraFeed[]) => {
    setFeeds(next);
    try {
      window.localStorage.setItem(CAMERAS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const stepFeed = (delta: number) => {
    setEditingStream(false);
    setActiveIndex((prev) => (prev + delta + feeds.length) % feeds.length);
  };

  const handleSaveStream = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = streamInput.trim();
    const next = feeds.map((f, idx) =>
      idx === activeIndex ? { ...f, streamUrl: cleaned || undefined } : f
    );
    persistFeeds(next);
    setEditingStream(false);
  };

  const renderInlineStream = (url: string) => {
    const lower = url.toLowerCase();
    if (/\.(mjpg|mjpeg|jpg|jpeg|png|webp)(\?|$)/i.test(lower) || lower.includes('/mjpeg') || lower.includes('/snapshot')) {
      return <img src={url} alt={activeFeed.name} className="camera-inline-media" />;
    }
    if (/\.(mp4|webm|ogg)(\?|$)/i.test(lower)) {
      return <video src={url} className="camera-inline-media" autoPlay muted playsInline loop />;
    }
    return (
      <iframe
        src={url}
        title={activeFeed.name}
        className="camera-inline-frame"
        allow="autoplay; fullscreen; picture-in-picture"
        referrerPolicy="no-referrer"
      />
    );
  };

  const handleAddFeed = (e: React.FormEvent) => {
    e.preventDefault();
    const name = draftName.trim();
    if (!name) return;
    const nextFeed: CameraFeed = {
      id: `cam-${Date.now()}`,
      name,
      brand: 'custom',
      location: draftLocation.trim() || 'Camera Feed',
      action: 'custom-camera',
      webUrl: draftUrl.trim() || 'https://home.google.com/cameras',
      streamUrl: draftUrl.trim() || undefined,
    };
    const next = [...feeds, nextFeed];
    persistFeeds(next);
    setActiveIndex(next.length - 1);
    setDraftName('');
    setDraftLocation('');
    setDraftUrl('');
    setAdding(false);
  };

  return (
    <aside className={`camera-widget ${compact ? 'compact' : ''}`} aria-label="Security Cameras Quick View">
      <div className="camera-head">
        <div className="camera-head-left">
          <span className="camera-live-dot" aria-hidden="true" />
          <span className="camera-head-title">CAMERAS</span>
          <span className="camera-count tabular">
            {activeIndex + 1}/{feeds.length}
          </span>
        </div>

        <div className="camera-head-actions">
          <button
            type="button"
            className="weather-mini-btn"
            onClick={() => stepFeed(-1)}
            aria-label="Previous camera video"
            title="Previous camera"
          >
            <ChevronLeft size={12} strokeWidth={2.2} />
          </button>
          <button
            type="button"
            className="weather-mini-btn"
            onClick={() => stepFeed(1)}
            aria-label="Next camera video"
            title="Next camera"
          >
            <ChevronRight size={12} strokeWidth={2.2} />
          </button>
          <button
            type="button"
            className="weather-mini-btn"
            onClick={() => setAdding((a) => !a)}
            aria-label="Add camera feed"
            title="Add camera"
          >
            <Plus size={11} strokeWidth={2.2} />
          </button>
          {onClose && (
            <button
              type="button"
              className="weather-mini-btn"
              onClick={onClose}
              aria-label="Close camera view"
              title="Close"
            >
              <X size={11} strokeWidth={2.2} />
            </button>
          )}
        </div>
      </div>

      {adding ? (
        <form className="camera-add-form" onSubmit={handleAddFeed}>
          <input
            type="text"
            value={draftName}
            onChange={(e) => setDraftName(e.target.value)}
            placeholder="Camera name (e.g. Garage Blink)"
            required
          />
          <input
            type="text"
            value={draftLocation}
            onChange={(e) => setDraftLocation(e.target.value)}
            placeholder="Location (optional)"
          />
          <input
            type="text"
            value={draftUrl}
            onChange={(e) => setDraftUrl(e.target.value)}
            placeholder="Inline go2rtc / WebRTC / MJPEG stream URL"
          />
          <div className="camera-add-actions">
            <button type="button" className="metal-btn" onClick={() => setAdding(false)}>
              Cancel
            </button>
            <button type="submit" className="brass-button">
              Save
            </button>
          </div>
        </form>
      ) : editingStream ? (
        <form className="camera-add-form" onSubmit={handleSaveStream}>
          <input
            type="text"
            value={streamInput}
            onChange={(e) => setStreamInput(e.target.value)}
            placeholder="http://127.0.0.1:1984/stream.html?src=doorbell"
          />
          <div className="camera-add-actions">
            <button type="button" className="metal-btn" onClick={() => setEditingStream(false)}>
              Cancel
            </button>
            <button type="submit" className="brass-button">
              Embed Stream
            </button>
          </div>
        </form>
      ) : (
        <>
          <div className={`camera-viewport brand-${activeFeed.brand} ${activeFeed.streamUrl ? 'has-stream' : ''}`}>
            <button
              type="button"
              className="camera-nav-overlay left"
              onClick={() => stepFeed(-1)}
              aria-label="Previous camera video"
            >
              <ChevronLeft size={18} strokeWidth={2.2} />
            </button>

            {activeFeed.streamUrl ? (
              <div className="camera-inline-stage">
                {renderInlineStream(activeFeed.streamUrl)}
              </div>
            ) : (
              <div className="camera-viewport-center" onClick={() => onLaunchCamera(activeFeed)}>
                <div className="camera-badge-icon">
                  {activeFeed.brand === 'nest' ? (
                    <Bell size={22} strokeWidth={1.8} />
                  ) : (
                    <Video size={22} strokeWidth={1.8} />
                  )}
                </div>
                <span className="camera-feed-name">{activeFeed.name}</span>
                <span className="camera-feed-loc">{activeFeed.location}</span>
                <span className="camera-tap-pill">
                  <span>Open Live View</span>
                  <ExternalLink size={11} strokeWidth={2} />
                </span>
              </div>
            )}

            <button
              type="button"
              className="camera-nav-overlay right"
              onClick={() => stepFeed(1)}
              aria-label="Next camera video"
            >
              <ChevronRight size={18} strokeWidth={2.2} />
            </button>
          </div>

          <div className="camera-quick-pills">
            {feeds.map((feed, idx) => (
              <button
                key={feed.id}
                type="button"
                className={`camera-quick-chip ${idx === activeIndex ? 'active' : ''}`}
                onClick={() => {
                  setEditingStream(false);
                  setActiveIndex(idx);
                }}
              >
                {feed.brand === 'nest' ? 'Nest Doorbell' : feed.brand === 'blink' ? 'Blink' : feed.name}
              </button>
            ))}
            <button
              type="button"
              className="camera-quick-chip"
              onClick={() => {
                setStreamInput(activeFeed.streamUrl ?? '');
                setEditingStream(true);
              }}
              title="Paste a local go2rtc / Home Assistant / MJPEG stream URL to view inline without opening a browser"
            >
              {activeFeed.streamUrl ? 'Edit Stream' : 'Set Stream'}
            </button>
            {onSmartHomeAction && (
              <button
                type="button"
                className="camera-quick-chip"
                onClick={() => onSmartHomeAction('google-home')}
              >
                Google Home
              </button>
            )}
          </div>

          {!compact && onCameraAction && (
            <div className="camera-studio-tools" aria-label="Camera Studio Controls">
              <button
                type="button"
                className="cam-tool-btn"
                onClick={() => onCameraAction('camera-photo')}
              >
                <Camera size={15} strokeWidth={1.9} />
                <span>Photo</span>
              </button>
              <button
                type="button"
                className="cam-tool-btn"
                onClick={() => onCameraAction('camera-video')}
              >
                <Video size={15} strokeWidth={1.9} />
                <span>Video</span>
              </button>
              {isAndroid ? (
                <>
                  <button
                    type="button"
                    className="cam-tool-btn"
                    onClick={() => onCameraAction('camera-selfie')}
                  >
                    <SwitchCamera size={15} strokeWidth={1.9} />
                    <span>Selfie</span>
                  </button>
                  <button
                    type="button"
                    className={`cam-tool-btn ${torchEnabled ? 'lit' : ''}`}
                    onClick={() => onCameraAction('toggle-torch')}
                  >
                    <Flashlight size={15} strokeWidth={1.9} />
                    <span>{torchEnabled ? 'Flash ON' : 'Flashlight'}</span>
                  </button>
                  <button
                    type="button"
                    className="cam-tool-btn"
                    onClick={() => onCameraAction('camera-lens')}
                  >
                    <ScanLine size={15} strokeWidth={1.9} />
                    <span>QR / Lens</span>
                  </button>
                  <button
                    type="button"
                    className="cam-tool-btn"
                    onClick={() => onCameraAction('camera-raw')}
                  >
                    <Aperture size={15} strokeWidth={1.9} />
                    <span>Expert RAW</span>
                  </button>
                  <button
                    type="button"
                    className="cam-tool-btn"
                    onClick={() => onCameraAction('gallery')}
                  >
                    <Image size={15} strokeWidth={1.9} />
                    <span>Gallery</span>
                  </button>
                  <button
                    type="button"
                    className={`cam-tool-btn ${keepAwake ? 'lit' : ''}`}
                    onClick={() => onCameraAction('toggle-awake')}
                  >
                    <Sparkles size={15} strokeWidth={1.9} />
                    <span>{keepAwake ? 'Tripod ON' : 'Flex Tripod'}</span>
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    className="cam-tool-btn"
                    onClick={() => onCameraAction('camera-obs')}
                  >
                    <Aperture size={15} strokeWidth={1.9} />
                    <span>OBS Studio</span>
                  </button>
                  <button
                    type="button"
                    className="cam-tool-btn"
                    onClick={() => onCameraAction('gallery')}
                  >
                    <Image size={15} strokeWidth={1.9} />
                    <span>Photos</span>
                  </button>
                </>
              )}
            </div>
          )}
        </>
      )}
    </aside>
  );
}
