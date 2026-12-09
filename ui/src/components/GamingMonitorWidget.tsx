import { useCallback, useEffect, useMemo, useState } from 'react';
import { Download, Gamepad2, Play, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { getApiBase } from '../utils/apiBase';
import { playBrassClick } from '../utils/soundFx';

interface InstalledGame {
  id: string;
  name: string;
  platform: 'steam' | 'xbox';
  launchUrl: string;
  folderPath?: string;
  iconUrl?: string;
}

interface ReadyGame {
  id: string;
  name: string;
  platform: 'steam' | 'xbox';
}

interface GamingMonitorWidgetProps {
  onLaunchUrl: (url: string, label: string) => void;
  onRunLocalFile: (filePath: string, label: string) => void;
}

const READY_STORAGE_KEY = 'strata.pc.readyToInstall.v1';

const DEFAULT_READY: ReadyGame[] = [
  { id: 'r1', name: 'Ninja Gaiden 2 Black', platform: 'xbox' },
  { id: 'r2', name: 'Clair Obscur: Expedition 33', platform: 'xbox' },
  { id: 'r3', name: 'Elden Ring', platform: 'steam' },
  { id: 'r4', name: 'Cyberpunk 2077', platform: 'steam' },
];

function loadReady(): ReadyGame[] {
  try {
    const raw = localStorage.getItem(READY_STORAGE_KEY);
    if (!raw) return DEFAULT_READY;
    const parsed = JSON.parse(raw) as ReadyGame[];
    return Array.isArray(parsed) ? parsed : DEFAULT_READY;
  } catch {
    return DEFAULT_READY;
  }
}

export function GamingMonitorWidget({
  onLaunchUrl,
  onRunLocalFile,
}: GamingMonitorWidgetProps) {
  const [installed, setInstalled] = useState<InstalledGame[]>([]);
  const [romStudioPath, setRomStudioPath] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const [tab, setTab] = useState<'installed' | 'ready'>('installed');
  const [platform, setPlatform] = useState<'all' | 'xbox' | 'steam'>('all');
  const [readyList, setReadyList] = useState<ReadyGame[]>(loadReady);
  const [adding, setAdding] = useState(false);
  const [draftName, setDraftName] = useState('');
  const [draftPlatform, setDraftPlatform] = useState<'xbox' | 'steam'>('xbox');

  const fetchGames = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`${getApiBase()}/api/games`);
      if (!res.ok) return;
      const data = (await res.json()) as {
        ok?: boolean;
        installed?: InstalledGame[];
        romStudioPath?: string | null;
      };
      if (data.ok) {
        if (Array.isArray(data.installed)) setInstalled(data.installed);
        setRomStudioPath(data.romStudioPath ?? null);
      }
    } catch {
      // helper server offline
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchGames();
  }, [fetchGames]);

  useEffect(() => {
    try {
      localStorage.setItem(READY_STORAGE_KEY, JSON.stringify(readyList));
    } catch {
      // ignore
    }
  }, [readyList]);

  const filteredInstalled = useMemo(
    () => installed.filter((g) => platform === 'all' || g.platform === platform),
    [installed, platform]
  );

  const filteredReady = useMemo(
    () => readyList.filter((g) => platform === 'all' || g.platform === platform),
    [readyList, platform]
  );

  const handleAddReady = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftName.trim()) return;
    playBrassClick();
    setReadyList((prev) => [
      { id: `r-${Date.now()}`, name: draftName.trim(), platform: draftPlatform },
      ...prev,
    ]);
    setDraftName('');
    setAdding(false);
  };

  const launchRomStudio = () => {
    playBrassClick();
    const target =
      romStudioPath ?? 'G:\\My Drive\\Antigravity\\Projects\\game studio\\Launch_3D_ROM_Studio.bat';
    onRunLocalFile(target, '3D ROM Studio');
  };

  return (
    <div className="pc-gmon" aria-label="PC Xbox and Steam Gaming Monitor">
      {/* 3D Hardware Console & PC Showcase Bay (Click Xbox or PC to switch platform!) */}
      <div className="pc-hw-bay" aria-label="3D Xbox and Gaming PC Selector">
        <button
          type="button"
          className={`pc-3d-xbox ${platform === 'xbox' ? 'active' : ''}`}
          onClick={() => {
            playBrassClick();
            setPlatform((p) => (p === 'xbox' ? 'all' : 'xbox'));
          }}
          onDoubleClick={() => {
            playBrassClick();
            onLaunchUrl('xbox:', 'Xbox App');
          }}
          title="Click to filter Xbox · Double-click to open Xbox App"
        >
          <span className="xbox-top-vent" aria-hidden="true" />
          <span className="xbox-front-face">
            <span className="xbox-jewel" aria-hidden="true" />
            <span className="xbox-slot" aria-hidden="true" />
            <span className="hw-label">XBOX</span>
          </span>
        </button>

        <div className="pc-hw-center">
          <button
            type="button"
            className={`pc-hw-all-btn ${platform === 'all' ? 'active' : ''}`}
            onClick={() => {
              playBrassClick();
              setPlatform('all');
            }}
          >
            ALL ({installed.length})
          </button>
          <button
            type="button"
            className="pc-rom-quick-btn"
            onClick={launchRomStudio}
            title="Auto-start localhost:8086 & open 3D ROM Studio"
          >
            <Gamepad2 size={11} />
            <span>3D ROM</span>
          </button>
        </div>

        <button
          type="button"
          className={`pc-3d-tower ${platform === 'steam' ? 'active' : ''}`}
          onClick={() => {
            playBrassClick();
            setPlatform((p) => (p === 'steam' ? 'all' : 'steam'));
          }}
          onDoubleClick={() => {
            playBrassClick();
            onLaunchUrl('steam://open/games', 'Steam');
          }}
          title="Click to filter Steam · Double-click to open Steam"
        >
          <span className="tower-top-bevel" aria-hidden="true" />
          <span className="tower-glass-face">
            <span className="tower-fans" aria-hidden="true">
              <span className="tower-fan" />
              <span className="tower-fan" />
              <span className="tower-fan" />
            </span>
            <span className="tower-gpu-bar" aria-hidden="true" />
            <span className="hw-label">PC · STEAM</span>
          </span>
        </button>
      </div>

      {/* Mode & Platform Bar */}
      <div className="pc-gmon-controls">
        <div className="pc-gmon-tabs">
          <button
            type="button"
            className={`pc-gmon-tab ${tab === 'installed' ? 'active' : ''}`}
            onClick={() => {
              playBrassClick();
              setTab('installed');
            }}
          >
            Installed ({filteredInstalled.length})
          </button>
          <button
            type="button"
            className={`pc-gmon-tab ${tab === 'ready' ? 'active' : ''}`}
            onClick={() => {
              playBrassClick();
              setTab('ready');
            }}
          >
            Ready ({filteredReady.length})
          </button>
        </div>

        <div className="pc-gmon-launch-pair">
          <button
            type="button"
            className="pc-gmon-plat xbox active"
            onClick={() => {
              playBrassClick();
              onLaunchUrl('xbox:', 'Xbox App');
            }}
            title="Open Xbox PC App"
          >
            Xbox App
          </button>
          <button
            type="button"
            className="pc-gmon-plat steam active"
            onClick={() => {
              playBrassClick();
              onLaunchUrl('steam://open/games', 'Steam');
            }}
            title="Open Steam"
          >
            Steam
          </button>
          <button
            type="button"
            className="pc-mini-btn"
            onClick={() => {
              playBrassClick();
              void fetchGames();
            }}
            title="Rescan Steam & XboxGames"
            aria-label="Rescan installed games"
          >
            <RefreshCw size={10} />
          </button>
        </div>
      </div>

      {/* OLED Monitor Screen */}
      <div className="pc-gmon-screen">
        {tab === 'installed' ? (
          loading && installed.length === 0 ? (
            <div className="pc-gmon-empty">Scanning Steam &amp; XboxGames...</div>
          ) : filteredInstalled.length === 0 ? (
            <div className="pc-gmon-empty">No installed games found for this filter.</div>
          ) : (
            <div className="pc-gmon-list">
              {filteredInstalled.map((game) => (
                <button
                  key={game.id}
                  type="button"
                  className={`pc-game-row ${game.platform}`}
                  onClick={() => {
                    playBrassClick();
                    onLaunchUrl(game.launchUrl, game.name);
                  }}
                  title={`Launch ${game.name} (${game.platform.toUpperCase()})`}
                >
                  <span className={`pc-game-thumb ${game.platform}`}>
                    {game.iconUrl ? <img src={game.iconUrl} alt="" loading="lazy" /> : <Gamepad2 size={13} />}
                  </span>
                  <span className="pc-game-name">{game.name}</span>
                  <span className={`pc-game-badge ${game.platform}`}>
                    {game.platform === 'xbox' ? 'XBOX' : 'STEAM'}
                  </span>
                  <Play size={11} className="pc-game-play" />
                </button>
              ))}
            </div>
          )
        ) : (
          <>
            {adding && (
              <form className="pc-gmon-add" onSubmit={handleAddReady}>
                <input
                  className="pc-input"
                  placeholder="Game title..."
                  value={draftName}
                  onChange={(e) => setDraftName(e.target.value)}
                />
                <select
                  className="pc-gmon-sel"
                  value={draftPlatform}
                  onChange={(e) => setDraftPlatform(e.target.value as 'xbox' | 'steam')}
                >
                  <option value="xbox">Xbox</option>
                  <option value="steam">Steam</option>
                </select>
                <button type="submit" className="pc-btn-gold">
                  Add
                </button>
              </form>
            )}

            <div className="pc-gmon-list">
              {filteredReady.map((game) => (
                <div key={game.id} className={`pc-game-row ready ${game.platform}`}>
                  <button
                    type="button"
                    className="pc-game-ready-main"
                    onClick={() => {
                      playBrassClick();
                      const url =
                        game.platform === 'xbox'
                          ? 'xbox:'
                          : `https://store.steampowered.com/search/?term=${encodeURIComponent(game.name)}`;
                      onLaunchUrl(url, `Install ${game.name}`);
                    }}
                    title={`Open ${game.platform === 'xbox' ? 'Xbox App' : 'Steam'} to install ${game.name}`}
                  >
                    <Download size={12} className="pc-game-dl" />
                    <span className="pc-game-name">{game.name}</span>
                    <span className={`pc-game-badge ${game.platform}`}>
                      {game.platform === 'xbox' ? 'XBOX' : 'STEAM'}
                    </span>
                  </button>
                  <button
                    type="button"
                    className="pc-card-act"
                    onClick={() => setReadyList((prev) => prev.filter((r) => r.id !== game.id))}
                    aria-label={`Remove ${game.name}`}
                  >
                    <Trash2 size={11} />
                  </button>
                </div>
              ))}
            </div>

            <div className="pc-gmon-foot">
              <button
                type="button"
                className="pc-mini-btn"
                onClick={() => setAdding((a) => !a)}
              >
                <Plus size={10} /> {adding ? 'Close' : 'Add to Queue'}
              </button>
              <div className="pc-gmon-store-links">
                <button
                  type="button"
                  className="pc-mini-btn"
                  onClick={() => onLaunchUrl('xbox:', 'Xbox App')}
                >
                  Xbox App
                </button>
                <button
                  type="button"
                  className="pc-mini-btn"
                  onClick={() => onLaunchUrl('steam://open/games', 'Steam Library')}
                >
                  Steam
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
