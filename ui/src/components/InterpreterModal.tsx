import { useState } from 'react';
import {
  Languages,
  Mic,
  RotateCw,
  Send,
  Volume2,
  X,
} from 'lucide-react';

interface InterpreterModalProps {
  isAndroid: boolean;
  pcUrl: string;
  onToast: (msg: string) => void;
  onClose: () => void;
}

const LANGUAGES = [
  { code: 'es-ES', name: 'Spanish' },
  { code: 'ja-JP', name: 'Japanese' },
  { code: 'fr-FR', name: 'French' },
  { code: 'de-DE', name: 'German' },
  { code: 'ko-KR', name: 'Korean' },
  { code: 'zh-CN', name: 'Chinese' },
  { code: 'pt-BR', name: 'Portuguese' },
  { code: 'ar-SA', name: 'Arabic' },
];

export function InterpreterModal({
  isAndroid,
  pcUrl,
  onToast,
  onClose,
}: InterpreterModalProps) {
  const [targetLang, setTargetLang] = useState(LANGUAGES[0]);
  const [flipTop, setFlipTop] = useState(true);
  const [inputText, setInputText] = useState('');
  const [myLastText, setMyLastText] = useState('Tap Speak or type below to translate live.');
  const [translatedText, setTranslatedText] = useState('Listo para traducir en vivo.');
  const [busy, setBusy] = useState(false);

  const speakTranslated = (text: string, langCode: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = langCode;
      window.speechSynthesis.speak(u);
    } catch {
      // ignore
    }
  };

  const translateNow = async (raw?: string) => {
    const q = (raw ?? inputText).trim();
    if (!q || busy) return;
    setMyLastText(q);
    setInputText('');
    setBusy(true);
    const base = isAndroid ? pcUrl.replace(/\/+$/, '') : 'http://127.0.0.1:8787';
    try {
      const res = await fetch(`${base}/api/ollama`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: 'llama3.2',
          prompt: `Translate the following English sentence into natural ${targetLang.name}. Output ONLY the translated text with no quotes or explanations:\n${q}`,
        }),
      });
      const data = (await res.json()) as { response?: string };
      if (res.ok && data.response) {
        const out = data.response.trim();
        setTranslatedText(out);
        speakTranslated(out, targetLang.code);
        setBusy(false);
        return;
      }
    } catch {
      // Fall back to MyMemory free public translate API if Ollama PC bridge is offline
    }
    try {
      const pair = `en|${targetLang.code.split('-')[0]}`;
      const res = await fetch(
        `https://api.mymemory.translated.net/get?q=${encodeURIComponent(q)}&langpair=${encodeURIComponent(pair)}`
      );
      const data = (await res.json()) as { responseData?: { translatedText?: string } };
      const out = data.responseData?.translatedText?.trim();
      if (out) {
        setTranslatedText(out);
        speakTranslated(out, targetLang.code);
        setBusy(false);
        return;
      }
    } catch {
      // ignore
    }
    setTranslatedText('(Offline — connect Wi-Fi or PC Ollama for live translation)');
    setBusy(false);
  };

  const startMic = () => {
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: new () => { lang: string; onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void; start: () => void }; webkitSpeechRecognition?: new () => { lang: string; onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void; start: () => void } }).SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => { lang: string; onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void; start: () => void } }).webkitSpeechRecognition;

    if (SpeechRec) {
      try {
        const rec = new SpeechRec();
        rec.lang = 'en-US';
        rec.onresult = (e) => {
          const spoken = e.results[0]?.[0]?.transcript?.trim();
          if (spoken) translateNow(spoken);
        };
        rec.start();
        onToast('Listening in English...');
        return;
      } catch {
        // ignore
      }
    }
    onToast('Type your phrase below to translate live');
  };

  return (
    <div className="interp-modal" onClick={(e) => e.stopPropagation()}>
      <div className="auto-head">
        <span className="auto-brand">
          <Languages size={14} strokeWidth={2.4} />
          <span>DUAL-SCREEN FACE-TO-FACE INTERPRETER</span>
        </span>
        <div className="auto-btn-row">
          <select
            className="ai-model-select"
            value={targetLang.code}
            onChange={(e) => {
              const found = LANGUAGES.find((l) => l.code === e.target.value);
              if (found) setTargetLang(found);
            }}
            aria-label="Target language"
          >
            {LANGUAGES.map((l) => (
              <option key={l.code} value={l.code}>
                {l.name}
              </option>
            ))}
          </select>
          <button
            type="button"
            className={`metal-btn ${flipTop ? 'primary' : ''}`}
            onClick={() => setFlipTop((f) => !f)}
            title="Rotate top half 180° for person across the table"
          >
            <RotateCw size={11} strokeWidth={2.2} />
            <span>180°</span>
          </button>
          <button type="button" className="weather-mini-btn" onClick={onClose} aria-label="Close Interpreter">
            <X size={13} strokeWidth={2.2} />
          </button>
        </div>
      </div>

      {/* TOP HALF: FACES THE OTHER PERSON (ROTATED 180° WHEN FLIP IS ON) */}
      <div className={`interp-half guest ${flipTop ? 'flipped' : ''}`}>
        <span className="interp-lang-tag">{targetLang.name.toUpperCase()}</span>
        <p className="interp-big-text">{busy ? 'Translating...' : translatedText}</p>
        <button
          type="button"
          className="comms-open-btn"
          onClick={() => speakTranslated(translatedText, targetLang.code)}
        >
          <Volume2 size={12} strokeWidth={2.2} /> Speak Again
        </button>
      </div>

      <div className="interp-hinge-divider" aria-hidden="true">
        <span>Z FOLD 6 TABLETOP HINGE</span>
      </div>

      {/* BOTTOM HALF: FACES YOU */}
      <div className="interp-half host">
        <span className="interp-lang-tag">ENGLISH (YOU)</span>
        <p className="interp-big-text">{myLastText}</p>
        <form
          className="vision-chat-form"
          onSubmit={(e) => {
            e.preventDefault();
            translateNow();
          }}
        >
          <button type="button" className="metal-btn primary" onClick={startMic}>
            <Mic size={12} strokeWidth={2.2} />
            <span>Speak</span>
          </button>
          <input
            type="text"
            className="auto-url-input"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder={`Type English to translate to ${targetLang.name}...`}
          />
          <button type="submit" className="metal-btn primary" disabled={busy}>
            <Send size={12} strokeWidth={2.2} />
          </button>
        </form>
      </div>
    </div>
  );
}
