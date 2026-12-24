import { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  CheckSquare,
  ChevronRight,
  Clock,
  Copy,
  Download,
  ExternalLink,
  Flame,
  FolderKanban,
  GraduationCap,
  Layers,
  Minus,
  Pause,
  Pencil,
  Play,
  Plus,
  RotateCcw,
  Settings2,
  Sliders,
  Sparkles,
  Square,
  Terminal,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import './personal-widgets.css';

export type PersonalWidgetKind =
  | 'rhel10-drill'
  | 'project-hub'
  | 'focus-timer'
  | 'habit-tracker'
  | 'goal-counter'
  | 'ollama-prompts'
  | 'pinboard';

export type WidgetAccent = 'crimson' | 'brass' | 'emerald' | 'cobalt' | 'amber' | 'titanium';
export type WidgetSize = 'compact' | 'wide';

export interface ProjectLinkItem {
  id: string;
  label: string;
  tag: string;
  target: string;
}

export interface HabitItem {
  id: string;
  label: string;
  done: boolean;
}

export interface PromptItem {
  id: string;
  label: string;
  prompt: string;
}

export interface PersonalWidgetConfig {
  id: string;
  kind: PersonalWidgetKind;
  title: string;
  subtitle: string;
  accent: WidgetAccent;
  size: WidgetSize;
  enabled: boolean;
  examDateIso?: string;
  drillIndex?: number;
  masteredIds?: string[];
  projects?: ProjectLinkItem[];
  timerPresetMinutes?: number;
  habits?: HabitItem[];
  habitsDate?: string;
  counterValue?: number;
  counterTarget?: number;
  counterStep?: number;
  counterUnit?: string;
  ollamaModel?: string;
  prompts?: PromptItem[];
  pinText?: string;
}

interface RhelDrillCard {
  id: string;
  topic: string;
  q: string;
  cmd: string;
  note: string;
}

const RHEL10_DRILLS: RhelDrillCard[] = [
  {
    id: 'quadlet',
    topic: 'RHEL 10 · Podman Quadlets',
    q: 'Where do rootless user Quadlet .container unit files live in RHEL 10?',
    cmd: '~/.config/containers/systemd/<name>.container && systemctl --user daemon-reload',
    note: 'Replaces deprecated podman generate systemd in RHEL 10.',
  },
  {
    id: 'selinux-port',
    topic: 'SELinux · Ports',
    q: 'Authorize HTTP daemon (httpd) to bind to non-standard TCP port 82:',
    cmd: 'semanage port -a -t http_port_t -p tcp 82',
    note: 'Pair with firewall-cmd --permanent --add-port=82/tcp && firewall-cmd --reload.',
  },
  {
    id: 'lvm-extend',
    topic: 'Storage · LVM Online Resize',
    q: 'Extend lv_app by +1G and grow its XFS/ext4 filesystem in one command:',
    cmd: 'lvextend -r -L +1G /dev/vg_data/lv_app',
    note: 'The -r (--resizefs) flag automatically calls xfs_growfs or resize2fs.',
  },
  {
    id: 'nmcli-static',
    topic: 'Networking · nmcli',
    q: 'Set static IPv4 172.25.250.11/24, gateway, DNS and bring connection up:',
    cmd: 'nmcli con mod eth0 ipv4.method manual ipv4.addresses 172.25.250.11/24 ipv4.gateway 172.25.250.254 ipv4.dns 172.25.250.220 && nmcli con up eth0',
    note: 'Always verify with ip addr show and ip route show.',
  },
  {
    id: 'sgid-collab',
    topic: 'Permissions · SGID',
    q: 'Make /common/admin inherit group sysadmin and block others:',
    cmd: 'chown :sysadmin /common/admin && chmod 2770 /common/admin',
    note: 'Leading 2 sets the SGID bit so new files inherit the group.',
  },
  {
    id: 'autofs-indirect',
    topic: 'NFS · Autofs',
    q: 'Enable wildcard indirect automount for NFS home directories:',
    cmd: '* -rw,sync workstation.lab.example.com:/ourhome/&',
    note: 'Add /ourhome /etc/auto.home in /etc/auto.master.d/home.autofs and enable --now autofs.',
  },
  {
    id: 'rd-break',
    topic: 'Boot · Root Password Recovery',
    q: 'Reset root password from initramfs (rd.break / init=/bin/sh):',
    cmd: 'mount -o remount,rw /sysroot && chroot /sysroot && passwd root && touch /.autorelabel',
    note: 'Never skip touch /.autorelabel or SELinux will block login after reboot.',
  },
  {
    id: 'flatpak-user',
    topic: 'RHEL 10 · Flatpak',
    q: 'Add a user-scoped Flatpak remote and install an app without root:',
    cmd: 'flatpak remote-add --user --if-not-exists flathub https://dl.flathub.org/repo/flathub.flatpakrepo',
    note: 'New RHCSA EX200 v10 objective: manage user Flatpak remotes and apps.',
  },
  {
    id: 'acl-fstab',
    topic: 'Permissions · POSIX ACL',
    q: 'Grant harry rw and deny natasha all access on /var/tmp/fstab:',
    cmd: 'setfacl -m u:harry:rw,u:natasha:--- /var/tmp/fstab',
    note: 'Verify with getfacl /var/tmp/fstab.',
  },
  {
    id: 'systemd-timer',
    topic: 'Automation · Systemd Timers',
    q: 'List all active systemd timers and verify next trigger time:',
    cmd: 'systemctl list-timers --all',
    note: 'Remember to enable --now <name>.timer (not just the .service).',
  },
  {
    id: 'find-suid',
    topic: 'Scripting · find + SUID',
    q: 'Find files under /usr between 30k and 50k with SUID bit set:',
    cmd: 'find /usr -type f -size +30k -size -50k -perm -4000 > /root/myoutput',
    note: 'Check permissions with ls -l and make script executable via chmod +x.',
  },
  {
    id: 'tuned-profile',
    topic: 'Performance · Tuned',
    q: 'Inspect recommended tuned profile and activate it persistently:',
    cmd: 'tuned-adm recommend && tuned-adm profile virtual-guest && tuned-adm active',
    note: 'Make sure tuned.service is enabled and active.',
  },
  {
    id: 'chrony-sync',
    topic: 'Time · Chrony NTP',
    q: 'Verify active NTP sync sources after editing /etc/chrony.conf:',
    cmd: 'systemctl enable --now chronyd && chronyc sources -v',
    note: 'Look for ^* indicating the active synced peer.',
  },
  {
    id: 'tar-bzip2',
    topic: 'Archives · tar',
    q: 'Create a bzip2 compressed archive of /etc at /home/backup.tar.bz2:',
    cmd: 'tar -cjf /home/backup.tar.bz2 /etc',
    note: '-z = gzip (.gz), -j = bzip2 (.bz2), -J = xz (.xz).',
  },
];

const STORAGE_KEY = 'cham.personalWidgets.v1';

const ACCENT_META: Record<WidgetAccent, { label: string; hex: string }> = {
  crimson: { label: 'Red Hat Crimson', hex: '#E05A5A' },
  brass: { label: 'Studio Brass', hex: '#C9A45C' },
  emerald: { label: 'Terminal Green', hex: '#38D185' },
  cobalt: { label: 'Cobalt Blue', hex: '#4A8FE7' },
  amber: { label: 'Hardware Amber', hex: '#E5A93C' },
  titanium: { label: 'Anodized Slate', hex: '#94A3B8' },
};

const todayIso = () => new Date().toISOString().slice(0, 10);

export const DEFAULT_PERSONAL_WIDGETS: PersonalWidgetConfig[] = [
  {
    id: 'w-rhel10-drill',
    kind: 'rhel10-drill',
    title: 'RHEL 10 EX200 Drill',
    subtitle: 'RHCSA v10 Daily Prep',
    accent: 'crimson',
    size: 'wide',
    enabled: true,
    examDateIso: '2027-02-01',
    drillIndex: 0,
    masteredIds: [],
  },
  {
    id: 'w-project-hub',
    kind: 'project-hub',
    title: 'My Project Hub',
    subtitle: '1-Click Workspaces',
    accent: 'brass',
    size: 'wide',
    enabled: true,
    projects: [
      {
        id: 'p1',
        label: 'RHEL 10 3D Studio',
        tag: 'EX200',
        target: 'g:\\My Drive\\Antigravity\\Projects\\rhcsa-rhel10-3d-studio',
      },
      {
        id: 'p2',
        label: 'RHCSA Exam200 Labs',
        tag: 'Labs',
        target: 'g:\\My Drive\\Antigravity\\Projects\\RHCSA Exam200',
      },
      {
        id: 'p3',
        label: 'Choogle Portal',
        tag: 'Search',
        target: 'g:\\My Drive\\Antigravity\\Projects\\Choogle',
      },
      {
        id: 'p4',
        label: 'ROG Ally Sync',
        tag: 'Handheld',
        target: 'g:\\My Drive\\Antigravity\\Projects\\Rog Ally',
      },
      {
        id: 'p5',
        label: 'Ollama Local AI',
        tag: 'LLM',
        target: 'g:\\My Drive\\Antigravity\\Projects\\ollama',
      },
      {
        id: 'p6',
        label: 'Learning Studio',
        tag: '3D Hub',
        target: 'g:\\My Drive\\Antigravity\\Projects\\Learning Studio',
      },
    ],
  },
  {
    id: 'w-focus-timer',
    kind: 'focus-timer',
    title: 'Lab & Exam Timer',
    subtitle: 'Pomodoro / 3h EX200',
    accent: 'amber',
    size: 'compact',
    enabled: true,
    timerPresetMinutes: 25,
  },
  {
    id: 'w-habits',
    kind: 'habit-tracker',
    title: 'Daily Routine',
    subtitle: 'Automate My Day',
    accent: 'emerald',
    size: 'compact',
    enabled: true,
    habitsDate: todayIso(),
    habits: [
      { id: 'h1', label: '30m RHEL 10 Terminal Lab', done: false },
      { id: 'h2', label: 'Fitbit Air / Movement Goal', done: false },
      { id: 'h3', label: 'Email & Drive Organizer Check', done: false },
      { id: 'h4', label: 'YouTube Shorts / Studio Clip', done: false },
    ],
  },
  {
    id: 'w-goal-counter',
    kind: 'goal-counter',
    title: 'EX200 Labs Cleared',
    subtitle: '30-Quest Readiness',
    accent: 'cobalt',
    size: 'compact',
    enabled: true,
    counterValue: 4,
    counterTarget: 30,
    counterStep: 1,
    counterUnit: 'labs',
  },
  {
    id: 'w-pinboard',
    kind: 'pinboard',
    title: 'Lab Cheat Pinboard',
    subtitle: 'Quick Reference',
    accent: 'titanium',
    size: 'compact',
    enabled: true,
    pinText:
      'node1: 172.25.250.10 | node2: 172.25.250.11\nGW: 172.25.250.254 | DNS: 172.25.250.220\nPass: atenorth | Registry: admin / admin123',
  },
];

const WIDGET_TEMPLATES: Array<{
  kind: PersonalWidgetKind;
  name: string;
  desc: string;
  accent: WidgetAccent;
}> = [
  {
    kind: 'rhel10-drill',
    name: 'RHEL 10 Exam Drill',
    desc: 'Exam countdown + interactive EX200 command flashcards',
    accent: 'crimson',
  },
  {
    kind: 'project-hub',
    name: 'Project Quick Hub',
    desc: 'Customizable launch buttons for folders, apps, or URLs',
    accent: 'brass',
  },
  {
    kind: 'focus-timer',
    name: 'Focus / Exam Timer',
    desc: '25m study, 50m deep lab, or 180m full EX200 countdown',
    accent: 'amber',
  },
  {
    kind: 'habit-tracker',
    name: 'Daily Routine Tracker',
    desc: 'Editable daily checklist that auto-resets each morning',
    accent: 'emerald',
  },
  {
    kind: 'goal-counter',
    name: 'Goal / Score Counter',
    desc: 'Track labs, Bing score, workouts, or any custom target',
    accent: 'cobalt',
  },
  {
    kind: 'ollama-prompts',
    name: 'Ollama Quick Prompts',
    desc: 'One-tap favorite AI prompts for local Ollama or clipboard',
    accent: 'emerald',
  },
  {
    kind: 'pinboard',
    name: 'Pinboard Note Card',
    desc: 'Pin IPs, subnet tables, commands, or quick reminders',
    accent: 'titanium',
  },
];

function createTemplateWidget(kind: PersonalWidgetKind): PersonalWidgetConfig {
  const id = `w-${kind}-${Date.now().toString(36)}`;
  switch (kind) {
    case 'rhel10-drill':
      return {
        id,
        kind,
        title: 'RHEL 10 EX200 Drill',
        subtitle: 'RHCSA v10 Daily Prep',
        accent: 'crimson',
        size: 'wide',
        enabled: true,
        examDateIso: '2027-02-01',
        drillIndex: 0,
        masteredIds: [],
      };
    case 'project-hub':
      return {
        id,
        kind,
        title: 'Custom Shortcut Hub',
        subtitle: 'Apps & Folders',
        accent: 'brass',
        size: 'wide',
        enabled: true,
        projects: [
          { id: 'p-new', label: 'New Shortcut', tag: 'Link', target: 'https://github.com' },
        ],
      };
    case 'focus-timer':
      return {
        id,
        kind,
        title: 'Focus Timer',
        subtitle: 'Study Session',
        accent: 'amber',
        size: 'compact',
        enabled: true,
        timerPresetMinutes: 25,
      };
    case 'habit-tracker':
      return {
        id,
        kind,
        title: 'Daily Habits',
        subtitle: 'Check-In',
        accent: 'emerald',
        size: 'compact',
        enabled: true,
        habitsDate: todayIso(),
        habits: [{ id: 'h-new', label: 'Daily study block', done: false }],
      };
    case 'goal-counter':
      return {
        id,
        kind,
        title: 'Custom Goal',
        subtitle: 'Progress Tracker',
        accent: 'cobalt',
        size: 'compact',
        enabled: true,
        counterValue: 0,
        counterTarget: 10,
        counterStep: 1,
        counterUnit: 'pts',
      };
    case 'ollama-prompts':
      return {
        id,
        kind,
        title: 'Ollama Prompts',
        subtitle: 'Local LLM Shortcuts',
        accent: 'emerald',
        size: 'wide',
        enabled: true,
        ollamaModel: 'llama3.2',
        prompts: [
          {
            id: 'pr1',
            label: 'Quiz: Podman Quadlets',
            prompt: 'Give me 3 hands-on RHEL 10 RHCSA Podman Quadlet tasks with exact solution commands.',
          },
          {
            id: 'pr2',
            label: 'Debug SELinux Denial',
            prompt: 'List the exact RHEL 10 commands to diagnose and fix an SELinux AVC denial for httpd on port 82.',
          },
        ],
      };
    case 'pinboard':
      return {
        id,
        kind,
        title: 'Quick Pinboard',
        subtitle: 'Pinned Snippet',
        accent: 'titanium',
        size: 'compact',
        enabled: true,
        pinText: 'Pin commands, lab IPs, or reminders here.',
      };
  }
}

export function loadPersonalWidgets(): PersonalWidgetConfig[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PERSONAL_WIDGETS;
    const parsed = JSON.parse(raw) as PersonalWidgetConfig[];
    if (!Array.isArray(parsed) || parsed.length === 0) return DEFAULT_PERSONAL_WIDGETS;
    const today = todayIso();
    return parsed.map((w) => {
      if (w.kind === 'habit-tracker' && w.habitsDate && w.habitsDate !== today && w.habits) {
        return {
          ...w,
          habitsDate: today,
          habits: w.habits.map((h) => ({ ...h, done: false })),
        };
      }
      return w;
    });
  } catch {
    return DEFAULT_PERSONAL_WIDGETS;
  }
}

interface PersonalWidgetDeckProps {
  mode: 'rail' | 'studio';
  onOpenPath: (path: string) => void;
  onCopyText: (text: string) => void;
  onOpenStudio?: () => void;
  onOpenStudyQuiz?: () => void;
  onClose?: () => void;
  onToast: (msg: string) => void;
}

export function PersonalWidgetDeck({
  mode,
  onOpenPath,
  onCopyText,
  onOpenStudio,
  onOpenStudyQuiz,
  onClose,
  onToast,
}: PersonalWidgetDeckProps) {
  const [widgets, setWidgets] = useState<PersonalWidgetConfig[]>(() => loadPersonalWidgets());
  const [editingId, setEditingId] = useState<string | null>(null);
  const [addMenuOpen, setAddMenuOpen] = useState(false);
  const [revealedDrills, setRevealedDrills] = useState<Record<string, boolean>>({});
  const [timerState, setTimerState] = useState<Record<string, { secondsLeft: number; running: boolean }>>({});
  const [newItemDraft, setNewItemDraft] = useState<Record<string, string>>({});
  const [newTargetDraft, setNewTargetDraft] = useState<Record<string, string>>({});

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(widgets));
    } catch {
      // ignore storage quota errors
    }
  }, [widgets]);

  useEffect(() => {
    const hasRunning = Object.values(timerState).some((t) => t.running);
    if (!hasRunning) return;
    const id = window.setInterval(() => {
      setTimerState((prev) => {
        const next: typeof prev = {};
        for (const [k, v] of Object.entries(prev)) {
          if (!v.running) {
            next[k] = v;
          } else if (v.secondsLeft <= 1) {
            next[k] = { secondsLeft: 0, running: false };
            onToast('Focus timer complete!');
          } else {
            next[k] = { secondsLeft: v.secondsLeft - 1, running: true };
          }
        }
        return next;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerState, onToast]);

  const visibleWidgets = useMemo(() => {
    const enabled = widgets.filter((w) => w.enabled);
    return mode === 'rail' ? enabled.slice(0, 2) : widgets;
  }, [widgets, mode]);

  const updateWidget = (id: string, patch: Partial<PersonalWidgetConfig>) => {
    setWidgets((prev) => prev.map((w) => (w.id === id ? { ...w, ...patch } : w)));
  };

  const moveWidget = (id: string, dir: -1 | 1) => {
    setWidgets((prev) => {
      const idx = prev.findIndex((w) => w.id === id);
      if (idx < 0) return prev;
      const target = idx + dir;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      const [item] = copy.splice(idx, 1);
      copy.splice(target, 0, item);
      return copy;
    });
  };

  const deleteWidget = (id: string) => {
    setWidgets((prev) => prev.filter((w) => w.id !== id));
    if (editingId === id) setEditingId(null);
    onToast('Widget removed');
  };

  const addWidget = (kind: PersonalWidgetKind) => {
    const created = createTemplateWidget(kind);
    setWidgets((prev) => [created, ...prev]);
    setEditingId(created.id);
    setAddMenuOpen(false);
    onToast(`Added ${created.title}`);
  };

  const exportConfig = () => {
    const json = JSON.stringify(widgets, null, 2);
    onCopyText(json);
    onToast('Widget layout JSON copied to clipboard');
  };

  const importConfig = async () => {
    try {
      const text = await navigator.clipboard.readText();
      const parsed = JSON.parse(text) as PersonalWidgetConfig[];
      if (!Array.isArray(parsed) || parsed.length === 0) {
        onToast('Clipboard does not contain valid widget JSON');
        return;
      }
      setWidgets(parsed);
      onToast(`Imported ${parsed.length} widgets`);
    } catch {
      onToast('Copy valid widget JSON first, then tap Import');
    }
  };

  const resetPresets = () => {
    setWidgets(DEFAULT_PERSONAL_WIDGETS);
    setEditingId(null);
    onToast('Reset to Chase presets');
  };

  const formatClock = (totalSec: number) => {
    const hrs = Math.floor(totalSec / 3600);
    const mins = Math.floor((totalSec % 3600) / 60);
    const secs = totalSec % 60;
    const pad = (n: number) => String(n).padStart(2, '0');
    return hrs > 0 ? `${pad(hrs)}:${pad(mins)}:${pad(secs)}` : `${pad(mins)}:${pad(secs)}`;
  };

  const daysUntil = (iso?: string) => {
    if (!iso) return null;
    const target = new Date(`${iso}T00:00:00`).getTime();
    if (Number.isNaN(target)) return null;
    const diff = Math.ceil((target - Date.now()) / (1000 * 60 * 60 * 24));
    return diff;
  };

  const renderWidgetBody = (w: PersonalWidgetConfig) => {
    switch (w.kind) {
      case 'rhel10-drill': {
        const idx = (w.drillIndex ?? 0) % RHEL10_DRILLS.length;
        const card = RHEL10_DRILLS[idx];
        const revealed = Boolean(revealedDrills[w.id]);
        const mastered = w.masteredIds ?? [];
        const isMastered = mastered.includes(card.id);
        const days = daysUntil(w.examDateIso);
        return (
          <div className="pw-drill">
            <div className="pw-drill-meta">
              <span className="pw-pill">{card.topic}</span>
              <span className="pw-countdown tabular">
                {days !== null ? (days >= 0 ? `T-${days}d to EX200` : 'Exam Day') : 'Set date'} · {mastered.length}/{RHEL10_DRILLS.length}
              </span>
            </div>
            <p className="pw-drill-q">{card.q}</p>
            {revealed ? (
              <div className="pw-drill-answer">
                <code>{card.cmd}</code>
                <span className="pw-drill-note">{card.note}</span>
              </div>
            ) : (
              <button
                type="button"
                className="pw-reveal-btn"
                onClick={() => setRevealedDrills((r) => ({ ...r, [w.id]: true }))}
              >
                <Terminal size={13} />
                <span>Reveal RHEL 10 Command</span>
              </button>
            )}
            <div className="pw-row-actions">
              <button
                type="button"
                className="pw-chip-btn"
                onClick={() => {
                  onCopyText(card.cmd);
                  onToast('Command copied');
                }}
              >
                <Copy size={12} /> Copy
              </button>
              <button
                type="button"
                className={`pw-chip-btn ${isMastered ? 'active' : ''}`}
                onClick={() => {
                  const next = isMastered
                    ? mastered.filter((m) => m !== card.id)
                    : [...mastered, card.id];
                  updateWidget(w.id, { masteredIds: next });
                }}
              >
                <Check size={12} /> {isMastered ? 'Mastered' : 'Mark Done'}
              </button>
              <button
                type="button"
                className="pw-chip-btn primary"
                onClick={() => {
                  setRevealedDrills((r) => ({ ...r, [w.id]: false }));
                  updateWidget(w.id, { drillIndex: (idx + 1) % RHEL10_DRILLS.length });
                }}
              >
                Next <ChevronRight size={12} />
              </button>
              {onOpenStudyQuiz && (
                <button type="button" className="pw-chip-btn" onClick={onOpenStudyQuiz}>
                  <GraduationCap size={12} /> Quiz
                </button>
              )}
            </div>
          </div>
        );
      }

      case 'project-hub': {
        const items = w.projects ?? [];
        return (
          <div className="pw-projects">
            <div className="pw-project-grid">
              {items.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className="pw-project-tile"
                  onClick={() => onOpenPath(item.target)}
                  title={item.target}
                >
                  <span className="pw-project-name">{item.label}</span>
                  <span className="pw-project-tag">
                    {item.tag} <ExternalLink size={10} />
                  </span>
                </button>
              ))}
            </div>
          </div>
        );
      }

      case 'focus-timer': {
        const presetSec = (w.timerPresetMinutes ?? 25) * 60;
        const st = timerState[w.id] ?? { secondsLeft: presetSec, running: false };
        return (
          <div className="pw-timer">
            <div className="pw-timer-readout tabular">{formatClock(st.secondsLeft)}</div>
            <div className="pw-timer-presets">
              {[25, 50, 180].map((mins) => (
                <button
                  key={mins}
                  type="button"
                  className={`pw-chip-btn ${w.timerPresetMinutes === mins ? 'active' : ''}`}
                  onClick={() => {
                    updateWidget(w.id, { timerPresetMinutes: mins });
                    setTimerState((prev) => ({
                      ...prev,
                      [w.id]: { secondsLeft: mins * 60, running: false },
                    }));
                  }}
                >
                  {mins === 180 ? '3h Exam' : `${mins}m`}
                </button>
              ))}
            </div>
            <div className="pw-row-actions">
              <button
                type="button"
                className="pw-chip-btn primary"
                onClick={() =>
                  setTimerState((prev) => ({
                    ...prev,
                    [w.id]: { secondsLeft: st.secondsLeft || presetSec, running: !st.running },
                  }))
                }
              >
                {st.running ? <Pause size={12} /> : <Play size={12} />}
                {st.running ? 'Pause' : 'Start'}
              </button>
              <button
                type="button"
                className="pw-chip-btn"
                onClick={() =>
                  setTimerState((prev) => ({
                    ...prev,
                    [w.id]: { secondsLeft: presetSec, running: false },
                  }))
                }
              >
                <RotateCcw size={12} /> Reset
              </button>
            </div>
          </div>
        );
      }

      case 'habit-tracker': {
        const habits = w.habits ?? [];
        const doneCount = habits.filter((h) => h.done).length;
        return (
          <div className="pw-habits">
            <div className="pw-habit-progress tabular">
              <Flame size={12} /> {doneCount}/{habits.length} completed today
            </div>
            <div className="pw-habit-list">
              {habits.map((h) => (
                <button
                  key={h.id}
                  type="button"
                  className={`pw-habit-row ${h.done ? 'done' : ''}`}
                  onClick={() =>
                    updateWidget(w.id, {
                      habits: habits.map((item) =>
                        item.id === h.id ? { ...item, done: !item.done } : item
                      ),
                    })
                  }
                >
                  {h.done ? <CheckSquare size={14} /> : <Square size={14} />}
                  <span>{h.label}</span>
                </button>
              ))}
            </div>
          </div>
        );
      }

      case 'goal-counter': {
        const val = w.counterValue ?? 0;
        const target = Math.max(1, w.counterTarget ?? 10);
        const step = w.counterStep ?? 1;
        const pct = Math.min(100, Math.round((val / target) * 100));
        return (
          <div className="pw-counter">
            <div className="pw-counter-top">
              <span className="pw-counter-num tabular">
                {val} <small>/ {target} {w.counterUnit ?? ''}</small>
              </span>
              <span className="pw-counter-pct tabular">{pct}%</span>
            </div>
            <div className="pw-progress-track">
              <div className="pw-progress-fill" style={{ width: `${pct}%` }} />
            </div>
            <div className="pw-row-actions">
              <button
                type="button"
                className="pw-chip-btn"
                onClick={() => updateWidget(w.id, { counterValue: Math.max(0, val - step) })}
              >
                <Minus size={12} /> {step}
              </button>
              <button
                type="button"
                className="pw-chip-btn primary"
                onClick={() => updateWidget(w.id, { counterValue: val + step })}
              >
                <Plus size={12} /> {step}
              </button>
              <button
                type="button"
                className="pw-chip-btn"
                onClick={() => updateWidget(w.id, { counterValue: 0 })}
              >
                <RotateCcw size={12} />
              </button>
            </div>
          </div>
        );
      }

      case 'ollama-prompts': {
        const prompts = w.prompts ?? [];
        return (
          <div className="pw-prompts">
            {prompts.map((p) => (
              <button
                key={p.id}
                type="button"
                className="pw-prompt-row"
                onClick={() => {
                  onCopyText(p.prompt);
                  onToast(`Copied prompt: ${p.label}`);
                }}
              >
                <Sparkles size={12} />
                <div className="pw-prompt-copy">
                  <strong>{p.label}</strong>
                  <span>{p.prompt}</span>
                </div>
                <Copy size={12} />
              </button>
            ))}
          </div>
        );
      }

      case 'pinboard': {
        return (
          <div className="pw-pinboard">
            <textarea
              className="pw-pin-area"
              value={w.pinText ?? ''}
              onChange={(e) => updateWidget(w.id, { pinText: e.target.value })}
              rows={3}
              aria-label={`${w.title} notes`}
            />
            <button
              type="button"
              className="pw-chip-btn"
              onClick={() => {
                onCopyText(w.pinText ?? '');
                onToast('Pinboard copied');
              }}
            >
              <Copy size={12} /> Copy Snippet
            </button>
          </div>
        );
      }
    }
  };

  const renderWidgetEditor = (w: PersonalWidgetConfig) => {
    const draftLabel = newItemDraft[w.id] ?? '';
    const draftTarget = newTargetDraft[w.id] ?? '';

    return (
      <div className="pw-editor">
        <div className="pw-field-row">
          <label>
            <span>Title</span>
            <input
              type="text"
              value={w.title}
              onChange={(e) => updateWidget(w.id, { title: e.target.value })}
            />
          </label>
          <label>
            <span>Subtitle</span>
            <input
              type="text"
              value={w.subtitle}
              onChange={(e) => updateWidget(w.id, { subtitle: e.target.value })}
            />
          </label>
        </div>

        <div className="pw-field-row">
          <div className="pw-swatch-group">
            <span className="pw-label-sm">Accent</span>
            <div className="pw-swatches">
              {(Object.keys(ACCENT_META) as WidgetAccent[]).map((acc) => (
                <button
                  key={acc}
                  type="button"
                  className={`pw-swatch ${w.accent === acc ? 'active' : ''}`}
                  style={{ backgroundColor: ACCENT_META[acc].hex }}
                  onClick={() => updateWidget(w.id, { accent: acc })}
                  title={ACCENT_META[acc].label}
                  aria-label={ACCENT_META[acc].label}
                />
              ))}
            </div>
          </div>

          <div className="pw-size-group">
            <span className="pw-label-sm">Width</span>
            <div className="pw-row-actions">
              <button
                type="button"
                className={`pw-chip-btn ${w.size === 'compact' ? 'active' : ''}`}
                onClick={() => updateWidget(w.id, { size: 'compact' })}
              >
                Compact
              </button>
              <button
                type="button"
                className={`pw-chip-btn ${w.size === 'wide' ? 'active' : ''}`}
                onClick={() => updateWidget(w.id, { size: 'wide' })}
              >
                Wide
              </button>
            </div>
          </div>
        </div>

        {w.kind === 'rhel10-drill' && (
          <label className="pw-field-single">
            <span>Target Exam Date</span>
            <input
              type="date"
              value={w.examDateIso ?? ''}
              onChange={(e) => updateWidget(w.id, { examDateIso: e.target.value })}
            />
          </label>
        )}

        {w.kind === 'goal-counter' && (
          <div className="pw-field-row">
            <label>
              <span>Target</span>
              <input
                type="number"
                min={1}
                value={w.counterTarget ?? 10}
                onChange={(e) => updateWidget(w.id, { counterTarget: Number(e.target.value) || 1 })}
              />
            </label>
            <label>
              <span>Step</span>
              <input
                type="number"
                min={1}
                value={w.counterStep ?? 1}
                onChange={(e) => updateWidget(w.id, { counterStep: Number(e.target.value) || 1 })}
              />
            </label>
            <label>
              <span>Unit</span>
              <input
                type="text"
                value={w.counterUnit ?? ''}
                onChange={(e) => updateWidget(w.id, { counterUnit: e.target.value })}
              />
            </label>
          </div>
        )}

        {w.kind === 'habit-tracker' && (
          <div className="pw-list-editor">
            {(w.habits ?? []).map((h) => (
              <div key={h.id} className="pw-list-edit-row">
                <span>{h.label}</span>
                <button
                  type="button"
                  className="pw-icon-btn danger"
                  onClick={() =>
                    updateWidget(w.id, {
                      habits: (w.habits ?? []).filter((item) => item.id !== h.id),
                    })
                  }
                  aria-label={`Remove ${h.label}`}
                >
                  <Trash2 size={12} />
                </button>
              </div>
            ))}
            <div className="pw-inline-add">
              <input
                type="text"
                placeholder="Add habit..."
                value={draftLabel}
                onChange={(e) => setNewItemDraft((d) => ({ ...d, [w.id]: e.target.value }))}
              />
              <button
                type="button"
                className="pw-chip-btn primary"
                onClick={() => {
                  if (!draftLabel.trim()) return;
                  updateWidget(w.id, {
                    habits: [
                      ...(w.habits ?? []),
                      { id: `h-${Date.now().toString(36)}`, label: draftLabel.trim(), done: false },
                    ],
                  });
                  setNewItemDraft((d) => ({ ...d, [w.id]: '' }));
                }}
              >
                <Plus size={12} /> Add
              </button>
            </div>
          </div>
        )}

        {w.kind === 'project-hub' && (
          <div className="pw-list-editor">
            {(w.projects ?? []).map((p) => (
              <div key={p.id} className="pw-list-edit-row">
                <span>
                  {p.label} <small>({p.tag})</small>
                </span>
                <button
                  type="button"
                  className="pw-icon-btn danger"
                  onClick={() =>
                    updateWidget(w.id, {
                      projects: (w.projects ?? []).filter((item) => item.id !== p.id),
                    })
                  }
                  aria-label={`Remove ${p.label}`}
                >
                  <Trash2 size={12} />
                </button>
              </div>
            ))}
            <div className="pw-inline-add">
              <input
                type="text"
                placeholder="Label (e.g. AWS Lab)"
                value={draftLabel}
                onChange={(e) => setNewItemDraft((d) => ({ ...d, [w.id]: e.target.value }))}
              />
              <input
                type="text"
                placeholder="Folder path or URL"
                value={draftTarget}
                onChange={(e) => setNewTargetDraft((d) => ({ ...d, [w.id]: e.target.value }))}
              />
              <button
                type="button"
                className="pw-chip-btn primary"
                onClick={() => {
                  if (!draftLabel.trim() || !draftTarget.trim()) return;
                  updateWidget(w.id, {
                    projects: [
                      ...(w.projects ?? []),
                      {
                        id: `p-${Date.now().toString(36)}`,
                        label: draftLabel.trim(),
                        tag: 'Custom',
                        target: draftTarget.trim(),
                      },
                    ],
                  });
                  setNewItemDraft((d) => ({ ...d, [w.id]: '' }));
                  setNewTargetDraft((d) => ({ ...d, [w.id]: '' }));
                }}
              >
                <Plus size={12} /> Add
              </button>
            </div>
          </div>
        )}

        <div className="pw-editor-footer">
          <label className="pw-toggle-label">
            <input
              type="checkbox"
              checked={w.enabled}
              onChange={(e) => updateWidget(w.id, { enabled: e.target.checked })}
            />
            <span>Show on Desk Rail</span>
          </label>
          <button type="button" className="pw-chip-btn primary" onClick={() => setEditingId(null)}>
            <Check size={12} /> Done
          </button>
        </div>
      </div>
    );
  };

  if (mode === 'rail') {
    return (
      <section className="pw-rail" aria-label="Custom Personal Widgets">
        <div className="pw-rail-head">
          <span className="pw-rail-title">
            <Sliders size={12} /> MY WIDGETS
          </span>
          {onOpenStudio && (
            <button type="button" className="pw-chip-btn" onClick={onOpenStudio}>
              <Settings2 size={11} /> Customize
            </button>
          )}
        </div>
        <div className="pw-rail-list">
          {visibleWidgets.map((w) => (
            <article
              key={w.id}
              className="pw-card"
              style={{ ['--pw-accent' as string]: ACCENT_META[w.accent].hex }}
            >
              <header className="pw-card-head">
                <div>
                  <h4 className="pw-card-title">{w.title}</h4>
                  <span className="pw-card-sub">{w.subtitle}</span>
                </div>
              </header>
              {renderWidgetBody(w)}
            </article>
          ))}
        </div>
      </section>
    );
  }

  return (
    <div className="pw-studio" role="region" aria-label="Personal Widget Studio">
      <header className="pw-studio-head">
        <div className="pw-studio-brand">
          <Layers size={18} />
          <div>
            <h2>My Customizable Widgets</h2>
            <p>Tailor accent, size, order, and data for your Desktop &amp; Z Fold 6</p>
          </div>
        </div>
        <div className="pw-studio-actions">
          <button
            type="button"
            className="pw-chip-btn primary"
            onClick={() => setAddMenuOpen((o) => !o)}
          >
            <Plus size={13} /> Add Widget
          </button>
          <button type="button" className="pw-chip-btn" onClick={exportConfig} title="Copy JSON">
            <Download size={13} /> Export
          </button>
          <button type="button" className="pw-chip-btn" onClick={importConfig} title="Import from clipboard">
            <Upload size={13} /> Import
          </button>
          <button type="button" className="pw-chip-btn" onClick={resetPresets}>
            <RotateCcw size={13} /> Reset
          </button>
          {onClose && (
            <button type="button" className="pw-icon-btn" onClick={onClose} aria-label="Close Widget Studio">
              <X size={16} />
            </button>
          )}
        </div>
      </header>

      {addMenuOpen && (
        <div className="pw-template-tray">
          {WIDGET_TEMPLATES.map((tpl) => (
            <button
              key={tpl.kind}
              type="button"
              className="pw-template-card"
              style={{ ['--pw-accent' as string]: ACCENT_META[tpl.accent].hex }}
              onClick={() => addWidget(tpl.kind)}
            >
              <div className="pw-template-head">
                {tpl.kind === 'rhel10-drill' && <GraduationCap size={15} />}
                {tpl.kind === 'project-hub' && <FolderKanban size={15} />}
                {tpl.kind === 'focus-timer' && <Clock size={15} />}
                {tpl.kind === 'habit-tracker' && <CheckSquare size={15} />}
                {tpl.kind === 'goal-counter' && <Flame size={15} />}
                {tpl.kind === 'ollama-prompts' && <Sparkles size={15} />}
                {tpl.kind === 'pinboard' && <Terminal size={15} />}
                <strong>{tpl.name}</strong>
              </div>
              <span>{tpl.desc}</span>
            </button>
          ))}
        </div>
      )}

      <div className="pw-studio-grid">
        {visibleWidgets.map((w, index) => {
          const isEditing = editingId === w.id;
          return (
            <article
              key={w.id}
              className={`pw-card ${w.size === 'wide' ? 'wide' : ''} ${!w.enabled ? 'muted' : ''}`}
              style={{ ['--pw-accent' as string]: ACCENT_META[w.accent].hex }}
            >
              <header className="pw-card-head">
                <div>
                  <h3 className="pw-card-title">{w.title}</h3>
                  <span className="pw-card-sub">{w.subtitle}</span>
                </div>
                <div className="pw-card-tools">
                  <button
                    type="button"
                    className="pw-icon-btn"
                    onClick={() => moveWidget(w.id, -1)}
                    disabled={index === 0}
                    aria-label="Move up"
                  >
                    <ArrowUp size={13} />
                  </button>
                  <button
                    type="button"
                    className="pw-icon-btn"
                    onClick={() => moveWidget(w.id, 1)}
                    disabled={index === visibleWidgets.length - 1}
                    aria-label="Move down"
                  >
                    <ArrowDown size={13} />
                  </button>
                  <button
                    type="button"
                    className={`pw-icon-btn ${isEditing ? 'active' : ''}`}
                    onClick={() => setEditingId(isEditing ? null : w.id)}
                    aria-label="Customize widget"
                  >
                    <Pencil size={13} />
                  </button>
                  <button
                    type="button"
                    className="pw-icon-btn danger"
                    onClick={() => deleteWidget(w.id)}
                    aria-label="Delete widget"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </header>
              {isEditing ? renderWidgetEditor(w) : renderWidgetBody(w)}
            </article>
          );
        })}
      </div>
    </div>
  );
}
