import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Clock,
  FileText,
  Folder,
  FolderPlus,
  Plus,
  Save,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { triggerHaptic } from '../os/bridge';
import { useOS } from '../os/store';
import { vfs } from '../os/vfs';
import type { VfsNode } from '../os/types';

/* -------------------- NOTES APP (APFS VFS BACKED) -------------------- */
const NOTES_DIR = '/var/mobile/Documents/Notes';

export const NotesApp: React.FC = () => {
  const [notes, setNotes] = useState<VfsNode[]>(() => vfs.listDir(NOTES_DIR));
  const [selectedPath, setSelectedPath] = useState<string | null>(null);
  const [content, setContent] = useState('');
  const [status, setStatus] = useState('');

  const refresh = () => setNotes(vfs.listDir(NOTES_DIR));

  const openNote = (node: VfsNode) => {
    setSelectedPath(node.path);
    setContent(vfs.readFile(node.path) ?? '');
    setStatus('');
  };

  const createNote = () => {
    const filename = `Note-${new Date().toISOString().slice(11, 19).replace(/:/g, '')}.txt`;
    const full = `${NOTES_DIR}/${filename}`;
    vfs.writeFile(full, 'New iOS 26 Note\n\n');
    refresh();
    setSelectedPath(full);
    setContent('New iOS 26 Note\n\n');
  };

  const saveNote = () => {
    if (!selectedPath) return;
    vfs.writeFile(selectedPath, content);
    refresh();
    setStatus('Saved to APFS');
    window.setTimeout(() => setStatus(''), 1800);
  };

  const runWritingTool = () => {
    const lines = content
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    const summary = `\n\n--- Apple Intelligence Key Points ---\n${lines
      .slice(0, 3)
      .map((l) => `• ${l}`)
      .join('\n')}`;
    setContent((c) => c + summary);
    setStatus('Writing Tools Applied');
  };

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', background: '#070b14', paddingBottom: 30 }}>
      {!selectedPath ? (
        <div className="ios-scroll" style={{ flex: 1, padding: '14px 16px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
            <h2 style={{ margin: 0, fontSize: 26, fontWeight: 700 }}>Notes</h2>
            <button
              type="button"
              onClick={createNote}
              className="liquid-glass-pill liquid-press"
              style={{
                padding: '7px 12px',
                borderRadius: 99,
                color: '#fde047',
                fontSize: 12.5,
                fontWeight: 600,
                display: 'flex',
                alignItems: 'center',
                gap: 5,
                cursor: 'pointer',
              }}
            >
              <Plus size={14} />
              <span>New</span>
            </button>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {notes.map((n) => (
              <button
                key={n.path}
                type="button"
                onClick={() => openNote(n)}
                className="liquid-glass liquid-press"
                style={{
                  borderRadius: 20,
                  padding: 14,
                  textAlign: 'left',
                  color: '#fff',
                  cursor: 'pointer',
                }}
              >
                <div style={{ fontSize: 14.5, fontWeight: 700 }}>{n.name}</div>
                <div style={{ fontSize: 11, opacity: 0.65, marginTop: 3 }}>
                  {n.size} bytes · {n.protectionClass}
                </div>
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', padding: 14, gap: 10 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <button
              type="button"
              onClick={() => setSelectedPath(null)}
              style={{ background: 'none', border: 'none', color: '#fde047', display: 'flex', alignItems: 'center', gap: 4, fontSize: 13.5, fontWeight: 600, cursor: 'pointer' }}
            >
              <ArrowLeft size={16} />
              <span>Notes</span>
            </button>
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                type="button"
                onClick={runWritingTool}
                className="liquid-glass-pill"
                style={{ padding: '6px 10px', borderRadius: 99, color: '#f3e8ff', fontSize: 11.5, display: 'flex', alignItems: 'center', gap: 4, cursor: 'pointer' }}
              >
                <Sparkles size={12} />
                <span>AI Tools</span>
              </button>
              <button
                type="button"
                onClick={saveNote}
                className="liquid-glass-pill"
                style={{ padding: '6px 12px', borderRadius: 99, color: '#4ade80', fontSize: 11.5, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 4, cursor: 'pointer' }}
              >
                <Save size={12} />
                <span>Save</span>
              </button>
            </div>
          </div>
          {status && <div style={{ fontSize: 11.5, color: '#4ade80' }}>{status}</div>}
          <textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            style={{
              flex: 1,
              background: 'rgba(255,255,255,0.06)',
              border: '1px solid rgba(255,255,255,0.14)',
              borderRadius: 20,
              padding: 14,
              color: '#f8fafc',
              fontSize: 14,
              lineHeight: 1.5,
              outline: 'none',
              resize: 'none',
            }}
          />
        </div>
      )}
    </div>
  );
};

/* -------------------- CLOCK APP -------------------- */
export const ClockApp: React.FC = () => {
  const { timerSeconds, timerRunning, startTimer, stopTimer } = useOS();
  const [tab, setTab] = useState<'world' | 'stopwatch' | 'timer'>('timer');
  const [swMs, setSwMs] = useState(0);
  const [swRunning, setSwRunning] = useState(false);
  const [now, setNow] = useState(new Date());

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (!swRunning) return;
    const id = window.setInterval(() => setSwMs((v) => v + 50), 50);
    return () => window.clearInterval(id);
  }, [swRunning]);

  const mins = Math.floor(timerSeconds / 60);
  const secs = timerSeconds % 60;

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', background: '#070b14', padding: '16px 18px 34px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <h2 style={{ margin: 0, fontSize: 26, fontWeight: 700 }}>Clock</h2>
        <Clock size={20} color="#fb923c" />
      </div>

      <div className="liquid-glass-pill" style={{ borderRadius: 99, padding: 4, display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', marginBottom: 20 }}>
        {(['world', 'stopwatch', 'timer'] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            style={{
              border: 'none',
              borderRadius: 99,
              padding: '7px 0',
              background: tab === t ? 'rgba(255,255,255,0.22)' : 'transparent',
              color: '#fff',
              fontSize: 12,
              fontWeight: 600,
              textTransform: 'capitalize',
              cursor: 'pointer',
            }}
          >
            {t}
          </button>
        ))}
      </div>

      {tab === 'world' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {[
            { city: 'Cupertino', tz: 'America/Los_Angeles' },
            { city: 'New York', tz: 'America/New_York' },
            { city: 'London', tz: 'Europe/London' },
            { city: 'Tokyo', tz: 'Asia/Tokyo' },
          ].map((c) => (
            <div key={c.city} className="liquid-glass" style={{ borderRadius: 20, padding: '14px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: 16, fontWeight: 600 }}>{c.city}</span>
              <span style={{ fontSize: 22, fontWeight: 300, fontFamily: 'var(--font-mono)' }}>
                {now.toLocaleTimeString([], { timeZone: c.tz, hour: '2-digit', minute: '2-digit', hour12: false })}
              </span>
            </div>
          ))}
        </div>
      )}

      {tab === 'stopwatch' && (
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 24 }}>
          <div style={{ fontSize: 54, fontWeight: 200, fontFamily: 'var(--font-mono)' }}>
            {String(Math.floor(swMs / 60000)).padStart(2, '0')}:
            {String(Math.floor((swMs % 60000) / 1000)).padStart(2, '0')}.
            {String(Math.floor((swMs % 1000) / 10)).padStart(2, '0')}
          </div>
          <div style={{ display: 'flex', gap: 18 }}>
            <button
              type="button"
              onClick={() => {
                setSwRunning(false);
                setSwMs(0);
              }}
              className="liquid-glass"
              style={{ width: 76, height: 76, borderRadius: 99, color: '#fff', fontSize: 13, cursor: 'pointer' }}
            >
              Reset
            </button>
            <button
              type="button"
              onClick={() => setSwRunning((v) => !v)}
              style={{
                width: 76,
                height: 76,
                borderRadius: 99,
                border: 'none',
                background: swRunning ? 'rgba(239,68,68,0.35)' : 'rgba(34,197,94,0.35)',
                color: swRunning ? '#fca5a5' : '#86efac',
                fontSize: 13,
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              {swRunning ? 'Stop' : 'Start'}
            </button>
          </div>
        </div>
      )}

      {tab === 'timer' && (
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 20 }}>
          <div style={{ fontSize: 60, fontWeight: 200, fontFamily: 'var(--font-mono)' }}>
            {String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}
          </div>
          <div style={{ fontSize: 12, opacity: 0.7 }}>Runs live in Dynamic Island & Lock Screen</div>
          <div style={{ display: 'flex', gap: 10 }}>
            {[15, 60, 300].map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => startTimer(s)}
                className="liquid-glass liquid-press"
                style={{ padding: '10px 16px', borderRadius: 99, color: '#fdba74', fontSize: 13, fontWeight: 600, cursor: 'pointer' }}
              >
                {s < 60 ? `${s}s` : `${s / 60}m`}
              </button>
            ))}
          </div>
          {timerRunning && (
            <button
              type="button"
              onClick={stopTimer}
              style={{
                background: '#ef4444',
                border: 'none',
                borderRadius: 99,
                padding: '10px 24px',
                color: '#fff',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              Cancel Timer
            </button>
          )}
        </div>
      )}
    </div>
  );
};

/* -------------------- CALCULATOR APP -------------------- */
export const CalculatorApp: React.FC = () => {
  const [display, setDisplay] = useState('0');
  const [expr, setExpr] = useState('');

  const press = (key: string) => {
    triggerHaptic(8);
    if (key === 'AC') {
      setDisplay('0');
      setExpr('');
      return;
    }
    if (key === '⌫') {
      setDisplay((d) => (d.length > 1 ? d.slice(0, -1) : '0'));
      return;
    }
    if (key === '=') {
      try {
        const sanitized = display.replace(/×/g, '*').replace(/÷/g, '/');
        if (!/^[0-9+\-*/().%\s]+$/.test(sanitized)) return;
        const result = Function(`"use strict"; return (${sanitized});`)();
        if (typeof result === 'number' && Number.isFinite(result)) {
          setExpr(`${display} =`);
          setDisplay(String(Number(result.toFixed(8))));
        }
      } catch {
        setDisplay('Error');
      }
      return;
    }
    setDisplay((d) => (d === '0' || d === 'Error' ? key : (d + key).slice(0, 18)));
  };

  const keys = [
    'AC', '⌫', '%', '÷',
    '7', '8', '9', '×',
    '4', '5', '6', '-',
    '1', '2', '3', '+',
    '(', '0', '.', '=',
  ];

  return (
    <div style={{ flex: 1, background: '#050814', padding: '18px 18px 36px', display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', gap: 14 }}>
      <div style={{ textAlign: 'right', padding: '0 8px' }}>
        <div style={{ fontSize: 15, opacity: 0.55, minHeight: 22 }}>{expr}</div>
        <div style={{ fontSize: 54, fontWeight: 300, letterSpacing: '-1px', overflow: 'hidden', textOverflow: 'ellipsis' }}>
          {display}
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12 }}>
        {keys.map((k) => {
          const isOp = ['÷', '×', '-', '+', '='].includes(k);
          const isTop = ['AC', '⌫', '%'].includes(k);
          return (
            <button
              key={k}
              type="button"
              onClick={() => press(k)}
              className="liquid-glass liquid-press"
              style={{
                height: 68,
                borderRadius: 99,
                fontSize: 24,
                fontWeight: 500,
                color: '#fff',
                background: isOp
                  ? 'linear-gradient(145deg, #fb923c, #ea580c)'
                  : isTop
                    ? 'rgba(255,255,255,0.24)'
                    : undefined,
                cursor: 'pointer',
              }}
            >
              {k}
            </button>
          );
        })}
      </div>
    </div>
  );
};

/* -------------------- FILES APP (APFS BROWSER) -------------------- */
export const FilesApp: React.FC = () => {
  const [cwd, setCwd] = useState('/var/mobile/Documents');
  const [entries, setEntries] = useState<VfsNode[]>(() => vfs.listDir('/var/mobile/Documents'));
  const [selectedFile, setSelectedFile] = useState<VfsNode | null>(null);

  const navigate = (path: string) => {
    setCwd(path);
    setEntries(vfs.listDir(path));
    setSelectedFile(null);
  };

  const goUp = () => {
    if (cwd === '/') return;
    const parent = cwd.slice(0, cwd.lastIndexOf('/')) || '/';
    navigate(parent);
  };

  const createFolder = () => {
    const name = `Folder-${Math.floor(Math.random() * 900 + 100)}`;
    vfs.mkdir(`${cwd === '/' ? '' : cwd}/${name}`);
    setEntries(vfs.listDir(cwd));
  };

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', background: '#070b14', padding: '14px 16px 34px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
        <h2 style={{ margin: 0, fontSize: 24, fontWeight: 700 }}>Files (APFS)</h2>
        <button
          type="button"
          onClick={createFolder}
          className="liquid-glass-pill"
          style={{ padding: '6px 10px', borderRadius: 99, color: '#38bdf8', fontSize: 11.5, display: 'flex', alignItems: 'center', gap: 4, cursor: 'pointer' }}
        >
          <FolderPlus size={13} />
          <span>New Folder</span>
        </button>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
        {cwd !== '/' && (
          <button
            type="button"
            onClick={goUp}
            style={{ background: 'rgba(255,255,255,0.12)', border: 'none', borderRadius: 8, padding: '4px 8px', color: '#38bdf8', fontSize: 12, cursor: 'pointer' }}
          >
            ← Up
          </button>
        )}
        <span style={{ fontSize: 11.5, fontFamily: 'var(--font-mono)', opacity: 0.78, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {cwd}
        </span>
      </div>

      {selectedFile ? (
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <button
              type="button"
              onClick={() => setSelectedFile(null)}
              style={{ background: 'none', border: 'none', color: '#38bdf8', fontSize: 13, cursor: 'pointer' }}
            >
              ← Back to directory
            </button>
            <button
              type="button"
              onClick={() => {
                vfs.remove(selectedFile.path);
                setSelectedFile(null);
                setEntries(vfs.listDir(cwd));
              }}
              style={{ background: 'rgba(239,68,68,0.2)', border: 'none', borderRadius: 8, padding: '5px 8px', color: '#fca5a5', cursor: 'pointer' }}
            >
              <Trash2 size={14} />
            </button>
          </div>
          <div className="liquid-glass" style={{ borderRadius: 16, padding: 10, fontSize: 11, fontFamily: 'var(--font-mono)' }}>
            <div>Path: {selectedFile.path}</div>
            <div>Protection: {selectedFile.protectionClass}</div>
            <div>Mode: {selectedFile.permissions} · Owner: {selectedFile.owner}</div>
          </div>
          <pre
            className="ios-scroll"
            style={{
              flex: 1,
              margin: 0,
              padding: 12,
              borderRadius: 16,
              background: 'rgba(255,255,255,0.06)',
              fontSize: 12,
              fontFamily: 'var(--font-mono)',
              whiteSpace: 'pre-wrap',
            }}
          >
            {vfs.readFile(selectedFile.path)}
          </pre>
        </div>
      ) : (
        <div className="ios-scroll" style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 8 }}>
          {entries.map((entry) => (
            <button
              key={entry.path}
              type="button"
              onClick={() => (entry.type === 'dir' ? navigate(entry.path) : setSelectedFile(entry))}
              className="liquid-glass liquid-press"
              style={{
                borderRadius: 16,
                padding: '11px 13px',
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                color: '#fff',
                textAlign: 'left',
                cursor: 'pointer',
              }}
            >
              {entry.type === 'dir' ? <Folder size={18} color="#38bdf8" /> : <FileText size={18} color="#e2e8f0" />}
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 13.5, fontWeight: 600 }}>{entry.name}</div>
                <div style={{ fontSize: 10.5, opacity: 0.65 }}>{entry.protectionClass}</div>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
