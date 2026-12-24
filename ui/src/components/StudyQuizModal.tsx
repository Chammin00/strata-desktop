import { useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  GraduationCap,
  RotateCw,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react';
import { playChime } from '../utils/soundFx';

interface Flashcard {
  q: string;
  a: string;
}

const DECKS: Record<string, Flashcard[]> = {
  'RHCSA (RHEL 10)': [
    { q: 'Where do rootless Podman Quadlet .container unit files live in RHEL 10?', a: '~/.config/containers/systemd/<name>.container (then run systemctl --user daemon-reload)' },
    { q: 'How do you add a user-scoped Flatpak remote in RHEL 10?', a: 'flatpak remote-add --user --if-not-exists flathub https://dl.flathub.org/repo/flathub.flatpakrepo' },
    { q: 'Which command restores default SELinux file contexts recursively?', a: 'restorecon -Rv /path/to/dir' },
    { q: 'How do you open TCP port 82 permanently in firewalld and authorize httpd in SELinux?', a: 'firewall-cmd --permanent --add-port=82/tcp && firewall-cmd --reload && semanage port -a -t http_port_t -p tcp 82' },
    { q: 'How do you extend a logical volume and grow its XFS filesystem in one command?', a: 'lvextend -r -L +2G /dev/vg_name/lv_name' },
    { q: 'How do you enable and immediately start a systemd service or timer?', a: 'systemctl enable --now <unit>' },
  ],
  PowerShell: [
    { q: 'Which attribute enables -WhatIf and -Confirm support on a PowerShell function?', a: '[CmdletBinding(SupportsShouldProcess)]' },
    { q: 'Why should you avoid Format-Table inside reusable PowerShell functions?', a: 'It destroys structured [PSCustomObject] pipeline output by converting objects into formatting directives.' },
    { q: 'How do you safely count a scalar or array result in PowerShell 5.1?', a: '@($result).Count' },
    { q: 'How do you stop script execution on non-terminating cmdlet errors?', a: "$ErrorActionPreference = 'Stop'" },
  ],
  'Security+': [
    { q: 'What is the difference between Authentication and Authorization?', a: 'Authentication verifies identity (who you are); Authorization verifies permissions (what you can access).' },
    { q: 'Which symmetric encryption standard uses 128, 192, or 256-bit keys?', a: 'AES (Advanced Encryption Standard)' },
    { q: 'What does Zero Trust architecture enforce by default?', a: 'Never trust, always verify — continuous authentication, least privilege, and microsegmentation.' },
    { q: 'What attack injects malicious SQL into an input field to manipulate a database?', a: 'SQL Injection (SQLi) — mitigated with parameterized queries / prepared statements.' },
  ],
};

interface StudyQuizModalProps {
  isAndroid: boolean;
  pcUrl: string;
  onToast: (msg: string) => void;
  onClose: () => void;
}

export function StudyQuizModal({
  isAndroid,
  pcUrl,
  onToast,
  onClose,
}: StudyQuizModalProps) {
  const [deckName, setDeckName] = useState<string>('RHCSA (RHEL 10)');
  const [customCards, setCustomCards] = useState<Flashcard[]>([]);
  const [idx, setIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [streak, setStreak] = useState(0);
  const [topic, setTopic] = useState('');
  const [generating, setGenerating] = useState(false);

  const cards = deckName === 'AI Custom' && customCards.length > 0 ? customCards : DECKS[deckName] ?? DECKS['RHCSA (RHEL 10)'];
  const current = cards[idx % cards.length];

  const speakCard = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(flipped ? `Answer: ${current.a}` : `Question: ${current.q}`);
    u.rate = 1.02;
    window.speechSynthesis.speak(u);
  };

  const generateAiDeck = async () => {
    if (!topic.trim()) return;
    setGenerating(true);
    const base = isAndroid ? pcUrl.replace(/\/+$/, '') : 'http://127.0.0.1:8787';
    try {
      const res = await fetch(`${base}/api/ollama`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: 'llama3.2',
          prompt: `Create 4 study flashcards for "${topic.trim()}". Return ONLY a JSON array: [{"q":"question","a":"concise answer"}]`,
        }),
      });
      const data = (await res.json()) as { response?: string };
      const raw = data.response ?? '';
      const s = raw.indexOf('[');
      const e = raw.lastIndexOf(']');
      if (res.ok && s >= 0 && e > s) {
        const parsed = JSON.parse(raw.slice(s, e + 1)) as Flashcard[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          setCustomCards(parsed);
          setDeckName('AI Custom');
          setIdx(0);
          setFlipped(false);
          onToast(`Generated ${parsed.length} AI flashcards for "${topic.trim()}"`);
          setGenerating(false);
          return;
        }
      }
    } catch {
      // ignore
    }
    onToast('Connect PC Ollama to generate custom AI decks — built-in decks are always ready offline!');
    setGenerating(false);
  };

  return (
    <div className="auto-modal" onClick={(e) => e.stopPropagation()}>
      <div className="auto-head">
        <span className="auto-brand">
          <GraduationCap size={14} strokeWidth={2.4} />
          <span>AI STUDY FLASHCARDS &amp; QUIZ DECK</span>
        </span>
        <div className="auto-btn-row">
          <span className="auto-chip-date tabular">Streak: {streak}🔥</span>
          <button type="button" className="weather-mini-btn" onClick={onClose} aria-label="Close Study Deck">
            <X size={13} strokeWidth={2.2} />
          </button>
        </div>
      </div>

      <div className="book-editor-tabs">
        {[...Object.keys(DECKS), ...(customCards.length > 0 ? ['AI Custom'] : [])].map((name) => (
          <button
            key={name}
            type="button"
            className={`desk-3d-chip ${deckName === name ? 'accent' : ''}`}
            onClick={() => {
              setDeckName(name);
              setIdx(0);
              setFlipped(false);
            }}
          >
            {name}
          </button>
        ))}
      </div>

      <button type="button" className={`quiz-card ${flipped ? 'flipped' : ''}`} onClick={() => setFlipped((f) => !f)}>
        <span className="quiz-card-tag">
          {flipped ? 'ANSWER' : `QUESTION ${(idx % cards.length) + 1}/${cards.length}`} · TAP TO FLIP
        </span>
        <p className="quiz-card-body">{flipped ? current.a : current.q}</p>
      </button>

      <div className="book-editor-bar">
        <div className="auto-btn-row">
          <button
            type="button"
            className="metal-btn"
            onClick={() => {
              setIdx((i) => (i - 1 + cards.length) % cards.length);
              setFlipped(false);
            }}
          >
            <ChevronLeft size={12} strokeWidth={2.2} />
          </button>
          <button type="button" className="metal-btn" onClick={() => setFlipped((f) => !f)}>
            <RotateCw size={11} strokeWidth={2.2} /> Flip
          </button>
          <button type="button" className="metal-btn" onClick={speakCard}>
            <Volume2 size={11} strokeWidth={2.2} /> Read
          </button>
          <button
            type="button"
            className="metal-btn"
            onClick={() => {
              setIdx((i) => (i + 1) % cards.length);
              setFlipped(false);
            }}
          >
            <ChevronRight size={12} strokeWidth={2.2} />
          </button>
        </div>

        <button
          type="button"
          className="metal-btn primary"
          onClick={() => {
            playChime();
            setStreak((s) => s + 1);
            setIdx((i) => (i + 1) % cards.length);
            setFlipped(false);
          }}
        >
          <CheckCircle2 size={12} strokeWidth={2.2} />
          <span>Got It!</span>
        </button>
      </div>

      <form
        className="auto-url-row"
        onSubmit={(e) => {
          e.preventDefault();
          generateAiDeck();
        }}
      >
        <input
          type="text"
          className="auto-url-input"
          value={topic}
          onChange={(e) => setTopic(e.target.value)}
          placeholder="Generate custom AI flashcards (e.g. Docker, AWS, Linux)..."
        />
        <button type="submit" className="metal-btn primary" disabled={generating}>
          <Sparkles size={11} strokeWidth={2.2} />
          <span>{generating ? '...' : 'AI Deck'}</span>
        </button>
      </form>
    </div>
  );
}
