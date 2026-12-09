import { useCallback, useEffect, useState } from 'react';
import { ExternalLink, HardDrive, Power, RefreshCw } from 'lucide-react';
import { getApiBase } from '../utils/apiBase';
import { playBrassClick } from '../utils/soundFx';

interface PortEntry {
  port: number;
  name: string;
  url: string;
  online: boolean;
}

interface DriveEntry {
  letter: string;
  root: string;
  label: string;
  totalGb: number;
  freeGb: number;
  usedPct: number;
}

interface LocalhostRackWidgetProps {
  onOpenUrl: (url: string, label: string) => void;
  onKillPort: (port: number) => Promise<void>;
}


export function LocalhostRackWidget({ onOpenUrl, onKillPort }: LocalhostRackWidgetProps) {
  const [ports, setPorts] = useState<PortEntry[]>([
    { port: 8086, name: '3D ROM', url: 'http://localhost:8086/rom_studio_3d.html', online: false },
    { port: 8888, name: 'Xbox API', url: 'http://localhost:8888', online: false },
    { port: 11434, name: 'Ollama', url: 'http://localhost:11434', online: false },
    { port: 5173, name: 'Vite Dev', url: 'http://localhost:5173', online: false },
    { port: 3000, name: 'Web App', url: 'http://localhost:3000', online: false },
  ]);
  const [drives, setDrives] = useState<DriveEntry[]>([]);
  const [hostOnline, setHostOnline] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const [portsRes, drivesRes] = await Promise.all([
        fetch(`${getApiBase()}/api/ports`),
        fetch(`${getApiBase()}/api/drives`),
      ]);
      if (portsRes.ok) {
        setHostOnline(true);
        const data = (await portsRes.json()) as { ok?: boolean; ports?: PortEntry[] };
        if (data.ok && Array.isArray(data.ports)) setPorts(data.ports);
      }
      if (drivesRes.ok) {
        const dData = (await drivesRes.json()) as { ok?: boolean; drives?: DriveEntry[] };
        if (dData.ok && Array.isArray(dData.drives)) setDrives(dData.drives);
      }
    } catch {
      setHostOnline(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const openDrive = async (letter: string) => {
    playBrassClick();
    try {
      await fetch(`${getApiBase()}/api/open-drive`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ letter }),
      });
    } catch {
      // ignore
    }
  };

  const onlineCount = ports.filter((p) => p.online).length;

  return (
    <div className="pc-minihost-rack" aria-label="Mini Server Host and 2U Rack Enclosure">
      {/* Left: Sculpted 3D Mini Server Host Chassis */}
      <div className="pc-mini-host">
        <span className="pc-host-top-bevel" aria-hidden="true" />
        <div className="pc-host-face">
          <div className="pc-host-status-row">
            <span className={`pc-rack-led ${hostOnline ? 'on' : 'off'}`} />
            <span className="pc-host-label">MINI HOST</span>
          </div>
          <div className="pc-host-vent" aria-hidden="true" />
          <div className="pc-host-meta">
            <span>:4179</span>
            <span>{onlineCount}/{ports.length} UP</span>
          </div>
          <button
            type="button"
            className="pc-host-scan-btn"
            onClick={() => {
              playBrassClick();
              void refresh();
            }}
            title="Scan localhost ports & drive caddies"
          >
            <RefreshCw size={10} /> SCAN
          </button>
        </div>
      </div>

      {/* Right: 2U Rackmount Enclosure with Mounting Rails */}
      <div className="pc-2u-rack">
        <div className="pc-rack-ear left" aria-hidden="true">
          <span className="pc-rack-screw" />
          <span className="pc-rack-screw" />
        </div>

        <div className="pc-rack-bays">
          {/* Bay 1U: Localhost Port Blades */}
          <div className="pc-rack-bay">
            <span className="pc-bay-tag">1U · LOCALHOST</span>
            <div className="pc-rack-slots">
              {ports.map((p) => (
                <div key={p.port} className={`pc-rack-slot ${p.online ? 'online' : ''}`}>
                  <span className={`pc-rack-led ${p.online ? 'on' : 'off'}`} />
                  <div className="pc-rack-info">
                    <span className="pc-rack-port">:{p.port}</span>
                    <span className="pc-rack-name">{p.name}</span>
                  </div>
                  <div className="pc-rack-btns">
                    {p.online && (
                      <>
                        <button
                          type="button"
                          className="pc-rack-act"
                          onClick={() => {
                            playBrassClick();
                            onOpenUrl(p.url, p.name);
                          }}
                          title={`Open ${p.url}`}
                          aria-label={`Open ${p.name}`}
                        >
                          <ExternalLink size={10} />
                        </button>
                        <button
                          type="button"
                          className="pc-rack-act kill"
                          onClick={async () => {
                            await onKillPort(p.port);
                            window.setTimeout(() => void refresh(), 350);
                          }}
                          title={`Kill port ${p.port}`}
                          aria-label={`Kill port ${p.port}`}
                        >
                          <Power size={10} />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Bay 2U: Hot-Swap Storage Drive Caddies */}
          <div className="pc-rack-bay">
            <span className="pc-bay-tag">2U · HOT-SWAP DRIVES</span>
            <div className="pc-drive-strip">
              {drives.map((d) => (
                <button
                  key={d.letter}
                  type="button"
                  className="pc-drive-caddy"
                  onClick={() => void openDrive(d.letter)}
                  title={`Open ${d.root} (${d.freeGb} GB free of ${d.totalGb} GB)`}
                >
                  <span className="pc-caddy-latch" aria-hidden="true" />
                  <div className="pc-caddy-body">
                    <div className="pc-drive-top">
                      <span className="pc-drive-name">
                        <HardDrive size={11} /> {d.letter}: {d.label}
                      </span>
                      <span className="pc-drive-free">{d.freeGb} GB free</span>
                    </div>
                    <div className="pc-drive-bar-track">
                      <span
                        className={`pc-drive-bar-fill ${d.usedPct >= 88 ? 'warn' : ''}`}
                        style={{ width: `${Math.min(100, d.usedPct)}%` }}
                      />
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="pc-rack-ear right" aria-hidden="true">
          <span className="pc-rack-screw" />
          <span className="pc-rack-screw" />
        </div>
      </div>
    </div>
  );
}
