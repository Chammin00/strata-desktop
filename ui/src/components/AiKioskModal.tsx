import { useEffect, useState } from 'react';
import {
  Brain,
  Check,
  Mic,
  Radio,
  Send,
  Smartphone,
  Sparkles,
  Sun,
  Volume2,
  X,
} from 'lucide-react';
import type { SystemTelemetry } from '../types';

export interface MeshDeviceNode {
  deviceId: string;
  deviceName: string;
  role: string;
  battery?: number | null;
  posture?: string;
  mode?: string;
}

interface AiKioskModalProps {
  isAndroid: boolean;
  pcUrl: string;
  timeString: string;
  dateString: string;
  weatherSummary: string;
  telemetry: SystemTelemetry | null;
  deviceName: string;
  deviceRole: 'fold6' | 'fold3' | 'pc';
  meshDevices: MeshDeviceNode[];
  sharedMemory: string;
  onChangeDeviceProfile: (name: string, role: 'fold6' | 'fold3' | 'pc') => void;
  onSyncSharedMemory: (memory: string) => void;
  onBeamToDevice: (to: string, kind: 'url' | 'note' | 'toast' | 'open-videos' | 'open-kiosk', payload: string) => void;
  onOpenVideos: () => void;
  onToggleAwake: () => void;
  onClose: () => void;
}

export function AiKioskModal({
  isAndroid,
  pcUrl,
  timeString,
  dateString,
  weatherSummary,
  telemetry,
  deviceName,
  deviceRole,
  meshDevices,
  sharedMemory,
  onChangeDeviceProfile,
  onSyncSharedMemory,
  onBeamToDevice,
  onOpenVideos,
  onToggleAwake,
  onClose,
}: AiKioskModalProps) {
  const [drift, setDrift] = useState({ x: 0, y: 0 });
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [promptInput, setPromptInput] = useState('');
  const [replyText, setReplyText] = useState(
    'Cham AI Companion online. Tap the face or mic to talk, or beam anything across your PC, Z Fold 6, and Z Fold 3.'
  );
  const [beamTarget, setBeamTarget] = useState<string>(deviceRole === 'fold3' ? 'fold6' : 'fold3');
  const [beamPayload, setBeamPayload] = useState('');
  const [memoryDraft, setMemoryDraft] = useState(sharedMemory);
  const [showMeshPanel, setShowMeshPanel] = useState(false);

  useEffect(() => {
    setMemoryDraft(sharedMemory);
  }, [sharedMemory]);

  // Subtle OLED burn-in drift every 25s for 24/7 Z Fold 3 desk companion use
  useEffect(() => {
    const id = window.setInterval(() => {
      const dx = Math.round((Math.random() - 0.5) * 14);
      const dy = Math.round((Math.random() - 0.5) * 10);
      setDrift({ x: dx, y: dy });
    }, 25000);
    return () => window.clearInterval(id);
  }, []);

  const speakText = (text: string) => {
    if (!('speechSynthesis' in window) || !text.trim()) return;
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.rate = 1.03;
      setSpeaking(true);
      u.onend = () => setSpeaking(false);
      u.onerror = () => setSpeaking(false);
      window.speechSynthesis.speak(u);
    } catch {
      setSpeaking(false);
    }
  };

  const askCompanion = async (rawQuestion: string) => {
    const q = rawQuestion.trim();
    if (!q) return;
    setBusy(true);
    setReplyText('Thinking...');
    const base = isAndroid ? pcUrl.replace(/\/+$/, '') : 'http://127.0.0.1:8787';
    try {
      const res = await fetch(`${base}/api/ollama`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: 'llama3.2',
          prompt: `You are Cham Bot running in fullscreen AI Companion Kiosk Mode on Chase's ${deviceName}.
Shared 3-Device Memory: ${sharedMemory}
Time: ${timeString} | Weather: ${weatherSummary}
Online Mesh Devices: ${meshDevices.map((d) => d.deviceName).join(', ') || 'PC'}
Answer concisely in 2-3 spoken-friendly sentences:\n\nUser: ${q}`,
        }),
      });
      const data = (await res.json()) as { response?: string; error?: string };
      const answer = res.ok && data.response ? data.response.trim() : data.error || 'PC Ollama is offline.';
      setReplyText(answer);
      speakText(answer);
    } catch {
      const fallback = `PC Bridge is offline, so I'm running in local stand-by on ${deviceName}. Start Cham GUI on Windows for full Ollama AI.`;
      setReplyText(fallback);
      speakText(fallback);
    } finally {
      setBusy(false);
    }
  };

  const startVoiceListen = () => {
    const SpeechRec =
      (window as unknown as {
        SpeechRecognition?: new () => {
          lang: string;
          onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
          onend: () => void;
          start: () => void;
        };
        webkitSpeechRecognition?: new () => {
          lang: string;
          onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
          onend: () => void;
          start: () => void;
        };
      }).SpeechRecognition ||
      (window as unknown as {
        webkitSpeechRecognition?: new () => {
          lang: string;
          onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
          onend: () => void;
          start: () => void;
        };
      }).webkitSpeechRecognition;

    if (!SpeechRec) {
      setReplyText('Voice recognition unavailable in this WebView — type your prompt below.');
      return;
    }
    try {
      const rec = new SpeechRec();
      rec.lang = 'en-US';
      setListening(true);
      rec.onresult = (e) => {
        const spoken = e.results[0]?.[0]?.transcript?.trim();
        if (spoken) {
          setPromptInput(spoken);
          void askCompanion(spoken);
        }
      };
      rec.onend = () => setListening(false);
      rec.start();
    } catch {
      setListening(false);
    }
  };

  return (
    <div className="kiosk-overlay" onClick={(e) => e.stopPropagation()}>
      <div className="kiosk-shell" style={{ transform: `translate(${drift.x}px, ${drift.y}px)` }}>
        {/* Top Status Strip */}
        <div className="kiosk-top-bar">
          <div className="kiosk-clock-group">
            <span className="kiosk-time tabular">{timeString}</span>
            <span className="kiosk-meta">
              {dateString} {weatherSummary ? `· ${weatherSummary}` : ''}
            </span>
          </div>

          <div className="kiosk-top-actions">
            <button type="button" className="metal-btn" onClick={onOpenVideos}>
              <Check size={12} strokeWidth={2.5} />
              <span>Videos</span>
            </button>
            <button
              type="button"
              className={`metal-btn ${telemetry?.keepAwake ? 'lit' : ''}`}
              onClick={onToggleAwake}
              title="Keep Z Fold 3 screen awake on desk"
            >
              <Sun size={12} strokeWidth={2.2} />
              <span>{telemetry?.keepAwake ? 'Awake ON' : 'Keep Awake'}</span>
            </button>
            <button
              type="button"
              className={`metal-btn ${showMeshPanel ? 'lit' : ''}`}
              onClick={() => setShowMeshPanel((v) => !v)}
            >
              <Radio size={12} strokeWidth={2.2} />
              <span>Mesh ({meshDevices.length || 1})</span>
            </button>
            <button type="button" className="weather-mini-btn" onClick={onClose} aria-label="Exit AI Kiosk Mode">
              <X size={15} strokeWidth={2.3} />
            </button>
          </div>
        </div>

        {/* Center Living Cham Bot Face */}
        <div className="kiosk-center">
          <button
            type="button"
            className={`kiosk-face-orb ${listening ? 'listening' : ''} ${speaking ? 'speaking' : ''} ${busy ? 'thinking' : ''}`}
            onClick={startVoiceListen}
            title="Tap to talk to Cham AI Companion"
          >
            <span className="kiosk-eyes" aria-hidden="true">
              <span className="kiosk-eye" />
              <span className="kiosk-eye" />
            </span>
            <span className="kiosk-state-tag">
              {listening ? 'LISTENING...' : busy ? 'THINKING...' : speaking ? 'SPEAKING' : 'TAP TO TALK'}
            </span>
          </button>

          <p className="kiosk-reply-text">{replyText}</p>

          {/* Voice / Text Prompt Row */}
          <form
            className="kiosk-prompt-row"
            onSubmit={(e) => {
              e.preventDefault();
              void askCompanion(promptInput);
              setPromptInput('');
            }}
          >
            <button type="button" className={`metal-btn ${listening ? 'primary' : ''}`} onClick={startVoiceListen}>
              <Mic size={13} strokeWidth={2.2} />
            </button>
            <input
              type="text"
              className="auto-url-input"
              value={promptInput}
              onChange={(e) => setPromptInput(e.target.value)}
              placeholder={`Ask Cham Bot on ${deviceName}...`}
            />
            <button type="submit" className="metal-btn primary" disabled={busy}>
              <Send size={13} strokeWidth={2.2} />
            </button>
            <button type="button" className="metal-btn" onClick={() => speakText(replyText)} title="Repeat reply">
              <Volume2 size={13} strokeWidth={2.2} />
            </button>
          </form>

          {/* Online Mesh Pills */}
          <div className="kiosk-mesh-pills">
            {(meshDevices.length > 0
              ? meshDevices
              : [{ deviceId: 'local', deviceName, role: deviceRole }]
            ).map((dev) => (
              <span key={dev.deviceId} className="kiosk-mesh-pill">
                <Smartphone size={10} strokeWidth={2.2} />
                <span>{dev.deviceName}</span>
                {dev.battery !== null && dev.battery !== undefined && (
                  <span className="tabular">· {dev.battery}%</span>
                )}
              </span>
            ))}
          </div>
        </div>

        {/* Expandable 3-Device Mesh Control & Beam Panel */}
        {showMeshPanel && (
          <div className="kiosk-mesh-drawer">
            <div className="kiosk-mesh-row">
              <span className="approval-field-label">THIS DEVICE ROLE</span>
              <div className="auto-btn-row">
                <button
                  type="button"
                  className={`desk-3d-chip ${deviceRole === 'fold3' ? 'accent' : ''}`}
                  onClick={() => onChangeDeviceProfile('Z Fold 3', 'fold3')}
                >
                  Z Fold 3 (AI Companion)
                </button>
                <button
                  type="button"
                  className={`desk-3d-chip ${deviceRole === 'fold6' ? 'accent' : ''}`}
                  onClick={() => onChangeDeviceProfile('Z Fold 6', 'fold6')}
                >
                  Z Fold 6 (Pocket Deck)
                </button>
                <button
                  type="button"
                  className={`desk-3d-chip ${deviceRole === 'pc' ? 'accent' : ''}`}
                  onClick={() => onChangeDeviceProfile('Windows PC', 'pc')}
                >
                  Windows PC
                </button>
              </div>
            </div>

            <div className="kiosk-mesh-row">
              <span className="approval-field-label">BEAM TO ANOTHER DEVICE</span>
              <div className="auto-url-row">
                <select
                  className="approval-select"
                  value={beamTarget}
                  onChange={(e) => setBeamTarget(e.target.value)}
                >
                  <option value="fold3">→ Z Fold 3</option>
                  <option value="fold6">→ Z Fold 6</option>
                  <option value="pc">→ Windows PC</option>
                  <option value="all">→ All Devices</option>
                </select>
                <input
                  type="text"
                  className="auto-url-input"
                  value={beamPayload}
                  onChange={(e) => setBeamPayload(e.target.value)}
                  placeholder="Paste URL or note to beam..."
                />
                <button
                  type="button"
                  className="metal-btn primary"
                  onClick={() => {
                    const val = beamPayload.trim();
                    if (!val) return;
                    const kind = /^https?:\/\//i.test(val) ? 'url' : 'note';
                    onBeamToDevice(beamTarget, kind, val);
                    setBeamPayload('');
                  }}
                >
                  <Sparkles size={11} strokeWidth={2.2} />
                  <span>Beam</span>
                </button>
                <button
                  type="button"
                  className="metal-btn"
                  onClick={() => onBeamToDevice(beamTarget, 'open-videos', 'Open Video Approval Queue')}
                >
                  <span>Beam Videos</span>
                </button>
              </div>
            </div>

            <div className="kiosk-mesh-row">
              <span className="approval-field-label">SHARED 3-DEVICE CHAM BOT MEMORY</span>
              <div className="auto-url-row">
                <input
                  type="text"
                  className="auto-url-input"
                  value={memoryDraft}
                  onChange={(e) => setMemoryDraft(e.target.value)}
                />
                <button
                  type="button"
                  className="metal-btn primary"
                  onClick={() => onSyncSharedMemory(memoryDraft)}
                >
                  <Brain size={11} strokeWidth={2.2} />
                  <span>Sync Memory</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
