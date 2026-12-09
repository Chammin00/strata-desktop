import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Check,
  Clock,
  Cloud,
  Columns3,
  Copy,
  Droplets,
  FolderOpen,
  LayoutGrid,
  LayoutPanelLeft,
  Monitor,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Rocket,
  RotateCcw,
  Search,
  Sparkles,
  SquareSplitHorizontal,
  StickyNote,
  Terminal,
  Trash2,
  Wind,
} from 'lucide-react';

type SurfaceId = 'walnut' | 'gunmetal' | 'cutting-mat' | 'marble' | 'mahogany' | 'carbon';
type TaskLane = 'active' | 'next' | 'done';
type TaskPriority = 'high' | 'med' | 'low';
type ProjectFilter = 'all' | 'project' | 'study';

interface WorkspaceTask {
  id: string;
  title: string;
  lane: TaskLane;
  priority: TaskPriority;
}

interface SavedPrompt {
  id: string;
  label: string;
  body: string;
}

interface LocalProject {
  name: string;
  path: string;
  category: 'project' | 'study';
  modifiedMs: number;
  hasGit: boolean;
  hasPackageJson: boolean;
  launcher: string | null;
  launcherLabel: string | null;
}

interface WeatherPeriod {
  label: string;
  temp: number;
  desc: string;
}

interface WeatherState {
  city: string;
  temp: number;
  high: number;
  low: number;
  humidity: number;
  wind: number;
  desc: string;
  periods: WeatherPeriod[];
  loading: boolean;
  error: string | null;
}

const SURFACES: { id: SurfaceId; label: string; texture: string | null }[] = [
  { id: 'walnut', label: 'Walnut', texture: './desk-textures/walnut-desk.jpg' },
  { id: 'gunmetal', label: 'Gunmetal', texture: './desk-textures/gunmetal-desk.jpg' },
  { id: 'cutting-mat', label: 'Cutting Mat', texture: './desk-textures/cutting-mat-desk.jpg' },
  { id: 'marble', label: 'Marble', texture: './desk-textures/marble-desk.jpg' },
  { id: 'mahogany', label: 'Mahogany', texture: './desk-textures/mahogany-desk.jpg' },
  { id: 'carbon', label: 'Carbon', texture: null },
];

const DEFAULT_TASKS: WorkspaceTask[] = [
  { id: 't1', title: 'Open active project in Antigravity from center hub', lane: 'active', priority: 'high' },
  { id: 't2', title: 'Review RHCSA / CompTIA study studios', lane: 'next', priority: 'med' },
];

const DEFAULT_PROMPTS: SavedPrompt[] = [
  {
    id: 'pr1',
    label: 'Architecture Review',
    body: 'Review this implementation for edge cases, performance bottlenecks, and clean separation of concerns. Return concrete file-level diffs.',
  },
  {
    id: 'pr2',
    label: 'RHCSA Lab Drill',
    body: 'Give me a timed 3-task RHCSA RHEL 10 exam scenario covering systemd, firewalld/SELinux, and storage, then grade my commands.',
  },
];

const LAYOUT_PRESETS = [
  { id: 'three-col', name: '3-Col Split', detail: '1706 · 1707 · 1707', zones: [33.3, 33.3, 33.4], icon: Columns3 },
  { id: 'two-thirds', name: '2/3 + 1/3', detail: '3413 · 1707', zones: [66.6, 33.4], icon: LayoutPanelLeft },
  { id: 'center-focus', name: 'Center Focus', detail: '1280 · 2560 · 1280', zones: [25, 50, 25], icon: LayoutGrid },
  { id: 'half-split', name: '50 / 50', detail: '2560 · 2560', zones: [50, 50], icon: SquareSplitHorizontal },
] as const;

const TIMER_MODES = [
  { id: 'focus', label: '25m Focus', seconds: 25 * 60 },
  { id: 'deep', label: '50m Deep', seconds: 50 * 60 },
  { id: 'sprint', label: '15m Sprint', seconds: 15 * 60 },
  { id: 'break', label: '5m Break', seconds: 5 * 60 },
] as const;

function weatherCodeToText(code: number): string {
  if (code === 0) return 'Clear';
  if (code <= 3) return 'Partly Cloudy';
  if (code <= 48) return 'Fog';
  if (code <= 67) return 'Rain';
  if (code <= 77) return 'Snow';
  if (code <= 82) return 'Showers';
  return 'Storms';
}

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function formatRelativeDate(ms: number): string {
  const diffMin = Math.floor((Date.now() - ms) / 60000);
  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  if (diffDays < 7) return `${diffDays}d ago`;
  return new Date(ms).toLocaleDateString([], { month: 'short', day: 'numeric' });
}

export default function WorkspaceApp() {
  const [surface, setSurface] = useState<SurfaceId>(() =>
    loadJson<SurfaceId>('uw.surface', 'walnut')
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [now, setNow] = useState(() => new Date());
  const [toast, setToast] = useState<string | null>(null);
  const [bridgeOnline, setBridgeOnline] = useState(false);
  const [driveSynced, setDriveSynced] = useState(false);

  // Live Antigravity Projects & Study Studios
  const [projects, setProjects] = useState<LocalProject[]>([]);
  const [projectsLoading, setProjectsLoading] = useState(true);
  const [projectFilter, setProjectFilter] = useState<ProjectFilter>('all');

  // Tasks
  const [tasks, setTasks] = useState<WorkspaceTask[]>(() =>
    loadJson<WorkspaceTask[]>('uw.tasks', DEFAULT_TASKS)
  );
  const [activeLane, setActiveLane] = useState<TaskLane>('active');
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskPriority, setNewTaskPriority] = useState<TaskPriority>('med');

  // Notes
  const [noteTab, setNoteTab] = useState<'daily' | 'build' | 'study'>('daily');
  const [notes, setNotes] = useState<Record<'daily' | 'build' | 'study', string>>(() =>
    loadJson('uw.notes', {
      daily: '• Click any project in the center hub to open it directly in Antigravity\n• Notes, tasks, and prompts sync to workspace-state.json on Google Drive\n',
      build: '',
      study: '',
    })
  );

  // Prompt Vault
  const [promptDraft, setPromptDraft] = useState('');
  const [promptLabel, setPromptLabel] = useState('');
  const [savedPrompts, setSavedPrompts] = useState<SavedPrompt[]>(() =>
    loadJson<SavedPrompt[]>('uw.prompts', DEFAULT_PROMPTS)
  );

  // Pomodoro Timer
  const [timerModeId, setTimerModeId] = useState<(typeof TIMER_MODES)[number]['id']>('focus');
  const [secondsLeft, setSecondsLeft] = useState<number>(25 * 60);
  const [timerRunning, setTimerRunning] = useState(false);
  const [completedSessions, setCompletedSessions] = useState<number>(() =>
    loadJson<number>('uw.sessions', 0)
  );

  // Weather
  const [weatherCity, setWeatherCity] = useState<string>(() =>
    loadJson<string>('uw.weatherCity', 'Chicago')
  );
  const [editingCity, setEditingCity] = useState(false);
  const [cityInput, setCityInput] = useState(weatherCity);
  const [useFahrenheit, setUseFahrenheit] = useState<boolean>(() =>
    loadJson<boolean>('uw.useFahrenheit', true)
  );
  const [weather, setWeather] = useState<WeatherState>({
    city: weatherCity,
    temp: 0,
    high: 0,
    low: 0,
    humidity: 0,
    wind: 0,
    desc: 'Loading...',
    periods: [],
    loading: true,
    error: null,
  });

  const stateLoadedRef = useRef(false);

  const showToast = (msg: string) => setToast(msg);

  const fetchProjects = useCallback(async () => {
    setProjectsLoading(true);
    try {
      const res = await fetch('/api/projects');
      if (!res.ok) throw new Error('Failed to load projects');
      const data = (await res.json()) as { ok?: boolean; projects?: LocalProject[] };
      if (data.ok && Array.isArray(data.projects)) {
        setProjects(data.projects);
        setBridgeOnline(true);
      }
    } catch {
      setBridgeOnline(false);
    } finally {
      setProjectsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 2600);
    return () => window.clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    document.title = 'Antigravity Workspace — 5120×1440';
    fetchProjects();

    fetch('/api/state')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { ok?: boolean; state?: { tasks?: WorkspaceTask[]; notes?: Record<'daily' | 'build' | 'study', string>; prompts?: SavedPrompt[] } | null } | null) => {
        if (data?.ok && data.state) {
          if (Array.isArray(data.state.tasks)) setTasks(data.state.tasks);
          if (data.state.notes) setNotes((prev) => ({ ...prev, ...data.state!.notes }));
          if (Array.isArray(data.state.prompts)) setSavedPrompts(data.state.prompts);
          setDriveSynced(true);
        }
      })
      .catch(() => {})
      .finally(() => {
        stateLoadedRef.current = true;
      });
  }, [fetchProjects]);

  useEffect(() => {
    localStorage.setItem('uw.surface', JSON.stringify(surface));
  }, [surface]);

  useEffect(() => {
    localStorage.setItem('uw.tasks', JSON.stringify(tasks));
    localStorage.setItem('uw.notes', JSON.stringify(notes));
    localStorage.setItem('uw.prompts', JSON.stringify(savedPrompts));

    if (!stateLoadedRef.current || !bridgeOnline) return;
    const timer = window.setTimeout(() => {
      fetch('/api/state', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tasks, notes, prompts: savedPrompts }),
      })
        .then((res) => {
          if (res.ok) setDriveSynced(true);
        })
        .catch(() => {});
    }, 600);
    return () => window.clearTimeout(timer);
  }, [tasks, notes, savedPrompts, bridgeOnline]);

  useEffect(() => {
    localStorage.setItem('uw.sessions', JSON.stringify(completedSessions));
  }, [completedSessions]);

  useEffect(() => {
    localStorage.setItem('uw.weatherCity', JSON.stringify(weatherCity));
  }, [weatherCity]);

  useEffect(() => {
    localStorage.setItem('uw.useFahrenheit', JSON.stringify(useFahrenheit));
  }, [useFahrenheit]);

  // Pomodoro tick
  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          setCompletedSessions((c) => c + 1);
          showToast('Focus session complete.');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning]);

  // Weather
  useEffect(() => {
    let cancelled = false;
    async function loadWeather() {
      setWeather((w) => ({ ...w, loading: true, error: null }));
      try {
        const geoRes = await fetch(
          `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(weatherCity)}&count=1&language=en&format=json`
        );
        const geo = (await geoRes.json()) as {
          results?: { latitude: number; longitude: number; name: string }[];
        };
        const hit = geo.results?.[0];
        if (!hit) throw new Error('City not found');

        const unitParam = useFahrenheit ? 'fahrenheit' : 'celsius';
        const windParam = useFahrenheit ? 'mph' : 'kmh';
        const wxRes = await fetch(
          `https://api.open-meteo.com/v1/forecast?latitude=${hit.latitude}&longitude=${hit.longitude}&current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m&hourly=temperature_2m,weather_code&daily=temperature_2m_max,temperature_2m_min&temperature_unit=${unitParam}&wind_speed_unit=${windParam}&timezone=auto`
        );
        const wx = (await wxRes.json()) as {
          current: {
            temperature_2m: number;
            relative_humidity_2m: number;
            weather_code: number;
            wind_speed_10m: number;
          };
          daily: { temperature_2m_max: number[]; temperature_2m_min: number[] };
          hourly: { temperature_2m: number[]; weather_code: number[] };
        };

        const currentHour = new Date().getHours();
        const periods: WeatherPeriod[] = [3, 6, 9, 12].map((off) => {
          const idx = Math.min(currentHour + off, wx.hourly.temperature_2m.length - 1);
          const hour = (currentHour + off) % 24;
          const label =
            hour === 0 ? '12 AM' : hour < 12 ? `${hour} AM` : hour === 12 ? '12 PM' : `${hour - 12} PM`;
          return {
            label,
            temp: Math.round(wx.hourly.temperature_2m[idx] ?? 0),
            desc: weatherCodeToText(wx.hourly.weather_code[idx] ?? 0),
          };
        });

        if (!cancelled) {
          setWeather({
            city: hit.name,
            temp: Math.round(wx.current.temperature_2m),
            high: Math.round(wx.daily.temperature_2m_max[0] ?? 0),
            low: Math.round(wx.daily.temperature_2m_min[0] ?? 0),
            humidity: Math.round(wx.current.relative_humidity_2m),
            wind: Math.round(wx.current.wind_speed_10m),
            desc: weatherCodeToText(wx.current.weather_code),
            periods,
            loading: false,
            error: null,
          });
        }
      } catch (err) {
        if (!cancelled) {
          setWeather((w) => ({
            ...w,
            loading: false,
            error: err instanceof Error ? err.message : 'Weather unavailable',
          }));
        }
      }
    }
    loadWeather();
    return () => {
      cancelled = true;
    };
  }, [weatherCity, useFahrenheit]);

  const activeSurfaceObj = SURFACES.find((s) => s.id === surface) ?? SURFACES[0];
  const q = searchQuery.trim().toLowerCase();

  const filteredTasks = useMemo(
    () => tasks.filter((t) => t.lane === activeLane && (!q || t.title.toLowerCase().includes(q))),
    [tasks, activeLane, q]
  );

  const filteredProjects = useMemo(
    () =>
      projects.filter((p) => {
        if (projectFilter !== 'all' && p.category !== projectFilter) return false;
        if (q && !p.name.toLowerCase().includes(q)) return false;
        return true;
      }),
    [projects, projectFilter, q]
  );

  const studyCount = useMemo(() => projects.filter((p) => p.category === 'study').length, [projects]);
  const projectCount = projects.length - studyCount;

  const openLocalTarget = async (
    targetPath: string,
    action: 'antigravity' | 'explorer' | 'terminal' | 'run'
  ) => {
    try {
      const res = await fetch('/api/open', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ path: targetPath, action }),
      });
      const data = (await res.json()) as { ok?: boolean; message?: string };
      showToast(data.message ?? (data.ok ? 'Opened.' : 'Failed to open.'));
    } catch {
      showToast('Local workspace bridge unreachable.');
    }
  };

  const triggerSnapPreset = async (presetId: string, presetName: string) => {
    try {
      const res = await fetch(`/api/snap?preset=${encodeURIComponent(presetId)}`, {
        method: 'POST',
      });
      const data = (await res.json()) as { ok?: boolean; snapped?: number; message?: string };
      if (data.ok) {
        showToast(`${presetName}: arranged ${data.snapped ?? 0} window(s) on 5120×1440.`);
      } else {
        showToast(data.message ?? 'Snap failed.');
      }
    } catch {
      showToast('Window snap bridge unreachable.');
    }
  };

  const handleAddTask = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newTaskTitle.trim();
    if (!trimmed) return;
    setTasks((prev) => [
      { id: `t-${Date.now()}`, title: trimmed, lane: activeLane, priority: newTaskPriority },
      ...prev,
    ]);
    setNewTaskTitle('');
  };

  const cycleTaskLane = (id: string) => {
    setTasks((prev) =>
      prev.map((t) => {
        if (t.id !== id) return t;
        const nextLane: TaskLane = t.lane === 'active' ? 'done' : 'active';
        return { ...t, lane: nextLane };
      })
    );
  };

  const deleteTask = (id: string) => {
    setTasks((prev) => prev.filter((t) => t.id !== id));
  };

  const handleSavePrompt = () => {
    const body = promptDraft.trim();
    if (!body) return;
    const label = promptLabel.trim() || `Prompt ${savedPrompts.length + 1}`;
    setSavedPrompts((prev) => [{ id: `pr-${Date.now()}`, label, body }, ...prev]);
    setPromptLabel('');
    showToast(`Saved "${label}" to vault.`);
  };

  const copyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      showToast(`Copied ${label}.`);
    } catch {
      showToast('Clipboard blocked by browser.');
    }
  };

  const selectTimerMode = (modeId: (typeof TIMER_MODES)[number]['id']) => {
    const found = TIMER_MODES.find((m) => m.id === modeId) ?? TIMER_MODES[0];
    setTimerModeId(found.id);
    setTimerRunning(false);
    setSecondsLeft(found.seconds);
  };

  const currentTimerTotal =
    TIMER_MODES.find((m) => m.id === timerModeId)?.seconds ?? 25 * 60;
  const timerProgress = Math.max(0, Math.min(1, 1 - secondsLeft / currentTimerTotal));
  const timerMins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const timerSecs = String(secondsLeft % 60).padStart(2, '0');
  const ringCircumference = 2 * Math.PI * 44;

  const activeNoteText = notes[noteTab];
  const wordCount = activeNoteText.trim() ? activeNoteText.trim().split(/\s+/).length : 0;

  return (
    <div
      className="uw-root"
      style={
        activeSurfaceObj.texture
          ? { backgroundImage: `url(${activeSurfaceObj.texture})` }
          : undefined
      }
    >
      <div className="uw-scrim" />

      {/* Top Studio Header */}
      <header className="uw-header">
        <div className="uw-brand">
          <span className="uw-led" data-online={bridgeOnline ? 'true' : 'false'} />
          <div className="uw-nameplate">
            <span className="uw-title">ANTIGRAVITY WORKSPACE</span>
            <span className="uw-sub">
              {projects.length} LOCAL WORKSPACES · {driveSynced ? 'DRIVE SYNCED' : 'LOCAL'}
            </span>
          </div>
        </div>

        <div className="uw-search-wrap">
          <Search size={15} className="uw-search-icon" />
          <input
            type="text"
            className="uw-search-input"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter Antigravity projects, study tools, or tasks..."
            aria-label="Filter workspace"
          />
          {searchQuery && (
            <button
              type="button"
              className="uw-clear-btn"
              onClick={() => setSearchQuery('')}
              aria-label="Clear search"
            >
              ×
            </button>
          )}
        </div>

        <div className="uw-header-right">
          <div className="uw-surface-pills" role="group" aria-label="Desk surface">
            {SURFACES.map((s) => (
              <button
                key={s.id}
                type="button"
                className={`uw-surface-btn ${surface === s.id ? 'active' : ''}`}
                onClick={() => setSurface(s.id)}
              >
                {s.label}
              </button>
            ))}
          </div>

          <div className="uw-clock">
            <span className="uw-clock-time">
              {now.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}
            </span>
            <span className="uw-clock-date">
              {now.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' })}
            </span>
          </div>
        </div>
      </header>

      {/* 3-Column Antigravity Workbench */}
      <main className="uw-grid">
        {/* LEFT WING: Tasks + Shared Studio Scratchpad */}
        <section className="uw-col uw-col-left" aria-label="Tasks and Scratchpad">
          <div className="uw-panel">
            <div className="uw-panel-head">
              <div className="uw-panel-title">
                <Check size={15} />
                <span>TASK BOARD</span>
              </div>
              <div className="uw-lane-tabs">
                {(['active', 'next', 'done'] as TaskLane[]).map((lane) => (
                  <button
                    key={lane}
                    type="button"
                    className={`uw-lane-tab ${activeLane === lane ? 'active' : ''}`}
                    onClick={() => setActiveLane(lane)}
                  >
                    {lane} ({tasks.filter((t) => t.lane === lane).length})
                  </button>
                ))}
              </div>
            </div>

            <form className="uw-task-form" onSubmit={handleAddTask}>
              <input
                type="text"
                className="uw-input"
                value={newTaskTitle}
                onChange={(e) => setNewTaskTitle(e.target.value)}
                placeholder={`Add to ${activeLane}...`}
              />
              <select
                className="uw-select"
                value={newTaskPriority}
                onChange={(e) => setNewTaskPriority(e.target.value as TaskPriority)}
                aria-label="Task priority"
              >
                <option value="high">High</option>
                <option value="med">Med</option>
                <option value="low">Low</option>
              </select>
              <button type="submit" className="uw-btn-primary" aria-label="Add task">
                <Plus size={15} />
              </button>
            </form>

            <ul className="uw-task-list">
              {filteredTasks.length === 0 ? (
                <li className="uw-empty">No tasks in {activeLane}.</li>
              ) : (
                filteredTasks.map((task) => (
                  <li key={task.id} className={`uw-task-row priority-${task.priority}`}>
                    <button
                      type="button"
                      className={`uw-task-check ${task.lane === 'done' ? 'checked' : ''}`}
                      onClick={() => cycleTaskLane(task.id)}
                      title="Toggle task status"
                    >
                      {task.lane === 'done' && <Check size={12} strokeWidth={3} />}
                    </button>
                    <span className={`uw-task-text ${task.lane === 'done' ? 'done' : ''}`}>
                      {task.title}
                    </span>
                    <span className={`uw-priority-dot ${task.priority}`} title={task.priority} />
                    <button
                      type="button"
                      className="uw-icon-btn"
                      onClick={() => deleteTask(task.id)}
                      aria-label="Delete task"
                    >
                      <Trash2 size={13} />
                    </button>
                  </li>
                ))
              )}
            </ul>
          </div>

          {/* Shared Cream-Paper Scratchpad */}
          <div className="uw-paper-pad">
            <div className="uw-paper-head">
              <div className="uw-paper-title">
                <StickyNote size={14} />
                <span>SHARED SCRATCHPAD</span>
              </div>
              <div className="uw-paper-tabs">
                {(['daily', 'build', 'study'] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    className={`uw-paper-tab ${noteTab === tab ? 'active' : ''}`}
                    onClick={() => setNoteTab(tab)}
                  >
                    {tab}
                  </button>
                ))}
              </div>
            </div>
            <textarea
              className="uw-paper-area"
              value={activeNoteText}
              onChange={(e) => setNotes((prev) => ({ ...prev, [noteTab]: e.target.value }))}
              placeholder="Write session briefs, build notes, or study commands (auto-saved to Google Drive)..."
            />
            <div className="uw-paper-foot">
              <span>
                {wordCount} words · {driveSynced ? 'Synced to workspace-state.json' : 'Local'}
              </span>
              <button
                type="button"
                className="uw-paper-action"
                onClick={() => copyText(activeNoteText, 'scratchpad')}
              >
                <Copy size={12} /> Copy
              </button>
            </div>
          </div>
        </section>

        {/* CENTER STAGE: Live Antigravity Projects & Study Tools + 5120x1440 Snap Presets */}
        <section className="uw-col uw-col-center" aria-label="Antigravity Projects and Study Tools">
          <div className="uw-panel uw-projects-panel">
            <div className="uw-panel-head">
              <div className="uw-panel-title">
                <Rocket size={15} />
                <span>ANTIGRAVITY PROJECTS &amp; STUDY TOOLS</span>
              </div>
              <div className="uw-projects-controls">
                <div className="uw-lane-tabs">
                  <button
                    type="button"
                    className={`uw-lane-tab ${projectFilter === 'all' ? 'active' : ''}`}
                    onClick={() => setProjectFilter('all')}
                  >
                    All ({projects.length})
                  </button>
                  <button
                    type="button"
                    className={`uw-lane-tab ${projectFilter === 'project' ? 'active' : ''}`}
                    onClick={() => setProjectFilter('project')}
                  >
                    Projects ({projectCount})
                  </button>
                  <button
                    type="button"
                    className={`uw-lane-tab ${projectFilter === 'study' ? 'active' : ''}`}
                    onClick={() => setProjectFilter('study')}
                  >
                    Study &amp; Certs ({studyCount})
                  </button>
                </div>
                <button
                  type="button"
                  className="uw-btn-ghost"
                  onClick={fetchProjects}
                  title="Rescan G:\My Drive\Antigravity\Projects"
                >
                  <RefreshCw size={13} /> Refresh
                </button>
              </div>
            </div>

            {projectsLoading ? (
              <div className="uw-empty">Scanning G:\My Drive\Antigravity\Projects...</div>
            ) : filteredProjects.length === 0 ? (
              <div className="uw-empty">No matching projects found.</div>
            ) : (
              <div className="uw-project-grid">
                {filteredProjects.map((proj) => (
                  <article
                    key={proj.path}
                    className={`uw-project-card ${proj.category === 'study' ? 'is-study' : ''}`}
                  >
                    <div className="uw-project-top">
                      <div className="uw-project-name-wrap">
                        {proj.category === 'study' ? (
                          <BookOpen size={14} className="uw-proj-icon study" />
                        ) : (
                          <Rocket size={14} className="uw-proj-icon" />
                        )}
                        <span className="uw-project-name" title={proj.name}>
                          {proj.name}
                        </span>
                      </div>
                      <span className="uw-project-time">
                        {formatRelativeDate(proj.modifiedMs)}
                      </span>
                    </div>

                    <div className="uw-project-badges">
                      <span className={`uw-tag ${proj.category}`}>
                        {proj.category === 'study' ? 'STUDY' : 'PROJECT'}
                      </span>
                      {proj.hasGit && <span className="uw-tag meta">GIT</span>}
                      {proj.hasPackageJson && <span className="uw-tag meta">NODE</span>}
                      {proj.launcherLabel && (
                        <span className="uw-tag launcher" title={proj.launcherLabel}>
                          {proj.launcherLabel}
                        </span>
                      )}
                    </div>

                    <div className="uw-project-actions">
                      <button
                        type="button"
                        className="uw-btn-primary uw-act-main"
                        onClick={() => openLocalTarget(proj.path, 'antigravity')}
                      >
                        Antigravity
                      </button>
                      {proj.launcher && (
                        <button
                          type="button"
                          className="uw-btn-ghost"
                          onClick={() => openLocalTarget(proj.launcher!, 'run')}
                          title={`Run ${proj.launcherLabel}`}
                        >
                          <Play size={12} /> Run
                        </button>
                      )}
                      <button
                        type="button"
                        className="uw-icon-btn"
                        onClick={() => openLocalTarget(proj.path, 'terminal')}
                        title="Open PowerShell here"
                        aria-label={`Open terminal in ${proj.name}`}
                      >
                        <Terminal size={13} />
                      </button>
                      <button
                        type="button"
                        className="uw-icon-btn"
                        onClick={() => openLocalTarget(proj.path, 'explorer')}
                        title="Open in Explorer"
                        aria-label={`Open folder ${proj.name}`}
                      >
                        <FolderOpen size={13} />
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>

          {/* 5120x1440 Window Layout Presets */}
          <div className="uw-panel uw-snap-panel">
            <div className="uw-panel-head">
              <div className="uw-panel-title">
                <Monitor size={15} />
                <span>5120×1440 WINDOW SNAP PRESETS</span>
              </div>
              <span className={`uw-bridge-pill ${bridgeOnline ? 'online' : 'offline'}`}>
                {bridgeOnline ? 'Snap Bridge Ready' : 'Offline'}
              </span>
            </div>

            <div className="uw-preset-grid">
              {LAYOUT_PRESETS.map((preset) => {
                const Icon = preset.icon;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    className="uw-preset-card"
                    onClick={() => triggerSnapPreset(preset.id, preset.name)}
                  >
                    <div className="uw-preset-diagram" aria-hidden="true">
                      {preset.zones.map((pct, i) => (
                        <span
                          key={i}
                          className="uw-preset-zone"
                          style={{ flexBasis: `${pct}%` }}
                        />
                      ))}
                    </div>
                    <div className="uw-preset-meta">
                      <Icon size={14} />
                      <span className="uw-preset-name">{preset.name}</span>
                    </div>
                    <span className="uw-preset-detail">{preset.detail}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* RIGHT WING: Prompt Vault + Focus Timer + Live Weather */}
        <section className="uw-col uw-col-right" aria-label="Prompt Vault, Timer, and Weather">
          {/* Prompt & Brief Vault */}
          <div className="uw-panel uw-vault-panel">
            <div className="uw-panel-head">
              <div className="uw-panel-title">
                <Sparkles size={15} />
                <span>PROMPT &amp; BRIEF VAULT</span>
              </div>
              <div className="uw-vault-actions">
                <button
                  type="button"
                  className="uw-btn-ghost"
                  onClick={() => copyText(promptDraft, 'prompt')}
                  disabled={!promptDraft.trim()}
                >
                  <Copy size={13} /> Copy
                </button>
                <button
                  type="button"
                  className="uw-btn-primary"
                  onClick={handleSavePrompt}
                  disabled={!promptDraft.trim()}
                >
                  Save
                </button>
              </div>
            </div>

            <div className="uw-vault-composer">
              <input
                type="text"
                className="uw-input"
                value={promptLabel}
                onChange={(e) => setPromptLabel(e.target.value)}
                placeholder="Template label..."
              />
              <textarea
                className="uw-prompt-area"
                value={promptDraft}
                onChange={(e) => setPromptDraft(e.target.value)}
                placeholder="Draft a reusable Antigravity prompt, study drill, or command..."
              />
            </div>

            <div className="uw-vault-chips">
              {savedPrompts.map((p) => (
                <div key={p.id} className="uw-vault-item">
                  <button
                    type="button"
                    className="uw-vault-load"
                    onClick={() => {
                      setPromptDraft(p.body);
                      setPromptLabel(p.label);
                    }}
                    title={p.body}
                  >
                    <span className="uw-vault-item-title">{p.label}</span>
                    <span className="uw-vault-item-preview">{p.body}</span>
                  </button>
                  <button
                    type="button"
                    className="uw-icon-btn"
                    onClick={() => copyText(p.body, p.label)}
                    aria-label={`Copy ${p.label}`}
                  >
                    <Copy size={13} />
                  </button>
                  <button
                    type="button"
                    className="uw-icon-btn"
                    onClick={() =>
                      setSavedPrompts((prev) => prev.filter((item) => item.id !== p.id))
                    }
                    aria-label={`Delete ${p.label}`}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Focus Timer */}
          <div className="uw-panel uw-timer-panel">
            <div className="uw-panel-head">
              <div className="uw-panel-title">
                <Clock size={15} />
                <span>FOCUS TIMER</span>
              </div>
              <span className="uw-session-badge">{completedSessions} DONE</span>
            </div>

            <div className="uw-timer-modes">
              {TIMER_MODES.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  className={`uw-lane-tab ${timerModeId === m.id ? 'active' : ''}`}
                  onClick={() => selectTimerMode(m.id)}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <div className="uw-timer-body">
              <div className="uw-timer-ring-wrap">
                <svg viewBox="0 0 104 104" className="uw-timer-svg" aria-hidden="true">
                  <circle cx="52" cy="52" r="44" className="uw-ring-track" />
                  <circle
                    cx="52"
                    cy="52"
                    r="44"
                    className="uw-ring-fill"
                    strokeDasharray={ringCircumference}
                    strokeDashoffset={ringCircumference * (1 - timerProgress)}
                  />
                </svg>
                <span className="uw-timer-readout">
                  {timerMins}:{timerSecs}
                </span>
              </div>

              <div className="uw-timer-controls">
                <button
                  type="button"
                  className="uw-btn-primary uw-timer-play"
                  onClick={() => setTimerRunning((r) => !r)}
                >
                  {timerRunning ? <Pause size={15} /> : <Play size={15} />}
                  <span>{timerRunning ? 'Pause' : 'Start'}</span>
                </button>
                <button
                  type="button"
                  className="uw-btn-ghost"
                  onClick={() => selectTimerMode(timerModeId)}
                  aria-label="Reset timer"
                >
                  <RotateCcw size={14} /> Reset
                </button>
              </div>
            </div>
          </div>

          {/* Live Weather */}
          <div className="uw-panel uw-weather-panel">
            <div className="uw-panel-head">
              <div className="uw-panel-title">
                <Cloud size={15} />
                <span>WEATHER</span>
              </div>
              <div className="uw-weather-controls">
                <button
                  type="button"
                  className="uw-btn-ghost"
                  onClick={() => setUseFahrenheit((f) => !f)}
                >
                  {useFahrenheit ? '°F' : '°C'}
                </button>
                <button
                  type="button"
                  className="uw-btn-ghost"
                  onClick={() => {
                    setCityInput(weatherCity);
                    setEditingCity((v) => !v);
                  }}
                >
                  City
                </button>
              </div>
            </div>

            {editingCity && (
              <form
                className="uw-inline-add"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (cityInput.trim()) {
                    setWeatherCity(cityInput.trim());
                    setEditingCity(false);
                  }
                }}
              >
                <input
                  className="uw-input"
                  value={cityInput}
                  onChange={(e) => setCityInput(e.target.value)}
                  placeholder="Enter city..."
                />
                <button type="submit" className="uw-btn-primary">
                  Set
                </button>
              </form>
            )}

            {weather.error ? (
              <div className="uw-empty">{weather.error}</div>
            ) : (
              <>
                <div className="uw-weather-main">
                  <div>
                    <div className="uw-weather-city">{weather.city}</div>
                    <div className="uw-weather-desc">
                      {weather.loading ? 'Updating...' : weather.desc}
                    </div>
                  </div>
                  <div className="uw-weather-temp">
                    {weather.temp}°{useFahrenheit ? 'F' : 'C'}
                  </div>
                </div>

                <div className="uw-weather-stats">
                  <span>
                    H {weather.high}° / L {weather.low}°
                  </span>
                  <span>
                    <Droplets size={12} /> {weather.humidity}%
                  </span>
                  <span>
                    <Wind size={12} /> {weather.wind} {useFahrenheit ? 'mph' : 'km/h'}
                  </span>
                </div>

                <div className="uw-weather-periods">
                  {weather.periods.map((p) => (
                    <div key={p.label} className="uw-period-cell">
                      <span className="uw-period-time">{p.label}</span>
                      <span className="uw-period-temp">{p.temp}°</span>
                      <span className="uw-period-desc">{p.desc}</span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </section>
      </main>

      {toast && (
        <div className="uw-toast" role="status">
          <RefreshCw size={13} />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}
