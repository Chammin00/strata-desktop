import { useEffect, useState } from 'react';
import { Copy, Send, Sparkles, X } from 'lucide-react';
import { getApiBase } from '../utils/apiBase';
import { playBrassClick } from '../utils/soundFx';

interface OllamaIntercomModalProps {
  onClose: () => void;
  onCopy: (text: string, label: string) => void;
}


export function OllamaIntercomModal({ onClose, onCopy }: OllamaIntercomModalProps) {
  const [models, setModels] = useState<string[]>([]);
  const [selectedModel, setSelectedModel] = useState<string>('');
  const [prompt, setPrompt] = useState('');
  const [reply, setReply] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch(`${getApiBase()}/api/ollama/models`)
      .then((r) => r.json())
      .then((data: { ok?: boolean; models?: string[] }) => {
        if (data.ok && Array.isArray(data.models) && data.models.length > 0) {
          setModels(data.models);
          setSelectedModel(data.models[0]);
        } else {
          setError('Ollama (:11434) is offline or has no pulled models.');
        }
      })
      .catch(() => setError('Local helper server offline.'));
  }, []);

  const sendPrompt = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim() || !selectedModel || loading) return;
    playBrassClick();
    setLoading(true);
    setError(null);
    setReply('');
    try {
      const res = await fetch(`${getApiBase()}/api/ollama/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: selectedModel, prompt: prompt.trim() }),
      });
      const data = (await res.json()) as { ok?: boolean; response?: string; message?: string };
      if (data.ok) {
        setReply(data.response ?? '');
      } else {
        setError(data.message ?? 'Ollama error');
      }
    } catch {
      setError('Failed to reach local Ollama.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="pc-modal-backdrop" onClick={onClose}>
      <div
        className="pc-drawer-modal"
        role="dialog"
        aria-label="Local Ollama Intercom"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="pc-drawer-head">
          <span className="pc-drawer-title">
            <Sparkles size={14} /> LOCAL OLLAMA INTERCOM (:11434)
          </span>
          <div className="pc-drawer-head-right">
            {models.length > 0 && (
              <select
                className="pc-gmon-sel"
                value={selectedModel}
                onChange={(e) => setSelectedModel(e.target.value)}
                aria-label="Select Ollama model"
              >
                {models.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            )}
            <button type="button" className="pc-mini-btn" onClick={onClose} aria-label="Close">
              <X size={12} />
            </button>
          </div>
        </div>

        <form className="pc-intercom-form" onSubmit={(e) => void sendPrompt(e)}>
          <textarea
            className="pc-intercom-input"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Ask local Ollama a quick RHCSA, PowerShell, or coding question..."
            rows={3}
          />
          <button
            type="submit"
            className="pc-btn-gold pc-intercom-send"
            disabled={loading || !selectedModel || !prompt.trim()}
          >
            <Send size={12} /> {loading ? 'Thinking...' : 'Ask Local AI'}
          </button>
        </form>

        {error && <div className="pc-intercom-err">{error}</div>}

        {reply && (
          <div className="pc-intercom-reply-box">
            <div className="pc-intercom-reply-head">
              <span>{selectedModel}</span>
              <button
                type="button"
                className="pc-mini-btn"
                onClick={() => onCopy(reply, 'Ollama reply')}
              >
                <Copy size={11} /> Copy
              </button>
            </div>
            <pre className="pc-intercom-reply">{reply}</pre>
          </div>
        )}
      </div>
    </div>
  );
}
