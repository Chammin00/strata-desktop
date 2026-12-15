import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  CloudSun,
  Disc3,
  Droplets,
  MapPin,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Wind,
  X,
} from 'lucide-react';
import { triggerHaptic } from '../os/bridge';
import { useOS } from '../os/store';

/* -------------------- CAMERA APP -------------------- */
export const CameraApp: React.FC = () => {
  const { addPhoto, openApp } = useOS();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [cameraReady, setCameraReady] = useState(false);
  const [mode, setMode] = useState<'PHOTO' | 'PORTRAIT' | 'SPATIAL'>('PHOTO');
  const [flash, setFlash] = useState(false);

  useEffect(() => {
    let stream: MediaStream | null = null;
    if (navigator.mediaDevices?.getUserMedia) {
      navigator.mediaDevices
        .getUserMedia({ video: { facingMode: 'environment' }, audio: false })
        .then((s) => {
          stream = s;
          if (videoRef.current) {
            videoRef.current.srcObject = s;
            setCameraReady(true);
          }
        })
        .catch(() => setCameraReady(false));
    }
    return () => {
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const capture = () => {
    triggerHaptic(22);
    setFlash(true);
    window.setTimeout(() => setFlash(false), 180);

    let dataUrl: string | undefined;
    if (cameraReady && videoRef.current) {
      const canvas = document.createElement('canvas');
      canvas.width = videoRef.current.videoWidth || 640;
      canvas.height = videoRef.current.videoHeight || 480;
      const ctx = canvas.getContext('2d');
      ctx?.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);
      dataUrl = canvas.toDataURL('image/jpeg', 0.85);
    }

    addPhoto({
      title: `${mode} Capture`,
      date: 'Just now',
      location: 'iOS 26 Camera',
      dataUrl,
      gradient: dataUrl ? undefined : 'linear-gradient(135deg, #22d3ee, #6366f1, #ec4899)',
      resolution: '48 MP · Liquid Glass HDR',
    });
  };

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', background: '#02040a', position: 'relative' }}>
      <div
        style={{
          flex: 1,
          margin: 12,
          borderRadius: 28,
          overflow: 'hidden',
          position: 'relative',
          background: 'radial-gradient(circle at 50% 45%, #1e293b, #020617)',
          display: 'grid',
          placeItems: 'center',
        }}
      >
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            display: cameraReady ? 'block' : 'none',
          }}
        />
        {!cameraReady && (
          <div style={{ textAlign: 'center', padding: 24, opacity: 0.8 }}>
            <Camera size={42} color="#38bdf8" />
            <div style={{ marginTop: 10, fontSize: 14, fontWeight: 600 }}>48MP Fusion Viewfinder</div>
            <div style={{ fontSize: 11.5, opacity: 0.7, marginTop: 4 }}>
              Grant camera permission for live feed, or tap shutter to capture HDR sample.
            </div>
          </div>
        )}
        {flash && <div style={{ position: 'absolute', inset: 0, background: '#ffffff', opacity: 0.85 }} />}
      </div>

      {/* Liquid Glass Floating Controls */}
      <div style={{ padding: '8px 20px 38px', display: 'flex', flexDirection: 'column', gap: 14, alignItems: 'center' }}>
        <div className="liquid-glass-pill" style={{ borderRadius: 99, padding: '4px 6px', display: 'flex', gap: 6 }}>
          {(['PHOTO', 'PORTRAIT', 'SPATIAL'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMode(m)}
              style={{
                border: 'none',
                borderRadius: 99,
                padding: '5px 12px',
                background: mode === m ? 'rgba(255,255,255,0.24)' : 'transparent',
                color: mode === m ? '#fde047' : '#fff',
                fontSize: 11,
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              {m}
            </button>
          ))}
        </div>

        <div style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-around' }}>
          <button
            type="button"
            onClick={() => openApp('photos')}
            className="liquid-glass"
            style={{ width: 46, height: 46, borderRadius: 12, color: '#fff', fontSize: 11, cursor: 'pointer' }}
          >
            Photos
          </button>

          <button
            type="button"
            onClick={capture}
            className="liquid-press"
            aria-label="Take Photo"
            style={{
              width: 72,
              height: 72,
              borderRadius: 99,
              border: '4px solid rgba(255,255,255,0.85)',
              background: '#ffffff',
              cursor: 'pointer',
              boxShadow: '0 0 0 4px rgba(255,255,255,0.18)',
            }}
          />

          <div style={{ width: 46, textAlign: 'center', fontSize: 12, fontWeight: 700, color: '#fde047' }}>1×</div>
        </div>
      </div>
    </div>
  );
};

/* -------------------- PHOTOS APP -------------------- */
export const PhotosApp: React.FC = () => {
  const { photos } = useOS();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = photos.find((p) => p.id === selectedId) ?? null;

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', background: '#070b14', position: 'relative' }}>
      <div className="ios-scroll" style={{ flex: 1, padding: '14px 16px 36px' }}>
        <h2 style={{ margin: '0 0 4px', fontSize: 26, fontWeight: 700 }}>Photos</h2>
        <div style={{ fontSize: 12, opacity: 0.65, marginBottom: 14 }}>
          {photos.length} Items · /var/mobile/Media/DCIM
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 10 }}>
          {photos.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setSelectedId(p.id)}
              className="liquid-press"
              style={{
                height: 158,
                borderRadius: 20,
                border: '1px solid rgba(255,255,255,0.18)',
                overflow: 'hidden',
                padding: 0,
                position: 'relative',
                background: p.gradient || '#0f172a',
                cursor: 'pointer',
                textAlign: 'left',
              }}
            >
              {p.dataUrl && (
                <img src={p.dataUrl} alt={p.title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              )}
              <div
                style={{
                  position: 'absolute',
                  left: 8,
                  right: 8,
                  bottom: 8,
                  padding: '6px 9px',
                  borderRadius: 12,
                  background: 'rgba(0,0,0,0.48)',
                  backdropFilter: 'blur(12px)',
                  color: '#fff',
                }}
              >
                <div style={{ fontSize: 12, fontWeight: 600 }}>{p.title}</div>
                <div style={{ fontSize: 10, opacity: 0.78 }}>{p.date}</div>
              </div>
            </button>
          ))}
        </div>
      </div>

      {selected && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            background: 'rgba(2,6,23,0.94)',
            backdropFilter: 'blur(24px)',
            padding: 18,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            zIndex: 20,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <div style={{ fontSize: 15, fontWeight: 700 }}>{selected.title}</div>
              <div style={{ fontSize: 11.5, opacity: 0.7 }}>{selected.location} · {selected.date}</div>
            </div>
            <button
              type="button"
              onClick={() => setSelectedId(null)}
              className="liquid-glass-pill"
              style={{ width: 34, height: 34, borderRadius: 99, color: '#fff', display: 'grid', placeItems: 'center', cursor: 'pointer' }}
            >
              <X size={16} />
            </button>
          </div>
          <div
            style={{
              flex: 1,
              margin: '16px 0',
              borderRadius: 24,
              overflow: 'hidden',
              background: selected.gradient || '#0f172a',
            }}
          >
            {selected.dataUrl && (
              <img src={selected.dataUrl} alt={selected.title} style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
            )}
          </div>
          <div className="liquid-glass" style={{ borderRadius: 18, padding: '10px 14px', fontSize: 12, textAlign: 'center' }}>
            {selected.resolution}
          </div>
        </div>
      )}
    </div>
  );
};

/* -------------------- MUSIC APP (WEB AUDIO SYNTH) -------------------- */
const TRACKS = [
  { title: 'Glass Horizon (Spatial)', artist: 'Cupertino Ambient Lab', album: 'Liquid Glass Sessions', color: '#fb7185', freq: 220 },
  { title: 'Darwin Kernel Pulse', artist: 'Mach & BSD Ensemble', album: 'XNU 26.2 OST', color: '#38bdf8', freq: 261.63 },
  { title: 'Private Cloud Nocturne', artist: 'Silicon Drift', album: 'Stateless Audio', color: '#c084fc', freq: 196 },
];

export const MusicApp: React.FC = () => {
  const { musicPlaying, setMusicPlaying, currentTrack, setCurrentTrack } = useOS();
  const [trackIndex, setTrackIndex] = useState(0);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const oscRef = useRef<OscillatorNode | null>(null);

  useEffect(() => {
    if (musicPlaying) {
      try {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        const ctx = audioCtxRef.current ?? new AudioCtx();
        audioCtxRef.current = ctx;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = TRACKS[trackIndex].freq;
        gain.gain.value = 0.035;
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        oscRef.current = osc;
      } catch {
        // Audio blocked until gesture
      }
    } else {
      try {
        oscRef.current?.stop();
        oscRef.current = null;
      } catch {
        // Ignore
      }
    }
    return () => {
      try {
        oscRef.current?.stop();
        oscRef.current = null;
      } catch {
        // Ignore
      }
    };
  }, [musicPlaying, trackIndex]);

  const selectTrack = (idx: number) => {
    const wrapped = (idx + TRACKS.length) % TRACKS.length;
    setTrackIndex(wrapped);
    setCurrentTrack(TRACKS[wrapped]);
  };

  return (
    <div
      style={{
        flex: 1,
        padding: '22px 20px 38px',
        background: `radial-gradient(circle at 50% 22%, ${currentTrack.color}44, #070b14 68%)`,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
      }}
    >
      <div style={{ textAlign: 'center' }}>
        <div style={{ fontSize: 12, fontWeight: 700, opacity: 0.72, letterSpacing: 1 }}>APPLE MUSIC · LOSSLESS</div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 18 }}>
        <div
          className="liquid-glass"
          style={{
            width: 224,
            height: 224,
            borderRadius: 32,
            background: `linear-gradient(145deg, ${currentTrack.color}, #1e1b4b)`,
            display: 'grid',
            placeItems: 'center',
          }}
        >
          <Disc3 size={86} color="rgba(255,255,255,0.9)" />
        </div>

        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: 20, fontWeight: 700 }}>{currentTrack.title}</div>
          <div style={{ fontSize: 13.5, opacity: 0.78, marginTop: 2 }}>{currentTrack.artist}</div>
        </div>
      </div>

      <div className="liquid-glass" style={{ borderRadius: 28, padding: 18, display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-around' }}>
          <button
            type="button"
            onClick={() => selectTrack(trackIndex - 1)}
            style={{ background: 'none', border: 'none', color: '#fff', cursor: 'pointer' }}
          >
            <SkipBack size={26} />
          </button>
          <button
            type="button"
            onClick={() => setMusicPlaying(!musicPlaying)}
            className="liquid-press"
            style={{
              width: 60,
              height: 60,
              borderRadius: 99,
              border: 'none',
              background: '#ffffff',
              color: '#0f172a',
              display: 'grid',
              placeItems: 'center',
              cursor: 'pointer',
            }}
          >
            {musicPlaying ? <Pause size={26} /> : <Play size={26} />}
          </button>
          <button
            type="button"
            onClick={() => selectTrack(trackIndex + 1)}
            style={{ background: 'none', border: 'none', color: '#fff', cursor: 'pointer' }}
          >
            <SkipForward size={26} />
          </button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {TRACKS.map((t, i) => (
            <button
              key={t.title}
              type="button"
              onClick={() => {
                selectTrack(i);
                setMusicPlaying(true);
              }}
              style={{
                background: i === trackIndex ? 'rgba(255,255,255,0.16)' : 'transparent',
                border: 'none',
                borderRadius: 12,
                padding: '8px 10px',
                color: '#fff',
                textAlign: 'left',
                fontSize: 12.5,
                cursor: 'pointer',
              }}
            >
              <strong>{t.title}</strong> · <span style={{ opacity: 0.7 }}>{t.artist}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

/* -------------------- WEATHER APP -------------------- */
const CITIES = [
  { name: 'Cupertino', lat: 37.323, lon: -122.032 },
  { name: 'New York', lat: 40.713, lon: -74.006 },
  { name: 'Tokyo', lat: 35.676, lon: 139.65 },
];

export const WeatherApp: React.FC = () => {
  const [cityIdx, setCityIdx] = useState(0);
  const [tempF, setTempF] = useState(68);
  const [windMph, setWindMph] = useState(7);
  const [humidity, setHumidity] = useState(46);
  const [status, setStatus] = useState('Mostly Clear');

  const city = CITIES[cityIdx];

  useEffect(() => {
    fetch(
      `https://api.open-meteo.com/v1/forecast?latitude=${city.lat}&longitude=${city.lon}&current=temperature_2m,relative_humidity_2m,wind_speed_10m&temperature_unit=fahrenheit&wind_speed_unit=mph`,
    )
      .then((r) => r.json())
      .then((d) => {
        if (d?.current) {
          setTempF(Math.round(d.current.temperature_2m));
          setHumidity(Math.round(d.current.relative_humidity_2m));
          setWindMph(Math.round(d.current.wind_speed_10m));
          setStatus('Live Open-Meteo');
        }
      })
      .catch(() => setStatus('Offline Cached'));
  }, [city.lat, city.lon]);

  return (
    <div
      className="ios-scroll"
      style={{
        flex: 1,
        padding: '18px 18px 40px',
        background: 'linear-gradient(175deg, #0c4a6e 0%, #1d4ed8 46%, #0f172a 100%)',
        display: 'flex',
        flexDirection: 'column',
        gap: 16,
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'center', gap: 8 }}>
        {CITIES.map((c, idx) => (
          <button
            key={c.name}
            type="button"
            onClick={() => setCityIdx(idx)}
            className="liquid-glass-pill"
            style={{
              padding: '5px 12px',
              borderRadius: 99,
              color: '#fff',
              fontSize: 11.5,
              fontWeight: idx === cityIdx ? 700 : 500,
              background: idx === cityIdx ? 'rgba(255,255,255,0.3)' : undefined,
              cursor: 'pointer',
            }}
          >
            {c.name}
          </button>
        ))}
      </div>

      <div style={{ textAlign: 'center', marginTop: 8 }}>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 14, fontWeight: 600 }}>
          <MapPin size={14} />
          <span>{city.name}</span>
        </div>
        <div style={{ fontSize: 80, fontWeight: 200, letterSpacing: '-3px', lineHeight: 1.05 }}>{tempF}°</div>
        <div style={{ fontSize: 14, opacity: 0.9 }}>{status} · H:{tempF + 5}° L:{tempF - 11}°</div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
        <div className="liquid-glass" style={{ borderRadius: 22, padding: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11.5, opacity: 0.8 }}>
            <Wind size={14} />
            <span>WIND</span>
          </div>
          <div style={{ fontSize: 24, fontWeight: 600, marginTop: 6 }}>{windMph} mph</div>
        </div>
        <div className="liquid-glass" style={{ borderRadius: 22, padding: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11.5, opacity: 0.8 }}>
            <Droplets size={14} />
            <span>HUMIDITY</span>
          </div>
          <div style={{ fontSize: 24, fontWeight: 600, marginTop: 6 }}>{humidity}%</div>
        </div>
      </div>

      <div className="liquid-glass" style={{ borderRadius: 24, padding: 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11.5, opacity: 0.8, marginBottom: 10 }}>
          <CloudSun size={14} />
          <span>5-DAY FORECAST</span>
        </div>
        {['Today', 'Sun', 'Mon', 'Tue', 'Wed'].map((day, idx) => (
          <div
            key={day}
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              padding: '8px 0',
              borderBottom: idx < 4 ? '1px solid rgba(255,255,255,0.12)' : 'none',
              fontSize: 13.5,
            }}
          >
            <span style={{ fontWeight: 600 }}>{day}</span>
            <span style={{ opacity: 0.78 }}>
              L:{tempF - 10 + idx}° · H:{tempF + 4 + (idx % 3)}°
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};
