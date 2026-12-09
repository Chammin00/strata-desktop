import { useEffect, useState } from 'react';
import {
  Laptop,
  Mic,
  Send,
  Sparkles,
  StickyNote,
  X,
} from 'lucide-react';

interface VoiceAiModalProps {
  isAndroid: boolean;
  pcUrl: string;
  latestVoiceText: string;
  onTriggerNativeMic: () => void;
  onSaveToNotes: (text: string) => void;
  onToast: (msg: string) => void;
  onClose: () => void;
}

export function VoiceAiModal({
  isAndroid,
  pcUrl,
  latestVoiceText,
  onTriggerNativeMic,
  onSaveToNotes,
  onToast,
  onClose,
}: VoiceAiModalProps) {
  const [transcript, setTranscript] = useState(latestVoiceText);
  const [structured, setStructured] = useState('');
  const [pcCmd, setPcCmd] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (latestVoiceText) {
      setTranscript((prev) => (prev.trim() ? `${prev}\n${latestVoiceText}` : latestVoiceText));
    }
  }, [latestVoiceText]);

  const base = isAndroid ? pcUrl.replace(/\/+$/, '') : 'http://127.0.0.1:8787';

  const organizeBrainDump = async () => {
    const raw = transcript.trim();
    if (!raw) {
      onToast('Speak or type a brain-dump first');
      return;
    }
    setBusy(true);
    try {
      const res = await fetch(`${base}/api/ollama`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: 'llama3.2',
          prompt: `Organize this voice brain-dump cleanly into three short sections: [TASKS], [YOUTUBE IDEAS], and [REMINDERS]. Be concise:\n${raw}`,
        }),
      });
      const data = (await res.json()) as { response?: string };
      if (res.ok && data.response) {
        setStructured(data.response.trim());
        setBusy(false);
        return;
      }
    } catch {
      // Fallback to instant smart local structuring
    }
    const parts = raw
      .split(/[.\n,;]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    const yt = parts.filter((p) => /video|youtube|short|film|record|thumbnail|stream/i.test(p));
    const rem = parts.filter((p) => /remind|buy|call|text|tomorrow|tonight|pm|am/i.test(p) && !yt.includes(p));
    const tasks = parts.filter((p) => !yt.includes(p) && !rem.includes(p));
    const out = [
      `[TASKS]\n${tasks.map((t) => `• ${t}`).join('\n') || '• (None)'}`,
      `[YOUTUBE IDEAS]\n${yt.map((t) => `• ${t}`).join('\n') || '• (None)'}`,
      `[REMINDERS]\n${rem.map((t) => `• ${t}`).join('\n') || '• (None)'}`,
    ].join('\n\n');
    setStructured(out);
    setBusy(false);
  };

  const runVoicePcCommand = async (rawCmd?: string) => {
    const q = (rawCmd ?? pcCmd).trim().toLowerCase();
    if (!q) return;
    let action = '';
    if (q.includes('antigravity')) action = 'antigravity';
    else if (q.includes('rom')) action = 'rom-studio';
    else if (q.includes('xbox')) action = 'xbox-game-gui';
    else if (q.includes('mute')) action = 'volume-mute';
    else if (q.includes('lock')) action = 'lock';
    else if (q.includes('play') || q.includes('pause')) action = 'media-play-pause';
    else if (q.includes('youtube')) action = 'google-youtube';
    else if (q.includes('gmail') || q.includes('mail')) action = 'google-gmail';
    else if (q.includes('calc')) action = 'calculator';

    if (!action) {
      onToast('Try: "Open Antigravity", "Mute PC", "Lock PC", "Play/Pause", or "ROM Studio"');
      return;
    }

    try {
      const res = await fetch(`${base}/api/action`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
      });
      if (!res.ok) throw new Error();
      onToast(`Executed "${action}" on Windows 11 PC`);
      setPcCmd('');
    } catch {
      onToast(`PC Link offline at ${base}`);
    }
  };

  return (
    <div className="auto-modal" onClick={(e) => e.stopPropagation()}>
      <div className="auto-head">
        <span className="auto-brand">
          <Mic size={14} strokeWidth={2.4} />
          <span>VOICE AI · BRAIN-DUMP & PC COMMAND</span>
        </span>
        <button type="button" className="weather-mini-btn" onClick={onClose} aria-label="Close Voice AI">
          <X size={13} strokeWidth={2.2} />
        </button>
      </div>

      <div className="auto-scroll">
        {/* Voice Brain-Dump -> Structured Tasks */}
        <section className="auto-card">
          <div className="auto-card-top">
            <span className="auto-card-title">
              <Sparkles size={12} strokeWidth={2.2} />
              <span>VOICE BRAIN-DUMP → TASKS & IDEAS</span>
            </span>
            <button type="button" className="metal-btn primary" onClick={onTriggerNativeMic}>
              <Mic size={11} strokeWidth={2.2} />
              <span>Speak</span>
            </button>
          </div>
          <textarea
            className="vault-notes-area"
            rows={3}
            value={transcript}
            onChange={(e) => setTranscript(e.target.value)}
            placeholder="Tap Speak or type messy thoughts (e.g. Film Cham GUI Short, buy HDMI cable, test Xbox shader)..."
          />
          <div className="auto-btn-row">
            <button
              type="button"
              className="metal-btn primary"
              onClick={organizeBrainDump}
              disabled={busy}
            >
              <Sparkles size={11} strokeWidth={2.2} />
              <span>{busy ? 'Organizing...' : 'AI Organize → Tasks'}</span>
            </button>
            {structured && (
              <button
                type="button"
                className="metal-btn"
                onClick={() => {
                  onSaveToNotes(structured);
                  onToast('Structured tasks saved to Desk Pad');
                }}
              >
                <StickyNote size={11} strokeWidth={2.2} />
                <span>Save to Desk Pad</span>
              </button>
            )}
          </div>
          {structured && (
            <div className="ai-answer-box">
              <pre className="ai-answer-text">{structured}</pre>
            </div>
          )}
        </section>

        {/* Voice-to-PC Command */}
        <section className="auto-card">
          <span className="auto-card-title">
            <Laptop size={12} strokeWidth={2.2} />
            <span>VOICE-TO-PC COMMAND (OVER LAN)</span>
          </span>
          <div className="ai-power-prompts">
            {['Open Antigravity', 'ROM Studio', 'Play / Pause', 'Mute PC', 'Lock PC'].map((cmd) => (
              <button
                key={cmd}
                type="button"
                className="desk-3d-chip"
                onClick={() => runVoicePcCommand(cmd)}
              >
                {cmd}
              </button>
            ))}
          </div>
          <form
            className="auto-url-row"
            onSubmit={(e) => {
              e.preventDefault();
              runVoicePcCommand();
            }}
          >
            <input
              type="text"
              className="auto-url-input"
              value={pcCmd}
              onChange={(e) => setPcCmd(e.target.value)}
              placeholder='Type or dictate PC command (e.g. "Open Xbox")...'
            />
            <button type="submit" className="metal-btn primary">
              <Send size={12} strokeWidth={2.2} />
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
