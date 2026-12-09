import { useCallback, useEffect, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Power,
  Settings,
  Tv,
  Volume1,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { getApiBase } from '../utils/apiBase';
import { playBrassClick } from '../utils/soundFx';

export interface MediaChannel {
  num: string;
  key: string;
  name: string;
  tagline: string;
  url: string;
  accent: string;
  iconUrl: string;
}

interface HomeTvDevice {
  id: string;
  name: string;
  brand: 'lg' | 'sony' | 'firetv';
  ip: string;
  mac?: string;
  psk?: string;
  clientKey?: string;
}


const CHANNELS: MediaChannel[] = [
  { num: '01', key: 'ytmusic', name: 'YouTube Music', tagline: 'Focus Audio', url: 'https://music.youtube.com', accent: '#C9342F', iconUrl: 'https://www.google.com/s2/favicons?domain=music.youtube.com&sz=128' },
  { num: '02', key: 'youtube', name: 'YouTube', tagline: 'Videos & Tech', url: 'https://www.youtube.com', accent: '#D92D20', iconUrl: 'https://www.google.com/s2/favicons?domain=youtube.com&sz=128' },
  { num: '03', key: 'twitch', name: 'Twitch', tagline: 'Live Streams', url: 'https://www.twitch.tv', accent: '#7C4DFF', iconUrl: 'https://www.google.com/s2/favicons?domain=twitch.tv&sz=128' },
  { num: '04', key: 'netflix', name: 'Netflix', tagline: 'Series & Cinema', url: 'https://www.netflix.com', accent: '#B91C1C', iconUrl: 'https://www.google.com/s2/favicons?domain=netflix.com&sz=128' },
  { num: '05', key: 'prime', name: 'Prime Video', tagline: 'Movies & Originals', url: 'https://www.amazon.com/gp/video/storefront', accent: '#1D74B8', iconUrl: 'https://www.google.com/s2/favicons?domain=primevideo.com&sz=128' },
  { num: '06', key: 'crunchyroll', name: 'Crunchyroll', tagline: 'Anime', url: 'https://www.crunchyroll.com', accent: '#D96B16', iconUrl: 'https://www.google.com/s2/favicons?domain=crunchyroll.com&sz=128' },
  { num: '07', key: 'spotify', name: 'Spotify', tagline: 'Music & Podcasts', url: 'https://open.spotify.com', accent: '#1E8E4E', iconUrl: 'https://www.google.com/s2/favicons?domain=spotify.com&sz=128' },
];

interface MiniTvWidgetProps {
  onOpenChannel: (url: string, name: string) => void;
}

export function MiniTvWidget({ onOpenChannel }: MiniTvWidgetProps) {
  const [devices, setDevices] = useState<HomeTvDevice[]>([]);
  const [selectedTarget, setSelectedTarget] = useState<string>(() =>
    localStorage.getItem('strata.pc.tvTarget') || 'lg-1'
  );
  const [channelIdx, setChannelIdx] = useState<number>(() => {
    const saved = Number(localStorage.getItem('strata.pc.tvChannel') ?? '0');
    return Number.isFinite(saved) && saved >= 0 && saved < CHANNELS.length ? saved : 0;
  });
  const [powerOn, setPowerOn] = useState<boolean>(true);
  const [zapping, setZapping] = useState<boolean>(false);
  const [statusMsg, setStatusMsg] = useState<string>('');
  const [setupOpen, setSetupOpen] = useState<boolean>(false);

  const loadDevices = useCallback(async () => {
    try {
      const res = await fetch(`${getApiBase()}/api/tvs`);
      if (!res.ok) return;
      const data = (await res.json()) as { ok?: boolean; devices?: HomeTvDevice[] };
      if (data.ok && Array.isArray(data.devices)) setDevices(data.devices);
    } catch {
      // helper server offline
    }
  }, []);

  useEffect(() => {
    void loadDevices();
  }, [loadDevices]);

  useEffect(() => {
    localStorage.setItem('strata.pc.tvTarget', selectedTarget);
  }, [selectedTarget]);

  const activeChannel = CHANNELS[channelIdx] ?? CHANNELS[0];
  const isPcMode = selectedTarget === 'pc';
  const activeDevice = devices.find((d) => d.id === selectedTarget) ?? null;

  const sendRealTv = async (command: string, appKey?: string) => {
    if (!activeDevice) return;
    playBrassClick();
    setStatusMsg(`Sending ${command}...`);
    try {
      const res = await fetch(`${getApiBase()}/api/tvs/command`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ deviceId: activeDevice.id, command, appKey }),
      });
      const data = (await res.json()) as { ok?: boolean; message?: string };
      setStatusMsg(data.message ?? (data.ok ? 'OK' : 'Failed'));
    } catch {
      setStatusMsg('Helper server offline');
    }
  };

  const tuneChannel = (nextIdx: number) => {
    const wrapped = (nextIdx + CHANNELS.length) % CHANNELS.length;
    playBrassClick();
    setPowerOn(true);
    setChannelIdx(wrapped);
    setZapping(true);
    localStorage.setItem('strata.pc.tvChannel', String(wrapped));
    window.setTimeout(() => setZapping(false), 160);
  };

  const handleOkWatch = () => {
    if (isPcMode) {
      playBrassClick();
      onOpenChannel(activeChannel.url, activeChannel.name);
      return;
    }
    void sendRealTv('launch_app', activeChannel.key);
  };

  const saveDeviceList = async (next: HomeTvDevice[]) => {
    setDevices(next);
    try {
      await fetch(`${getApiBase()}/api/tvs`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ devices: next }),
      });
      setStatusMsg('Saved TV list');
    } catch {
      setStatusMsg('Failed to save');
    }
  };

  return (
    <div className="pc-tv-module" aria-label="Home Smart TV and PC Media Remote">
      {/* Real Home TV Target Selector Bar */}
      <div className="pc-tv-target-bar">
        <select
          className="pc-tv-select"
          value={selectedTarget}
          onChange={(e) => {
            playBrassClick();
            setSelectedTarget(e.target.value);
            setStatusMsg('');
          }}
          aria-label="Select TV to control"
        >
          {devices.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name} {d.ip ? `(${d.ip})` : '(Set IP)'}
            </option>
          ))}
          <option value="pc">PC Web Media</option>
        </select>

        <button
          type="button"
          className={`pc-mini-btn ${setupOpen ? 'active' : ''}`}
          onClick={() => {
            playBrassClick();
            setSetupOpen((s) => !s);
          }}
          title="Configure TV names, IPs, and Sony PSK"
        >
          <Settings size={11} />
        </button>
      </div>

      {setupOpen ? (
        <div className="pc-tv-setup">
          {devices.map((d, idx) => (
            <div key={d.id} className="pc-tv-setup-row">
              <input
                className="pc-tv-setup-in name"
                value={d.name}
                onChange={(e) => {
                  const next = devices.map((item, i) => (i === idx ? { ...item, name: e.target.value } : item));
                  setDevices(next);
                }}
                placeholder="TV Name"
              />
              <input
                className="pc-tv-setup-in ip"
                value={d.ip}
                onChange={(e) => {
                  const next = devices.map((item, i) => (i === idx ? { ...item, ip: e.target.value.trim() } : item));
                  setDevices(next);
                }}
                placeholder="192.168.1.x"
              />
              {d.brand === 'sony' && (
                <input
                  className="pc-tv-setup-in psk"
                  value={d.psk ?? '0000'}
                  onChange={(e) => {
                    const next = devices.map((item, i) => (i === idx ? { ...item, psk: e.target.value } : item));
                    setDevices(next);
                  }}
                  placeholder="PSK"
                  title="Sony IP Control Pre-Shared Key"
                />
              )}
            </div>
          ))}
          <div className="pc-tv-setup-foot">
            <button
              type="button"
              className="pc-btn-gold"
              onClick={() => {
                void saveDeviceList(devices);
                setSetupOpen(false);
              }}
            >
              Save TVs
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="pc-tv-top">
            {/* Mini TV Cabinet */}
            <div
              className={`pc-tv-cabinet ${powerOn ? 'on' : 'off'}`}
              style={{ '--ch-accent': activeChannel.accent } as React.CSSProperties}
            >
              <div className="pc-tv-bezel-head">
                <span className="pc-tv-brand">
                  <Tv size={11} /> {isPcMode ? 'PC MEDIA' : activeDevice?.name ?? 'HOME TV'}
                </span>
                <span className={`pc-tv-led ${powerOn ? 'on' : 'off'}`} />
              </div>

              <button
                type="button"
                className={`pc-tv-screen ${zapping ? 'zapping' : ''}`}
                onClick={handleOkWatch}
                title={isPcMode ? `Open ${activeChannel.name} on PC` : `Launch ${activeChannel.name} on ${activeDevice?.name}`}
              >
                <span className="pc-tv-osd">
                  {isPcMode ? `CH ${activeChannel.num}` : activeDevice?.brand.toUpperCase()}
                </span>
                <span className="pc-tv-icon-badge">
                  <img src={activeChannel.iconUrl} alt={activeChannel.name} />
                </span>
                <span className="pc-tv-ch-name">{activeChannel.name}</span>
                <span className="pc-tv-ch-sub">
                  {statusMsg || (isPcMode ? activeChannel.tagline : activeDevice?.ip || 'Click gear to set IP')}
                </span>
                <span className="pc-tv-watch-pill">
                  {isPcMode ? 'Watch on PC' : `Launch on ${activeDevice?.name ?? 'TV'}`}{' '}
                  <ExternalLink size={10} />
                </span>
              </button>
            </div>

            {/* Tactile Mini Remote Control */}
            <div className="pc-tv-remote" aria-label="TV Remote">
              <button
                type="button"
                className={`pc-rem-power ${powerOn ? 'on' : ''}`}
                onClick={() => {
                  const nextPower = !powerOn;
                  setPowerOn(nextPower);
                  if (!isPcMode) {
                    void sendRealTv(nextPower ? 'power_on' : 'power_off');
                  } else {
                    playBrassClick();
                  }
                }}
                title={isPcMode ? 'Standby' : powerOn ? 'Power Off TV' : 'Power On TV (Wake-on-LAN)'}
              >
                <Power size={12} />
              </button>

              <div className="pc-rem-rocker">
                <button
                  type="button"
                  className="pc-rem-btn"
                  onClick={() => (isPcMode ? tuneChannel(channelIdx + 1) : void sendRealTv('ch_up'))}
                  title="Channel Up"
                >
                  <ChevronUp size={13} />
                </button>
                <span className="pc-rem-ch-label">CH</span>
                <button
                  type="button"
                  className="pc-rem-btn"
                  onClick={() => (isPcMode ? tuneChannel(channelIdx - 1) : void sendRealTv('ch_down'))}
                  title="Channel Down"
                >
                  <ChevronDown size={13} />
                </button>
              </div>

              <button type="button" className="pc-rem-ok" onClick={handleOkWatch} title="Launch app / OK">
                OK
              </button>
            </div>
          </div>

          {/* Real TV Volume & Pair Row */}
          {!isPcMode && activeDevice && (
            <div className="pc-tv-vol-row">
              <button type="button" className="pc-mini-btn" onClick={() => void sendRealTv('vol_down')} title="Volume Down">
                <Volume1 size={11} /> Vol-
              </button>
              <button type="button" className="pc-mini-btn" onClick={() => void sendRealTv('mute')} title="Mute TV">
                <VolumeX size={11} /> Mute
              </button>
              <button type="button" className="pc-mini-btn" onClick={() => void sendRealTv('vol_up')} title="Volume Up">
                <Volume2 size={11} /> Vol+
              </button>
              {activeDevice.brand === 'lg' && (
                <button
                  type="button"
                  className="pc-mini-btn"
                  onClick={() => void sendRealTv('pair')}
                  title="Trigger LG TV on-screen Accept Pairing prompt"
                >
                  Pair
                </button>
              )}
            </div>
          )}

          {/* Direct Media App Icon Buttons (Click to select, Double-click to launch on selected TV!) */}
          <div className="pc-tv-icon-strip" role="group" aria-label="Media channels">
            {CHANNELS.map((ch, idx) => (
              <button
                key={ch.num}
                type="button"
                className={`pc-tv-ch-icon-btn ${idx === channelIdx ? 'active' : ''}`}
                onClick={() => tuneChannel(idx)}
                onDoubleClick={() => {
                  tuneChannel(idx);
                  if (isPcMode) onOpenChannel(ch.url, ch.name);
                  else void sendRealTv('launch_app', ch.key);
                }}
                title={`${ch.name} — Click to select, double-click (or OK) to launch on ${isPcMode ? 'PC' : activeDevice?.name}`}
              >
                <img src={ch.iconUrl} alt="" />
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
