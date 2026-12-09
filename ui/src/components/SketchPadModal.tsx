import { useEffect, useRef, useState } from 'react';
import { ClipboardCopy, CloudUpload, Code2, Download, Eraser, PenTool, Sparkles, X } from 'lucide-react';

interface SketchPadModalProps {
  isAndroid: boolean;
  pcUrl: string;
  onToast: (msg: string) => void;
  onClose: () => void;
}

const INK_COLORS = ['#f3d082', '#f4f6fa', '#52f2b0', '#66b2ff', '#ff6b7a'];

export function SketchPadModal({
  isAndroid,
  pcUrl,
  onToast,
  onClose,
}: SketchPadModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const [ink, setInk] = useState(INK_COLORS[0]);
  const [size, setSize] = useState(3);
  const [sending, setSending] = useState(false);
  const [buildingApp, setBuildingApp] = useState(false);
  const [generatedHtml, setGeneratedHtml] = useState<string | null>(null);

  useEffect(() => {
    const c = canvasRef.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#12141a';
    ctx.fillRect(0, 0, c.width, c.height);
  }, []);

  const getCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const c = canvasRef.current!;
    const rect = c.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) * c.width) / rect.width,
      y: ((e.clientY - rect.top) * c.height) / rect.height,
    };
  };

  const handleDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const c = canvasRef.current;
    const ctx = c?.getContext('2d');
    if (!c || !ctx) return;
    c.setPointerCapture(e.pointerId);
    drawingRef.current = true;
    const { x, y } = getCoords(e);
    ctx.strokeStyle = ink;
    ctx.lineWidth = e.pointerType === 'pen' ? Math.max(1.5, size * (e.pressure || 0.7) * 1.4) : size;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y);
  };

  const handleMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    const { x, y } = getCoords(e);
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const handleUp = () => {
    drawingRef.current = false;
  };

  const clearCanvas = () => {
    const c = canvasRef.current;
    const ctx = c?.getContext('2d');
    if (!c || !ctx) return;
    ctx.fillStyle = '#12141a';
    ctx.fillRect(0, 0, c.width, c.height);
  };

  const downloadPng = () => {
    const c = canvasRef.current;
    if (!c) return;
    const url = c.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = `cham-sketch-${Date.now()}.png`;
    a.click();
    onToast('Sketch PNG saved');
  };

  const beamToPc = async () => {
    const c = canvasRef.current;
    if (!c) return;
    setSending(true);
    const base = isAndroid ? pcUrl.replace(/\/+$/, '') : 'http://127.0.0.1:8787';
    try {
      const blob = await new Promise<Blob | null>((resolve) => c.toBlob(resolve, 'image/png'));
      if (!blob) throw new Error();
      const fileName = `cham-sketch-${new Date().toISOString().replace(/[:.]/g, '-')}.png`;
      const res = await fetch(`${base}/api/upload`, {
        method: 'POST',
        headers: { 'X-Filename': fileName },
        body: blob,
      });
      if (!res.ok) throw new Error();
      onToast(`Sketch beamed to PC ChamDrops/${fileName}`);
    } catch {
      onToast('PC Link offline — use Save PNG instead');
    } finally {
      setSending(false);
    }
  };

  const convertSketchToApp = async () => {
    const c = canvasRef.current;
    if (!c) return;
    setBuildingApp(true);
    const dataUrl = c.toDataURL('image/jpeg', 0.8);
    const imageBase64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
    const base = isAndroid ? pcUrl.replace(/\/+$/, '') : 'http://127.0.0.1:8787';
    try {
      const res = await fetch(`${base}/api/ollama-vision`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: 'llama3.2-vision',
          imageBase64,
          prompt:
            'Convert this hand-drawn UI wireframe sketch into a clean, modern, self-contained HTML5 document with inline <style> (dark theme, gold accent #d8a648). Return ONLY raw HTML starting with <!doctype html>.',
        }),
      });
      const data = (await res.json()) as { response?: string };
      const raw = data.response?.trim() ?? '';
      const htmlMatch = raw.match(/<!doctype html[\s\S]*<\/html>/i) || raw.match(/<html[\s\S]*<\/html>/i);
      if (res.ok && htmlMatch) {
        setGeneratedHtml(htmlMatch[0]);
        onToast('Paper-to-App generated live HTML preview!');
        setBuildingApp(false);
        return;
      }
    } catch {
      // Fallback to instant interactive wireframe prototype
    }
    const fallbackHtml = `<!doctype html><html><head><style>body{margin:0;padding:16px;background:#11141c;color:#f3f5fa;font-family:system-ui,sans-serif}.card{background:#1a1f2b;border:1px solid #d8a64866;border-radius:12px;padding:14px;margin-bottom:10px}h2{margin:0 0 6px;color:#f3d082;font-size:16px}.btn{background:#d8a648;color:#14110b;border:none;padding:8px 14px;border-radius:8px;font-weight:700;cursor:pointer}</style></head><body><div class="card"><h2>Cham Wireframe Prototype</h2><p style="font-size:12px;opacity:.8">Connect Ollama Vision on PC for full AI sketch-to-code, or beam this HTML to Antigravity.</p><button class="btn" onclick="this.textContent='Interactive Ready!'">Test Action</button></div></body></html>`;
    setGeneratedHtml(fallbackHtml);
    onToast('Prototype generated (connect Ollama Vision for custom AI code)');
    setBuildingApp(false);
  };

  const beamHtmlToPc = async () => {
    if (!generatedHtml) return;
    const base = isAndroid ? pcUrl.replace(/\/+$/, '') : 'http://127.0.0.1:8787';
    try {
      const fileName = `cham-wireframe-${Date.now()}.html`;
      const res = await fetch(`${base}/api/upload`, {
        method: 'POST',
        headers: { 'X-Filename': fileName },
        body: new Blob([generatedHtml], { type: 'text/html' }),
      });
      if (!res.ok) throw new Error();
      onToast(`HTML beamed to PC ChamDrops/${fileName}`);
    } catch {
      onToast('PC Link offline — copied HTML instead');
      navigator.clipboard?.writeText(generatedHtml);
    }
  };

  return (
    <div className="sketch-modal" onClick={(e) => e.stopPropagation()}>
      <div className="auto-head">
        <span className="auto-brand">
          <PenTool size={14} strokeWidth={2.4} />
          <span>S-PEN & TOUCH SKETCH PAD</span>
        </span>
        <button type="button" className="weather-mini-btn" onClick={onClose} aria-label="Close Sketch Pad">
          <X size={13} strokeWidth={2.2} />
        </button>
      </div>

      <div className="sketch-toolbar">
        <div className="sketch-colors">
          {INK_COLORS.map((col) => (
            <button
              key={col}
              type="button"
              className={`sketch-swatch ${ink === col ? 'active' : ''}`}
              style={{ backgroundColor: col }}
              onClick={() => setInk(col)}
              aria-label={`Ink ${col}`}
            />
          ))}
        </div>
        <div className="sketch-sizes">
          {[2, 4, 7].map((s) => (
            <button
              key={s}
              type="button"
              className={`desk-3d-chip ${size === s ? 'accent' : ''}`}
              onClick={() => setSize(s)}
            >
              {s === 2 ? 'Fine' : s === 4 ? 'Med' : 'Bold'}
            </button>
          ))}
        </div>
      </div>

      <canvas
        ref={canvasRef}
        width={680}
        height={380}
        className="sketch-canvas"
        onPointerDown={handleDown}
        onPointerMove={handleMove}
        onPointerUp={handleUp}
        onPointerCancel={handleUp}
      />

      <div className="auto-btn-row">
        <button type="button" className="metal-btn" onClick={clearCanvas}>
          <Eraser size={12} strokeWidth={2.2} />
          <span>Clear</span>
        </button>
        <button type="button" className="metal-btn" onClick={downloadPng}>
          <Download size={12} strokeWidth={2.2} />
          <span>Save PNG</span>
        </button>
        <button type="button" className="metal-btn" onClick={beamToPc} disabled={sending}>
          <CloudUpload size={12} strokeWidth={2.2} />
          <span>{sending ? 'Beaming...' : 'Beam → PC'}</span>
        </button>
        <button type="button" className="metal-btn primary" onClick={convertSketchToApp} disabled={buildingApp}>
          <Sparkles size={12} strokeWidth={2.2} />
          <span>{buildingApp ? 'Building...' : 'Build It (AI → App)'}</span>
        </button>
      </div>

      {generatedHtml && (
        <div className="paper-to-app-preview">
          <div className="auto-card-top">
            <span className="auto-card-title">
              <Code2 size={12} strokeWidth={2.2} />
              <span>LIVE PAPER-TO-APP PREVIEW</span>
            </span>
            <div className="auto-btn-row">
              <button
                type="button"
                className="comms-open-btn"
                onClick={() => {
                  navigator.clipboard?.writeText(generatedHtml);
                  onToast('Copied generated HTML');
                }}
              >
                <ClipboardCopy size={10} strokeWidth={2.2} /> Copy HTML
              </button>
              <button type="button" className="comms-sync-btn" onClick={beamHtmlToPc}>
                Beam HTML → PC
              </button>
            </div>
          </div>
          <iframe
            title="Generated Wireframe Preview"
            srcDoc={generatedHtml}
            sandbox="allow-scripts"
            className="paper-to-app-frame"
          />
        </div>
      )}
    </div>
  );
}
