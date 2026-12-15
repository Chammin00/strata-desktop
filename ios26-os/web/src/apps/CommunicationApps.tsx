import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowUp,
  Bookmark,
  ExternalLink,
  Globe,
  Phone,
  PhoneOff,
  RotateCw,
  ShieldCheck,
  Sparkles,
  User,
} from 'lucide-react';
import {
  dialNativePhone,
  getRealCallLog,
  getRealContacts,
  isAndroidApkRuntime,
  requestPhoneSyncPermissions,
  triggerHaptic,
} from '../os/bridge';
import { useOS } from '../os/store';

/* -------------------- PHONE APP -------------------- */
export const PhoneApp: React.FC = () => {
  const { setLiveActivity } = useOS();
  const [tab, setTab] = useState<'keypad' | 'recents' | 'contacts'>('keypad');
  const [dialNumber, setDialNumber] = useState('');
  const [activeCall, setActiveCall] = useState<string | null>(null);

  const fallbackContacts = [
    { name: 'Alex Rivera', number: '+1 (408) 555-0194', role: 'Cupertino · iMessage' },
    { name: 'Maya Chen', number: '+1 (415) 555-0148', role: 'Security Research' },
    { name: 'Apple Support', number: '1-800-275-2273', role: 'AppleCare+' },
  ];

  const realRecents = isAndroidApkRuntime() ? getRealCallLog() : [];
  const realContacts = isAndroidApkRuntime() ? getRealContacts() : [];
  const contacts =
    tab === 'recents'
      ? realRecents.length > 0
        ? realRecents
        : fallbackContacts
      : realContacts.length > 0
        ? realContacts
        : fallbackContacts;

  const startCall = (target: string) => {
    const clean = target.trim();
    if (!clean) return;
    triggerHaptic(20);
    setActiveCall(clean);
    setLiveActivity({
      id: 'call',
      type: 'call',
      title: 'Cellular Call',
      subtitle: clean,
      accent: '#22c55e',
      active: true,
    });
    dialNativePhone(clean);
  };

  const endCall = () => {
    setActiveCall(null);
    setLiveActivity(null);
  };

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', background: '#070b14', position: 'relative' }}>
      {activeCall ? (
        <div
          style={{
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '48px 24px 56px',
            background: 'radial-gradient(circle at 50% 25%, rgba(34,197,94,0.28), #070b14 70%)',
          }}
        >
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontSize: 13, color: '#86efac', fontWeight: 600 }}>HD Voice · 5G</div>
            <div style={{ fontSize: 30, fontWeight: 700, marginTop: 8 }}>{activeCall}</div>
            <div style={{ fontSize: 13, opacity: 0.7, marginTop: 4 }}>Calling…</div>
          </div>

          <button
            type="button"
            onClick={endCall}
            className="liquid-press"
            style={{
              width: 72,
              height: 72,
              borderRadius: 99,
              border: 'none',
              background: '#ef4444',
              color: '#fff',
              display: 'grid',
              placeItems: 'center',
              cursor: 'pointer',
              boxShadow: '0 10px 30px rgba(239,68,68,0.45)',
            }}
          >
            <PhoneOff size={28} />
          </button>
        </div>
      ) : (
        <>
          <div className="ios-scroll" style={{ flex: 1, padding: '16px 20px 84px' }}>
            {tab === 'keypad' && (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14, marginTop: 8 }}>
                <div
                  style={{
                    minHeight: 46,
                    fontSize: 30,
                    fontWeight: 500,
                    letterSpacing: 1,
                    color: '#fff',
                  }}
                >
                  {dialNumber || ' '}
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 74px)', gap: 14 }}>
                  {['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#'].map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => {
                        triggerHaptic(8);
                        setDialNumber((v) => (v + d).slice(0, 16));
                      }}
                      className="liquid-glass liquid-press"
                      style={{
                        width: 74,
                        height: 74,
                        borderRadius: 99,
                        color: '#fff',
                        fontSize: 28,
                        fontWeight: 500,
                        cursor: 'pointer',
                      }}
                    >
                      {d}
                    </button>
                  ))}
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 24, marginTop: 6 }}>
                  <button
                    type="button"
                    onClick={() => startCall(dialNumber)}
                    className="liquid-press"
                    style={{
                      width: 68,
                      height: 68,
                      borderRadius: 99,
                      border: 'none',
                      background: 'linear-gradient(145deg, #34d399, #16a34a)',
                      color: '#fff',
                      display: 'grid',
                      placeItems: 'center',
                      cursor: 'pointer',
                    }}
                  >
                    <Phone size={28} />
                  </button>
                  {dialNumber && (
                    <button
                      type="button"
                      onClick={() => setDialNumber((v) => v.slice(0, -1))}
                      style={{
                        background: 'rgba(255,255,255,0.12)',
                        border: 'none',
                        borderRadius: 99,
                        padding: '8px 14px',
                        color: '#fff',
                        fontSize: 13,
                        cursor: 'pointer',
                      }}
                    >
                      ⌫
                    </button>
                  )}
                </div>
              </div>
            )}

            {(tab === 'recents' || tab === 'contacts') && (
              <div>
                <h2 style={{ margin: '0 0 14px', fontSize: 24, fontWeight: 700 }}>
                  {tab === 'recents' ? 'Recents' : 'Contacts'}
                </h2>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {contacts.map((c) => (
                    <div
                      key={c.number}
                      className="liquid-glass"
                      style={{
                        borderRadius: 20,
                        padding: '12px 14px',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <div
                          style={{
                            width: 38,
                            height: 38,
                            borderRadius: 99,
                            background: 'rgba(56,189,248,0.22)',
                            display: 'grid',
                            placeItems: 'center',
                          }}
                        >
                          <User size={18} color="#38bdf8" />
                        </div>
                        <div>
                          <div style={{ fontSize: 14.5, fontWeight: 600 }}>{c.name}</div>
                          <div style={{ fontSize: 11.5, opacity: 0.7 }}>{c.number}</div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => startCall(c.number)}
                        style={{
                          background: '#22c55e',
                          border: 'none',
                          borderRadius: 99,
                          width: 36,
                          height: 36,
                          color: '#fff',
                          display: 'grid',
                          placeItems: 'center',
                          cursor: 'pointer',
                        }}
                      >
                        <Phone size={16} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* iOS 26 Floating Liquid Glass Tab Bar */}
          <div
            className="liquid-glass-pill"
            style={{
              position: 'absolute',
              bottom: 34,
              left: 24,
              right: 24,
              borderRadius: 99,
              padding: 5,
              display: 'grid',
              gridTemplateColumns: 'repeat(3, 1fr)',
              gap: 4,
            }}
          >
            {(['recents', 'contacts', 'keypad'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTab(t)}
                style={{
                  border: 'none',
                  borderRadius: 99,
                  padding: '9px 0',
                  background: tab === t ? 'rgba(255,255,255,0.24)' : 'transparent',
                  color: '#fff',
                  fontSize: 12.5,
                  fontWeight: 600,
                  textTransform: 'capitalize',
                  cursor: 'pointer',
                }}
              >
                {t}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
};

/* -------------------- MESSAGES APP -------------------- */
export const MessagesApp: React.FC = () => {
  const { threads, sendMessage } = useOS();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [aiSummary, setAiSummary] = useState<string | null>(null);

  const activeThread = threads.find((t) => t.id === selectedId) ?? null;

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', background: '#070b14' }}>
      {!activeThread ? (
        <div className="ios-scroll" style={{ flex: 1, padding: '14px 16px 36px' }}>
          <h2 style={{ margin: '0 0 14px', fontSize: 26, fontWeight: 700 }}>Messages</h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {threads.map((t) => {
              const last = t.messages[t.messages.length - 1];
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(t.id);
                    setAiSummary(null);
                  }}
                  className="liquid-glass liquid-press"
                  style={{
                    borderRadius: 22,
                    padding: '12px 14px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 12,
                    color: '#fff',
                    textAlign: 'left',
                    cursor: 'pointer',
                  }}
                >
                  <div
                    style={{
                      width: 44,
                      height: 44,
                      borderRadius: 99,
                      background: t.avatarColor,
                      display: 'grid',
                      placeItems: 'center',
                      fontWeight: 700,
                      fontSize: 16,
                      flexShrink: 0,
                    }}
                  >
                    {t.contact.slice(0, 1)}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 2 }}>
                      <span style={{ fontSize: 14.5, fontWeight: 700 }}>{t.contact}</span>
                      <span style={{ fontSize: 11, opacity: 0.65 }}>{last?.time}</span>
                    </div>
                    <div
                      style={{
                        fontSize: 12.5,
                        opacity: 0.78,
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {last?.text}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', paddingBottom: 32 }}>
          <div
            className="liquid-glass-dark"
            style={{
              padding: '10px 14px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <button
              type="button"
              onClick={() => setSelectedId(null)}
              style={{
                background: 'none',
                border: 'none',
                color: '#38bdf8',
                display: 'flex',
                alignItems: 'center',
                gap: 4,
                fontSize: 13.5,
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              <ArrowLeft size={16} />
              <span>Inbox</span>
            </button>
            <div style={{ textAlign: 'center' }}>
              <div style={{ fontSize: 14, fontWeight: 700 }}>{activeThread.contact}</div>
              <div style={{ fontSize: 10.5, opacity: 0.65 }}>iMessage · E2E Encrypted</div>
            </div>
            <button
              type="button"
              onClick={() =>
                setAiSummary(
                  `Apple Intelligence Summary (${activeThread.messages.length} msgs): Discussing iOS 26 Liquid Glass features and latest updates with ${activeThread.contact}.`,
                )
              }
              style={{
                background: 'rgba(192,132,252,0.2)',
                border: '1px solid rgba(192,132,252,0.4)',
                borderRadius: 99,
                padding: '4px 9px',
                color: '#f3e8ff',
                fontSize: 11,
                display: 'flex',
                alignItems: 'center',
                gap: 4,
                cursor: 'pointer',
              }}
            >
              <Sparkles size={11} />
              <span>Sum</span>
            </button>
          </div>

          {aiSummary && (
            <div
              style={{
                margin: '10px 14px 0',
                padding: '10px 12px',
                borderRadius: 16,
                background: 'rgba(192,132,252,0.16)',
                border: '1px solid rgba(192,132,252,0.34)',
                fontSize: 12,
                lineHeight: 1.4,
              }}
            >
              {aiSummary}
            </div>
          )}

          <div className="ios-scroll" style={{ flex: 1, padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
            {activeThread.messages.map((m) => (
              <div
                key={m.id}
                style={{
                  alignSelf: m.sender === 'me' ? 'flex-end' : 'flex-start',
                  maxWidth: '80%',
                  padding: '10px 13px',
                  borderRadius: 20,
                  background:
                    m.sender === 'me'
                      ? 'linear-gradient(145deg, #3b82f6, #2563eb)'
                      : 'rgba(255,255,255,0.12)',
                  fontSize: 13.5,
                  lineHeight: 1.38,
                }}
              >
                <div>{m.text}</div>
                <div style={{ fontSize: 10, opacity: 0.65, marginTop: 3, textAlign: 'right' }}>{m.time}</div>
              </div>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!draft.trim()) return;
              sendMessage(activeThread.id, draft);
              setDraft('');
            }}
            style={{ padding: '0 14px', display: 'flex', gap: 8, alignItems: 'center' }}
          >
            <input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="iMessage"
              className="liquid-glass-pill"
              style={{
                flex: 1,
                borderRadius: 99,
                padding: '10px 15px',
                color: '#fff',
                fontSize: 13.5,
                outline: 'none',
              }}
            />
            <button
              type="submit"
              style={{
                width: 38,
                height: 38,
                borderRadius: 99,
                border: 'none',
                background: '#3b82f6',
                color: '#fff',
                display: 'grid',
                placeItems: 'center',
                cursor: 'pointer',
              }}
            >
              <ArrowUp size={18} />
            </button>
          </form>
        </div>
      )}
    </div>
  );
};

/* -------------------- SAFARI APP -------------------- */
const BOOKMARKS = [
  {
    title: 'Apple iOS 26',
    url: 'https://www.apple.com/ios/',
    desc: 'Liquid Glass design language, Apple Intelligence, and system apps.',
  },
  {
    title: 'Apple Platform Security',
    url: 'https://support.apple.com/guide/security/welcome/web',
    desc: 'Official Apple white paper on Secure Boot, Secure Enclave, and APFS encryption.',
  },
  {
    title: 'Apple OSS (GitHub)',
    url: 'https://github.com/apple-oss-distributions',
    desc: 'Open-source XNU kernel, Darwin, launchd, Libc, and dyld distributions.',
  },
  {
    title: 'Apple ML Research',
    url: 'https://machinelearning.apple.com/',
    desc: 'Apple Intelligence Foundation Language Models & Private Cloud Compute papers.',
  },
];

export const SafariApp: React.FC = () => {
  const [urlInput, setUrlInput] = useState('');
  const [currentUrl, setCurrentUrl] = useState<string | null>(null);

  const navigate = (raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed) return;
    const normalized = /^https?:\/\//i.test(trimmed)
      ? trimmed
      : trimmed.includes('.')
        ? `https://${trimmed}`
        : `https://www.google.com/search?q=${encodeURIComponent(trimmed)}`;
    setCurrentUrl(normalized);
    setUrlInput(normalized);
  };

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', background: '#070b14', position: 'relative' }}>
      {!currentUrl ? (
        <div className="ios-scroll" style={{ flex: 1, padding: '18px 16px 94px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
            <Globe size={20} color="#38bdf8" />
            <h2 style={{ margin: 0, fontSize: 22, fontWeight: 700 }}>Safari Start Page</h2>
          </div>

          <div style={{ fontSize: 12, fontWeight: 700, opacity: 0.72, marginBottom: 10 }}>
            Apple White Papers & OSS Bookmarks
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {BOOKMARKS.map((b) => (
              <div
                key={b.url}
                className="liquid-glass"
                style={{ borderRadius: 20, padding: 14, display: 'flex', flexDirection: 'column', gap: 6 }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: 14.5, fontWeight: 700 }}>{b.title}</span>
                  <Bookmark size={14} color="#38bdf8" />
                </div>
                <div style={{ fontSize: 12, opacity: 0.78, lineHeight: 1.4 }}>{b.desc}</div>
                <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
                  <button
                    type="button"
                    onClick={() => navigate(b.url)}
                    style={{
                      background: 'rgba(56,189,248,0.22)',
                      border: '1px solid rgba(56,189,248,0.4)',
                      borderRadius: 99,
                      padding: '5px 12px',
                      color: '#e0f2fe',
                      fontSize: 11.5,
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    Open in Frame
                  </button>
                  <a
                    href={b.url}
                    target="_blank"
                    rel="noreferrer"
                    style={{
                      background: 'rgba(255,255,255,0.12)',
                      borderRadius: 99,
                      padding: '5px 12px',
                      color: '#fff',
                      fontSize: 11.5,
                      textDecoration: 'none',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 4,
                    }}
                  >
                    <span>External</span>
                    <ExternalLink size={11} />
                  </a>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', paddingBottom: 82 }}>
          <div
            style={{
              padding: '8px 14px',
              background: 'rgba(15,23,42,0.9)',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              fontSize: 11.5,
            }}
          >
            <button
              type="button"
              onClick={() => setCurrentUrl(null)}
              style={{ background: 'none', border: 'none', color: '#38bdf8', cursor: 'pointer', fontWeight: 600 }}
            >
              ← Start Page
            </button>
            <a
              href={currentUrl}
              target="_blank"
              rel="noreferrer"
              style={{ color: '#93c5fd', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 4 }}
            >
              <span>Open Externally</span>
              <ExternalLink size={12} />
            </a>
          </div>
          <iframe
            title="Safari WebView"
            src={currentUrl}
            style={{ flex: 1, width: '100%', border: 'none', background: '#ffffff' }}
          />
        </div>
      )}

      {/* iOS 26 Floating Liquid Glass Bottom Address Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          navigate(urlInput);
        }}
        className="liquid-glass-pill"
        style={{
          position: 'absolute',
          bottom: 34,
          left: 16,
          right: 16,
          borderRadius: 99,
          padding: '8px 14px',
          display: 'flex',
          alignItems: 'center',
          gap: 8,
        }}
      >
        <ShieldCheck size={15} color="#4ade80" />
        <input
          value={urlInput}
          onChange={(e) => setUrlInput(e.target.value)}
          placeholder="Search or enter website name"
          style={{
            flex: 1,
            background: 'none',
            border: 'none',
            outline: 'none',
            color: '#fff',
            fontSize: 13.5,
          }}
        />
        <button
          type="submit"
          style={{ background: 'none', border: 'none', color: '#fff', cursor: 'pointer', display: 'grid', placeItems: 'center' }}
        >
          <RotateCw size={15} />
        </button>
      </form>
    </div>
  );
};
