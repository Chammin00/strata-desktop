import { useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Mic, Plus, Search, Sparkles } from 'lucide-react';

export interface DeskBook {
  id: string;
  name: string;
  code: string;
  spineColor: string;
  count: number;
}

interface StudioDeskProps {
  books: DeskBook[];
  timeString: string;
  dateString: string;
  weatherSummary: string;
  batteryPercent: number | null;
  torchEnabled?: boolean;
  isAndroid: boolean;
  onOpenBookcase: (bookId?: string) => void;
  onOpenApps: () => void;
  onOpenNotepad: () => void;
  onOpenCameras: () => void;
  onOpenWeather: () => void;
  onToggleConsole: () => void;
  onGoogleSearch: (query: string) => void;
  onOpenGemini: () => void;
  onVoiceAssistant: () => void;
  onQuickUrl: (url: string) => void;
  onMediaAction: (action: string) => void;
  onRoombaClean: () => void;
}

export function StudioDesk({
  books,
  timeString,
  dateString,
  weatherSummary,
  batteryPercent,
  torchEnabled = false,
  isAndroid,
  onOpenBookcase,
  onOpenApps,
  onOpenNotepad,
  onOpenCameras,
  onOpenWeather,
  onToggleConsole,
  onGoogleSearch,
  onOpenGemini,
  onVoiceAssistant,
  onQuickUrl,
  onMediaAction,
  onRoombaClean,
}: StudioDeskProps) {
  const [searchText, setSearchText] = useState('');
  const [roomZone, setRoomZone] = useState<'desk' | 'media'>('desk');
  const [roombaSweeping, setRoombaSweeping] = useState(false);
  const panStartRef = useRef<{ x: number; y: number } | null>(null);

  const triggerRoomba = () => {
    setRoombaSweeping(true);
    onRoombaClean();
    window.setTimeout(() => setRoombaSweeping(false), 1800);
  };

  const handlePanStart = (e: React.TouchEvent) => {
    if (e.touches.length !== 1) return;
    panStartRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
  };

  const handlePanEnd = (e: React.TouchEvent) => {
    if (!panStartRef.current || e.changedTouches.length === 0) return;
    const dx = e.changedTouches[0].clientX - panStartRef.current.x;
    const dy = e.changedTouches[0].clientY - panStartRef.current.y;
    panStartRef.current = null;
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.25) {
      setRoomZone(dx < 0 ? 'media' : 'desk');
    }
  };

  return (
    <div
      className="room-desk-scene"
      aria-label="Cham GUI Interactive Studio Desk"
      onTouchStart={handlePanStart}
      onTouchEnd={handlePanEnd}
    >
      {/* Subtle wall ambient glow behind monitors */}
      <div className="room-wall-glow" aria-hidden="true" />

      {/* Room Pan Switcher: Command Desk <-> Media TV Wall */}
      <div className="room-pan-bar">
        <button
          type="button"
          className={`room-pan-pill ${roomZone === 'desk' ? 'active' : ''}`}
          onClick={() => setRoomZone('desk')}
        >
          <ChevronLeft size={12} strokeWidth={2.2} />
          <span>Command Desk</span>
        </button>
        <button
          type="button"
          className={`room-pan-pill ${roomZone === 'media' ? 'active' : ''}`}
          onClick={() => setRoomZone('media')}
        >
          <span>Media Lounge</span>
          <ChevronRight size={12} strokeWidth={2.2} />
        </button>
      </div>

      {roomZone === 'media' ? (
        <div className="media-lounge-stage">
          <div className="media-cinema-tv">
            <div className="media-tv-head">
              <span className="media-tv-badge">CHAM MEDIA WALL</span>
              <span className="media-tv-clock tabular">{timeString}</span>
            </div>

            <div className="media-app-posters">
              <button
                type="button"
                className="media-poster crunchyroll"
                onClick={() => onMediaAction('media-crunchyroll')}
              >
                <span className="poster-mark">CR</span>
                <span className="poster-title">Crunchyroll</span>
                <span className="poster-sub">Anime</span>
              </button>

              <button
                type="button"
                className="media-poster directv"
                onClick={() => onMediaAction('media-directv')}
              >
                <span className="poster-mark">DTV</span>
                <span className="poster-title">DIRECTV</span>
                <span className="poster-sub">Live TV & Sports</span>
              </button>

              <button
                type="button"
                className="media-poster netflix"
                onClick={() => onMediaAction('media-netflix')}
              >
                <span className="poster-mark">N</span>
                <span className="poster-title">Netflix</span>
                <span className="poster-sub">Movies & Series</span>
              </button>

              <button
                type="button"
                className="media-poster amazon"
                onClick={() => onMediaAction('media-amazon')}
              >
                <span className="poster-mark">prime</span>
                <span className="poster-title">Amazon Prime</span>
                <span className="poster-sub">Prime Video</span>
              </button>

              <button
                type="button"
                className="media-poster youtube"
                onClick={() => onQuickUrl('https://www.youtube.com/@chaseham00')}
              >
                <span className="poster-mark">YT</span>
                <span className="poster-title">Chase YouTube</span>
                <span className="poster-sub">Channel</span>
              </button>

              <button
                type="button"
                className="media-poster yttv"
                onClick={() => onMediaAction('media-yttv')}
              >
                <span className="poster-mark">TV</span>
                <span className="poster-title">YouTube TV</span>
                <span className="poster-sub">Live Channels</span>
              </button>

              <button
                type="button"
                className="media-poster twitch"
                onClick={() => onQuickUrl('https://www.twitch.tv')}
              >
                <span className="poster-mark">TW</span>
                <span className="poster-title">Twitch</span>
                <span className="poster-sub">Live Streams</span>
              </button>

              <button
                type="button"
                className="media-poster ytmusic"
                onClick={() => onQuickUrl('https://music.youtube.com')}
              >
                <span className="poster-mark">♫</span>
                <span className="poster-title">YT Music</span>
                <span className="poster-sub">Audio</span>
              </button>
            </div>
          </div>
          <div className="media-room-shelf">
            <button
              type="button"
              className="shelf-prop prop-xbox"
              onClick={() => onOpenBookcase('studio')}
              title="Xbox Series X — Open 3D & Gaming"
            >
              <span className="xbox-tower">
                <span className="xbox-vent" />
                <span className="xbox-led" />
              </span>
              <span className="prop-label">Xbox</span>
            </button>

            <button
              type="button"
              className="shelf-prop prop-remotes"
              onClick={onToggleConsole}
              title="REMOTES Box — Open Fold Control Panel"
            >
              <span className="remotes-box">REMOTES</span>
              <span className="prop-label">Controls</span>
            </button>

            <button
              type="button"
              className="shelf-prop prop-switch"
              onClick={() => onOpenBookcase('emulators')}
              title="Handheld Console — Open Emulators"
            >
              <span className="switch-mini">
                <span className="joy-l" />
                <span className="joy-screen" />
                <span className="joy-r" />
              </span>
              <span className="prop-label">Emulators</span>
            </button>

            <button
              type="button"
              className="shelf-prop prop-echo"
              onClick={onVoiceAssistant}
              title="Smart Speaker — Voice AI / Gemini"
            >
              <span className="echo-puck" />
              <span className="prop-label">Voice AI</span>
            </button>

            <button
              type="button"
              className={`shelf-prop prop-roomba ${roombaSweeping ? 'sweeping' : ''}`}
              onClick={triggerRoomba}
              title="Roomba Cleanup — Sweep & Optimize"
            >
              <span className="roomba-mini-disc">
                <span className="roomba-mini-led" />
              </span>
              <span className="prop-label">{roombaSweeping ? 'Sweeping...' : 'Roomba'}</span>
            </button>
          </div>
          <div className="media-oak-floor" aria-hidden="true" />
        </div>
      ) : (
      <>

      {/* UPPER TIER: Bookcase + Ultrawide Monitor + Gaming Monitor */}
      <div className="room-upper-tier">
        {/* Bookcase holding all user books/binders */}
        <button
          type="button"
          className="desk-bookcase"
          onClick={() => onOpenBookcase()}
          title="Open Bookcase (View & Add Custom Books)"
        >
          <div className="bookcase-top-trim">
            <span className="bookcase-label">BOOKCASE</span>
            <span className="bookcase-add-hint">
              <Plus size={10} strokeWidth={2.5} />
              <span>{books.length}</span>
            </span>
          </div>
          <div className="bookcase-shelf">
            {books.slice(0, 7).map((book) => (
              <span
                key={book.id}
                className="mini-book-spine"
                style={{ backgroundColor: book.spineColor }}
                title={book.name}
              >
                <span className="mini-spine-band" />
              </span>
            ))}
          </div>
          <div className="bookcase-plank" />
          <span className="desk-obj-caption">Tap to open books</span>
        </button>

        {/* Center Ultrawide Monitor — Clock, Weather, Google Search & Gemini */}
        <div className="desk-monitor ultrawide">
          <div className="monitor-bezel">
            <div className="monitor-screen-content">
              <div className="monitor-status-row">
                <button type="button" className="monitor-clock-btn" onClick={onOpenWeather}>
                  <span className="monitor-time tabular">{timeString}</span>
                  <span className="monitor-date">{dateString}</span>
                </button>
                <button type="button" className="monitor-wx-chip tabular" onClick={onOpenWeather}>
                  {weatherSummary || 'Weather'}
                  {batteryPercent !== null ? ` · ${batteryPercent}%` : ''}
                </button>
              </div>

              <form
                className="monitor-search-row"
                onSubmit={(e) => {
                  e.preventDefault();
                  onGoogleSearch(searchText);
                  setSearchText('');
                }}
              >
                <Search size={13} strokeWidth={2} className="monitor-search-ico" />
                <input
                  type="text"
                  value={searchText}
                  onChange={(e) => setSearchText(e.target.value)}
                  placeholder="Search Google..."
                  aria-label="Search Google"
                />
                {isAndroid && (
                  <button
                    type="button"
                    className="monitor-mic-btn"
                    onClick={onVoiceAssistant}
                    aria-label="Voice AI"
                    title="Voice AI"
                  >
                    <Mic size={13} strokeWidth={2} />
                  </button>
                )}
                <button
                  type="button"
                  className="monitor-gem-btn"
                  onClick={onOpenGemini}
                  title="Open Gemini"
                >
                  <Sparkles size={12} strokeWidth={2} />
                  <span>Gemini</span>
                </button>
              </form>
            </div>
          </div>
          <div className="monitor-stand" aria-hidden="true" />
        </div>

        {/* Right Gaming Hub Monitor — Media, YouTube, Twitch & Cameras */}
        <div className="desk-monitor gaming-hub">
          <div className="monitor-bezel">
            <div className="gaming-hub-screen">
              <span className="hub-eyebrow">MEDIA & LIVE</span>
              <div className="hub-tile-grid">
                <button
                  type="button"
                  className="hub-mini-tile yt"
                  onClick={() => onQuickUrl('https://www.youtube.com/@chaseham00')}
                >
                  YouTube
                </button>
                <button
                  type="button"
                  className="hub-mini-tile tw"
                  onClick={() => onQuickUrl('https://www.twitch.tv')}
                >
                  Twitch
                </button>
                <button
                  type="button"
                  className="hub-mini-tile cam"
                  onClick={onOpenCameras}
                >
                  Cameras
                </button>
                <button
                  type="button"
                  className="hub-mini-tile gh"
                  onClick={() => onQuickUrl('https://github.com/Chammin00')}
                >
                  GitHub
                </button>
              </div>
            </div>
          </div>
          <div className="monitor-stand" aria-hidden="true" />
        </div>
      </div>

      {/* LOWER TIER: Open Dark Studio Table with Red-Stitched Gaming Mat & Interactive Objects */}
      <div className="room-tabletop">
        <div className="table-red-stitch-edge" aria-hidden="true" />

        <div className="table-objects-grid">
          {/* Left: Meta Quest 3 VR Headset -> 3D & Gaming */}
          <button
            type="button"
            className="table-object obj-quest"
            onClick={() => onOpenBookcase('studio')}
            title="Meta Quest 3 — Open 3D & Gaming"
          >
            <svg viewBox="0 0 88 46" className="obj-svg" aria-hidden="true">
              <defs>
                <linearGradient id="q3-body" x1="10" y1="6" x2="78" y2="40" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#F1F3F7" />
                  <stop offset="100%" stopColor="#BCC3CE" />
                </linearGradient>
              </defs>
              <path d="M16 14C16 9 20 7 26 7H62C68 7 72 9 72 14V30C72 36 67 39 60 39H51L44 33L37 39H28C21 39 16 36 16 30V14Z" fill="url(#q3-body)" stroke="#8B93A1" strokeWidth="1.4" />
              <rect x="24" y="16" width="8" height="14" rx="4" fill="#1C2028" />
              <rect x="40" y="16" width="8" height="14" rx="4" fill="#1C2028" />
              <rect x="56" y="16" width="8" height="14" rx="4" fill="#1C2028" />
              <circle cx="44" cy="21" r="2" fill="#4B9CFF" />
            </svg>
            <span className="obj-label">3D & Gaming</span>
          </button>

          {/* Front Left: Red Gaming Controller -> Emulators */}
          <button
            type="button"
            className="table-object obj-controller"
            onClick={() => onOpenBookcase('emulators')}
            title="Red Controller — Open Emulators"
          >
            <svg viewBox="0 0 88 52" className="obj-svg" aria-hidden="true">
              <defs>
                <linearGradient id="pad-red" x1="12" y1="8" x2="76" y2="46" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#F2545B" />
                  <stop offset="100%" stopColor="#8E1924" />
                </linearGradient>
              </defs>
              <path d="M25 12H63C71 12 77 19 75 29L72 40C70 46 64 48 59 44L52 37H36L29 44C24 48 18 46 16 40L13 29C11 19 17 12 25 12Z" fill="url(#pad-red)" stroke="#FF8A90" strokeOpacity="0.45" strokeWidth="1.2" />
              <path d="M26 20V30M21 25H31" stroke="#181A20" strokeWidth="3" strokeLinecap="round" />
              <circle cx="58" cy="22" r="2.6" fill="#FFE07D" />
              <circle cx="64" cy="26" r="2.6" fill="#52E5A8" />
              <circle cx="58" cy="30" r="2.6" fill="#6EC6FF" />
              <circle cx="52" cy="26" r="2.6" fill="#FF92A5" />
            </svg>
            <span className="obj-label">Emulators</span>
          </button>

          {/* Center: Gaming Laptop (Cosmic Screen) -> All Apps */}
          <button
            type="button"
            className="table-object obj-laptop"
            onClick={onOpenApps}
            title="Gaming Laptop — Open All Apps & App List"
          >
            <svg viewBox="0 0 120 74" className="obj-svg laptop-svg" aria-hidden="true">
              <defs>
                <linearGradient id="lap-cosmic" x1="20" y1="6" x2="100" y2="48" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#1A2C6B" />
                  <stop offset="45%" stopColor="#4F3B8F" />
                  <stop offset="100%" stopColor="#E07B39" />
                </linearGradient>
              </defs>
              {/* Screen */}
              <rect x="20" y="6" width="80" height="44" rx="4" fill="#14171E" stroke="#4D5566" strokeWidth="1.6" />
              <rect x="24" y="10" width="72" height="36" rx="2" fill="url(#lap-cosmic)" />
              <circle cx="66" cy="24" r="9" fill="#FFBE55" fillOpacity="0.9" />
              <path d="M24 46L44 31L62 41L78 33L96 46H24Z" fill="#181D2B" fillOpacity="0.82" />
              {/* Keyboard Deck */}
              <path d="M16 52H104L114 68H6L16 52Z" fill="#262A34" stroke="#4D5566" strokeWidth="1.2" />
              <rect x="22" y="55" width="76" height="8" rx="1.5" fill="#14171F" />
              <rect x="50" y="64.5" width="20" height="2" rx="1" fill="#4B9CFF" />
            </svg>
            <span className="obj-label">All Apps</span>
          </button>

          {/* Front Left-Center: Yellow Sticky Notes -> Desk Pad */}
          <button
            type="button"
            className="table-object obj-sticky"
            onClick={onOpenNotepad}
            title="Sticky Notes — Open Desk Pad"
          >
            <svg viewBox="0 0 58 54" className="obj-svg" aria-hidden="true">
              <rect x="9" y="8" width="40" height="38" rx="3" fill="#F2D15B" transform="rotate(-6 29 27)" stroke="#C79F28" strokeWidth="1.2" />
              <path d="M16 20H40M16 27H36M16 34H32" stroke="#7A6216" strokeWidth="1.6" strokeLinecap="round" transform="rotate(-6 29 27)" />
            </svg>
            <span className="obj-label">Notes</span>
          </button>

          {/* Right: Red CompTIA Security+ Study Book -> Certs & Labs */}
          <button
            type="button"
            className="table-object obj-secbook"
            onClick={() => onOpenBookcase('certs')}
            title="Security+ Study Book — Open Certs & Labs"
          >
            <svg viewBox="0 0 84 54" className="obj-svg" aria-hidden="true">
              <path d="M16 14L62 8L72 38L24 46L16 14Z" fill="#B82935" stroke="#E8646F" strokeWidth="1.2" />
              <path d="M24 46L72 38V42L24 50V46Z" fill="#EDE6D6" />
              <text x="31" y="30" fill="#FFF4F4" fontSize="8" fontWeight="700" transform="rotate(-8 31 30)">SEC+</text>
            </svg>
            <span className="obj-label">Certs & Labs</span>
          </button>

          {/* Front Right: 3D Studio Camera -> Camera Studio Hub (Photo, Video, Flashlight, Lens, Nest & Blink) */}
          <button
            type="button"
            className={`table-object obj-camera3d ${torchEnabled ? 'torch-lit' : ''}`}
            onClick={onOpenCameras}
            title="3D Studio Camera — Photo, Video, Flashlight, Lens, Expert RAW, Nest & Blink"
          >
            <svg viewBox="0 0 96 66" className="obj-svg camera3d-svg" aria-hidden="true">
              <defs>
                <linearGradient id="cam3d-body" x1="12" y1="12" x2="84" y2="58" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#3B414F" />
                  <stop offset="45%" stopColor="#232731" />
                  <stop offset="100%" stopColor="#12141A" />
                </linearGradient>
                <linearGradient id="cam3d-top" x1="20" y1="6" x2="72" y2="20" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#565F73" />
                  <stop offset="100%" stopColor="#272C37" />
                </linearGradient>
                <linearGradient id="cam3d-brass" x1="30" y1="18" x2="66" y2="54" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#FFE39B" />
                  <stop offset="50%" stopColor="#C9A45C" />
                  <stop offset="100%" stopColor="#7C5A21" />
                </linearGradient>
                <radialGradient id="cam3d-glass" cx="44%" cy="40%" r="55%">
                  <stop offset="0%" stopColor="#7CC4FF" stopOpacity="0.92" />
                  <stop offset="35%" stopColor="#25548F" />
                  <stop offset="72%" stopColor="#0E1B33" />
                  <stop offset="100%" stopColor="#070A12" />
                </radialGradient>
              </defs>
              {/* Camera Top Prism / Viewfinder */}
              <path d="M29 14L35 7H61L67 14H29Z" fill="url(#cam3d-top)" stroke="#6B748A" strokeWidth="1" />
              {/* Shutter Dial */}
              <rect x="69" y="10" width="11" height="4" rx="1.5" fill="url(#cam3d-brass)" />
              {/* Main 3D Machined Body */}
              <rect x="12" y="14" width="72" height="44" rx="9" fill="url(#cam3d-body)" stroke="#555E70" strokeWidth="1.4" />
              {/* Textured Grip Left */}
              <rect x="14" y="20" width="12" height="32" rx="4" fill="#171A21" stroke="#343A47" strokeWidth="0.9" />
              {/* Live Flash LED */}
              <rect
                x="69"
                y="20"
                width="10"
                height="6"
                rx="2"
                fill={torchEnabled ? '#FFE680' : '#4C5364'}
                stroke={torchEnabled ? '#FFAE2B' : '#2C303A'}
                strokeWidth="1"
              />
              {/* Red REC Tally Light */}
              <circle cx="24" cy="21" r="2.2" fill="#E05A5A" />
              {/* 3D Protruding Lens Barrel */}
              <circle cx="48" cy="36" r="18" fill="#11141B" stroke="url(#cam3d-brass)" strokeWidth="2.2" />
              <circle cx="48" cy="36" r="13.8" fill="#1B202C" stroke="#424B5E" strokeWidth="1.2" />
              <circle cx="48" cy="36" r="10.2" fill="url(#cam3d-glass)" />
              {/* Specular Optical Glint */}
              <ellipse cx="44" cy="32" rx="3.4" ry="2" transform="rotate(-25 44 32)" fill="#E6F5FF" fillOpacity="0.82" />
              <circle cx="52" cy="40" r="1.4" fill="#5CF2C2" fillOpacity="0.7" />
            </svg>
            <span className="obj-label">{torchEnabled ? 'Camera · Flash ON' : '3D Camera'}</span>
          </button>

          {/* Front Right: Smart Remote -> Fold Control Panel */}
          <button
            type="button"
            className="table-object obj-remote"
            onClick={onToggleConsole}
            title="Control Remote — Open Fold Control Panel & Samsung Pro"
          >
            <svg viewBox="0 0 64 52" className="obj-svg" aria-hidden="true">
              <rect x="20" y="6" width="24" height="40" rx="6" fill="#E6EAF0" stroke="#9EA6B5" strokeWidth="1.3" />
              <circle cx="32" cy="18" r="6" fill="#232833" />
              <circle cx="32" cy="18" r="2.2" fill="#38D185" />
              <rect x="25" y="29" width="6" height="4" rx="1.5" fill="#464E5E" />
              <rect x="33" y="29" width="6" height="4" rx="1.5" fill="#464E5E" />
              <rect x="25" y="36" width="14" height="3.5" rx="1.5" fill="#C9A45C" />
            </svg>
            <span className="obj-label">Controls</span>
          </button>

          {/* 3D Roomba Cleanup Bot -> Auto-Sort Apps + Device Care / Storage Cleanup */}
          <button
            type="button"
            className={`table-object obj-roomba ${roombaSweeping ? 'sweeping' : ''}`}
            onClick={triggerRoomba}
            title="Roomba Cleanup — Auto-Sort Apps & Run Device Care / Storage Cleanup"
          >
            <svg viewBox="0 0 84 56" className="obj-svg roomba-svg" aria-hidden="true">
              <defs>
                <radialGradient id="roomba-top" cx="46%" cy="38%" r="58%">
                  <stop offset="0%" stopColor="#464D5E" />
                  <stop offset="55%" stopColor="#1E222B" />
                  <stop offset="100%" stopColor="#0E1015" />
                </radialGradient>
              </defs>
              {/* Side Sweeper Brush */}
              <path d="M12 36L4 42M12 36L5 31M12 36L11 45" stroke="#38D185" strokeWidth="1.8" strokeLinecap="round" />
              {/* 3D Disc Chassis */}
              <ellipse cx="44" cy="34" rx="31" ry="15" fill="#0B0D12" />
              <ellipse cx="44" cy="30" rx="31" ry="15" fill="url(#roomba-top)" stroke="#626B80" strokeWidth="1.4" />
              {/* Inner Brushed Trim Ring */}
              <ellipse cx="44" cy="30" rx="20" ry="9.5" fill="none" stroke="#C9A45C" strokeOpacity="0.65" strokeWidth="1.2" />
              {/* Glowing Green CLEAN Button */}
              <ellipse cx="44" cy="30" rx="8.5" ry="4.4" fill="#172A22" stroke="#38D185" strokeWidth="1.6" />
              <circle cx="44" cy="30" r="2.2" fill="#38D185" />
            </svg>
            <span className="obj-label">{roombaSweeping ? 'Sweeping...' : 'Roomba Clean'}</span>
          </button>
        </div>
      </div>
      </>
      )}
    </div>
  );
}
