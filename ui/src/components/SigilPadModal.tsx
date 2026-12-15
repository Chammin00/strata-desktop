import { useEffect, useRef, useState } from 'react';
import { Sparkles, Trash2, X } from 'lucide-react';
import { hapticApprove, hapticTick } from '../utils/haptics';

export type SigilId = 'V' | 'A' | 'S' | 'O' | 'C' | 'L' | 'Z' | 'M' | 'X' | 'BEAM';

interface SigilDef {
  id: SigilId;
  glyph: string;
  label: string;
  hint: string;
}

const SIGILS: SigilDef[] = [
  { id: 'V', glyph: 'V', label: 'YouTube PC', hint: 'Down then up' },
  { id: 'A', glyph: '^', label: 'Antigravity', hint: 'Up then down' },
  { id: 'S', glyph: 'S', label: 'Screenshot→PC', hint: 'S curve' },
  { id: 'O', glyph: 'O', label: 'AI Kiosk', hint: 'Closed circle' },
  { id: 'C', glyph: 'C', label: 'AI Camera', hint: 'Open left arc' },
  { id: 'L', glyph: 'L', label: 'Lock PC', hint: 'Down then right' },
  { id: 'Z', glyph: 'Z', label: 'Game Mode', hint: 'Right, diag, right' },
  { id: 'M', glyph: 'M', label: 'Mute PC', hint: 'Zig-zag wave' },
  { id: 'X', glyph: 'X', label: 'Power Xbox', hint: 'Diagonal slash' },
  { id: 'BEAM', glyph: '→', label: 'Beam Mesh', hint: 'Horizontal swipe' },
];

interface Pt {
  x: number;
  y: number;
}

function classifyStroke(pts: Pt[]): SigilId | null {
  if (pts.length < 6) return null;

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const p of pts) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }

  const w = Math.max(1, maxX - minX);
  const h = Math.max(1, maxY - minY);
  const diag = Math.hypot(w, h);
  if (diag < 36) return null;

  const start = pts[0];
  const end = pts[pts.length - 1];
  const endDist = Math.hypot(end.x - start.x, end.y - start.y);

  // Horizontal slash -> BEAM
  if (w > h * 2.4 && endDist > w * 0.65) {
    return 'BEAM';
  }

  // Closed loop -> O (AI Kiosk)
  if (endDist < diag * 0.28 && w > diag * 0.35 && h > diag * 0.35) {
    return 'O';
  }

  // Sample 8 segments to inspect directional turns
  const dirs: Array<'R' | 'L' | 'D' | 'U'> = [];
  let yReversals = 0;
  let lastDy = 0;
  let xReversals = 0;
  let lastDx = 0;
  const step = Math.max(1, Math.floor(pts.length / 10));
  for (let i = step; i < pts.length; i += step) {
    const dx = pts[i].x - pts[i - step].x;
    const dy = pts[i].y - pts[i - step].y;
    if (Math.abs(dy) > h * 0.08) {
      const s = dy > 0 ? 1 : -1;
      if (lastDy !== 0 && s !== lastDy) yReversals++;
      lastDy = s;
    }
    if (Math.abs(dx) > w * 0.08) {
      const s = dx > 0 ? 1 : -1;
      if (lastDx !== 0 && s !== lastDx) xReversals++;
      lastDx = s;
    }
    const dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'R' : 'L') : dy > 0 ? 'D' : 'U';
    if (dirs[dirs.length - 1] !== dir) dirs.push(dir);
  }

  // Multi-wave -> M (Radio)
  if (yReversals >= 2 && w > h * 0.55) {
    return 'M';
  }

  // V shape: starts near top, dips to bottom, ends near top
  const startTop = (start.y - minY) / h < 0.38;
  const endTop = (end.y - minY) / h < 0.38;
  const startBot = (start.y - minY) / h > 0.62;
  const endBot = (end.y - minY) / h > 0.62;
  if (startTop && endTop && yReversals === 1 && end.x > start.x + w * 0.25) {
    return 'V';
  }

  // ^ / A shape: starts near bottom, peaks at top, ends near bottom
  if (startBot && endBot && yReversals === 1 && end.x > start.x + w * 0.25) {
    return 'A';
  }

  // L shape: starts top-left, goes down, ends bottom-right
  if (startTop && endBot && (start.x - minX) / w < 0.38 && (end.x - minX) / w > 0.62 && yReversals === 0 && dirs.includes('D') && dirs.includes('R')) {
    const mid = pts[Math.floor(pts.length * 0.55)];
    if ((mid.y - minY) / h > 0.68 && (mid.x - minX) / w < 0.45) {
      return 'L';
    }
  }

  // Z shape: starts top-left, goes R -> L -> R, ends bottom-right
  if (startTop && endBot && xReversals >= 2 && dirs[0] === 'R' && dirs[dirs.length - 1] === 'R') {
    return 'Z';
  }

  // S shape: starts top-right or top, curves L -> R -> L, ends bottom-left
  if (startTop && endBot && xReversals >= 1 && (dirs.includes('L') && dirs.includes('R'))) {
    return 'S';
  }

  // C shape: starts top-right, curves left then bottom-right
  if (startTop && endBot && (start.x - minX) / w > 0.5 && (end.x - minX) / w > 0.5 && xReversals === 1) {
    return 'C';
  }

  // Diagonal slash -> X (Xbox Hub)
  if (yReversals === 0 && xReversals === 0 && endDist > diag * 0.72) {
    return 'X';
  }

  return 'S';
}

interface SigilPadModalProps {
  onTriggerSigil: (sigil: SigilId) => void;
  onClose: () => void;
}

export function SigilPadModal({ onTriggerSigil, onClose }: SigilPadModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const strokeRef = useRef<Pt[]>([]);
  const drawingRef = useRef(false);
  const [detected, setDetected] = useState<string>('Draw a glowing rune with your finger or S-Pen');

  const clearCanvas = () => {
    const c = canvasRef.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (ctx) ctx.clearRect(0, 0, c.width, c.height);
    strokeRef.current = [];
  };

  useEffect(() => {
    const c = canvasRef.current;
    if (!c) return;
    c.width = c.clientWidth || 340;
    c.height = c.clientHeight || 240;
  }, []);

  const getLocalPt = (e: React.PointerEvent<HTMLCanvasElement>): Pt => {
    const rect = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const handleDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    clearCanvas();
    drawingRef.current = true;
    const pt = getLocalPt(e);
    strokeRef.current = [pt];
    hapticTick();
  };

  const handleMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    const c = canvasRef.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    const pt = getLocalPt(e);
    const prev = strokeRef.current[strokeRef.current.length - 1];
    strokeRef.current.push(pt);

    if (prev) {
      ctx.save();
      ctx.strokeStyle = '#fbbf24';
      ctx.shadowColor = 'rgba(251, 191, 36, 0.85)';
      ctx.shadowBlur = 12;
      ctx.lineWidth = 4.5;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(prev.x, prev.y);
      ctx.lineTo(pt.x, pt.y);
      ctx.stroke();
      ctx.restore();
    }
  };

  const handleUp = () => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    const match = classifyStroke(strokeRef.current);
    if (!match) {
      setDetected('Stroke too short — draw a larger rune or tap one below.');
      return;
    }
    const def = SIGILS.find((s) => s.id === match);
    hapticApprove();
    setDetected(`Recognized "${def?.glyph}" → ${def?.label}!`);
    window.setTimeout(() => {
      onTriggerSigil(match);
    }, 220);
  };

  return (
    <div className="sigil-modal" onClick={(e) => e.stopPropagation()}>
      <div className="auto-head">
        <span className="auto-brand">
          <Sparkles size={14} strokeWidth={2.3} />
          <span>GESTURE SIGILS · AIR-DRAW &amp; S-PEN RUNES</span>
        </span>
        <div className="auto-btn-row">
          <button type="button" className="weather-mini-btn" onClick={clearCanvas} title="Clear Canvas">
            <Trash2 size={12} strokeWidth={2.2} />
          </button>
          <button type="button" className="weather-mini-btn" onClick={onClose} aria-label="Close Sigil Pad">
            <X size={13} strokeWidth={2.2} />
          </button>
        </div>
      </div>

      <div className="sigil-status-bar">{detected}</div>

      <div className="sigil-canvas-stage">
        <div className="sigil-reticle-overlay" aria-hidden="true">
          <span className="sigil-ring outer" />
          <span className="sigil-ring inner" />
          <span className="sigil-cross h" />
          <span className="sigil-cross v" />
          <span className="sigil-center-hint">TRACE RUNE</span>
        </div>
        <canvas
          ref={canvasRef}
          className="sigil-canvas"
          onPointerDown={handleDown}
          onPointerMove={handleMove}
          onPointerUp={handleUp}
        />
      </div>

      <div className="sigil-legend-grid">
        {SIGILS.map((s) => (
          <button
            key={s.id}
            type="button"
            className="sigil-legend-card"
            onClick={() => {
              hapticApprove();
              onTriggerSigil(s.id);
            }}
            title={s.hint}
          >
            <span className="sigil-glyph">{s.glyph}</span>
            <span className="sigil-name">{s.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
