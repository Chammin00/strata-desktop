import { useState } from 'react';
import {
  Bot,
  ClipboardCopy,
  Send,
  Sparkles,
  Star,
  StickyNote,
  X,
} from 'lucide-react';

interface AiDeskModalProps {
  isAndroid: boolean;
  pcUrl: string;
  notes: string;
  onSaveToNotes: (text: string) => void;
  onCopyText: (text: string) => void;
  onAction: (action: string) => void;
  onOpenUrl: (url: string) => void;
  onToast: (msg: string) => void;
  onClose: () => void;
}

const OLLAMA_MODELS = ['llama3.2', 'qwen2.5-coder', 'gemma3', 'deepseek-r1'];

export function AiDeskModal({
  isAndroid,
  pcUrl,
  notes,
  onSaveToNotes,
  onCopyText,
  onAction,
  onOpenUrl,
  onToast,
  onClose,
}: AiDeskModalProps) {
  const [model, setModel] = useState('llama3.2');
  const [prompt, setPrompt] = useState('');
  const [answer, setAnswer] = useState('');
  const [loading, setLoading] = useState(false);

  const runOllama = async (customPrompt?: string) => {
    const q = (customPrompt ?? prompt).trim();
    if (!q) return;
    setLoading(true);
    setAnswer('');
    const base = isAndroid ? pcUrl.replace(/\/+$/, '') : 'http://127.0.0.1:8787';
    try {
      const res = await fetch(`${base}/api/ollama`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ model, prompt: q }),
      });
      const data = (await res.json()) as { response?: string; error?: string };
      if (!res.ok || data.error) {
        setAnswer(data.error ?? 'Ollama unavailable. Make sure Ollama is running on your Windows 11 PC.');
      } else {
        setAnswer(data.response?.trim() || '(Empty response)');
      }
    } catch {
      setAnswer(
        isAndroid
          ? `Could not reach PC Ollama bridge at ${base}. Ensure ChamGUI.exe & Ollama are running on your PC.`
          : 'Could not reach local Ollama on port 11434. Start Ollama or tap Gemini / ★ Antigravity below.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auto-modal" onClick={(e) => e.stopPropagation()}>
      <div className="auto-head">
        <span className="auto-brand">
          <Bot size={14} strokeWidth={2.4} />
          <span>DESK AI AGENT · OLLAMA & GEMINI</span>
        </span>
        <button type="button" className="weather-mini-btn" onClick={onClose} aria-label="Close AI Agent">
          <X size={13} strokeWidth={2.2} />
        </button>
      </div>

      <div className="auto-scroll">
        {/* Quick Engine Bar */}
        <div className="auto-btn-row">
          <button type="button" className="metal-btn primary" onClick={() => onAction('antigravity')}>
            <Star size={11} strokeWidth={2.2} fill="currentColor" />
            <span>★ Antigravity</span>
          </button>
          <button type="button" className="metal-btn" onClick={() => onAction('google-gemini')}>
            <Sparkles size={11} strokeWidth={2.2} />
            <span>Gemini</span>
          </button>
          <button type="button" className="metal-btn" onClick={() => onOpenUrl('https://aistudio.google.com')}>
            <span>AI Studio</span>
          </button>
          <select
            className="ai-model-select"
            value={model}
            onChange={(e) => setModel(e.target.value)}
            aria-label="Select local Ollama model"
          >
            {OLLAMA_MODELS.map((m) => (
              <option key={m} value={m}>
                Ollama: {m}
              </option>
            ))}
          </select>
        </div>

        {/* 1-Tap Power Prompts */}
        <div className="ai-power-prompts">
          <button
            type="button"
            className="desk-3d-chip"
            onClick={() => {
              const p = `Summarize these desk notes into 3 short action bullets:\n${notes || '(No notes yet)'}`;
              setPrompt(p);
              runOllama(p);
            }}
          >
            Summarize Desk Pad
          </button>
          <button
            type="button"
            className="desk-3d-chip"
            onClick={() => {
              const p = 'Write a punchy 15-second YouTube Short hook for @chaseham00 showcasing a 3D desk phone launcher.';
              setPrompt(p);
              runOllama(p);
            }}
          >
            @chaseham00 Short Hook
          </button>
          <button
            type="button"
            className="desk-3d-chip"
            onClick={() => {
              const p = 'Give me a focused 3-step morning plan for coding, gaming, and filming a YouTube video.';
              setPrompt(p);
              runOllama(p);
            }}
          >
            Top 3 Tasks
          </button>
        </div>

        {/* Prompt Form */}
        <form
          className="ai-prompt-form"
          onSubmit={(e) => {
            e.preventDefault();
            runOllama();
          }}
        >
          <textarea
            className="vault-notes-area"
            rows={3}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Ask your local Ollama PC model anything..."
          />
          <button type="submit" className="metal-btn primary" disabled={loading}>
            <Send size={12} strokeWidth={2.2} />
            <span>{loading ? 'Thinking...' : 'Run on Local Ollama'}</span>
          </button>
        </form>

        {/* AI Response Box */}
        {answer && (
          <div className="ai-answer-box">
            <pre className="ai-answer-text">{answer}</pre>
            <div className="auto-btn-row">
              <button
                type="button"
                className="metal-btn"
                onClick={() => {
                  onSaveToNotes(answer);
                  onToast('Saved AI reply to Desk Pad');
                }}
              >
                <StickyNote size={11} strokeWidth={2.2} />
                <span>Save to Desk Pad</span>
              </button>
              <button
                type="button"
                className="metal-btn"
                onClick={() => onCopyText(answer)}
              >
                <ClipboardCopy size={11} strokeWidth={2.2} />
                <span>Copy</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
