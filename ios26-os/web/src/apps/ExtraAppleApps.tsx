import React, { useState } from 'react';
import {
  CheckCircle2,
  Circle,
  CreditCard,
  Download,
  Heart,
  Mail,
  MapPin,
  Navigation,
  Plus,
  Sparkles,
} from 'lucide-react';

export const CalendarApp: React.FC = () => {
  const now = new Date();
  const month = now.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  const today = now.getDate();
  const days = Array.from({ length: 31 }, (_, i) => i + 1);

  return (
    <div className="ios-scroll" style={{ flex: 1, background: '#070b14', padding: '16px 16px 38px' }}>
      <h2 style={{ margin: '0 0 12px', fontSize: 26, fontWeight: 700, color: '#ff453a' }}>{month}</h2>
      <div className="liquid-glass" style={{ borderRadius: 24, padding: 14, marginBottom: 14 }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 6, textAlign: 'center', fontSize: 11, opacity: 0.65, marginBottom: 8 }}>
          {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => <span key={i}>{d}</span>)}
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 6, textAlign: 'center' }}>
          {days.map((d) => (
            <div
              key={d}
              style={{
                height: 32,
                borderRadius: 99,
                display: 'grid',
                placeItems: 'center',
                fontSize: 13,
                fontWeight: d === today ? 700 : 500,
                background: d === today ? '#ff3b30' : 'transparent',
              }}
            >
              {d}
            </div>
          ))}
        </div>
      </div>
      <div className="liquid-glass" style={{ borderRadius: 22, padding: 14 }}>
        <div style={{ fontSize: 12, opacity: 0.7, marginBottom: 6 }}>UPCOMING</div>
        <div style={{ borderLeft: '3px solid #38bdf8', paddingLeft: 10 }}>
          <div style={{ fontSize: 14, fontWeight: 600 }}>iOS 26 Liquid Glass Review</div>
          <div style={{ fontSize: 11.5, opacity: 0.7 }}>Today · 5:00 PM · Cupertino</div>
        </div>
      </div>
    </div>
  );
};

export const MailApp: React.FC = () => {
  const [selected, setSelected] = useState<number | null>(null);
  const emails = [
    { from: 'Apple Security Research', subject: 'Private Cloud Compute Attestation Log', time: '3:15 PM', body: 'Your PCC transparency verification passed with zero persistent storage telemetry.' },
    { from: 'Apple Developer', subject: 'Welcome to iOS 26 & Liquid Glass HIG', time: '11:40 AM', body: 'Explore specular optical materials, Clear/Tinted icon modes, and the Foundation Models Framework.' },
    { from: 'GitHub · apple-oss-distributions', subject: 'xnu-11417.60.12 release tag published', time: 'Yesterday', body: 'Darwin 26.2 hybrid kernel sources (Mach + BSD + IOKit) are now available.' },
  ];

  return (
    <div className="ios-scroll" style={{ flex: 1, background: '#070b14', padding: '16px 16px 38px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
        <h2 style={{ margin: 0, fontSize: 26, fontWeight: 700 }}>Inbox</h2>
        <Mail size={20} color="#0a84ff" />
      </div>
      {selected !== null ? (
        <div className="liquid-glass" style={{ borderRadius: 22, padding: 16 }}>
          <button
            type="button"
            onClick={() => setSelected(null)}
            style={{ background: 'none', border: 'none', color: '#38bdf8', fontSize: 13, fontWeight: 600, cursor: 'pointer', marginBottom: 10, padding: 0 }}
          >
            ← Back to Inbox
          </button>
          <div style={{ fontSize: 17, fontWeight: 700 }}>{emails[selected].subject}</div>
          <div style={{ fontSize: 12, opacity: 0.7, margin: '4px 0 12px' }}>{emails[selected].from} · {emails[selected].time}</div>
          <div style={{ fontSize: 13.5, lineHeight: 1.5 }}>{emails[selected].body}</div>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {emails.map((e, i) => (
            <button
              key={e.subject}
              type="button"
              onClick={() => setSelected(i)}
              className="liquid-glass liquid-press"
              style={{ borderRadius: 20, padding: 14, textAlign: 'left', color: '#fff', cursor: 'pointer' }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13.5, fontWeight: 700 }}>
                <span>{e.from}</span>
                <span style={{ fontSize: 11, opacity: 0.65 }}>{e.time}</span>
              </div>
              <div style={{ fontSize: 13, marginTop: 2 }}>{e.subject}</div>
              <div style={{ fontSize: 11.5, opacity: 0.72, marginTop: 2 }}>{e.body}</div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

export const MapsApp: React.FC = () => (
  <div style={{ flex: 1, background: '#0a192f', position: 'relative', display: 'flex', flexDirection: 'column' }}>
    <div
      style={{
        flex: 1,
        background:
          'repeating-linear-gradient(45deg, rgba(56,189,248,0.06) 0, rgba(56,189,248,0.06) 2px, transparent 2px, transparent 34px), radial-gradient(circle at 50% 45%, rgba(16,185,129,0.22), #071324 72%)',
        display: 'grid',
        placeItems: 'center',
      }}
    >
      <div style={{ textAlign: 'center' }}>
        <div
          style={{
            width: 56,
            height: 56,
            borderRadius: 99,
            background: '#0a84ff',
            margin: '0 auto 10px',
            display: 'grid',
            placeItems: 'center',
            boxShadow: '0 0 0 12px rgba(10,132,255,0.22)',
          }}
        >
          <Navigation size={24} color="#fff" />
        </div>
        <div style={{ fontSize: 16, fontWeight: 700 }}>Apple Park · Cupertino, CA</div>
        <div style={{ fontSize: 12, opacity: 0.75 }}>37.3346° N, 122.0090° W</div>
      </div>
    </div>
    <div className="liquid-glass-dark" style={{ margin: '0 14px 36px', borderRadius: 24, padding: 14, display: 'flex', alignItems: 'center', gap: 10 }}>
      <MapPin size={18} color="#38bdf8" />
      <div>
        <div style={{ fontSize: 13.5, fontWeight: 700 }}>One Apple Park Way</div>
        <div style={{ fontSize: 11.5, opacity: 0.75 }}>12 min drive · Clear traffic</div>
      </div>
    </div>
  </div>
);

export const RemindersApp: React.FC = () => {
  const [items, setItems] = useState([
    { id: '1', text: 'Test Clear Liquid Glass icons on Home Screen', done: false },
    { id: '2', text: 'Review Apple Platform Security white paper', done: true },
    { id: '3', text: 'Install iOS26-OS.apk on Android phone', done: false },
  ]);
  const [draft, setDraft] = useState('');

  return (
    <div className="ios-scroll" style={{ flex: 1, background: '#070b14', padding: '16px 16px 38px' }}>
      <h2 style={{ margin: '0 0 14px', fontSize: 26, fontWeight: 700, color: '#0a84ff' }}>Reminders</h2>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!draft.trim()) return;
          setItems((p) => [{ id: String(Date.now()), text: draft.trim(), done: false }, ...p]);
          setDraft('');
        }}
        style={{ display: 'flex', gap: 8, marginBottom: 14 }}
      >
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="New reminder..."
          className="liquid-glass-pill"
          style={{ flex: 1, borderRadius: 99, padding: '9px 14px', color: '#fff', fontSize: 13, outline: 'none' }}
        />
        <button
          type="submit"
          style={{ width: 38, height: 38, borderRadius: 99, border: 'none', background: '#0a84ff', color: '#fff', display: 'grid', placeItems: 'center', cursor: 'pointer' }}
        >
          <Plus size={18} />
        </button>
      </form>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {items.map((it) => (
          <button
            key={it.id}
            type="button"
            onClick={() => setItems((p) => p.map((x) => (x.id === it.id ? { ...x, done: !x.done } : x)))}
            className="liquid-glass"
            style={{
              borderRadius: 18,
              padding: '12px 14px',
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              color: '#fff',
              textAlign: 'left',
              cursor: 'pointer',
              opacity: it.done ? 0.55 : 1,
            }}
          >
            {it.done ? <CheckCircle2 size={18} color="#30d158" /> : <Circle size={18} color="#38bdf8" />}
            <span style={{ fontSize: 13.5, textDecoration: it.done ? 'line-through' : 'none' }}>{it.text}</span>
          </button>
        ))}
      </div>
    </div>
  );
};

export const AppStoreApp: React.FC = () => (
  <div className="ios-scroll" style={{ flex: 1, background: '#070b14', padding: '16px 16px 38px', display: 'flex', flexDirection: 'column', gap: 14 }}>
    <h2 style={{ margin: 0, fontSize: 26, fontWeight: 700 }}>Today</h2>
    <div
      className="liquid-glass"
      style={{
        borderRadius: 26,
        padding: 18,
        background: 'linear-gradient(145deg, rgba(10,132,255,0.45), rgba(99,102,241,0.35))',
      }}
    >
      <div style={{ fontSize: 11, fontWeight: 700, opacity: 0.85, display: 'flex', alignItems: 'center', gap: 5 }}>
        <Sparkles size={12} />
        <span>FEATURED FOR iOS 26</span>
      </div>
      <div style={{ fontSize: 22, fontWeight: 800, margin: '6px 0' }}>Liquid Glass Apps</div>
      <div style={{ fontSize: 12.5, opacity: 0.85, lineHeight: 1.4 }}>
        Built with SwiftUI optical materials and the On-Device Foundation Models Framework.
      </div>
    </div>
    {[
      { name: 'Xcode Cloud Companion', cat: 'Developer Tools' },
      { name: 'Swift Playgrounds', cat: 'Education' },
      { name: 'Final Cut Camera', cat: 'Photo & Video' },
    ].map((app) => (
      <div key={app.name} className="liquid-glass" style={{ borderRadius: 20, padding: '12px 14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <div style={{ fontSize: 14, fontWeight: 700 }}>{app.name}</div>
          <div style={{ fontSize: 11.5, opacity: 0.7 }}>{app.cat}</div>
        </div>
        <span style={{ background: 'rgba(10,132,255,0.28)', color: '#60a5fa', borderRadius: 99, padding: '5px 12px', fontSize: 12, fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
          <Download size={12} />
          GET
        </span>
      </div>
    ))}
  </div>
);

export const WalletApp: React.FC = () => (
  <div className="ios-scroll" style={{ flex: 1, background: '#070b14', padding: '16px 16px 38px', display: 'flex', flexDirection: 'column', gap: 14 }}>
    <h2 style={{ margin: 0, fontSize: 26, fontWeight: 700 }}>Wallet</h2>
    <div
      style={{
        height: 186,
        borderRadius: 24,
        padding: 20,
        background: 'linear-gradient(135deg, #e2e8f0 0%, #94a3b8 50%, #475569 100%)',
        color: '#0f172a',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        boxShadow: '0 16px 36px rgba(0,0,0,0.45)',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span style={{ fontWeight: 800, fontSize: 18 }}>Apple Card</span>
        <CreditCard size={22} />
      </div>
      <div>
        <div style={{ fontSize: 11, opacity: 0.75 }}>TITANIUM · SECURE ENCLAVE NFC</div>
        <div style={{ fontSize: 15, fontWeight: 700, marginTop: 2 }}>Double-Click Side Button to Pay</div>
      </div>
    </div>
  </div>
);

export const HealthApp: React.FC = () => (
  <div className="ios-scroll" style={{ flex: 1, background: '#070b14', padding: '16px 16px 38px', display: 'flex', flexDirection: 'column', gap: 12 }}>
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
      <h2 style={{ margin: 0, fontSize: 26, fontWeight: 700 }}>Health</h2>
      <Heart size={22} color="#ff2d55" />
    </div>
    {[
      { label: 'Steps Today', value: '8,420', unit: 'steps', color: '#ff9f0a' },
      { label: 'Resting Heart Rate', value: '58', unit: 'BPM', color: '#ff2d55' },
      { label: 'Sleep Analysis', value: '7h 42m', unit: 'Asleep', color: '#38bdf8' },
    ].map((m) => (
      <div key={m.label} className="liquid-glass" style={{ borderRadius: 22, padding: 14 }}>
        <div style={{ fontSize: 12, fontWeight: 700, color: m.color }}>{m.label}</div>
        <div style={{ fontSize: 28, fontWeight: 700, marginTop: 4 }}>
          {m.value} <span style={{ fontSize: 13, fontWeight: 500, opacity: 0.7 }}>{m.unit}</span>
        </div>
      </div>
    ))}
  </div>
);
