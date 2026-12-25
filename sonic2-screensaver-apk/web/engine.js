(function () {
  const canvas = document.getElementById('stage');
  const ctx = canvas.getContext('2d', { alpha: false });
  const params = new URLSearchParams(window.location.search);
  const IS_DREAM_MODE = params.get('mode') === 'dream';

  const ZONES = [
    {
      id: 'emerald-hill',
      name: 'EMERALD HILL',
      act: 'ZONE 1',
      sky: ['#1672F0', '#48B5FF', '#A7E8FF'],
      farColor: '#2570C8',
      midColor: '#1E8B4C',
      groundTop: '#2ED14B',
      groundTopLight: '#6DF57D',
      checkA: '#B85D19',
      checkB: '#6E2F0A',
      accent: '#FFD23F',
      feature: 'palms',
      speed: 1.0,
    },
    {
      id: 'chemical-plant',
      name: 'CHEMICAL PLANT',
      act: 'ZONE 2',
      sky: ['#090B24', '#161C4F', '#29337A'],
      farColor: '#1A245E',
      midColor: '#263878',
      groundTop: '#00D4FF',
      groundTopLight: '#9BF2FF',
      checkA: '#243B6B',
      checkB: '#121D3A',
      accent: '#FF2EDB',
      feature: 'chemical',
      speed: 1.15,
    },
    {
      id: 'aquatic-ruin',
      name: 'AQUATIC RUIN',
      act: 'ZONE 3',
      sky: ['#1A5C6B', '#3E9BA0', '#96DFD1'],
      farColor: '#1F6B5C',
      midColor: '#2D8569',
      groundTop: '#32C766',
      groundTopLight: '#7CF29E',
      checkA: '#9E9378',
      checkB: '#6E644E',
      accent: '#4CF3FF',
      feature: 'pillars',
      speed: 0.96,
    },
    {
      id: 'casino-night',
      name: 'CASINO NIGHT',
      act: 'ZONE 4',
      sky: ['#080417', '#1C0D42', '#3B186E'],
      farColor: '#25134F',
      midColor: '#3E1C7A',
      groundTop: '#FFD23F',
      groundTopLight: '#FFF2A6',
      checkA: '#6D28D9',
      checkB: '#3B0764',
      accent: '#FF477E',
      feature: 'casino',
      speed: 1.1,
    },
    {
      id: 'hill-top',
      name: 'HILL TOP',
      act: 'ZONE 5',
      sky: ['#1853B8', '#5298F0', '#CBE6FF'],
      farColor: '#4A6FA5',
      midColor: '#2A7A4F',
      groundTop: '#56D651',
      groundTopLight: '#A8F582',
      checkA: '#A65422',
      checkB: '#59230D',
      accent: '#FF5E1A',
      feature: 'hilltop',
      speed: 1.0,
    },
    {
      id: 'mystic-cave',
      name: 'MYSTIC CAVE',
      act: 'ZONE 6',
      sky: ['#0B0714', '#1E142E', '#33224A'],
      farColor: '#291D38',
      midColor: '#3D2B4F',
      groundTop: '#8C6239',
      groundTopLight: '#C7925B',
      checkA: '#4A3628',
      checkB: '#2A1D15',
      accent: '#FFB703',
      feature: 'cave',
      speed: 0.95,
    },
    {
      id: 'oil-ocean',
      name: 'OIL OCEAN',
      act: 'ZONE 7',
      sky: ['#3B0C1A', '#A8261B', '#F58A1F'],
      farColor: '#591620',
      midColor: '#381224',
      groundTop: '#E59D2C',
      groundTopLight: '#FFD166',
      checkA: '#3B2F4A',
      checkB: '#1E1629',
      accent: '#FF9F1C',
      feature: 'oil',
      speed: 1.02,
    },
    {
      id: 'metropolis',
      name: 'METROPOLIS',
      act: 'ZONE 8',
      sky: ['#1A0B0A', '#4F1B14', '#94351C'],
      farColor: '#5C2217',
      midColor: '#7A341C',
      groundTop: '#D97706',
      groundTopLight: '#FCD34D',
      checkA: '#78350F',
      checkB: '#451A03',
      accent: '#38D185',
      feature: 'gears',
      speed: 1.08,
    },
    {
      id: 'sky-chase',
      name: 'SKY CHASE',
      act: 'ZONE 9',
      sky: ['#0B4FC2', '#3A94FF', '#C2EBFF'],
      farColor: '#87CEFA',
      midColor: '#E0F4FF',
      groundTop: '#E62229',
      groundTopLight: '#FF7B7B',
      checkA: '#B91C1C',
      checkB: '#7F1D1D',
      accent: '#FFFFFF',
      feature: 'skychase',
      speed: 1.25,
    },
    {
      id: 'wing-fortress',
      name: 'WING FORTRESS',
      act: 'ZONE 10',
      sky: ['#0B142B', '#1F3360', '#4A6FA5'],
      farColor: '#2B3E63',
      midColor: '#475569',
      groundTop: '#94A3B8',
      groundTopLight: '#E2E8F0',
      checkA: '#334155',
      checkB: '#1E293B',
      accent: '#FF3B30',
      feature: 'fortress',
      speed: 1.18,
    },
    {
      id: 'death-egg',
      name: 'DEATH EGG',
      act: 'FINAL ZONE',
      sky: ['#02030A', '#090D1F', '#141B36'],
      farColor: '#1E293B',
      midColor: '#334155',
      groundTop: '#64748B',
      groundTopLight: '#CBD5E1',
      checkA: '#1E293B',
      checkB: '#0F172A',
      accent: '#EF4444',
      feature: 'deathegg',
      speed: 1.12,
    },
  ];

  const STORAGE_KEY = 'sonic2.saver.prefs.v1';
  let prefs = {
    zoneIndex: 0,
    autoCycle: true,
    cycleSeconds: 18,
    speedMult: 1.0,
    crt: true,
    showClock: true,
    gyroTilt: true,
  };

  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
    prefs = { ...prefs, ...saved };
  } catch {}

  function savePrefs() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
    } catch {}
  }

  let width = 0;
  let height = 0;
  let dpr = 1;
  let worldX = 0;
  let elapsed = 0;
  let zoneTimer = 0;
  let titleCardTimer = 3.2;
  let tiltX = 0;
  let tiltY = 0;
  let smoothTiltX = 0;
  let smoothTiltY = 0;
  let ringCount = 0;

  const rings = [];
  const sparkles = [];
  const stars = Array.from({ length: 70 }, (_, i) => ({
    x: (i * 197.3) % 1,
    y: (i * 83.7) % 0.62,
    size: (i % 3) + 1,
    twinkle: i * 0.9,
  }));

  function spawnRings() {
    rings.length = 0;
    for (let i = 0; i < 6; i++) {
      rings.push({
        x: width + 120 + i * 52,
        yOffset: Math.sin((i / 5) * Math.PI) * 34,
        collected: false,
      });
    }
  }

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  window.addEventListener('resize', resize);
  resize();
  spawnRings();

  window.__setTilt = function (tx, ty) {
    tiltX = Number(tx) || 0;
    tiltY = Number(ty) || 0;
  };

  if (window.DeviceOrientationEvent) {
    window.addEventListener('deviceorientation', (e) => {
      if (typeof e.gamma === 'number') {
        tiltX = Math.max(-1, Math.min(1, e.gamma / 40));
      }
      if (typeof e.beta === 'number') {
        tiltY = Math.max(-1, Math.min(1, (e.beta - 45) / 40));
      }
    });
  }

  function setZone(index) {
    prefs.zoneIndex = (index + ZONES.length) % ZONES.length;
    zoneTimer = 0;
    titleCardTimer = 3.0;
    savePrefs();
    updateHudText();
    renderZonePills();
  }

  function updateHudText() {
    const z = ZONES[prefs.zoneIndex];
    const zoneTag = document.getElementById('zoneTag');
    if (zoneTag) zoneTag.textContent = `${z.name} · ${z.act}`;
    const clockEl = document.getElementById('clockTime');
    if (clockEl) {
      const now = new Date();
      const h = now.getHours() % 12 || 12;
      const m = String(now.getMinutes()).padStart(2, '0');
      clockEl.textContent = `${h}:${m}`;
    }
  }

  setInterval(updateHudText, 10000);
  updateHudText();

  // Drawing Helpers
  function drawSky(z) {
    const grad = ctx.createLinearGradient(0, 0, 0, height * 0.78);
    grad.addColorStop(0, z.sky[0]);
    grad.addColorStop(0.55, z.sky[1]);
    grad.addColorStop(1, z.sky[2]);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    // Stars for dark/space zones
    if (z.feature === 'deathegg' || z.feature === 'casino' || z.feature === 'chemical' || z.feature === 'fortress') {
      stars.forEach((s) => {
        const alpha = 0.45 + 0.55 * Math.sin(elapsed * 3 + s.twinkle);
        ctx.fillStyle = `rgba(255,255,255,${alpha.toFixed(2)})`;
        const sx = ((s.x * width - worldX * 0.04 + smoothTiltX * 18) % width + width) % width;
        const sy = s.y * height + smoothTiltY * 10;
        ctx.fillRect(sx, sy, s.size, s.size);
      });
    }

    // Oil Ocean blazing sunset sun
    if (z.feature === 'oil') {
      const sunX = width * 0.72 + smoothTiltX * 22;
      const sunY = height * 0.46 + smoothTiltY * 14;
      const sunR = Math.min(width, height) * 0.14;
      const sg = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, sunR);
      sg.addColorStop(0, '#FFF3B0');
      sg.addColorStop(0.6, '#FF9F1C');
      sg.addColorStop(1, 'rgba(255, 80, 0, 0)');
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2);
      ctx.fill();
    }

    // Clouds for daytime sky zones
    if (z.feature === 'palms' || z.feature === 'hilltop' || z.feature === 'skychase' || z.feature === 'pillars') {
      ctx.fillStyle = z.feature === 'skychase' ? 'rgba(255,255,255,0.88)' : 'rgba(255,255,255,0.68)';
      const count = z.feature === 'skychase' ? 10 : 5;
      for (let i = 0; i < count; i++) {
        const span = width + 260;
        const speed = z.feature === 'skychase' ? 0.45 : 0.12;
        const cx = ((i * 230 - worldX * speed + smoothTiltX * 24) % span + span) % span - 130;
        const cy = height * (0.14 + (i % 4) * 0.11) + smoothTiltY * 12;
        const cw = 90 + (i % 3) * 38;
        ctx.fillRect(cx, cy, cw, 18);
        ctx.fillRect(cx + 16, cy - 10, cw - 32, 12);
      }
    }
  }

  function drawFarLayer(z, groundY) {
    const px = smoothTiltX * 16;
    const py = smoothTiltY * 10;

    if (z.feature === 'skychase') {
      // Distant cloud ocean below the Tornado
      ctx.fillStyle = '#D6F0FF';
      for (let i = -1; i < Math.ceil(width / 120) + 2; i++) {
        const x = i * 120 - ((worldX * 0.35) % 120) + px;
        ctx.beginPath();
        ctx.arc(x, height - 40 + py, 74, Math.PI, 0);
        ctx.fill();
      }
      return;
    }

    if (z.feature === 'deathegg') {
      // Giant Death Egg circular space windows
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 10;
      for (let i = -1; i < Math.ceil(width / 260) + 2; i++) {
        const x = i * 260 - ((worldX * 0.14) % 260) + px;
        ctx.beginPath();
        ctx.arc(x + 130, groundY - 120 + py, 72, 0, Math.PI * 2);
        ctx.stroke();
      }
      return;
    }

    if (z.feature === 'gears') {
      // Giant rotating Metropolis brass gears
      for (let i = -1; i < Math.ceil(width / 220) + 2; i++) {
        const gx = i * 220 - ((worldX * 0.18) % 220) + 110 + px;
        const gy = groundY - 115 + (i % 2) * 34 + py;
        ctx.save();
        ctx.translate(gx, gy);
        ctx.rotate(elapsed * (i % 2 === 0 ? 0.7 : -0.7));
        ctx.fillStyle = '#6B2B14';
        ctx.beginPath();
        ctx.arc(0, 0, 56, 0, Math.PI * 2);
        ctx.fill();
        for (let t = 0; t < 10; t++) {
          ctx.rotate((Math.PI * 2) / 10);
          ctx.fillRect(-8, -68, 16, 16);
        }
        ctx.fillStyle = '#2B0D09';
        ctx.beginPath();
        ctx.arc(0, 0, 22, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      return;
    }

    // Mountains / City Skylines
    ctx.fillStyle = z.farColor;
    const step = 140;
    for (let i = -1; i < Math.ceil(width / step) + 2; i++) {
      const x = i * step - ((worldX * 0.16) % step) + px;
      if (z.feature === 'chemical' || z.feature === 'casino' || z.feature === 'oil' || z.feature === 'fortress') {
        const bh = 110 + ((i * 53) % 110);
        ctx.fillRect(x, groundY - bh + py, step - 16, bh);
        // Lit windows
        ctx.fillStyle = z.accent;
        for (let wy = groundY - bh + 16; wy < groundY - 26; wy += 20) {
          for (let wx = x + 12; wx < x + step - 34; wx += 18) {
            if (((wx + wy) | 0) % 3 !== 0) {
              ctx.fillRect(wx, wy + py, 8, 8);
            }
          }
        }
        ctx.fillStyle = z.farColor;
      } else {
        // Alpine / Emerald peaks
        const mh = 120 + ((i * 37) % 85);
        ctx.beginPath();
        ctx.moveTo(x - 30, groundY + py);
        ctx.lineTo(x + step * 0.5, groundY - mh + py);
        ctx.lineTo(x + step + 30, groundY + py);
        ctx.closePath();
        ctx.fill();
        if (z.feature === 'hilltop') {
          ctx.fillStyle = '#E2F1FF';
          ctx.beginPath();
          ctx.moveTo(x + step * 0.5, groundY - mh + py);
          ctx.lineTo(x + step * 0.5 - 24, groundY - mh + 34 + py);
          ctx.lineTo(x + step * 0.5 + 24, groundY - mh + 34 + py);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = z.farColor;
        }
      }
    }
  }

  function drawMidLayer(z, groundY) {
    const px = smoothTiltX * 26;
    const py = smoothTiltY * 14;

    if (z.feature === 'palms') {
      // Rolling emerald hills + iconic palm trees
      ctx.fillStyle = z.midColor;
      const hillW = 190;
      for (let i = -1; i < Math.ceil(width / hillW) + 2; i++) {
        const hx = i * hillW - ((worldX * 0.35) % hillW) + px;
        ctx.beginPath();
        ctx.arc(hx + 95, groundY + 12 + py, 95, Math.PI, 0);
        ctx.fill();
      }
      const treeSpacing = 220;
      for (let i = -1; i < Math.ceil(width / treeSpacing) + 2; i++) {
        const tx = i * treeSpacing - ((worldX * 0.58) % treeSpacing) + 80 + px;
        const ty = groundY + py;
        // Trunk
        ctx.fillStyle = '#8A4B1B';
        ctx.fillRect(tx - 6, ty - 110, 12, 110);
        ctx.fillStyle = '#C47733';
        for (let seg = 0; seg < 6; seg++) {
          ctx.fillRect(tx - 6, ty - 18 - seg * 18, 12, 5);
        }
        // Palm fronds
        ctx.fillStyle = '#18A844';
        for (let f = 0; f < 5; f++) {
          const ang = -Math.PI + (f / 4) * Math.PI;
          ctx.beginPath();
          ctx.ellipse(tx + Math.cos(ang) * 32, ty - 112 + Math.sin(ang) * 14, 34, 9, ang * 0.35, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      return;
    }

    if (z.feature === 'chemical') {
      // Glowing magenta Mega Mack tubes
      const pipeSpacing = 210;
      for (let i = -1; i < Math.ceil(width / pipeSpacing) + 2; i++) {
        const bx = i * pipeSpacing - ((worldX * 0.55) % pipeSpacing) + px;
        ctx.fillStyle = '#1E2952';
        ctx.fillRect(bx, groundY - 140 + py, 26, 140);
        ctx.fillStyle = '#FF2EDB';
        ctx.fillRect(bx + 6, groundY - 134 + py, 14, 134);
        ctx.fillStyle = '#00E5FF';
        ctx.fillRect(bx - 4, groundY - 96 + py, 34, 8);
      }
      return;
    }

    if (z.feature === 'pillars') {
      // Ancient Greek stone columns
      const colSpacing = 175;
      for (let i = -1; i < Math.ceil(width / colSpacing) + 2; i++) {
        const cx = i * colSpacing - ((worldX * 0.52) % colSpacing) + px;
        ctx.fillStyle = '#B8AE94';
        ctx.fillRect(cx, groundY - 132 + py, 30, 132);
        ctx.fillStyle = '#DDD5BE';
        ctx.fillRect(cx - 6, groundY - 140 + py, 42, 12);
        ctx.fillStyle = '#32C766';
        ctx.fillRect(cx - 4, groundY - 144 + py, 38, 6);
      }
      return;
    }

    if (z.feature === 'casino') {
      // Neon slot reels & bumpers
      const sp = 210;
      for (let i = -1; i < Math.ceil(width / sp) + 2; i++) {
        const cx = i * sp - ((worldX * 0.52) % sp) + 60 + px;
        const flash = Math.sin(elapsed * 8 + i) > 0;
        ctx.strokeStyle = flash ? '#FFD23F' : '#FF477E';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(cx, groundY - 82 + py, 24, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = flash ? '#FF477E' : '#38BDF8';
        ctx.beginPath();
        ctx.arc(cx, groundY - 82 + py, 12, 0, Math.PI * 2);
        ctx.fill();
      }
      return;
    }

    if (z.feature === 'cave') {
      // Glowing mine lanterns & wooden beams
      const sp = 190;
      for (let i = -1; i < Math.ceil(width / sp) + 2; i++) {
        const cx = i * sp - ((worldX * 0.54) % sp) + px;
        ctx.fillStyle = '#5C3A21';
        ctx.fillRect(cx, 0, 14, groundY + py);
        const ly = groundY - 115 + py;
        ctx.fillStyle = '#FFB703';
        ctx.beginPath();
        ctx.arc(cx + 7, ly, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255, 183, 3, 0.22)';
        ctx.beginPath();
        ctx.arc(cx + 7, ly, 32, 0, Math.PI * 2);
        ctx.fill();
      }
      return;
    }

    if (z.feature === 'oil') {
      // Oil derrick towers & shimmering dark oil sea
      const sp = 230;
      ctx.strokeStyle = '#1E1124';
      ctx.lineWidth = 5;
      for (let i = -1; i < Math.ceil(width / sp) + 2; i++) {
        const ox = i * sp - ((worldX * 0.45) % sp) + 70 + px;
        ctx.beginPath();
        ctx.moveTo(ox - 28, groundY + py);
        ctx.lineTo(ox, groundY - 125 + py);
        ctx.lineTo(ox + 28, groundY + py);
        ctx.stroke();
      }
      return;
    }

    if (z.feature === 'hilltop') {
      // Alpine pine trees
      const sp = 155;
      for (let i = -1; i < Math.ceil(width / sp) + 2; i++) {
        const pxTree = i * sp - ((worldX * 0.5) % sp) + 40 + px;
        ctx.fillStyle = '#14532D';
        ctx.beginPath();
        ctx.moveTo(pxTree, groundY - 108 + py);
        ctx.lineTo(pxTree - 28, groundY + py);
        ctx.lineTo(pxTree + 28, groundY + py);
        ctx.closePath();
        ctx.fill();
      }
    }
  }

  function drawGround(z, groundY) {
    if (z.feature === 'skychase') {
      // Red Tornado biplane wing under Sonic & Tails!
      const bob = Math.sin(elapsed * 4.5) * 9;
      const wingY = groundY + bob;
      const planeX = width * 0.5;

      // Fuselage & Red Wing
      ctx.fillStyle = '#B91C1C';
      ctx.fillRect(planeX - 175, wingY + 14, 330, 26);
      ctx.fillStyle = '#E62229';
      ctx.fillRect(planeX - 155, wingY, 300, 18);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(planeX - 140, wingY + 4, 270, 5);
      // Tail fin
      ctx.fillStyle = '#E62229';
      ctx.beginPath();
      ctx.moveTo(planeX - 175, wingY + 14);
      ctx.lineTo(planeX - 210, wingY - 26);
      ctx.lineTo(planeX - 145, wingY + 14);
      ctx.fill();
      // Spinning propeller at nose
      const propH = 26 + Math.sin(elapsed * 55) * 18;
      ctx.fillStyle = '#E2E8F0';
      ctx.fillRect(planeX + 154, wingY + 20 - propH / 2, 7, propH);
      return bob;
    }

    // Classic Sega Sonic 2 Checkerboard Ground!
    const tile = 32;
    const offset = ((worldX % (tile * 2)) + tile * 2) % (tile * 2);
    const rows = Math.ceil((height - groundY) / tile) + 1;
    const cols = Math.ceil(width / tile) + 3;

    for (let r = 0; r < rows; r++) {
      for (let c = -2; c < cols; c++) {
        ctx.fillStyle = (r + c) % 2 === 0 ? z.checkA : z.checkB;
        ctx.fillRect(c * tile - offset, groundY + r * tile, tile + 1, tile + 1);
      }
    }

    // Lush Top Grass / Metal Girder Lip
    ctx.fillStyle = z.groundTop;
    ctx.fillRect(0, groundY - 4, width, 16);
    ctx.fillStyle = z.groundTopLight;
    ctx.fillRect(0, groundY - 4, width, 5);

    // Subtle glowing accent strip on tech zones
    if (z.feature === 'chemical' || z.feature === 'casino' || z.feature === 'deathegg' || z.feature === 'fortress') {
      ctx.fillStyle = z.accent;
      ctx.fillRect(0, groundY + 10, width, 3);
    }
    return 0;
  }

  function drawSonic(x, y, scale) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);

    const stride = elapsed * 24 * prefs.speedMult;
    const bob = Math.abs(Math.sin(stride)) * 3.5;
    ctx.translate(0, -bob);

    // Speed motion trail (classic blue afterimage)
    ctx.fillStyle = 'rgba(29, 107, 255, 0.25)';
    ctx.beginPath();
    ctx.ellipse(-22, -24, 24, 14, 0, 0, Math.PI * 2);
    ctx.fill();

    // Super Peel-Out figure-8 red-shoe blur!
    const wheelA = stride * 1.4;
    ctx.strokeStyle = '#FF2A2A';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.ellipse(0, -6, 15, 7, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(Math.cos(wheelA) * 9, -6 + Math.sin(wheelA) * 3, 4.5, 0, Math.PI * 2);
    ctx.stroke();

    // Torso (blue body + peach belly)
    ctx.fillStyle = '#1560FF';
    ctx.beginPath();
    ctx.ellipse(0, -24, 11, 13, 0.18, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFD1A6';
    ctx.beginPath();
    ctx.ellipse(3, -23, 6.5, 8.5, 0.12, 0, Math.PI * 2);
    ctx.fill();

    // Trailing white gloved arms (classic Sonic sprint lean!)
    ctx.strokeStyle = '#FFD1A6';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-2, -28);
    ctx.lineTo(-18, -22 + Math.sin(stride) * 3);
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(-20, -22 + Math.sin(stride) * 3, 5, 0, Math.PI * 2);
    ctx.fill();

    // Iconic 3 swept-back blue quills
    ctx.fillStyle = '#1560FF';
    ctx.beginPath();
    ctx.moveTo(4, -52);
    ctx.lineTo(-26, -54);
    ctx.lineTo(-8, -42);
    ctx.lineTo(-28, -40);
    ctx.lineTo(-10, -32);
    ctx.lineTo(-24, -28);
    ctx.lineTo(4, -30);
    ctx.closePath();
    ctx.fill();

    // Head
    ctx.beginPath();
    ctx.arc(5, -42, 13.5, 0, Math.PI * 2);
    ctx.fill();

    // Ear
    ctx.beginPath();
    ctx.moveTo(1, -53);
    ctx.lineTo(7, -62);
    ctx.lineTo(12, -52);
    ctx.fill();

    // Muzzle & Cheek
    ctx.fillStyle = '#FFD1A6';
    ctx.beginPath();
    ctx.ellipse(12, -37, 9, 5.5, 0.08, 0, Math.PI * 2);
    ctx.fill();

    // Eyes (classic white connected Sonic eyes + emerald/black pupils)
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.ellipse(11, -44, 6.5, 7.5, -0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.ellipse(14, -44, 2.2, 4.4, 0, 0, Math.PI * 2);
    ctx.fill();

    // Nose
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.ellipse(21, -39, 3.2, 2, 0.15, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawTails(x, y, scale) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);

    const t = elapsed * 22 * prefs.speedMult;
    const hover = Math.sin(elapsed * 6) * 5;
    ctx.translate(0, hover - 2);

    // Twin spinning orange & white fox tails!
    for (let i = 0; i < 2; i++) {
      ctx.save();
      ctx.translate(-10, -18);
      ctx.rotate(Math.sin(t * 1.4 + i * Math.PI) * 0.65 - 0.15);
      ctx.fillStyle = '#FF9F1C';
      ctx.beginPath();
      ctx.ellipse(-14, 0, 15, 6.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.ellipse(-24, 0, 6.5, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Running shoes (red + white)
    const stepL = Math.sin(t) * 8;
    const stepR = Math.sin(t + Math.PI) * 8;
    ctx.fillStyle = '#E62229';
    ctx.fillRect(-4 + stepL, -8, 12, 7);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(-4 + stepL, -8, 5, 7);

    ctx.fillStyle = '#E62229';
    ctx.fillRect(-4 + stepR, -7, 12, 7);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(-4 + stepR, -7, 5, 7);

    // Body + White Fluffy Chest
    ctx.fillStyle = '#FF9F1C';
    ctx.beginPath();
    ctx.ellipse(0, -21, 10, 11, 0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.ellipse(4, -20, 6, 7.5, 0.1, 0, Math.PI * 2);
    ctx.fill();

    // Head
    ctx.fillStyle = '#FF9F1C';
    ctx.beginPath();
    ctx.arc(4, -36, 11.5, 0, Math.PI * 2);
    ctx.fill();

    // Fox Ears
    ctx.beginPath();
    ctx.moveTo(-4, -44);
    ctx.lineTo(-2, -57);
    ctx.lineTo(5, -46);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(4, -45);
    ctx.lineTo(10, -56);
    ctx.lineTo(13, -44);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.moveTo(-2, -45);
    ctx.lineTo(-1, -53);
    ctx.lineTo(3, -46);
    ctx.fill();

    // Cheek fluff & muzzle
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.ellipse(9, -32, 8.5, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Eye & Nose
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.ellipse(10, -37, 2.2, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(17, -33, 2, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawRingsAndSparkles(groundY, sonicX, sonicY) {
    let anyRemaining = false;
    rings.forEach((r) => {
      if (r.collected) return;
      r.x -= 4.2 * prefs.speedMult * ZONES[prefs.zoneIndex].speed;
      if (r.x > -40) anyRemaining = true;

      const ry = groundY - 34 - r.yOffset;
      // Check Sonic pickup!
      if (Math.abs(r.x - sonicX) < 30 && Math.abs(ry - (sonicY - 26)) < 46) {
        r.collected = true;
        ringCount++;
        for (let s = 0; s < 6; s++) {
          const ang = (s / 6) * Math.PI * 2;
          sparkles.push({
            x: r.x,
            y: ry,
            vx: Math.cos(ang) * 2.5,
            vy: Math.sin(ang) * 2.5,
            life: 0.45,
          });
        }
        return;
      }

      const spinW = Math.max(2.5, Math.abs(Math.cos(elapsed * 6 + r.x * 0.02)) * 10);
      ctx.strokeStyle = '#FFD23F';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.ellipse(r.x, ry, spinW, 11, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#FFF7B8';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(r.x - 1, ry - 2, spinW * 0.6, 6, 0, 0, Math.PI * 2);
      ctx.stroke();
    });

    if (!anyRemaining) spawnRings();

    for (let i = sparkles.length - 1; i >= 0; i--) {
      const sp = sparkles[i];
      sp.x += sp.vx;
      sp.y += sp.vy;
      sp.life -= 0.016;
      if (sp.life <= 0) {
        sparkles.splice(i, 1);
        continue;
      }
      ctx.fillStyle = `rgba(255, 240, 140, ${sp.life * 2})`;
      ctx.fillRect(sp.x - 2, sp.y - 2, 4, 4);
    }
  }

  function drawSonic2TitleCard(z) {
    if (titleCardTimer <= 0) return;
    const t = titleCardTimer;
    const slide = t > 2.5 ? (3.0 - t) / 0.5 : t < 0.5 ? t / 0.5 : 1;
    const ease = 1 - Math.pow(1 - Math.max(0, Math.min(1, slide)), 3);

    const cardW = Math.min(width * 0.84, 420);
    const x = width - cardW * ease;
    const y = height * 0.24;

    ctx.save();
    // Classic Sonic 2 Blue + Red + Yellow geometric ribbon!
    ctx.fillStyle = '#0F46D8';
    ctx.fillRect(x, y, cardW + 40, 54);
    ctx.fillStyle = '#E62229';
    ctx.fillRect(x - 18, y + 48, cardW + 58, 12);
    ctx.fillStyle = '#FFD23F';
    ctx.fillRect(x + 12, y + 60, cardW + 28, 7);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 22px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(z.name, x + 22, y + 32);

    ctx.fillStyle = '#FFD23F';
    ctx.font = '800 12px "Cascadia Code", monospace';
    ctx.fillText(`${z.act}  ·  SONIC THE HEDGEHOG 2`, x + 22, y + 46);
    ctx.restore();
  }

  let lastTs = performance.now();
  function frame(ts) {
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;
    elapsed += dt;

    const z = ZONES[prefs.zoneIndex];
    worldX += 265 * dt * prefs.speedMult * z.speed;

    if (prefs.gyroTilt) {
      smoothTiltX += (tiltX - smoothTiltX) * 0.08;
      smoothTiltY += (tiltY - smoothTiltY) * 0.08;
    } else {
      smoothTiltX *= 0.9;
      smoothTiltY *= 0.9;
    }

    if (prefs.autoCycle) {
      zoneTimer += dt;
      if (zoneTimer >= prefs.cycleSeconds) {
        setZone(prefs.zoneIndex + 1);
      }
    }

    if (titleCardTimer > 0) titleCardTimer = Math.max(0, titleCardTimer - dt);

    const groundY = Math.round(height * 0.74);

    drawSky(z);
    drawFarLayer(z, groundY);
    drawMidLayer(z, groundY);
    const wingBob = drawGround(z, groundY);

    const charScale = Math.max(0.85, Math.min(1.45, Math.min(width, height) / 480));
    const sonicX = width * 0.56 + smoothTiltX * 14;
    const tailsX = sonicX - 88 * charScale;
    const runnerY = groundY + wingBob;

    drawRingsAndSparkles(runnerY, sonicX, runnerY);
    drawTails(tailsX, runnerY, charScale);
    drawSonic(sonicX, runnerY, charScale);
    drawSonic2TitleCard(z);

    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);

  // Controls UI wiring (App mode)
  const crtOverlay = document.getElementById('crtOverlay');
  const clockHud = document.getElementById('clockHud');
  const controlsPanel = document.getElementById('controlsPanel');
  const zoneGrid = document.getElementById('zoneGrid');

  function syncUiFlags() {
    crtOverlay.classList.toggle('off', !prefs.crt);
    clockHud.classList.toggle('off', !prefs.showClock);
    const autoBtn = document.getElementById('autoCycleBtn');
    if (autoBtn) {
      autoBtn.textContent = `Auto-Cycle: ${prefs.autoCycle ? 'ON' : 'OFF'}`;
      autoBtn.classList.toggle('active', prefs.autoCycle);
    }
    const speedBtn = document.getElementById('speedBtn');
    if (speedBtn) speedBtn.textContent = `Speed: ${prefs.speedMult.toFixed(1)}x`;
    const crtBtn = document.getElementById('crtBtn');
    if (crtBtn) {
      crtBtn.textContent = `CRT Scanlines: ${prefs.crt ? 'ON' : 'OFF'}`;
      crtBtn.classList.toggle('active', prefs.crt);
    }
    const clockBtn = document.getElementById('clockBtn');
    if (clockBtn) {
      clockBtn.textContent = `Clock: ${prefs.showClock ? 'ON' : 'OFF'}`;
      clockBtn.classList.toggle('active', prefs.showClock);
    }
    const tiltBtn = document.getElementById('tiltBtn');
    if (tiltBtn) {
      tiltBtn.textContent = `Gyro Tilt: ${prefs.gyroTilt ? 'ON' : 'OFF'}`;
      tiltBtn.classList.toggle('active', prefs.gyroTilt);
    }
  }

  function renderZonePills() {
    if (!zoneGrid) return;
    zoneGrid.innerHTML = ZONES.map(
      (z, i) =>
        `<button type="button" class="zone-pill ${i === prefs.zoneIndex ? 'active' : ''}" data-z="${i}">${i + 1}. ${z.name}</button>`
    ).join('');
    zoneGrid.querySelectorAll('[data-z]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        setZone(Number(btn.dataset.z));
      });
    });
  }

  syncUiFlags();
  renderZonePills();

  if (!IS_DREAM_MODE) {
    canvas.addEventListener('click', () => {
      controlsPanel.classList.toggle('hidden');
    });

    document.getElementById('closeCtrlBtn').addEventListener('click', (e) => {
      e.stopPropagation();
      controlsPanel.classList.add('hidden');
    });
    document.getElementById('prevZoneBtn').addEventListener('click', (e) => {
      e.stopPropagation();
      setZone(prefs.zoneIndex - 1);
    });
    document.getElementById('nextZoneBtn').addEventListener('click', (e) => {
      e.stopPropagation();
      setZone(prefs.zoneIndex + 1);
    });
    document.getElementById('autoCycleBtn').addEventListener('click', (e) => {
      e.stopPropagation();
      prefs.autoCycle = !prefs.autoCycle;
      savePrefs();
      syncUiFlags();
    });
    document.getElementById('speedBtn').addEventListener('click', (e) => {
      e.stopPropagation();
      const speeds = [0.8, 1.0, 1.4, 1.8];
      const next = speeds[(speeds.indexOf(prefs.speedMult) + 1) % speeds.length] || 1.0;
      prefs.speedMult = next;
      savePrefs();
      syncUiFlags();
    });
    document.getElementById('crtBtn').addEventListener('click', (e) => {
      e.stopPropagation();
      prefs.crt = !prefs.crt;
      savePrefs();
      syncUiFlags();
    });
    document.getElementById('clockBtn').addEventListener('click', (e) => {
      e.stopPropagation();
      prefs.showClock = !prefs.showClock;
      savePrefs();
      syncUiFlags();
    });
    document.getElementById('tiltBtn').addEventListener('click', (e) => {
      e.stopPropagation();
      prefs.gyroTilt = !prefs.gyroTilt;
      savePrefs();
      syncUiFlags();
    });
    document.getElementById('setDreamBtn').addEventListener('click', (e) => {
      e.stopPropagation();
      if (window.SonicSaverBridge && window.SonicSaverBridge.openScreensaverSettings) {
        window.SonicSaverBridge.openScreensaverSettings();
      }
    });
  }
})();
