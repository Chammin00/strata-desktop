import { useEffect, useRef, useState } from 'react';
import { AudioLines, Captions, Mic, MicOff, StickyNote, X } from 'lucide-react';

interface AudioCaptionModalProps {
  onSaveTranscript: (text: string) => void;
  onToast: (msg: string) => void;
  onClose: () => void;
}

export function AudioCaptionModal({
  onSaveTranscript,
  onToast,
  onClose,
}: AudioCaptionModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [vizActive, setVizActive] = useState(true);
  const [captionOn, setCaptionOn] = useState(false);
  const [captions, setCaptions] = useState<string>('');
  const recRef = useRef<{ stop: () => void } | null>(null);

  useEffect(() => {
    if (!vizActive) return;
    let rafId = 0;
    let stream: MediaStream | null = null;
    let ctx: AudioContext | null = null;

    navigator.mediaDevices
      ?.getUserMedia({ audio: true })
      .then((s) => {
        stream = s;
        const AC =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AC) return;
        ctx = new AC();
        const src = ctx.createMediaStreamSource(s);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 64;
        src.connect(analyser);
        const data = new Uint8Array(analyser.frequencyBinCount);

        const draw = () => {
          rafId = requestAnimationFrame(draw);
          const c = canvasRef.current;
          const g = c?.getContext('2d');
          if (!c || !g) return;
          analyser.getByteFrequencyData(data);
          g.fillStyle = '#0a0c12';
          g.fillRect(0, 0, c.width, c.height);
          const barW = (c.width - 20) / data.length;
          for (let i = 0; i < data.length; i++) {
            const val = data[i] / 255;
            const h = Math.max(4, val * (c.height - 16));
            const grad = g.createLinearGradient(0, c.height, 0, c.height - h);
            grad.addColorStop(0, '#d8a648');
            grad.addColorStop(1, '#52f2b0');
            g.fillStyle = grad;
            g.fillRect(10 + i * barW, c.height - h - 6, Math.max(3, barW - 4), h);
          }
        };
        draw();
      })
      .catch(() => {
        setVizActive(false);
      });

    return () => {
      cancelAnimationFrame(rafId);
      stream?.getTracks().forEach((t) => t.stop());
      ctx?.close().catch(() => {});
    };
  }, [vizActive]);

  const toggleCaptions = () => {
    if (captionOn) {
      try {
        recRef.current?.stop();
      } catch {
        // ignore
      }
      recRef.current = null;
      setCaptionOn(false);
      return;
    }
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: new () => { continuous: boolean; interimResults: boolean; lang: string; onresult: (e: { results: ArrayLike<{ 0: { transcript: string } }> }) => void; start: () => void; stop: () => void }; webkitSpeechRecognition?: new () => { continuous: boolean; interimResults: boolean; lang: string; onresult: (e: { results: ArrayLike<{ 0: { transcript: string } }> }) => void; start: () => void; stop: () => void } }).SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => { continuous: boolean; interimResults: boolean; lang: string; onresult: (e: { results: ArrayLike<{ 0: { transcript: string } }> }) => void; start: () => void; stop: () => void } }).webkitSpeechRecognition;

    if (!SpeechRec) {
      onToast('Live Speech Recognition unavailable in this WebView');
      return;
    }
    try {
      const rec = new SpeechRec();
      rec.continuous = true;
      rec.interimResults = true;
      rec.lang = 'en-US';
      rec.onresult = (e) => {
        const parts: string[] = [];
        for (let i = 0; i < e.results.length; i++) {
          parts.push(e.results[i][0].transcript);
        }
        setCaptions(parts.join(' ').trim());
      };
      rec.start();
      recRef.current = rec;
      setCaptionOn(true);
    } catch {
      onToast('Could not start Live Captions');
    }
  };

  useEffect(() => {
    return () => {
      try {
        recRef.current?.stop();
      } catch {
        // ignore
      }
    };
  }, []);

  return (
    <div className="auto-modal" onClick={(e) => e.stopPropagation()}>
      <div className="auto-head">
        <span className="auto-brand">
          <AudioLines size={14} strokeWidth={2.4} />
          <span>LIVE AUDIO VISUALIZER &amp; CLOSED CAPTIONS</span>
        </span>
        <button type="button" className="weather-mini-btn" onClick={onClose} aria-label="Close">
          <X size={13} strokeWidth={2.2} />
        </button>
      </div>

      <canvas ref={canvasRef} width={440} height={120} className="viz-canvas" />

      <div className="auto-btn-row">
        <button
          type="button"
          className={`metal-btn ${vizActive ? 'primary' : ''}`}
          onClick={() => setVizActive((v) => !v)}
        >
          {vizActive ? <Mic size={11} strokeWidth={2.2} /> : <MicOff size={11} strokeWidth={2.2} />}
          <span>{vizActive ? 'Visualizer ON' : 'Visualizer OFF'}</span>
        </button>
        <button
          type="button"
          className={`metal-btn ${captionOn ? 'primary' : ''}`}
          onClick={toggleCaptions}
        >
          <Captions size={11} strokeWidth={2.2} />
          <span>{captionOn ? 'Stop Captions' : 'Start Live Captions'}</span>
        </button>
        {captions && (
          <button
            type="button"
            className="metal-btn"
            onClick={() => {
              onSaveTranscript(captions);
              onToast('Transcript saved to Desk Pad');
            }}
          >
            <StickyNote size={11} strokeWidth={2.2} />
            <span>Save</span>
          </button>
        )}
      </div>

      <div className="caption-strip-box">
        {captions || 'Tap "Start Live Captions" to transcribe speech in real time...'}
      </div>
    </div>
  );
}
