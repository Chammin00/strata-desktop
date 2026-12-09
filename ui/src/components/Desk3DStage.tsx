import {
  Camera,
  ExternalLink,
  Gamepad2,
  Radio,
  Sparkles,
  Star,
  Tv,
  Wrench,
} from 'lucide-react';

export type DeskHubId = 'antigravity' | 'tv' | 'radio' | 'xbox' | 'tools' | 'camera';

interface AttachedApp {
  label: string;
  accent?: boolean;
  onClick: () => void;
}

interface Desk3DStation {
  id: DeskHubId;
  title: string;
  subtitle: string;
  image: string;
  accentColor: string;
  badge?: string;
  apps: AttachedApp[];
}

interface Desk3DStageProps {
  onOpenHub: (hub: DeskHubId) => void;
  onAction: (action: string) => void;
  onOpenUrl: (url: string) => void;
  onGameMode: () => void;
  onOpenNotepad: () => void;
  onOpenGoogleBook: () => void;
}

export function Desk3DStage({
  onOpenHub,
  onAction,
  onOpenUrl,
  onGameMode,
  onOpenNotepad,
  onOpenGoogleBook,
}: Desk3DStageProps) {
  const stations: Desk3DStation[] = [
    {
      id: 'antigravity',
      title: '★ Antigravity & Google',
      subtitle: 'Fav App · Google Suite',
      image: './desk-objects/antigravity-3d.jpg',
      accentColor: '#e0b052',
      badge: 'FAV',
      apps: [
        { label: '★ Antigravity', accent: true, onClick: () => onAction('antigravity') },
        { label: 'Gemini', onClick: () => onAction('google-gemini') },
        { label: 'Gmail', onClick: () => onAction('google-gmail') },
        { label: 'Drive', onClick: () => onAction('google-drive') },
        { label: 'All Google', onClick: onOpenGoogleBook },
      ],
    },
    {
      id: 'tv',
      title: 'Mini Desk TV',
      subtitle: 'Streaming & Live TV',
      image: './desk-objects/tv-3d.jpg',
      accentColor: '#f47521',
      apps: [
        { label: 'Crunchyroll', onClick: () => onAction('media-crunchyroll') },
        { label: 'DIRECTV', onClick: () => onAction('media-directv') },
        { label: 'Netflix', onClick: () => onAction('media-netflix') },
        { label: 'Prime', onClick: () => onAction('media-amazon') },
        { label: 'YouTube', onClick: () => onOpenUrl('https://www.youtube.com/@chaseham00') },
      ],
    },
    {
      id: 'radio',
      title: 'Hi-Fi Desk Radio',
      subtitle: 'Music & Spatial Audio',
      image: './desk-objects/radio-3d.jpg',
      accentColor: '#e5a93c',
      apps: [
        { label: 'YT Music', onClick: () => onAction('music-ytmusic') },
        { label: 'Spotify', onClick: () => onAction('music-spotify') },
        { label: 'SoundCloud', onClick: () => onAction('music-soundcloud') },
        { label: 'Dolby EQ', onClick: () => onAction('samsung-dolby') },
      ],
    },
    {
      id: 'xbox',
      title: 'Xbox Series X',
      subtitle: 'Console · Cloud · ROMs',
      image: './desk-objects/xbox-3d.jpg',
      accentColor: '#46d960',
      apps: [
        { label: 'Xbox App', accent: true, onClick: () => onAction('xbox-app') },
        { label: 'Cloud Play', onClick: () => onAction('xbox-cloud') },
        { label: 'ROM Studio', onClick: () => onAction('rom-studio') },
        { label: 'Game Mode', onClick: onGameMode },
      ],
    },
    {
      id: 'tools',
      title: 'Desk Utilities',
      subtitle: 'Stopwatch · Roomba · Tools',
      image: './desk-objects/tools-3d.jpg',
      accentColor: '#52f2b0',
      apps: [
        { label: 'Calc', onClick: () => onAction('calculator') },
        { label: 'Calendar', onClick: () => onAction('calendar') },
        { label: 'Roomba', onClick: () => onAction('roomba-cleanup') },
        { label: 'Notepad', onClick: onOpenNotepad },
      ],
    },
    {
      id: 'camera',
      title: 'Camera Studio',
      subtitle: 'Nest · Blink · Pro Optics',
      image: './desk-objects/camera-3d.jpg',
      accentColor: '#66b2ff',
      apps: [
        { label: 'Nest', onClick: () => onAction('nest-camera') },
        { label: 'Blink', onClick: () => onAction('blink-camera') },
        { label: 'Photo', onClick: () => onAction('camera-photo') },
        { label: 'QR Lens', onClick: () => onAction('camera-lens') },
      ],
    },
  ];

  const renderBadgeIcon = (id: DeskHubId) => {
    switch (id) {
      case 'antigravity':
        return <Star size={11} strokeWidth={2.4} fill="currentColor" />;
      case 'tv':
        return <Tv size={11} strokeWidth={2.2} />;
      case 'radio':
        return <Radio size={11} strokeWidth={2.2} />;
      case 'xbox':
        return <Gamepad2 size={11} strokeWidth={2.2} />;
      case 'tools':
        return <Wrench size={11} strokeWidth={2.2} />;
      case 'camera':
        return <Camera size={11} strokeWidth={2.2} />;
    }
  };

  return (
    <section className="desk-3d-stage" aria-label="3D Desk Objects with Attached Apps">
      {stations.map((st) => (
        <article
          key={st.id}
          className={`desk-3d-station ${st.id === 'antigravity' ? 'fav-station' : ''}`}
          style={{ '--station-accent': st.accentColor } as React.CSSProperties}
        >
          <button
            type="button"
            className="desk-3d-object-btn"
            onClick={() => onOpenHub(st.id)}
            title={`Open ${st.title}`}
          >
            <div className="desk-3d-image-wrap">
              <img src={st.image} alt={st.title} className="desk-3d-img" loading="eager" />
              <span className="desk-3d-contact-shadow" aria-hidden="true" />
              {st.badge && (
                <span className="desk-3d-badge">
                  <Sparkles size={9} strokeWidth={2.4} />
                  {st.badge}
                </span>
              )}
              <span className="desk-3d-open-hint" aria-hidden="true">
                <ExternalLink size={11} strokeWidth={2.2} />
              </span>
            </div>
            <div className="desk-3d-meta">
              <span className="desk-3d-title">
                <span className="desk-3d-ico">{renderBadgeIcon(st.id)}</span>
                <span>{st.title}</span>
              </span>
              <span className="desk-3d-sub">{st.subtitle}</span>
            </div>
          </button>

          <div className="desk-3d-attached-apps" aria-label={`${st.title} attached apps`}>
            {st.apps.map((app) => (
              <button
                key={app.label}
                type="button"
                className={`desk-3d-chip ${app.accent ? 'accent' : ''}`}
                onClick={app.onClick}
              >
                {app.label}
              </button>
            ))}
          </div>
        </article>
      ))}
    </section>
  );
}
