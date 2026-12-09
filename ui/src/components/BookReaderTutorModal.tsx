import { useState } from 'react';
import {
  BookOpenText,
  Send,
  Sparkles,
  StickyNote,
  Upload,
  X,
} from 'lucide-react';

interface BookReaderTutorModalProps {
  isAndroid: boolean;
  pcUrl: string;
  onSaveToNotes: (text: string) => void;
  onToast: (msg: string) => void;
  onClose: () => void;
}

const SAMPLE_PASSAGE = `SELinux (Security-Enhanced Linux) enforces Mandatory Access Control (MAC) on RHEL 9 systems. Every file, process, and port carries a security context (user:role:type:level). When files are moved with mv instead of copied, they keep their old context, which can block services like httpd. Running "restorecon -Rv /var/www/html" restores the default policy labels immediately.`;

export function BookReaderTutorModal({
  isAndroid,
  pcUrl,
  onSaveToNotes,
  onToast,
  onClose,
}: BookReaderTutorModalProps) {
  const [content, setContent] = useState(SAMPLE_PASSAGE);
  const [fontSize, setFontSize] = useState(14);
  const [question, setQuestion] = useState('');
  const [tutorReply, setTutorReply] = useState(
    'Paste an article, study notes, or load a .txt/.md file on the left page — then tap any quick tutor button or ask me a question here.'
  );
  const [busy, setBusy] = useState(false);

  const askTutor = async (promptText: string) => {
    const passage = content.trim();
    if (!passage) {
      onToast('Paste or load text on the left page first');
      return;
    }
    setBusy(true);
    const base = isAndroid ? pcUrl.replace(/\/+$/, '') : 'http://127.0.0.1:8787';
    try {
      const res = await fetch(`${base}/api/ollama`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: 'llama3.2',
          prompt: `You are a concise, clear AI Tutor reading alongside the user.\nPASSAGE:\n${passage.slice(0, 3200)}\n\nREQUEST:\n${promptText}`,
        }),
      });
      const data = (await res.json()) as { response?: string };
      if (res.ok && data.response) {
        setTutorReply(data.response.trim());
        setBusy(false);
        return;
      }
    } catch {
      // Offline clean fallback
    }
    const sentences = passage.split(/(?<=[.!?])\s+/).filter(Boolean);
    setTutorReply(
      `[Offline Study Summary]\n${sentences
        .slice(0, 3)
        .map((s) => `• ${s}`)
        .join('\n')}\n\n(Connect PC Ollama for full interactive AI tutoring.)`
    );
    setBusy(false);
  };

  const handleLoadFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setContent(reader.result.slice(0, 24000));
        onToast(`Loaded "${file.name}" into Reader`);
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="reader-tutor-modal" onClick={(e) => e.stopPropagation()}>
      <div className="auto-head">
        <span className="auto-brand">
          <BookOpenText size={14} strokeWidth={2.4} />
          <span>SPLIT-SCREEN BOOK READER &amp; AI TUTOR</span>
        </span>
        <div className="auto-btn-row">
          <button type="button" className="comms-open-btn" onClick={() => setFontSize((s) => Math.max(11, s - 2))}>
            A−
          </button>
          <button type="button" className="comms-open-btn" onClick={() => setFontSize((s) => Math.min(22, s + 2))}>
            A+
          </button>
          <label className="metal-btn exp-cam-btn">
            <Upload size={11} strokeWidth={2.2} />
            <span>Load File</span>
            <input type="file" accept=".txt,.md,.log,.json,.ps1,.sh" hidden onChange={handleLoadFile} />
          </label>
          <button type="button" className="weather-mini-btn" onClick={onClose} aria-label="Close Reader">
            <X size={13} strokeWidth={2.2} />
          </button>
        </div>
      </div>

      <div className="reader-split-body">
        {/* LEFT PAGE: CREAM BOOK READER */}
        <div className="reader-left-page">
          <span className="reader-page-label">LEFT PAGE · READING MATERIAL</span>
          <textarea
            className="reader-paper-area"
            style={{ fontSize: `${fontSize}px` }}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Paste any article, notes, or code here to read and study..."
          />
        </div>

        {/* RIGHT PAGE: LIVE AI TUTOR */}
        <div className="reader-right-tutor">
          <span className="auto-card-title">
            <Sparkles size={12} strokeWidth={2.2} />
            <span>RIGHT PAGE · AI TUTOR</span>
          </span>
          <div className="ai-power-prompts">
            <button type="button" className="desk-3d-chip accent" onClick={() => askTutor('Summarize this passage into 3 crisp bullet points.')} disabled={busy}>
              Summarize
            </button>
            <button type="button" className="desk-3d-chip" onClick={() => askTutor('Explain this simply like I am 12 years old.')} disabled={busy}>
              ELI12
            </button>
            <button type="button" className="desk-3d-chip" onClick={() => askTutor('Define the 3 most important terms in this passage.')} disabled={busy}>
              Key Terms
            </button>
            <button type="button" className="desk-3d-chip" onClick={() => askTutor('Quiz me with 3 short questions based on this passage.')} disabled={busy}>
              Quiz Me
            </button>
          </div>

          <div className="reader-tutor-output">
            <pre className="ai-answer-text">{busy ? 'AI Tutor thinking...' : tutorReply}</pre>
          </div>

          <div className="auto-btn-row">
            <button
              type="button"
              className="comms-sync-btn"
              onClick={() => {
                onSaveToNotes(tutorReply);
                onToast('Saved AI Tutor notes to Desk Pad');
              }}
            >
              <StickyNote size={10} strokeWidth={2.2} /> Save to Desk Pad
            </button>
          </div>

          <form
            className="vision-chat-form"
            onSubmit={(e) => {
              e.preventDefault();
              if (!question.trim()) return;
              const q = question.trim();
              setQuestion('');
              askTutor(q);
            }}
          >
            <input
              type="text"
              className="auto-url-input"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Ask AI Tutor about this page..."
            />
            <button type="submit" className="metal-btn primary" disabled={busy}>
              <Send size={11} strokeWidth={2.2} />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
