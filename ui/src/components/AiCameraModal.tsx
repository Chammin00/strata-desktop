import { useEffect, useRef, useState } from 'react';
import {
  Camera,
  CircleDot,
  Eye,
  FlipHorizontal,
  Mic,
  ScanLine,
  Send,
  Sparkles,
  Square,
  Star,
  StickyNote,
  Tag,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';

interface AiCameraModalProps {
  isAndroid: boolean;
  pcUrl: string;
  onSaveToNotes: (text: string) => void;
  onAction: (action: string) => void;
  onToast: (msg: string) => void;
  onClose: () => void;
}

interface VisionLabel {
  id: string;
  label: string;
  kind: 'person' | 'object' | 'text';
  definition: string;
  x: number;
  y: number;
}

interface VisionChatMsg {
  id: string;
  role: 'user' | 'ai';
  text: string;
}

const VISION_MODELS = ['llama3.2-vision', 'llava', 'gemma3', 'minicpm-v'];

function parseLabelsFromResponse(raw: string): VisionLabel[] {
  try {
    const start = raw.indexOf('[');
    const end = raw.lastIndexOf(']');
    if (start >= 0 && end > start) {
      const parsed = JSON.parse(raw.slice(start, end + 1)) as Array<{
        label?: string;
        kind?: string;
        definition?: string;
        x?: number;
        y?: number;
      }>;
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.slice(0, 6).map((item, idx) => ({
          id: `lbl-${idx}-${Date.now()}`,
          label: String(item.label ?? 'Object').slice(0, 28),
          kind: item.kind === 'person' ? 'person' : item.kind === 'text' ? 'text' : 'object',
          definition: String(item.definition ?? ''),
          x: Math.min(82, Math.max(14, Number(item.x) || 22 + ((idx * 27) % 60))),
          y: Math.min(78, Math.max(16, Number(item.y) || 24 + ((idx * 21) % 50))),
        }));
      }
    }
  } catch {
    // Fallback to line-based extraction below
  }

  const lines = raw
    .split('\n')
    .map((l) => l.replace(/^[-*•\d.)\s]+/, '').trim())
    .filter((l) => l.length > 2)
    .slice(0, 5);

  return lines.map((line, idx) => {
    const [head, ...rest] = line.split(/[:–-]/);
    const label = (head ?? line).trim().slice(0, 28);
    const definition = rest.join(':').trim() || line;
    const lower = line.toLowerCase();
    const kind: 'person' | 'object' | 'text' =
      lower.includes('person') || lower.includes('man') || lower.includes('woman') || lower.includes('face')
        ? 'person'
        : lower.includes('text') || lower.includes('sign') || lower.includes('label')
          ? 'text'
          : 'object';
    return {
      id: `lbl-${idx}-${Date.now()}`,
      label,
      kind,
      definition,
      x: 20 + ((idx * 24) % 58),
      y: 22 + ((idx * 19) % 52),
    };
  });
}

export function AiCameraModal({
  isAndroid,
  pcUrl,
  onSaveToNotes,
  onAction,
  onToast,
  onClose,
}: AiCameraModalProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  const [facing, setFacing] = useState<'environment' | 'user'>('environment');
  const [model, setModel] = useState('llama3.2-vision');
  const [recording, setRecording] = useState(false);
  const [liveScan, setLiveScan] = useState(false);
  const [speakReplies, setSpeakReplies] = useState(false);
  const [busy, setBusy] = useState(false);
  const [labels, setLabels] = useState<VisionLabel[]>([]);
  const [selectedLabel, setSelectedLabel] = useState<VisionLabel | null>(null);
  const [chatInput, setChatInput] = useState('');
  const [messages, setMessages] = useState<VisionChatMsg[]>([
    {
      id: 'welcome',
      role: 'ai',
      text: 'Live Label Vision ready. Tap "Label Now" or "Live Scan" to tag people & objects, or ask me anything while the camera is open or recording.',
    },
  ]);

  const base = isAndroid ? pcUrl.replace(/\/+$/, '') : 'http://127.0.0.1:8787';

  useEffect(() => {
    let active = true;
    navigator.mediaDevices
      ?.getUserMedia({ video: { facingMode: facing }, audio: true })
      .catch(() => navigator.mediaDevices?.getUserMedia({ video: { facingMode: facing }, audio: false }))
      .then((s) => {
        if (!active || !s) return;
        streamRef.current = s;
        if (videoRef.current) videoRef.current.srcObject = s;
      })
      .catch(() => {
        onToast('Camera permission needed for Live Label Vision');
      });

    return () => {
      active = false;
      try {
        if (recorderRef.current && recorderRef.current.state !== 'inactive') {
          recorderRef.current.stop();
        }
      } catch {
        // ignore
      }
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    };
  }, [facing]);

  const grabCurrentFrameBase64 = (): string | null => {
    const v = videoRef.current;
    if (!v || v.videoWidth === 0) return null;
    const canvas = document.createElement('canvas');
    const maxW = 768;
    const scale = Math.min(1, maxW / v.videoWidth);
    canvas.width = Math.round(v.videoWidth * scale);
    canvas.height = Math.round(v.videoHeight * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(v, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.78);
    return dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
  };

  const speakText = (text: string) => {
    if (!speakReplies || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text.slice(0, 220));
      u.rate = 1.05;
      window.speechSynthesis.speak(u);
    } catch {
      // ignore
    }
  };

  const runLabelScan = async () => {
    if (busy) return;
    const imgB64 = grabCurrentFrameBase64();
    if (!imgB64) {
      onToast('Camera warming up...');
      return;
    }
    setBusy(true);
    try {
      const res = await fetch(`${base}/api/ollama-vision`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model,
          imageBase64: imgB64,
          prompt:
            'Identify visible people, objects, and text in this camera view. Return ONLY a JSON array of up to 5 items: [{"label":"short name","kind":"person|object|text","definition":"1-sentence clear definition or context","x":15-85,"y":15-80}].',
        }),
      });
      const data = (await res.json()) as { response?: string; error?: string };
      if (!res.ok || data.error) {
        setMessages((prev) => [
          ...prev,
          {
            id: `ai-${Date.now()}`,
            role: 'ai',
            text: data.error ?? 'Vision model offline. Start Ollama (llama3.2-vision) on PC or tap ★ Antigravity / Gemini.',
          },
        ]);
      } else {
        const parsed = parseLabelsFromResponse(data.response ?? '');
        setLabels(parsed);
        const summary =
          parsed.length > 0
            ? parsed.map((l) => `• ${l.label} (${l.kind}): ${l.definition}`).join('\n')
            : data.response?.trim() || 'Scene scanned.';
        setMessages((prev) => [...prev, { id: `ai-${Date.now()}`, role: 'ai', text: summary }]);
        speakText(parsed.map((l) => `${l.label}: ${l.definition}`).join('. ') || summary);
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `ai-${Date.now()}`,
          role: 'ai',
          text: `PC Vision bridge unreachable at ${base}. Tap "Beam → ★ Antigravity" or "Gemini" to inspect this frame.`,
        },
      ]);
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (!liveScan) return;
    runLabelScan();
    const id = window.setInterval(() => {
      runLabelScan();
    }, 4500);
    return () => window.clearInterval(id);
  }, [liveScan]);

  const sendLiveChat = async (customText?: string) => {
    const q = (customText ?? chatInput).trim();
    if (!q || busy) return;
    setChatInput('');
    setMessages((prev) => [...prev, { id: `u-${Date.now()}`, role: 'user', text: q }]);
    const imgB64 = grabCurrentFrameBase64();
    setBusy(true);
    try {
      const res = await fetch(`${base}/api/ollama-vision`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model,
          imageBase64: imgB64 ?? '',
          prompt: `Looking at the live camera frame, answer concisely in 2-3 sentences: ${q}`,
        }),
      });
      const data = (await res.json()) as { response?: string; error?: string };
      const reply = data.response?.trim() || data.error || 'No response from Vision AI.';
      setMessages((prev) => [...prev, { id: `ai-${Date.now()}`, role: 'ai', text: reply }]);
      speakText(reply);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `ai-${Date.now()}`,
          role: 'ai',
          text: `PC Vision bridge offline (${base}). Use Beam → ★ Antigravity or Gemini below.`,
        },
      ]);
    } finally {
      setBusy(false);
    }
  };

  const toggleRecording = () => {
    if (recording) {
      try {
        recorderRef.current?.stop();
      } catch {
        // ignore
      }
      setRecording(false);
      return;
    }
    const stream = streamRef.current;
    if (!stream || typeof MediaRecorder === 'undefined') {
      onToast('Video recording unavailable in this browser');
      return;
    }
    try {
      chunksRef.current = [];
      const rec = new MediaRecorder(stream);
      rec.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      rec.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: 'video/webm' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `cham-vision-rec-${Date.now()}.webm`;
        a.click();
        URL.revokeObjectURL(url);
        onToast('Video recording saved!');
      };
      rec.start();
      recorderRef.current = rec;
      setRecording(true);
      onToast('Recording video — you can keep talking to AI in the 1/3 panel');
    } catch {
      onToast('Could not start video recorder');
    }
  };

  const startVoiceQuestion = () => {
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: new () => { lang: string; onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void; start: () => void }; webkitSpeechRecognition?: new () => { lang: string; onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void; start: () => void } }).SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => { lang: string; onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void; start: () => void } }).webkitSpeechRecognition;

    if (SpeechRec) {
      try {
        const rec = new SpeechRec();
        rec.lang = 'en-US';
        rec.onresult = (e) => {
          const spoken = e.results[0]?.[0]?.transcript?.trim();
          if (spoken) sendLiveChat(spoken);
        };
        rec.start();
        onToast('Listening — ask about what the camera sees...');
        return;
      } catch {
        // Fall through
      }
    }
    onAction('voice-assistant');
  };

  const beamFrameToAntigravity = async () => {
    const imgB64 = grabCurrentFrameBase64();
    if (imgB64) {
      try {
        const res = await fetch(`data:image/jpeg;base64,${imgB64}`);
        const blob = await res.blob();
        const fileName = `vision-frame-${new Date().toISOString().replace(/[:.]/g, '-')}.jpg`;
        await fetch(`${base}/api/upload`, {
          method: 'POST',
          headers: { 'X-Filename': fileName },
          body: blob,
        });
        onToast(`Live frame beamed to ChamDrops/${fileName} — Opening ★ Antigravity`);
      } catch {
        onToast('Opening ★ Antigravity');
      }
    }
    onAction('antigravity');
  };

  return (
    <div className="vision-split-modal" onClick={(e) => e.stopPropagation()}>
      <div className="auto-head">
        <span className="auto-brand">
          <Eye size={14} strokeWidth={2.4} />
          <span>LIVE LABEL VISION AI · 2/3 CAMERA + 1/3 AI RESPONSE</span>
          {recording && <span className="vision-rec-badge">● REC</span>}
        </span>
        <div className="auto-btn-row">
          <select
            className="ai-model-select"
            value={model}
            onChange={(e) => setModel(e.target.value)}
            aria-label="Vision AI model"
          >
            {VISION_MODELS.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
          <button
            type="button"
            className={`weather-mini-btn ${speakReplies ? 'lit' : ''}`}
            onClick={() => setSpeakReplies((s) => !s)}
            title={speakReplies ? 'Voice Read-Aloud ON' : 'Voice Read-Aloud OFF'}
          >
            {speakReplies ? <Volume2 size={12} strokeWidth={2.2} /> : <VolumeX size={12} strokeWidth={2.2} />}
          </button>
          <button type="button" className="weather-mini-btn" onClick={onClose} aria-label="Close AI Camera">
            <X size={13} strokeWidth={2.2} />
          </button>
        </div>
      </div>

      {/* 2/3 Live Camera + AR Labels | 1/3 Live AI Response & Chat Panel */}
      <div className="vision-split-body">
        {/* LEFT 2/3: LIVE CAMERA + AR FLOATING LABELS */}
        <div className="vision-cam-pane">
          <video ref={videoRef} autoPlay playsInline muted className="vision-video" />

          {/* AR Floating Label Pins over People & Objects */}
          <div className="vision-ar-layer" aria-label="Detected people and object labels">
            {labels.map((lbl) => (
              <button
                key={lbl.id}
                type="button"
                className={`vision-ar-pin ${lbl.kind} ${selectedLabel?.id === lbl.id ? 'selected' : ''}`}
                style={{ left: `${lbl.x}%`, top: `${lbl.y}%` }}
                onClick={() => setSelectedLabel(lbl)}
              >
                <span className="ar-pin-dot" />
                <span className="ar-pin-name">{lbl.label}</span>
              </button>
            ))}
          </div>

          {selectedLabel && (
            <div className="vision-selected-def">
              <strong>
                {selectedLabel.label} ({selectedLabel.kind})
              </strong>
              <span>{selectedLabel.definition}</span>
            </div>
          )}

          {/* Live Camera Controls (Works While Recording!) */}
          <div className="vision-cam-controls">
            <button
              type="button"
              className="metal-btn"
              onClick={() => setFacing((f) => (f === 'environment' ? 'user' : 'environment'))}
              title="Flip Rear / Front Camera"
            >
              <FlipHorizontal size={12} strokeWidth={2.2} />
              <span>Flip</span>
            </button>
            <button
              type="button"
              className={`metal-btn ${recording ? 'rec-active' : ''}`}
              onClick={toggleRecording}
              title="Record video while talking to AI"
            >
              {recording ? <Square size={11} strokeWidth={2.4} /> : <CircleDot size={12} strokeWidth={2.2} />}
              <span>{recording ? 'Stop Rec' : 'Record'}</span>
            </button>
            <button
              type="button"
              className="metal-btn primary"
              onClick={runLabelScan}
              disabled={busy}
            >
              <Tag size={12} strokeWidth={2.2} />
              <span>{busy ? 'Scanning...' : 'Label Now'}</span>
            </button>
            <button
              type="button"
              className={`metal-btn ${liveScan ? 'primary' : ''}`}
              onClick={() => setLiveScan((v) => !v)}
            >
              <Camera size={12} strokeWidth={2.2} />
              <span>{liveScan ? 'Live Scan ON' : 'Live Scan'}</span>
            </button>
          </div>
        </div>

        {/* RIGHT 1/3 SCREEN: LIVE AI RESPONSE & COMMUNICATION PANEL */}
        <aside className="vision-ai-third-pane" aria-label="1/3 Screen AI Vision Response Panel">
          <div className="vision-third-head">
            <span className="auto-card-title">
              <Sparkles size={11} strokeWidth={2.2} />
              <span>1/3 AI RESPONSE HUD</span>
            </span>
            <div className="auto-btn-row">
              <button type="button" className="comms-open-btn" onClick={beamFrameToAntigravity} title="Beam frame to ★ Antigravity">
                <Star size={10} strokeWidth={2.4} fill="currentColor" /> Antigravity
              </button>
              <button type="button" className="comms-open-btn" onClick={() => onAction('google-gemini')}>
                Gemini
              </button>
              <button type="button" className="comms-open-btn" onClick={() => onAction('camera-lens')}>
                <ScanLine size={10} strokeWidth={2.2} />
              </button>
            </div>
          </div>

          <div className="vision-chat-log">
            {messages.map((m) => (
              <div key={m.id} className={`vision-msg ${m.role}`}>
                <pre className="vision-msg-text">{m.text}</pre>
                {m.role === 'ai' && m.id !== 'welcome' && (
                  <button
                    type="button"
                    className="vision-save-btn"
                    onClick={() => {
                      onSaveToNotes(m.text);
                      onToast('Saved Vision AI response to Desk Pad');
                    }}
                  >
                    <StickyNote size={10} strokeWidth={2.2} /> Save
                  </button>
                )}
              </div>
            ))}
          </div>

          <div className="vision-quick-asks">
            <button type="button" className="desk-3d-chip" onClick={() => sendLiveChat('Identify and define every person and object visible.')}>
              Identify All
            </button>
            <button type="button" className="desk-3d-chip" onClick={() => sendLiveChat('Read all text or labels visible.')}>
              Read Text
            </button>
          </div>

          <form
            className="vision-chat-form"
            onSubmit={(e) => {
              e.preventDefault();
              sendLiveChat();
            }}
          >
            <button
              type="button"
              className="util-sw-btn"
              onClick={startVoiceQuestion}
              title="Speak question while camera is open/recording"
            >
              <Mic size={12} strokeWidth={2.2} />
            </button>
            <input
              type="text"
              className="auto-url-input"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Ask AI while camera is live..."
            />
            <button type="submit" className="metal-btn primary" disabled={busy}>
              <Send size={12} strokeWidth={2.2} />
            </button>
          </form>
        </aside>
      </div>
    </div>
  );
}
