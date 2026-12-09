import { useEffect, useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  CheckSquare,
  Copy,
  ExternalLink,
  Film,
  Lock,
  Pause,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Scissors,
  Send,
  ShieldCheck,
  Sparkles,
  Square,
  Upload,
  Video,
  X,
  Youtube,
} from 'lucide-react';

export interface IncomingVideoClip {
  fileName: string;
  uri?: string;
  source?: string;
  nonce: number;
}

interface PcClipItem {
  id: string;
  fileName: string;
  fullPath: string;
  source: string;
  sizeMb: number;
  modifiedAt: string;
  isVertical: boolean;
}

interface StagedClipDraft {
  id: string;
  fileName: string;
  fullPath?: string;
  localBlobUrl?: string;
  source: string;
  isVertical?: boolean;
  game: string;
  vibe: 'Clutch' | 'Insane Snipe' | 'Funny Fail' | 'Glitch' | 'Guide';
  title: string;
  igCaption: string;
  fbCaption: string;
  threadsPost: string;
  ytTitle: string;
  approved: boolean;
  posted: {
    ig: boolean;
    fb: boolean;
    threads: boolean;
    shorts: boolean;
  };
}

interface CreatorDeskModalProps {
  isAndroid: boolean;
  pcUrl: string;
  initialTab?: 'approval' | 'studio';
  incomingVideo?: IncomingVideoClip | null;
  onClearIncomingVideo?: () => void;
  onOpenUrl: (url: string) => void;
  onAction: (action: string) => void;
  onShareApprovedVideo: (platform: 'instagram' | 'facebook' | 'threads' | 'youtube', caption: string) => void;
  onAppendIdea: (idea: string) => void;
  onToast: (msg: string) => void;
  onClose: () => void;
}

const DEFAULT_SCRIPT = `Welcome back! Today we're showing off Cham GUI running live on both Windows 11 and the Galaxy Z Fold 6.

Check out the 3D desk objects, live notifications, Xbox hub, and instant Automations — drop a comment below on what we should build next!`;

const CHECKLIST_ITEMS = [
  'Hook lands in first 3 seconds',
  'High-contrast Thumbnail ready',
  'Punchy Title (< 60 chars)',
  'Captions & End Screen linked',
];

const GAMES = ['Call of Duty', 'Halo', 'Apex Legends', 'Fortnite', 'GTA', 'Forza', 'Elden Ring', 'Xbox Gaming'];
const VIBES: StagedClipDraft['vibe'][] = ['Clutch', 'Insane Snipe', 'Funny Fail', 'Glitch', 'Guide'];
const QUEUE_STORAGE_KEY = 'cham.reelsApprovalQueue.v1';
const YT_WATCH_DIR_KEY = 'cham.ytWatchDir.v1';
const DEFAULT_YT_WATCH_DIR = 'G:\\My Drive\\Antigravity\\Projects\\youtube channels\\output\\approved_queue';

function cleanTitleFromFilename(fileName: string): string {
  return fileName
    .replace(/\.[^.]+$/, '')
    .replace(/[-_]+/g, ' ')
    .replace(/\b9x16\b|\bblur\b|\bcrop\b|\bsplit\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function buildSmartDraft(
  fileName: string,
  game: string,
  vibe: StagedClipDraft['vibe']
): Pick<StagedClipDraft, 'title' | 'igCaption' | 'fbCaption' | 'threadsPost' | 'ytTitle'> {
  const base = cleanTitleFromFilename(fileName) || `${game} ${vibe}`;
  const tagGame = game.replace(/[^a-zA-Z0-9]/g, '');
  const titleMap: Record<StagedClipDraft['vibe'], string> = {
    Clutch: `1v3 ${game} Clutch That Shouldn't Have Worked`,
    'Insane Snipe': `No Way That ${game} Shot Just Connected`,
    'Funny Fail': `Average ${game} Lobby Moment`,
    Glitch: `Bro What Just Happened in ${game}`,
    Guide: `${game} Quick Tip Most Players Miss`,
  };
  const title = titleMap[vibe] || base;
  return {
    title,
    igCaption: `${title}\n\nCaptured on Xbox Series X. Would you have survived this?\n\n#${tagGame} #XboxSeriesX #GamingClips #ReelsGaming #XboxHighlights #Gamer`,
    fbCaption: `${title} — rate this play 1 to 10 in the comments! Captured on Xbox Series X.`,
    threadsPost: `${title}. Tell me honestly, are you hitting that or uninstalling?`,
    ytTitle: title.slice(0, 58),
  };
}

export function CreatorDeskModal({
  isAndroid,
  pcUrl,
  initialTab = 'approval',
  incomingVideo,
  onClearIncomingVideo,
  onOpenUrl,
  onAction,
  onShareApprovedVideo,
  onAppendIdea,
  onToast,
  onClose,
}: CreatorDeskModalProps) {
  const [activeTab, setActiveTab] = useState<'approval' | 'studio'>(initialTab);
  const [script, setScript] = useState(DEFAULT_SCRIPT);
  const [scrolling, setScrolling] = useState(false);
  const [speed, setSpeed] = useState(2);
  const [lensOverlay, setLensOverlay] = useState(false);
  const [ideaInput, setIdeaInput] = useState('');
  const [checked, setChecked] = useState<Record<number, boolean>>({});
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  // Xbox → Reels Approval Queue state
  const [pcClips, setPcClips] = useState<PcClipItem[]>([]);
  const [loadingClips, setLoadingClips] = useState(false);
  const [converting, setConverting] = useState(false);
  const [convertPreset, setConvertPreset] = useState<'blur' | 'crop' | 'split'>('blur');
  const [trimStart, setTrimStart] = useState('');
  const [trimDur, setTrimDur] = useState('');
  const [aiDrafting, setAiDrafting] = useState(false);
  const [queueingYt, setQueueingYt] = useState(false);
  const [ytWatchDir, setYtWatchDir] = useState<string>(() => {
    try {
      return window.localStorage.getItem(YT_WATCH_DIR_KEY) || DEFAULT_YT_WATCH_DIR;
    } catch {
      return DEFAULT_YT_WATCH_DIR;
    }
  });
  const [statusMsg, setStatusMsg] = useState('');

  const [queue, setQueue] = useState<StagedClipDraft[]>(() => {
    try {
      const raw = window.localStorage.getItem(QUEUE_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as StagedClipDraft[];
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore
    }
    return [];
  });
  const [selectedId, setSelectedId] = useState<string>(() => queue[0]?.id ?? '');

  const pcBase = isAndroid ? pcUrl.replace(/\/+$/, '') : 'http://127.0.0.1:8787';

  useEffect(() => {
    try {
      window.localStorage.setItem(QUEUE_STORAGE_KEY, JSON.stringify(queue.slice(0, 25)));
    } catch {
      // ignore
    }
  }, [queue]);

  useEffect(() => {
    try {
      window.localStorage.setItem(YT_WATCH_DIR_KEY, ytWatchDir);
    } catch {
      // ignore
    }
  }, [ytWatchDir]);

  // Stage incoming video shared from Android Xbox app automatically as DRAFT (never auto-uploaded!)
  useEffect(() => {
    if (!incomingVideo) return;
    setActiveTab('approval');
    const id = `shared-${incomingVideo.nonce}`;
    const draftCopy = buildSmartDraft(incomingVideo.fileName, 'Xbox Gaming', 'Clutch');
    const newItem: StagedClipDraft = {
      id,
      fileName: incomingVideo.fileName,
      source: incomingVideo.source || 'Xbox App Share',
      game: 'Xbox Gaming',
      vibe: 'Clutch',
      ...draftCopy,
      approved: false,
      posted: { ig: false, fb: false, threads: false, shorts: false },
    };
    setQueue((prev) => [newItem, ...prev.filter((c) => c.id !== id)]);
    setSelectedId(id);
    setStatusMsg(`Staged "${incomingVideo.fileName}" as Draft — edit title & click Approve before uploading.`);
    onClearIncomingVideo?.();
  }, [incomingVideo, onClearIncomingVideo]);

  const fetchPcClips = async () => {
    setLoadingClips(true);
    try {
      const res = await fetch(`${pcBase}/api/clips/list`);
      if (!res.ok) throw new Error('PC clip watcher offline');
      const data = (await res.json()) as { clips?: PcClipItem[] };
      setPcClips(data.clips ?? []);
      setStatusMsg(
        data.clips && data.clips.length > 0
          ? `Found ${data.clips.length} Xbox / ChamDrops clips on PC.`
          : 'No clips found yet in Xbox Captures, OneDrive DVR, or ChamDrops.'
      );
    } catch {
      setStatusMsg('PC Clip Watcher offline — you can still stage clips directly from your phone.');
    } finally {
      setLoadingClips(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'approval') {
      void fetchPcClips();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab]);

  useEffect(() => {
    if (!lensOverlay) return;
    let stream: MediaStream | null = null;
    navigator.mediaDevices
      ?.getUserMedia({ video: { facingMode: 'user' }, audio: false })
      .then((s) => {
        stream = s;
        if (videoRef.current) {
          videoRef.current.srcObject = s;
        }
      })
      .catch(() => {
        setLensOverlay(false);
      });
    return () => {
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [lensOverlay]);

  useEffect(() => {
    if (!scrolling) return;
    const id = window.setInterval(() => {
      const el = scrollerRef.current;
      if (!el) return;
      el.scrollTop += speed;
      if (el.scrollTop + el.clientHeight >= el.scrollHeight - 2) {
        setScrolling(false);
      }
    }, 45);
    return () => window.clearInterval(id);
  }, [scrolling, speed]);

  const activeDraft = queue.find((c) => c.id === selectedId) ?? queue[0] ?? null;

  const stageClip = (fileName: string, source: string, fullPath?: string, isVertical?: boolean, localBlobUrl?: string) => {
    const existing = queue.find((c) => (fullPath && c.fullPath === fullPath) || c.fileName === fileName);
    if (existing) {
      setSelectedId(existing.id);
      return;
    }
    const id = `clip-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const draftCopy = buildSmartDraft(fileName, 'Xbox Gaming', 'Clutch');
    const item: StagedClipDraft = {
      id,
      fileName,
      fullPath,
      localBlobUrl,
      source,
      isVertical,
      game: 'Xbox Gaming',
      vibe: 'Clutch',
      ...draftCopy,
      approved: false,
      posted: { ig: false, fb: false, threads: false, shorts: false },
    };
    setQueue((prev) => [item, ...prev]);
    setSelectedId(id);
  };

  const handleQuickApproveAndPush = async (draft: StagedClipDraft) => {
    setQueue((prev) => prev.map((item) => (item.id === draft.id ? { ...item, approved: true } : item)));
    setQueueingYt(true);
    try {
      const res = await fetch(`${pcBase}/api/clips/approve-yt-queue`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          approved: true,
          path: draft.fullPath ?? '',
          title: draft.title,
          ytTitle: draft.ytTitle,
          igCaption: draft.igCaption,
          fbCaption: draft.fbCaption,
          threadsPost: draft.threadsPost,
          watchDir: ytWatchDir.trim() || DEFAULT_YT_WATCH_DIR,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; fileName?: string; watchDir?: string; error?: string };
      if (res.ok && data.ok) {
        setQueue((prev) =>
          prev.map((item) =>
            item.id === draft.id
              ? { ...item, approved: true, posted: { ...item.posted, shorts: true } }
              : item
          )
        );
        try {
          await navigator.clipboard?.writeText(`${draft.title}\n\n${draft.igCaption}`);
        } catch {
          // ignore
        }
        setStatusMsg(`✓ Approved & pushed "${data.fileName}" with no changes! IG/FB/Threads unlocked.`);
        onToast(`✓ Approved & pushed "${draft.title}" to YT Auto-Queue!`);
      } else {
        setStatusMsg(data.error || 'Approved locally — PC Bridge offline for auto-queue drop.');
        onToast('✓ Approved! Ready to share to IG / FB / Threads.');
      }
    } catch {
      setStatusMsg('✓ Approved! Ready to share to IG / FB / Threads.');
      onToast('✓ Approved! Ready to share to IG / FB / Threads.');
    } finally {
      setQueueingYt(false);
    }
  };

  const updateActiveDraft = (patch: Partial<StagedClipDraft>, revokeApproval = false) => {
    if (!activeDraft) return;
    setQueue((prev) =>
      prev.map((item) =>
        item.id === activeDraft.id
          ? {
              ...item,
              ...patch,
              ...(revokeApproval ? { approved: false } : {}),
            }
          : item
      )
    );
  };

  const handleAiDraftCopy = async () => {
    if (!activeDraft) return;
    setAiDrafting(true);
    setStatusMsg('Generating gaming titles & cross-platform captions...');
    const fallback = buildSmartDraft(activeDraft.fileName, activeDraft.game, activeDraft.vibe);
    try {
      const prompt = `Write viral gaming highlight copy for an Xbox Series X clip.
Game: ${activeDraft.game}
Vibe: ${activeDraft.vibe}
Filename: ${activeDraft.fileName}
Return ONLY valid JSON with keys: title, igCaption, fbCaption, threadsPost, ytTitle.
Keep ytTitle under 58 characters. Keep threadsPost conversational with zero hashtags.`;
      const res = await fetch(`${pcBase}/api/ollama`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: 'llama3.2', prompt }),
      });
      if (!res.ok) throw new Error('Ollama unavailable');
      const data = (await res.json()) as { response?: string };
      const raw = data.response ?? '';
      const match = raw.match(/\{[\s\S]*\}/);
      if (match) {
        const parsed = JSON.parse(match[0]) as Partial<StagedClipDraft>;
        updateActiveDraft(
          {
            title: parsed.title || fallback.title,
            igCaption: parsed.igCaption || fallback.igCaption,
            fbCaption: parsed.fbCaption || fallback.fbCaption,
            threadsPost: parsed.threadsPost || fallback.threadsPost,
            ytTitle: (parsed.ytTitle || fallback.ytTitle).slice(0, 60),
          },
          true
        );
        setStatusMsg('AI draft ready! Review & edit your title, then click Approve.');
        return;
      }
      throw new Error('Fallback');
    } catch {
      updateActiveDraft(fallback, true);
      setStatusMsg('Smart gaming draft applied! Edit title/captions, then click Approve.');
    } finally {
      setAiDrafting(false);
    }
  };

  const handleConvertVertical = async () => {
    if (!activeDraft?.fullPath) {
      onToast('Pick a PC Xbox clip to convert to 9:16 with FFmpeg.');
      return;
    }
    setConverting(true);
    setStatusMsg(`Converting "${activeDraft.fileName}" to 9:16 (${convertPreset})...`);
    try {
      const res = await fetch(`${pcBase}/api/clips/convert`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          path: activeDraft.fullPath,
          preset: convertPreset,
          startSec: trimStart ? Number(trimStart) : 0,
          durationSec: trimDur ? Number(trimDur) : 0,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; outputPath?: string; fileName?: string; error?: string };
      if (!res.ok || !data.ok) {
        setStatusMsg(data.error || 'Conversion failed.');
        return;
      }
      updateActiveDraft(
        {
          fileName: data.fileName || activeDraft.fileName,
          fullPath: data.outputPath || activeDraft.fullPath,
          isVertical: true,
        },
        false
      );
      setStatusMsg(`9:16 Reel ready: ${data.fileName}`);
      void fetchPcClips();
    } catch {
      setStatusMsg('PC Bridge offline — start Cham GUI on Windows to run 9:16 FFmpeg conversion.');
    } finally {
      setConverting(false);
    }
  };

  const handleQueueToYouTubeAutomation = async () => {
    if (!activeDraft) return;
    if (!activeDraft.approved) {
      onToast('Approval required: review your title & click Approve first.');
      return;
    }
    setQueueingYt(true);
    try {
      const res = await fetch(`${pcBase}/api/clips/approve-yt-queue`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          approved: true,
          path: activeDraft.fullPath ?? '',
          title: activeDraft.title,
          ytTitle: activeDraft.ytTitle,
          igCaption: activeDraft.igCaption,
          fbCaption: activeDraft.fbCaption,
          threadsPost: activeDraft.threadsPost,
          watchDir: ytWatchDir.trim() || DEFAULT_YT_WATCH_DIR,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; fileName?: string; watchDir?: string; error?: string };
      if (!res.ok || !data.ok) {
        setStatusMsg(data.error || 'Could not queue to YouTube automation folder.');
        return;
      }
      updateActiveDraft({
        posted: { ...activeDraft.posted, shorts: true },
      });
      setStatusMsg(`Queued "${data.fileName}" + .metadata.json into ${data.watchDir}`);
      onToast(`Approved & queued to YouTube automation: ${data.fileName}`);
    } catch {
      setStatusMsg('PC Bridge offline — start Cham GUI on Windows to drop into your YouTube watch folder.');
    } finally {
      setQueueingYt(false);
    }
  };

  const handleApprovedUpload = async (platform: 'instagram' | 'facebook' | 'threads' | 'youtube') => {
    if (!activeDraft) return;
    if (!activeDraft.approved) {
      onToast('Approval required: review your title & click Approve first.');
      return;
    }

    const captionMap = {
      instagram: activeDraft.igCaption,
      facebook: activeDraft.fbCaption,
      threads: activeDraft.threadsPost,
      youtube: `${activeDraft.ytTitle}\n\n${activeDraft.igCaption}`,
    };
    const finalCaption = captionMap[platform];

    try {
      await navigator.clipboard?.writeText(finalCaption);
    } catch {
      // ignore clipboard fallback
    }

    const postedKey = platform === 'youtube' ? 'shorts' : platform === 'instagram' ? 'ig' : platform === 'facebook' ? 'fb' : 'threads';
    updateActiveDraft({
      posted: { ...activeDraft.posted, [postedKey]: true },
    });

    if (isAndroid) {
      onShareApprovedVideo(platform, finalCaption);
      onToast(`Approved! Opening ${platform.toUpperCase()} with your edited title & caption.`);
      return;
    }

    // Windows PC: send approval-gated payload to LanBridgeServer + open Meta Business Suite / Studio
    try {
      await fetch(`${pcBase}/api/clips/publish`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          approved: true,
          path: activeDraft.fullPath ?? '',
          title: activeDraft.title,
          caption: finalCaption,
          platform,
          openFolder: Boolean(activeDraft.fullPath),
        }),
      });
    } catch {
      // continue opening web studio
    }

    const targetUrls = {
      instagram: 'https://business.facebook.com/latest/reels_composer',
      facebook: 'https://business.facebook.com/latest/reels_composer',
      threads: 'https://www.threads.net/',
      youtube: 'https://studio.youtube.com/',
    };
    onOpenUrl(targetUrls[platform]);
    onToast(`Approved! Caption copied, .approved-post.txt saved & ${platform.toUpperCase()} opened.`);
  };

  return (
    <div className="creator-modal creator-modal-wide" onClick={(e) => e.stopPropagation()}>
      <div className="auto-head">
        <span className="auto-brand">
          <Film size={14} strokeWidth={2.4} />
          <span>CREATOR DESK · XBOX REELS APPROVAL &amp; @CHASEHAM00</span>
        </span>
        <button type="button" className="weather-mini-btn" onClick={onClose} aria-label="Close Creator Desk">
          <X size={13} strokeWidth={2.2} />
        </button>
      </div>

      {/* Mode Switcher */}
      <div className="creator-tabs">
        <button
          type="button"
          className={`creator-tab-btn ${activeTab === 'approval' ? 'active' : ''}`}
          onClick={() => setActiveTab('approval')}
        >
          <ShieldCheck size={12} strokeWidth={2.2} />
          <span>Upload Approval Queue ({queue.length})</span>
        </button>
        <button
          type="button"
          className={`creator-tab-btn ${activeTab === 'studio' ? 'active' : ''}`}
          onClick={() => setActiveTab('studio')}
        >
          <Youtube size={12} strokeWidth={2.2} />
          <span>Teleprompter &amp; @chaseham00</span>
        </button>
      </div>

      {activeTab === 'approval' ? (
        <div className="approval-studio">
          {/* Top Clip Discovery Bar */}
          <div className="approval-top-bar">
            <button type="button" className="metal-btn" onClick={() => void fetchPcClips()} disabled={loadingClips}>
              <RefreshCw size={11} strokeWidth={2.2} />
              <span>{loadingClips ? 'Scanning...' : 'Scan Xbox / ChamDrops'}</span>
            </button>
            <label className="metal-btn primary" style={{ cursor: 'pointer' }}>
              <Upload size={11} strokeWidth={2.2} />
              <span>Stage Local Clip</span>
              <input
                type="file"
                accept="video/*"
                style={{ display: 'none' }}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    const blobUrl = URL.createObjectURL(file);
                    stageClip(file.name, 'Phone / Local Picker', undefined, undefined, blobUrl);
                    setStatusMsg(`Staged "${file.name}" as Draft — watch video, edit title or tap ✓ to push.`);
                  }
                  e.target.value = '';
                }}
              />
            </label>
            <button
              type="button"
              className="metal-btn"
              onClick={() => onOpenUrl('https://business.facebook.com/latest/reels_composer')}
            >
              <ExternalLink size={11} strokeWidth={2.2} />
              <span>Meta Business Suite</span>
            </button>
          </div>

          {statusMsg && <div className="approval-status-line">{statusMsg}</div>}

          {/* Discovered PC Clips Strip */}
          {pcClips.length > 0 && (
            <div className="approval-clips-strip">
              <span className="auto-card-title">XBOX &amp; PC CLIPS (CLICK TO STAGE FOR APPROVAL)</span>
              <div className="approval-clips-scroll">
                {pcClips.slice(0, 10).map((clip) => (
                  <button
                    key={clip.id}
                    type="button"
                    className={`approval-clip-chip ${activeDraft?.fullPath === clip.fullPath ? 'active' : ''}`}
                    onClick={() => stageClip(clip.fileName, clip.source, clip.fullPath, clip.isVertical)}
                  >
                    <span className="clip-chip-name">{clip.fileName}</span>
                    <span className="clip-chip-meta">
                      {clip.source} · {clip.sizeMb}MB {clip.isVertical ? '· 9:16 ✓' : ''}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Staged Approval Queue Tabs */}
          {queue.length > 0 && (
            <div className="approval-queue-pills">
              {queue.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`queue-pill ${item.id === activeDraft?.id ? 'active' : ''} ${item.approved ? 'approved' : ''}`}
                  onClick={() => setSelectedId(item.id)}
                >
                  <span>{item.approved ? '✓' : '○'}</span>
                  <span>{item.title.slice(0, 26) || item.fileName}</span>
                </button>
              ))}
            </div>
          )}

          {activeDraft ? (
            <div className="approval-editor-card">
              <div className="approval-editor-head">
                <div>
                  <div className="approval-clip-title">{activeDraft.fileName}</div>
                  <div className="approval-clip-sub">
                    Source: {activeDraft.source} {activeDraft.isVertical ? '· 9:16 Vertical Ready' : '· 16:9 Raw'}
                  </div>
                </div>
                <div className="approval-head-actions">
                  <button
                    type="button"
                    className="approve-check-btn"
                    disabled={queueingYt}
                    onClick={() => void handleQuickApproveAndPush(activeDraft)}
                    title="1-Tap Approve & Push with no changes"
                  >
                    <CheckCircle2 size={14} strokeWidth={2.5} />
                    <span>{queueingYt ? 'Pushing...' : '✓ Approve & Push (No Changes)'}</span>
                  </button>
                  <span className={`approval-state-badge ${activeDraft.approved ? 'approved' : 'draft'}`}>
                    {activeDraft.approved ? 'APPROVED' : 'DRAFT'}
                  </span>
                </div>
              </div>

              {/* Inline Video Preview + Direct Watch Link */}
              {(activeDraft.fullPath || activeDraft.localBlobUrl) && (() => {
                const streamUrl = activeDraft.fullPath
                  ? `${pcBase}/api/clips/stream?path=${encodeURIComponent(activeDraft.fullPath)}`
                  : activeDraft.localBlobUrl!;
                return (
                  <div className="approval-video-box">
                    <video
                      key={streamUrl}
                      className="approval-video-player"
                      src={streamUrl}
                      controls
                      playsInline
                      preload="metadata"
                    />
                    <div className="approval-video-bar">
                      <span className="approval-clip-sub">Watch clip before approving</span>
                      <button
                        type="button"
                        className="metal-btn"
                        onClick={() => onOpenUrl(streamUrl)}
                      >
                        <ExternalLink size={11} strokeWidth={2.2} />
                        <span>Watch Video Link ↗</span>
                      </button>
                    </div>
                  </div>
                );
              })()}

              {/* 9:16 FFmpeg Converter Bar (for PC clips) */}
              {activeDraft.fullPath && (
                <div className="approval-convert-bar">
                  <Scissors size={12} strokeWidth={2.2} />
                  <select
                    className="approval-select"
                    value={convertPreset}
                    onChange={(e) => setConvertPreset(e.target.value as 'blur' | 'crop' | 'split')}
                  >
                    <option value="blur">9:16 Blurred Full Frame</option>
                    <option value="crop">9:16 Center Action Crop</option>
                    <option value="split">9:16 Split HUD</option>
                  </select>
                  <input
                    type="number"
                    min={0}
                    className="approval-mini-input"
                    placeholder="Start (s)"
                    value={trimStart}
                    onChange={(e) => setTrimStart(e.target.value)}
                  />
                  <input
                    type="number"
                    min={0}
                    className="approval-mini-input"
                    placeholder="Len (s)"
                    value={trimDur}
                    onChange={(e) => setTrimDur(e.target.value)}
                  />
                  <button
                    type="button"
                    className="metal-btn"
                    onClick={() => void handleConvertVertical()}
                    disabled={converting}
                  >
                    <span>{converting ? 'Converting...' : 'Convert 9:16'}</span>
                  </button>
                </div>
              )}

              {/* Game + Vibe + AI Draft */}
              <div className="approval-ai-row">
                <select
                  className="approval-select"
                  value={activeDraft.game}
                  onChange={(e) => updateActiveDraft({ game: e.target.value }, true)}
                >
                  {GAMES.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
                <select
                  className="approval-select"
                  value={activeDraft.vibe}
                  onChange={(e) => updateActiveDraft({ vibe: e.target.value as StagedClipDraft['vibe'] }, true)}
                >
                  {VIBES.map((v) => (
                    <option key={v} value={v}>
                      {v}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  className="metal-btn primary"
                  onClick={() => void handleAiDraftCopy()}
                  disabled={aiDrafting}
                >
                  <Sparkles size={11} strokeWidth={2.2} />
                  <span>{aiDrafting ? 'Drafting...' : 'AI Draft Title & Captions'}</span>
                </button>
              </div>

              {/* Editable Main Title */}
              <label className="approval-field">
                <span className="approval-field-label">
                  EDITABLE CLIP TITLE ({activeDraft.title.length}/60 chars)
                </span>
                <input
                  type="text"
                  className="auto-url-input"
                  value={activeDraft.title}
                  onChange={(e) =>
                    updateActiveDraft(
                      { title: e.target.value, ytTitle: e.target.value.slice(0, 60) },
                      true
                    )
                  }
                  placeholder="Edit your highlight title before approving..."
                />
              </label>

              {/* Editable Platform Captions Grid */}
              <div className="approval-captions-grid">
                <label className="approval-field">
                  <span className="approval-field-label">INSTAGRAM REELS CAPTION &amp; HASHTAGS</span>
                  <textarea
                    className="approval-textarea"
                    rows={3}
                    value={activeDraft.igCaption}
                    onChange={(e) => updateActiveDraft({ igCaption: e.target.value }, true)}
                  />
                </label>

                <label className="approval-field">
                  <span className="approval-field-label">FACEBOOK REELS CAPTION</span>
                  <textarea
                    className="approval-textarea"
                    rows={2}
                    value={activeDraft.fbCaption}
                    onChange={(e) => updateActiveDraft({ fbCaption: e.target.value }, true)}
                  />
                </label>

                <label className="approval-field">
                  <span className="approval-field-label">THREADS POST (CONVERSATION STARTER)</span>
                  <textarea
                    className="approval-textarea"
                    rows={2}
                    value={activeDraft.threadsPost}
                    onChange={(e) => updateActiveDraft({ threadsPost: e.target.value }, true)}
                  />
                </label>

                <label className="approval-field">
                  <span className="approval-field-label">YOUTUBE SHORTS TITLE (@CHASEHAM00)</span>
                  <input
                    type="text"
                    className="auto-url-input"
                    value={activeDraft.ytTitle}
                    onChange={(e) => updateActiveDraft({ ytTitle: e.target.value }, true)}
                  />
                </label>
              </div>

              {/* EXPLICIT HUMAN-IN-THE-LOOP APPROVAL GATE */}
              <div className={`approval-gate-box ${activeDraft.approved ? 'unlocked' : 'locked'}`}>
                <button
                  type="button"
                  className={`approval-toggle-btn ${activeDraft.approved ? 'approved' : ''}`}
                  onClick={() => updateActiveDraft({ approved: !activeDraft.approved })}
                >
                  {activeDraft.approved ? (
                    <CheckCircle2 size={15} strokeWidth={2.4} />
                  ) : (
                    <Lock size={14} strokeWidth={2.2} />
                  )}
                  <span>
                    {activeDraft.approved
                      ? 'Approved ✓ — Ready to Upload / Share (Click to Lock)'
                      : 'Approve Title & Clip to Unlock Upload'}
                  </span>
                </button>

                <label className="approval-field">
                  <span className="approval-field-label">OPTION B · YOUTUBE AUTOMATION WATCH FOLDER</span>
                  <input
                    type="text"
                    className="auto-url-input"
                    value={ytWatchDir}
                    onChange={(e) => setYtWatchDir(e.target.value)}
                    placeholder={DEFAULT_YT_WATCH_DIR}
                  />
                </label>

                <div className="approval-upload-btns">
                  <button
                    type="button"
                    className="metal-btn primary"
                    disabled={!activeDraft.approved || queueingYt}
                    onClick={() => void handleQueueToYouTubeAutomation()}
                  >
                    <Youtube size={11} strokeWidth={2.2} />
                    <span>
                      {queueingYt
                        ? 'Queueing YT...'
                        : activeDraft.posted.shorts
                          ? 'YT Auto-Queue ✓'
                          : 'Send → YT Auto-Queue'}
                    </span>
                  </button>
                  <button
                    type="button"
                    className="metal-btn primary"
                    disabled={!activeDraft.approved}
                    onClick={() => void handleApprovedUpload('instagram')}
                  >
                    <Send size={11} strokeWidth={2.2} />
                    <span>{activeDraft.posted.ig ? 'IG Reels ✓' : 'Upload → IG Reels'}</span>
                  </button>
                  <button
                    type="button"
                    className="metal-btn"
                    disabled={!activeDraft.approved}
                    onClick={() => void handleApprovedUpload('facebook')}
                  >
                    <Send size={11} strokeWidth={2.2} />
                    <span>{activeDraft.posted.fb ? 'Facebook ✓' : 'Upload → Facebook'}</span>
                  </button>
                  <button
                    type="button"
                    className="metal-btn"
                    disabled={!activeDraft.approved}
                    onClick={() => void handleApprovedUpload('threads')}
                  >
                    <Send size={11} strokeWidth={2.2} />
                    <span>{activeDraft.posted.threads ? 'Threads ✓' : 'Post → Threads'}</span>
                  </button>
                  <button
                    type="button"
                    className="metal-btn"
                    disabled={!activeDraft.approved}
                    onClick={() => void handleApprovedUpload('youtube')}
                  >
                    <Youtube size={11} strokeWidth={2.2} />
                    <span>{activeDraft.posted.shorts ? 'YT Shorts ✓' : 'Upload → Shorts'}</span>
                  </button>
                  <button
                    type="button"
                    className="metal-btn"
                    onClick={() => {
                      navigator.clipboard?.writeText(`${activeDraft.title}\n\n${activeDraft.igCaption}`);
                      onToast('Copied title & IG caption to clipboard');
                    }}
                  >
                    <Copy size={11} strokeWidth={2.2} />
                    <span>Copy All</span>
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="approval-empty">
              <p>
                <strong>Nothing uploads without your approval.</strong>
              </p>
              <p>
                Share a clip from the <strong>Xbox App → Send to Cham Bot</strong> on your Z Fold 6, or click{' '}
                <strong>Scan Xbox / ChamDrops</strong> / <strong>Stage Local Clip</strong> above to edit the title and
                approve it before posting to Instagram, Facebook, Threads, or YouTube Shorts.
              </p>
            </div>
          )}
        </div>
      ) : (
        <>
          {/* Quick Studio Actions */}
          <div className="auto-btn-row">
            <button type="button" className="metal-btn primary" onClick={() => onOpenUrl('https://studio.youtube.com')}>
              <ExternalLink size={11} strokeWidth={2.2} />
              <span>YouTube Studio</span>
            </button>
            <button
              type="button"
              className="metal-btn"
              onClick={() => onOpenUrl('https://www.youtube.com/@chaseham00')}
            >
              <Youtube size={11} strokeWidth={2.2} />
              <span>@chaseham00</span>
            </button>
            <button type="button" className="metal-btn" onClick={() => onAction('camera-video')}>
              <Video size={11} strokeWidth={2.2} />
              <span>Record Video</span>
            </button>
          </div>

          {/* Live Auto-Scrolling Teleprompter */}
          <div className="teleprompter-box">
            <div className="teleprompter-controls">
              <span className="auto-card-title">LIVE TELEPROMPTER</span>
              <div className="teleprompter-btns">
                <button
                  type="button"
                  className={`util-sw-btn ${lensOverlay ? 'active' : ''}`}
                  onClick={() => setLensOverlay((v) => !v)}
                  title="Toggle Live Front-Camera Lens Overlay behind Teleprompter"
                >
                  <Camera size={12} strokeWidth={2.2} />
                </button>
                <button
                  type="button"
                  className={`util-sw-btn ${scrolling ? 'active' : ''}`}
                  onClick={() => setScrolling((s) => !s)}
                  title={scrolling ? 'Pause scroll' : 'Start scroll'}
                >
                  {scrolling ? <Pause size={12} strokeWidth={2.2} /> : <Play size={12} strokeWidth={2.2} />}
                </button>
                <button
                  type="button"
                  className="util-sw-btn"
                  onClick={() => {
                    setScrolling(false);
                    if (scrollerRef.current) scrollerRef.current.scrollTop = 0;
                  }}
                  title="Reset to top"
                >
                  <RotateCcw size={12} strokeWidth={2.2} />
                </button>
                <label className="tp-speed">
                  <span>Speed</span>
                  <input
                    type="range"
                    min={1}
                    max={6}
                    value={speed}
                    onChange={(e) => setSpeed(Number(e.target.value))}
                  />
                </label>
              </div>
            </div>
            <div ref={scrollerRef} className={`teleprompter-viewport ${lensOverlay ? 'with-lens' : ''}`}>
              {lensOverlay && (
                <video ref={videoRef} autoPlay playsInline muted className="teleprompter-video-bg" />
              )}
              <textarea
                className="teleprompter-editor"
                value={script}
                onChange={(e) => setScript(e.target.value)}
                rows={5}
              />
            </div>
          </div>

          {/* Quick Video Idea → Desk Pad */}
          <form
            className="auto-url-row"
            onSubmit={(e) => {
              e.preventDefault();
              if (!ideaInput.trim()) return;
              onAppendIdea(ideaInput.trim());
              setIdeaInput('');
            }}
          >
            <input
              type="text"
              className="auto-url-input"
              value={ideaInput}
              onChange={(e) => setIdeaInput(e.target.value)}
              placeholder="Quick video idea → saves to Desk Pad..."
            />
            <button type="submit" className="metal-btn primary">
              <Plus size={12} strokeWidth={2.2} />
              <span>Save Idea</span>
            </button>
          </form>

          {/* Upload Pre-Flight Checklist */}
          <div className="creator-checklist">
            <span className="auto-card-title">UPLOAD PRE-FLIGHT</span>
            <div className="checklist-grid">
              {CHECKLIST_ITEMS.map((item, idx) => (
                <button
                  key={item}
                  type="button"
                  className={`check-row ${checked[idx] ? 'done' : ''}`}
                  onClick={() => setChecked((prev) => ({ ...prev, [idx]: !prev[idx] }))}
                >
                  {checked[idx] ? <CheckSquare size={13} strokeWidth={2.2} /> : <Square size={13} strokeWidth={2} />}
                  <span>{item}</span>
                </button>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
