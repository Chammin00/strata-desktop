import { useEffect, useRef, useState } from 'react';
import {
  Bot,
  Brain,
  ClipboardCopy,
  CloudUpload,
  Eye,
  FolderGit2,
  Gamepad2,
  Image as ImageIcon,
  Mic,
  Play,
  RefreshCw,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Star,
  StickyNote,
  Timer,
  Upload,
  Volume2,
  Wand2,
  X,
  Youtube,
} from 'lucide-react';
import type { NotificationSnapshot, SystemTelemetry } from '../types';
import { hapticTick } from '../utils/haptics';

export interface ChamBotIncoming {
  text: string;
  mode?: 'transform' | 'shield' | 'chat';
  nonce: number;
}

export interface ChamBotIncomingImage {
  dataUrl: string;
  fileName: string;
  nonce: number;
}

interface DeskCompanionProps {
  isAndroid: boolean;
  pcUrl: string;
  telemetry: SystemTelemetry | null;
  notifications: NotificationSnapshot;
  weatherSummary: string;
  timeString: string;
  hasParkingPin: boolean;
  clipboardHistory: string[];
  incomingPayload: ChamBotIncoming | null;
  incomingImage: ChamBotIncomingImage | null;
  onExecuteCommand: (rawCmd: string) => string | null;
  onCopyText: (text: string) => void;
  onSaveToNotes: (text: string) => void;
  onOpenAntigravity: () => void;
  onOpenParking: () => void;
  onOpenNotifications: () => void;
  onToast: (msg: string) => void;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'bot' | 'action';
  text: string;
  time: string;
}

interface BotAuditResult {
  score: number;
  verdict: 'Likely Human' | 'Suspicious' | 'High Bot Risk';
  flags: string[];
  aiNote?: string;
}

interface ProjectEntry {
  name: string;
  fullPath: string;
  modifiedAt: string;
  hasReadme: boolean;
  totalFiles: number;
  scripts: Array<{ name: string; ext: string }>;
}

function runScamLinkCheck(rawText: string): BotAuditResult {
  let score = 6;
  const flags: string[] = [];
  const lower = rawText.trim().toLowerCase();

  if (/bit\.ly|tinyurl\.com|t\.co|rb\.gy|shorturl|cutt\.ly/i.test(lower)) {
    score += 24;
    flags.push('Shortened / obfuscated URL hides true destination');
  }
  if (/https?:\/\/\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}/i.test(lower)) {
    score += 34;
    flags.push('Raw IP address link instead of a legitimate domain');
  }
  if (/usps-?|fedex-?|dhl-?|irs-?|paypa1|amaz0n|app1e|bank-verify|secure-login/i.test(lower)) {
    score += 36;
    flags.push('Lookalike / typosquatted phishing domain pattern');
  }
  if (/urgent|suspended|verify now|within 24 hours|unpaid toll|package held|claim prize|wire transfer/i.test(lower)) {
    score += 26;
    flags.push('Urgency / fear-based social-engineering phrasing');
  }
  if (/\.xyz|\.top|\.click|\.gq|\.tk|\.cn\/|\.ru\//i.test(lower)) {
    score += 20;
    flags.push('High-abuse top-level domain (.xyz / .top / .click)');
  }
  if (/http:\/\//i.test(lower)) {
    score += 12;
    flags.push('Unencrypted HTTP link (no HTTPS)');
  }

  const clamped = Math.min(99, Math.max(4, score));
  const verdict: BotAuditResult['verdict'] =
    clamped >= 60 ? 'High Bot Risk' : clamped >= 30 ? 'Suspicious' : 'Likely Human';
  if (flags.length === 0) {
    flags.push('No obvious phishing domain, URL shortener, or urgency-scam signals found.');
  }
  return { score: clamped, verdict, flags };
}

function runHeuristicBotCheck(handle: string, bio: string, followers: string, following: string): BotAuditResult {
  let score = 8;
  const flags: string[] = [];
  const h = handle.trim().replace(/^@/, '');
  const b = bio.trim().toLowerCase();

  if (/\d{4,}$/.test(h)) {
    score += 24;
    flags.push(`Random-looking trailing digits in handle (@${h})`);
  }
  if ((h.match(/_/g) ?? []).length >= 3) {
    score += 12;
    flags.push('Excessive underscores in username');
  }

  const fers = parseInt(followers.replace(/[^0-9]/g, ''), 10);
  const fing = parseInt(following.replace(/[^0-9]/g, ''), 10);
  if (!Number.isNaN(fers) && !Number.isNaN(fing) && fing > 0) {
    if (fing > 400 && fers < 60) {
      score += 32;
      flags.push(`Extreme follow-churn ratio (${fers} followers vs ${fing} following)`);
    } else if (fing > fers * 5 && fing > 150) {
      score += 18;
      flags.push('Follows far more accounts than follow back');
    }
  }

  const scamPatterns: Array<[RegExp, string, number]> = [
    [/dm me|check my link|link in bio|click below|telegram|whatsapp me/i, 'DM / external-funnel bait language in bio', 20],
    [/crypto|forex|guaranteed profit|cashapp flip|sugar daddy|investment/i, 'High-risk financial / crypto scam keywords', 30],
    [/18\+|onlyfans|fansly|spicy link|free pics/i, 'Automated adult-funnel bio pattern', 24],
    [/follow back|f4f|l4l|promo|collab dm/i, 'Engagement-farm / mass-follow bio keywords', 14],
  ];
  for (const [rx, msg, pts] of scamPatterns) {
    if (rx.test(b)) {
      score += pts;
      flags.push(msg);
    }
  }

  const clamped = Math.min(99, Math.max(5, score));
  const verdict: BotAuditResult['verdict'] =
    clamped >= 65 ? 'High Bot Risk' : clamped >= 35 ? 'Suspicious' : 'Likely Human';
  if (flags.length === 0) {
    flags.push('No obvious bot handle, ratio, or scam-bio patterns detected.');
  }
  return { score: clamped, verdict, flags };
}

export function DeskCompanion({
  isAndroid,
  pcUrl,
  telemetry,
  notifications,
  weatherSummary,
  timeString,
  hasParkingPin,
  clipboardHistory,
  incomingPayload,
  incomingImage,
  onExecuteCommand,
  onCopyText,
  onSaveToNotes,
  onOpenAntigravity,
  onOpenParking,
  onOpenNotifications,
  onToast,
}: DeskCompanionProps) {
  const [expanded, setExpanded] = useState(false);
  const [tab, setTab] = useState<'chat' | 'tools' | 'shield' | 'projects'>('chat');
  const [speaking, setSpeaking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [eyeOffset, setEyeOffset] = useState({ x: 0, y: 0 });

  // Unified Chat + Command Thread
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'bot',
      text: 'Hey Chase — ask me anything, run a desk command ("game mode", "open videos"), or share a screenshot to beam it straight to ChamDrops.',
      time: timeString,
    },
  ]);
  const [inputText, setInputText] = useState('');
  const [stagedShot, setStagedShot] = useState<{ dataUrl: string; fileName: string } | null>(null);
  const [shotReply, setShotReply] = useState('');
  const threadEndRef = useRef<HTMLDivElement | null>(null);

  // Tools (Text AI Fix + Shared Memory)
  const [transformInput, setTransformInput] = useState('');
  const [transformOutput, setTransformOutput] = useState('');
  const [memory, setMemory] = useState<string>(() => {
    try {
      return (
        window.localStorage.getItem('cham.botMemory.v1') ??
        'User: Chase Hamilton (@chaseham00 on YouTube, Chammin00 on GitHub). Uses Windows 11 PC + Z Fold 6 + Z Fold 3.'
      );
    } catch {
      return '';
    }
  });

  // Shield (Scam Link Guard + Social Bot Profile Detector)
  const [scamInput, setScamInput] = useState('');
  const [scamAudit, setScamAudit] = useState<BotAuditResult | null>(null);
  const [socHandle, setSocHandle] = useState('');
  const [socBio, setSocBio] = useState('');
  const [socFollowers, setSocFollowers] = useState('');
  const [socFollowing, setSocFollowing] = useState('');
  const [socScreenshot, setSocScreenshot] = useState<string | null>(null);
  const [botAudit, setBotAudit] = useState<BotAuditResult | null>(null);

  // Projects Bridge (/Projects)
  const [projectsList, setProjectsList] = useState<ProjectEntry[]>([]);
  const [projQuery, setProjQuery] = useState('');
  const [projBusy, setProjBusy] = useState(false);
  const [selectedProj, setSelectedProj] = useState<ProjectEntry | null>(null);
  const [projInspect, setProjInspect] = useState<{ fileName: string; preview: string; files: string[] } | null>(null);
  const [pendingScriptRun, setPendingScriptRun] = useState<{ projectName: string; scriptName: string } | null>(null);
  const [projOutput, setProjOutput] = useState('');

  const base = isAndroid ? pcUrl.replace(/\/+$/, '') : 'http://127.0.0.1:8787';

  // ALL HOOKS ALWAYS RUN UNCONDITIONALLY (fixes exit crash!)
  useEffect(() => {
    try {
      window.localStorage.setItem('cham.botMemory.v1', memory);
    } catch {
      // ignore
    }
  }, [memory]);

  useEffect(() => {
    if (!incomingPayload?.text) return;
    setExpanded(true);
    const txt = incomingPayload.text.trim();
    const looksLikeLinkOrScam = /https?:\/\/|bit\.ly|verify|usps|urgent/i.test(txt);
    if (incomingPayload.mode === 'shield' || (!incomingPayload.mode && looksLikeLinkOrScam)) {
      setTab('shield');
      setScamInput(txt);
      setScamAudit(runScamLinkCheck(txt));
    } else if (incomingPayload.mode === 'chat') {
      setTab('chat');
      setInputText(txt);
    } else {
      setTab('tools');
      setTransformInput(txt);
      setTransformOutput('');
    }
  }, [incomingPayload]);

  useEffect(() => {
    if (!incomingImage?.dataUrl) return;
    setExpanded(true);
    setTab('chat');
    setStagedShot({ dataUrl: incomingImage.dataUrl, fileName: incomingImage.fileName });
    setShotReply('');
  }, [incomingImage]);

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const dx = Math.max(-1, Math.min(1, (e.clientX / window.innerWidth - 0.85) * 2.2));
      const dy = Math.max(-1, Math.min(1, (e.clientY / window.innerHeight - 0.85) * 2.2));
      setEyeOffset({ x: Math.round(dx * 3), y: Math.round(dy * 2.5) });
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => window.removeEventListener('pointermove', onMove);
  }, []);

  useEffect(() => {
    if (expanded) {
      threadEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, expanded]);

  useEffect(() => {
    if (tab === 'projects' && projectsList.length === 0) {
      void fetchProjects();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);

  useEffect(() => {
    if (!expanded) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setExpanded(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [expanded]);

  const unread = notifications.items.filter((n) => !n.ongoing).length;
  const bat = telemetry?.batteryPercent ?? 100;
  const hr = new Date().getHours();
  const isSunny = /sun|clear/i.test(weatherSummary) && hr >= 7 && hr < 18;
  const isNight = hr >= 22 || hr < 6;
  const mood = bat < 20 ? 'low-bat' : unread > 0 ? 'alert' : isNight ? 'night' : isSunny ? 'sunny' : 'chill';

  const proactiveNudge =
    bat < 20
      ? { text: `Battery ${bat}% — plug in soon`, onClick: () => setExpanded(true) }
      : unread > 0
        ? { text: `${unread} unread alert${unread > 1 ? 's' : ''}`, onClick: onOpenNotifications }
        : hasParkingPin
          ? { text: 'Parking spot pinned', onClick: onOpenParking }
          : null;

  const pushMsg = (role: ChatMessage['role'], text: string) => {
    setMessages((prev) => [
      ...prev.slice(-24),
      { id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, role, text, time: timeString },
    ]);
  };

  const speakText = (text: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text.slice(0, 260));
      u.rate = 1.05;
      u.onstart = () => setSpeaking(true);
      u.onend = () => setSpeaking(false);
      u.onerror = () => setSpeaking(false);
      window.speechSynthesis.speak(u);
    } catch {
      setSpeaking(false);
    }
  };

  const speakBriefing = () => {
    const greeting = hr < 12 ? 'Good morning Chase.' : hr < 18 ? 'Good afternoon Chase.' : 'Good evening Chase.';
    speakText(
      `${greeting} It is ${timeString}. ${weatherSummary ? `Weather is ${weatherSummary}.` : ''} You have ${unread} unread alerts and ${bat} percent battery. Antigravity is ready.`
    );
  };

  const handleSendUnified = async (raw?: string) => {
    const q = (raw ?? inputText).trim();
    if (!q || busy) return;
    setInputText('');
    pushMsg('user', q);

    // 1. Try instant local Cham GUI command routing first
    const cmdFeedback = onExecuteCommand(q);
    if (cmdFeedback) {
      pushMsg('action', cmdFeedback);
      onToast(cmdFeedback);
      return;
    }

    // 2. Otherwise query local Ollama AI with synced memory
    setBusy(true);
    try {
      const res = await fetch(`${base}/api/ollama`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: 'llama3.2',
          prompt: `You are Cham Bot, Chase's sleek, loyal desk AI assistant.\nMemory: ${memory}\nAnswer concisely in 2-3 crisp sentences:\nUser: ${q}`,
        }),
      });
      const data = (await res.json()) as { response?: string };
      const reply = data.response?.trim() || 'Ollama returned no text.';
      pushMsg('bot', reply);
    } catch {
      pushMsg('bot', 'Local PC Ollama is offline right now — tap ★ Antigravity or use Cham GUI commands ("game mode", "open videos", "5 min timer").');
    } finally {
      setBusy(false);
    }
  };

  const beamShotToChamDrops = async () => {
    if (!stagedShot) return;
    setBusy(true);
    try {
      const blob = await (await fetch(stagedShot.dataUrl)).blob();
      const res = await fetch(`${base}/api/upload`, {
        method: 'POST',
        headers: { 'X-Filename': stagedShot.fileName },
        body: blob,
      });
      const data = (await res.json()) as { ok?: boolean; fileName?: string };
      if (res.ok && data.ok) {
        const msg = `Beamed "${data.fileName ?? stagedShot.fileName}" to ChamDrops/ — Antigravity can view it now.`;
        setShotReply(msg);
        pushMsg('action', msg);
        onToast('Screenshot beamed to ChamDrops!');
      } else {
        setShotReply('Upload failed — check PC Bridge.');
      }
    } catch {
      setShotReply('PC Bridge offline — save to Google Drive ChamDrops/ or start Cham GUI on PC.');
    } finally {
      setBusy(false);
    }
  };

  const inspectShotWithVision = async () => {
    if (!stagedShot) return;
    setBusy(true);
    setShotReply('Inspecting screenshot...');
    try {
      const imgB64 = stagedShot.dataUrl.includes(',') ? stagedShot.dataUrl.split(',')[1] : stagedShot.dataUrl;
      const res = await fetch(`${base}/api/ollama-vision`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: 'llama3.2-vision',
          imageBase64: imgB64,
          prompt: 'Describe this screenshot concisely in 2-3 helpful sentences and flag any UI clutter, errors, or issues.',
        }),
      });
      const data = (await res.json()) as { response?: string };
      const answer = data.response?.trim() || 'Vision model returned no response.';
      setShotReply(answer);
      pushMsg('bot', answer);
    } catch {
      setShotReply('Ollama Vision offline — tap Beam → ChamDrops so Antigravity can view it directly.');
    } finally {
      setBusy(false);
    }
  };

  const runTextTransform = async (mode: 'summarize' | 'grammar' | 'code' | 'youtube') => {
    const src = transformInput.trim() || clipboardHistory[0] || '';
    if (!src) {
      onToast('Paste or highlight text to transform');
      return;
    }
    setTransformInput(src);
    setBusy(true);
    const instruction =
      mode === 'summarize'
        ? 'Summarize this concisely in 2-3 bullet points:'
        : mode === 'grammar'
          ? 'Fix spelling, grammar, and clarity while keeping the same tone. Return only the improved text:'
          : mode === 'code'
            ? 'Explain what this code or command does in plain English in 2-3 crisp sentences:'
            : 'Turn this into a punchy YouTube Shorts hook + title (<60 chars) for @chaseham00:';
    try {
      const res = await fetch(`${base}/api/ollama`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: 'llama3.2', prompt: `${instruction}\n\n${src}` }),
      });
      const data = (await res.json()) as { response?: string };
      setTransformOutput(data.response?.trim() || 'No response from Ollama.');
    } catch {
      const clean = src.replace(/\s+/g, ' ').trim();
      setTransformOutput(
        mode === 'summarize'
          ? `• ${clean.slice(0, 140)}${clean.length > 140 ? '...' : ''}`
          : mode === 'youtube'
            ? `TITLE: ${clean.slice(0, 52)}\nHOOK: Watch this before you scroll!`
            : clean.charAt(0).toUpperCase() + clean.slice(1)
      );
    } finally {
      setBusy(false);
    }
  };

  const runSocialBotAudit = async () => {
    if (!socHandle.trim() && !socBio.trim() && !socScreenshot) {
      onToast('Enter a @handle, bio, or attach a profile screenshot');
      return;
    }
    const baseResult = runHeuristicBotCheck(socHandle, socBio, socFollowers, socFollowing);
    setBotAudit(baseResult);
    setBusy(true);
    try {
      if (socScreenshot) {
        const imgB64 = socScreenshot.includes(',') ? socScreenshot.split(',')[1] : socScreenshot;
        const res = await fetch(`${base}/api/ollama-vision`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            model: 'llama3.2-vision',
            imageBase64: imgB64,
            prompt:
              'Analyze this social media profile screenshot for signs of being a bot, fake, or scam account. Give a 2-sentence verdict.',
          }),
        });
        const data = (await res.json()) as { response?: string };
        if (res.ok && data.response) setBotAudit({ ...baseResult, aiNote: data.response.trim() });
      } else {
        const res = await fetch(`${base}/api/ollama`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            model: 'llama3.2',
            prompt: `Evaluate if this social media profile looks like a bot or scammer in 2 concise sentences.\nHandle: ${socHandle}\nFollowers: ${socFollowers} | Following: ${socFollowing}\nBio: ${socBio}`,
          }),
        });
        const data = (await res.json()) as { response?: string };
        if (res.ok && data.response) setBotAudit({ ...baseResult, aiNote: data.response.trim() });
      }
    } catch {
      // Heuristic audit already displayed
    } finally {
      setBusy(false);
    }
  };

  const fetchProjects = async () => {
    setProjBusy(true);
    try {
      const res = await fetch(`${base}/api/projects/list`);
      const data = (await res.json()) as { projects?: ProjectEntry[]; count?: number };
      if (!res.ok) throw new Error('Bridge error');
      setProjectsList(data.projects ?? []);
      setProjOutput(`Indexed ${data.count ?? 0} projects in /Projects.`);
    } catch {
      setProjOutput('PC Bridge offline — start Cham GUI on Windows to access /Projects.');
    } finally {
      setProjBusy(false);
    }
  };

  const inspectProject = async (proj: ProjectEntry, fileName = '') => {
    setSelectedProj(proj);
    setPendingScriptRun(null);
    setProjBusy(true);
    try {
      const res = await fetch(`${base}/api/projects/inspect`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ projectName: proj.name, fileName }),
      });
      const data = (await res.json()) as { fileName?: string; preview?: string; files?: string[]; error?: string };
      if (!res.ok) {
        setProjOutput(data.error || 'Could not inspect project.');
        return;
      }
      setProjInspect({
        fileName: data.fileName || '',
        preview: data.preview || '',
        files: data.files || [],
      });
      setProjOutput(`Loaded ${proj.name} (${data.files?.length ?? 0} items).`);
    } catch {
      setProjOutput('PC Bridge offline — could not inspect project.');
    } finally {
      setProjBusy(false);
    }
  };

  const askAiAboutProject = async () => {
    if (!selectedProj) return;
    setProjBusy(true);
    try {
      const context = projInspect?.preview
        ? projInspect.preview.slice(0, 1800)
        : `Files: ${(projInspect?.files ?? []).join(', ')}`;
      const res = await fetch(`${base}/api/ollama`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: 'llama3.2',
          prompt: `Briefly summarize what the project "${selectedProj.name}" does and which script to run, in 3 concise bullet points.\n\n${context}`,
        }),
      });
      const data = (await res.json()) as { response?: string; error?: string };
      setProjOutput(res.ok && data.response ? data.response.trim() : data.error || 'Ollama offline.');
    } catch {
      setProjOutput('Ollama offline — check local PC bridge.');
    } finally {
      setProjBusy(false);
    }
  };

  const executeApprovedProjectAction = async (
    projectName: string,
    action: 'run' | 'open-folder' | 'open-html',
    scriptName = ''
  ) => {
    setProjBusy(true);
    try {
      const res = await fetch(`${base}/api/projects/run`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ approved: true, projectName, scriptName, action }),
      });
      const data = (await res.json()) as { ok?: boolean; output?: string; error?: string };
      setProjOutput(data.output || data.error || 'Done.');
      setPendingScriptRun(null);
      onToast(action === 'open-folder' ? `Opened ${projectName}` : `Approved & ran ${scriptName || projectName}`);
    } catch {
      setProjOutput('PC Bridge offline — could not run project action.');
    } finally {
      setProjBusy(false);
    }
  };

  const listenVoice = () => {
    const SpeechRec =
      (window as unknown as {
        SpeechRecognition?: new () => { lang: string; onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void; start: () => void };
        webkitSpeechRecognition?: new () => { lang: string; onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void; start: () => void };
      }).SpeechRecognition ||
      (window as unknown as {
        webkitSpeechRecognition?: new () => { lang: string; onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void; start: () => void };
      }).webkitSpeechRecognition;

    if (SpeechRec) {
      try {
        const rec = new SpeechRec();
        rec.lang = 'en-US';
        rec.onresult = (e) => {
          const spoken = e.results[0]?.[0]?.transcript?.trim();
          if (spoken) void handleSendUnified(spoken);
        };
        rec.start();
        onToast('Cham Bot listening...');
        return;
      } catch {
        // ignore
      }
    }
    onToast('Type a message or command for Cham Bot');
  };

  return (
    <div className={`desk-companion ${mood} ${speaking ? 'speaking' : ''}`}>
      {/* Quiet Nudge Pill when collapsed */}
      {!expanded && proactiveNudge && (
        <button type="button" className="companion-nudge-pill" onClick={proactiveNudge.onClick}>
          <Sparkles size={10} strokeWidth={2.2} />
          <span>{proactiveNudge.text}</span>
        </button>
      )}

      {/* Redesigned Obsidian & Machined Titanium Cham Bot Sheet */}
      {expanded && (
        <div
          className="chambot-sheet"
          role="dialog"
          aria-label="Cham Bot AI Assistant"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Minimal Header */}
          <div className="chambot-sheet-head">
            <div className="chambot-identity">
              <span className="chambot-mini-orb" aria-hidden="true">
                <span className="chambot-mini-eye" />
                <span className="chambot-mini-eye" />
              </span>
              <div className="chambot-title-stack">
                <span className="chambot-title">Cham Bot</span>
                <span className="chambot-sub">AI Sidekick · {timeString}</span>
              </div>
            </div>
            <div className="chambot-head-btns">
              <button type="button" className="chambot-icon-btn" onClick={speakBriefing} title="Speak Live Briefing">
                <Volume2 size={13} strokeWidth={2} />
              </button>
              <button type="button" className="chambot-icon-btn accent" onClick={onOpenAntigravity} title="Launch ★ Antigravity">
                <Star size={13} strokeWidth={2.2} fill="currentColor" />
              </button>
              <button
                type="button"
                className="chambot-icon-btn"
                onClick={() => setExpanded(false)}
                aria-label="Close Cham Bot"
                title="Close Cham Bot"
              >
                <X size={14} strokeWidth={2.2} />
              </button>
            </div>
          </div>

          {/* Clean 4-Segment Icon Switcher */}
          <div className="chambot-seg-track" role="tablist">
            <button type="button" className={`chambot-seg-btn ${tab === 'chat' ? 'active' : ''}`} onClick={() => setTab('chat')} title="Chat">
              <Bot size={15} strokeWidth={2.1} />
              <span>Chat</span>
            </button>
            <button type="button" className={`chambot-seg-btn ${tab === 'tools' ? 'active' : ''}`} onClick={() => setTab('tools')} title="AI Text Tools & Memory">
              <Wand2 size={15} strokeWidth={2.1} />
              <span>Tools</span>
            </button>
            <button type="button" className={`chambot-seg-btn ${tab === 'shield' ? 'active' : ''}`} onClick={() => setTab('shield')} title="Scam & Bot Shield">
              <ShieldAlert size={15} strokeWidth={2.1} />
              <span>Shield</span>
            </button>
            <button type="button" className={`chambot-seg-btn ${tab === 'projects' ? 'active' : ''}`} onClick={() => setTab('projects')} title="/Projects Bridge">
              <FolderGit2 size={15} strokeWidth={2.1} />
              <span>Proj</span>
            </button>
          </div>

          {/* TAB 1: CONVERSATIONAL CHAT + COMMAND ROUTER + SCREENSHOT BEAM */}
          {tab === 'chat' && (
            <div className="chambot-chat-body">
              {stagedShot && (
                <div className="chambot-shot-banner">
                  <img src={stagedShot.dataUrl} alt={stagedShot.fileName} className="chambot-shot-thumb" />
                  <div className="chambot-shot-meta">
                    <span className="chambot-shot-name">{stagedShot.fileName}</span>
                    <div className="chambot-shot-btns">
                      <button type="button" className="metal-btn primary" onClick={() => void beamShotToChamDrops()} disabled={busy}>
                        <CloudUpload size={11} strokeWidth={2.2} />
                        <span>Beam</span>
                      </button>
                      <button type="button" className="metal-btn" onClick={() => void inspectShotWithVision()} disabled={busy}>
                        <Eye size={11} strokeWidth={2.2} />
                        <span>Inspect</span>
                      </button>
                      <button type="button" className="chambot-icon-btn" onClick={() => setStagedShot(null)} title="Clear screenshot">
                        <X size={11} strokeWidth={2.2} />
                      </button>
                    </div>
                    {shotReply && <p className="chambot-shot-note">{shotReply}</p>}
                  </div>
                </div>
              )}

              <div className="chambot-thread">
                {messages.map((m) => (
                  <div key={m.id} className={`chambot-msg ${m.role}`}>
                    <div className="chambot-msg-bubble">
                      <p>{m.text}</p>
                      {m.role === 'bot' && m.id !== 'welcome' && (
                        <div className="chambot-msg-actions">
                          <button type="button" onClick={() => onCopyText(m.text)} title="Copy">
                            <ClipboardCopy size={10} /> Copy
                          </button>
                          <button type="button" onClick={() => onSaveToNotes(m.text)} title="Save to Desk Pad">
                            <StickyNote size={10} /> Note
                          </button>
                          <button type="button" onClick={() => speakText(m.text)} title="Speak">
                            <Volume2 size={10} /> Speak
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
                {busy && (
                  <div className="chambot-msg bot">
                    <div className="chambot-msg-bubble typing">Thinking...</div>
                  </div>
                )}
                <div ref={threadEndRef} />
              </div>

              {/* Quick Icon Action Chips */}
              <div className="chambot-quick-chips">
                <button type="button" className="chambot-chip" onClick={() => void handleSendUnified('game mode')}>
                  <Gamepad2 size={11} /> Game
                </button>
                <button type="button" className="chambot-chip" onClick={() => void handleSendUnified('5 min timer')}>
                  <Timer size={11} /> 5m
                </button>
                <button type="button" className="chambot-chip" onClick={() => void handleSendUnified('open youtube')}>
                  <Youtube size={11} /> YT
                </button>
                <button type="button" className="chambot-chip" onClick={() => void handleSendUnified('open xbox')}>
                  <Sparkles size={11} /> Xbox
                </button>
              </div>

              {/* Sleek Unified Bottom Composer */}
              <form
                className="chambot-composer"
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleSendUnified();
                }}
              >
                <label className="chambot-icon-btn" title="Attach screenshot to beam to ChamDrops or AI Inspect">
                  <ImageIcon size={14} strokeWidth={2} />
                  <input
                    type="file"
                    accept="image/*"
                    hidden
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      const r = new FileReader();
                      r.onload = () => {
                        if (typeof r.result === 'string') {
                          setStagedShot({ dataUrl: r.result, fileName: f.name || `shot-${Date.now()}.jpg` });
                          setShotReply('');
                        }
                      };
                      r.readAsDataURL(f);
                      e.target.value = '';
                    }}
                  />
                </label>
                <button type="button" className="chambot-icon-btn" onClick={listenVoice} title="Voice input">
                  <Mic size={14} strokeWidth={2} />
                </button>
                <input
                  type="text"
                  className="chambot-input"
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  placeholder="Ask Cham Bot or run a command..."
                />
                <button type="submit" className="chambot-send-btn" disabled={busy || !inputText.trim()} aria-label="Send">
                  <Send size={13} strokeWidth={2.2} />
                </button>
              </form>
            </div>
          )}

          {/* TAB 2: TEXT AI TOOLS & SYNCED MEMORY */}
          {tab === 'tools' && (
            <div className="companion-pane">
              {clipboardHistory.length > 0 && (
                <button type="button" className="desk-3d-chip" onClick={() => setTransformInput(clipboardHistory[0])}>
                  Paste Latest Clipboard
                </button>
              )}
              <textarea
                className="vault-notes-area"
                rows={3}
                value={transformInput}
                onChange={(e) => setTransformInput(e.target.value)}
                placeholder="Paste text to summarize, fix grammar, explain code, or draft a @chaseham00 hook..."
              />
              <div className="ai-power-prompts">
                <button type="button" className="desk-3d-chip accent" onClick={() => void runTextTransform('summarize')} disabled={busy}>
                  Summarize
                </button>
                <button type="button" className="desk-3d-chip" onClick={() => void runTextTransform('grammar')} disabled={busy}>
                  Fix Grammar
                </button>
                <button type="button" className="desk-3d-chip" onClick={() => void runTextTransform('code')} disabled={busy}>
                  Explain Code
                </button>
                <button type="button" className="desk-3d-chip" onClick={() => void runTextTransform('youtube')} disabled={busy}>
                  YT Hook
                </button>
              </div>
              {transformOutput && (
                <div className="chambot-tool-out">
                  <p>{transformOutput}</p>
                  <div className="auto-btn-row">
                    <button type="button" className="metal-btn" onClick={() => onCopyText(transformOutput)}>
                      <ClipboardCopy size={11} /> Copy
                    </button>
                    <button type="button" className="metal-btn" onClick={() => onSaveToNotes(transformOutput)}>
                      <StickyNote size={11} /> Save Note
                    </button>
                  </div>
                </div>
              )}

              <div className="chambot-mem-section">
                <span className="approval-field-label">
                  <Brain size={10} /> PERSISTENT MEMORY
                </span>
                <textarea
                  className="vault-notes-area"
                  rows={2}
                  value={memory}
                  onChange={(e) => setMemory(e.target.value)}
                  placeholder="What Cham Bot remembers about you..."
                />
              </div>
            </div>
          )}

          {/* TAB 3: SCAM & SOCIAL BOT SHIELD */}
          {tab === 'shield' && (
            <div className="companion-pane">
              <div className="auto-url-row">
                <input
                  type="text"
                  className="auto-url-input"
                  value={scamInput}
                  onChange={(e) => setScamInput(e.target.value)}
                  placeholder="Paste sketchy SMS or URL to check..."
                />
                <button
                  type="button"
                  className="metal-btn primary"
                  onClick={() => {
                    if (!scamInput.trim()) return;
                    setScamAudit(runScamLinkCheck(scamInput));
                  }}
                >
                  Scan
                </button>
              </div>
              {scamAudit && (
                <div className={`bot-audit-box ${scamAudit.score >= 60 ? 'high' : scamAudit.score >= 30 ? 'med' : 'low'}`}>
                  <div className="auto-card-top">
                    <strong>{scamAudit.score >= 60 ? 'High Scam Risk' : scamAudit.score >= 30 ? 'Suspicious Link' : 'Looks Safe'}</strong>
                    <span className="tabular">{scamAudit.score}% Risk</span>
                  </div>
                  <ul className="bot-flags-list">
                    {scamAudit.flags.map((fl) => (
                      <li key={fl}>{fl}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="botcheck-grid">
                <input
                  type="text"
                  className="auto-url-input"
                  value={socHandle}
                  onChange={(e) => setSocHandle(e.target.value)}
                  placeholder="@handle (e.g. user849201)"
                />
                <div className="qr-wifi-inputs">
                  <input
                    type="text"
                    className="auto-url-input"
                    value={socFollowers}
                    onChange={(e) => setSocFollowers(e.target.value)}
                    placeholder="Followers"
                  />
                  <input
                    type="text"
                    className="auto-url-input"
                    value={socFollowing}
                    onChange={(e) => setSocFollowing(e.target.value)}
                    placeholder="Following"
                  />
                </div>
                <textarea
                  className="vault-notes-area"
                  rows={2}
                  value={socBio}
                  onChange={(e) => setSocBio(e.target.value)}
                  placeholder="Paste profile bio or comment..."
                />
                <div className="auto-btn-row">
                  <label className="metal-btn exp-cam-btn">
                    <Upload size={11} strokeWidth={2.2} />
                    <span>{socScreenshot ? 'Screenshot Ready' : 'Profile Shot'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      hidden
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (!f) return;
                        const r = new FileReader();
                        r.onload = () => {
                          if (typeof r.result === 'string') setSocScreenshot(r.result);
                        };
                        r.readAsDataURL(f);
                      }}
                    />
                  </label>
                  <button type="button" className="metal-btn primary" onClick={() => void runSocialBotAudit()} disabled={busy}>
                    <ShieldAlert size={11} strokeWidth={2.2} />
                    <span>{busy ? 'Scanning...' : 'Detect Bot'}</span>
                  </button>
                </div>
              </div>

              {botAudit && (
                <div className={`bot-audit-box ${botAudit.score >= 65 ? 'high' : botAudit.score >= 35 ? 'med' : 'low'}`}>
                  <div className="auto-card-top">
                    <strong>{botAudit.verdict}</strong>
                    <span className="tabular">{botAudit.score}% Bot Risk</span>
                  </div>
                  <ul className="bot-flags-list">
                    {botAudit.flags.map((fl) => (
                      <li key={fl}>{fl}</li>
                    ))}
                  </ul>
                  {botAudit.aiNote && <p className="companion-status">{botAudit.aiNote}</p>}
                </div>
              )}
            </div>
          )}

          {/* TAB 4: /PROJECTS BRIDGE */}
          {tab === 'projects' && (
            <div className="companion-pane">
              <div className="auto-url-row">
                <input
                  type="text"
                  className="auto-url-input"
                  value={projQuery}
                  onChange={(e) => setProjQuery(e.target.value)}
                  placeholder={`Search ${projectsList.length} projects...`}
                />
                <button type="button" className="metal-btn" onClick={() => void fetchProjects()} disabled={projBusy} title="Refresh">
                  <RefreshCw size={11} strokeWidth={2.2} />
                </button>
              </div>

              <div className="proj-list">
                {projectsList
                  .filter((p) => !projQuery.trim() || p.name.toLowerCase().includes(projQuery.trim().toLowerCase()))
                  .slice(0, 18)
                  .map((proj) => (
                    <button
                      key={proj.name}
                      type="button"
                      className={`proj-item-btn ${selectedProj?.name === proj.name ? 'active' : ''}`}
                      onClick={() => void inspectProject(proj)}
                    >
                      <span className="proj-item-name">{proj.name}</span>
                      <span className="proj-item-meta">
                        {proj.scripts.length > 0 ? `${proj.scripts.length} scripts` : `${proj.totalFiles} files`}
                      </span>
                    </button>
                  ))}
              </div>

              {selectedProj && (
                <div className="proj-detail-card">
                  <div className="auto-card-top">
                    <strong>{selectedProj.name}</strong>
                    <div className="auto-btn-row">
                      <button
                        type="button"
                        className="desk-3d-chip"
                        onClick={() => void executeApprovedProjectAction(selectedProj.name, 'open-folder')}
                        disabled={projBusy}
                      >
                        Open
                      </button>
                      <button
                        type="button"
                        className="desk-3d-chip accent"
                        onClick={() => void askAiAboutProject()}
                        disabled={projBusy}
                      >
                        AI Summary
                      </button>
                    </div>
                  </div>
                  {selectedProj.scripts.length > 0 && (
                    <div className="ai-power-prompts">
                      {selectedProj.scripts.slice(0, 6).map((sc) => (
                        <button
                          key={sc.name}
                          type="button"
                          className="desk-3d-chip"
                          onClick={() => setPendingScriptRun({ projectName: selectedProj.name, scriptName: sc.name })}
                        >
                          <Play size={9} strokeWidth={2.4} /> {sc.name}
                        </button>
                      ))}
                    </div>
                  )}
                  {pendingScriptRun && (
                    <div className="proj-approve-box">
                      <div className="proj-approve-text">
                        Approve running <strong>{pendingScriptRun.scriptName}</strong>?
                      </div>
                      <div className="auto-btn-row">
                        <button
                          type="button"
                          className="metal-btn primary"
                          disabled={projBusy}
                          onClick={() =>
                            void executeApprovedProjectAction(
                              pendingScriptRun.projectName,
                              pendingScriptRun.scriptName.endsWith('.html') ? 'open-html' : 'run',
                              pendingScriptRun.scriptName
                            )
                          }
                        >
                          <ShieldCheck size={11} strokeWidth={2.2} /> Approve &amp; Run
                        </button>
                        <button type="button" className="metal-btn" onClick={() => setPendingScriptRun(null)}>
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {projOutput && <pre className="proj-output-box">{projOutput}</pre>}
            </div>
          )}
        </div>
      )}

      {/* Physical Desk Robot Chassis Orb */}
      <button
        type="button"
        className={`companion-orb-btn physical-bot-chassis ${expanded ? 'open' : ''}`}
        onClick={() => {
          hapticTick();
          setExpanded((e) => !e);
        }}
        title="Cham Bot — Tap to open or close"
        aria-label="Toggle Cham Bot"
      >
        <span className="bot-antenna" aria-hidden="true" />
        <span className="bot-led-ring" aria-hidden="true" />
        <span className="bot-visor" aria-hidden="true">
          <span
            className="companion-face"
            style={{ transform: `translate(${eyeOffset.x}px, ${eyeOffset.y}px)` }}
          >
            <span className="companion-eye left" />
            <span className="companion-eye right" />
          </span>
        </span>
        {unread > 0 && <span className="companion-badge tabular">{unread}</span>}
      </button>
    </div>
  );
}
