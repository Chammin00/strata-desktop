(() => {
  'use strict';

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  // Desktop-browser preview stub so the page can be opened outside the app.
  const A = window.RemoteAndroid || new Proxy({}, {
    get: (_, name) => (...args) => console.debug('[RemoteAndroid]', String(name), ...args),
  });

  const STORE_KEY = 'cham-remote-v1';
  const DEFAULT_TVS = [
    { id: 'lg-1', name: 'LG TV 1', ip: '192.168.1.207', mac: 'B0-37-95-0F-B0-10' },
    { id: 'lg-2', name: 'LG TV 2', ip: '192.168.1.83', mac: '60-AB-14-7F-47-D8' },
    { id: 'lg-3', name: 'LG TV 3', ip: '192.168.1.70', mac: 'A4-36-C7-76-C9-3C' },
  ];

  const prefs = Object.assign({
    target: 'bt',
    tab: 'remote',
    lastBt: '',
    lastLg: '',
    tvs: DEFAULT_TVS,
    airSpeed: 26,
    padSpeed: 1.6,
    volKeys: true,
    natural: true,
    haptics: true,
  }, safeParse(localStorage.getItem(STORE_KEY)));

  function safeParse(raw) {
    try { return JSON.parse(raw) || {}; } catch { return {}; }
  }
  function save() { localStorage.setItem(STORE_KEY, JSON.stringify(prefs)); }

  let state = { target: prefs.target, bt: { devices: [] }, lg: {}, gyro: true };
  let autoConnectTried = { bt: false, lg: false };

  function buzz() { if (prefs.haptics) A.haptic(); }

  let toastTimer = 0;
  function toast(text) {
    const el = $('#toast');
    el.textContent = text;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 3200);
  }

  // Target + tabs
  function setTarget(t) {
    prefs.target = t;
    save();
    document.body.dataset.target = t;
    $$('.target-switch button').forEach(b => b.setAttribute('aria-checked', String(b.dataset.target === t)));
    A.setTarget(t);
    render();
    maybeAutoConnect();
  }

  const wide = window.matchMedia('(min-width: 640px)');
  function setTab(tab) {
    if (wide.matches && tab === 'pad') tab = 'remote';
    prefs.tab = tab;
    save();
    $('.deck').dataset.tab = tab;
    $$('.tabs button').forEach(b => b.setAttribute('aria-selected', String(b.dataset.tab === tab)));
    $$('.panel').forEach(p => p.classList.toggle('active', p.dataset.panel === tab));
  }
  wide.addEventListener('change', () => setTab(prefs.tab));

  $$('.target-switch button').forEach(b => b.addEventListener('click', () => { buzz(); setTarget(b.dataset.target); }));
  $$('.tabs button').forEach(b => b.addEventListener('click', () => setTab(b.dataset.tab)));

  // Native -> page
  window.__remoteReceive = ({ type, payload }) => {
    if (type === 'state') {
      const prevBt = state.bt && state.bt.connected;
      const prevLg = state.lg && state.lg.status;
      state = payload;
      const nowBt = state.bt.connected;
      if (nowBt && (!prevBt || prevBt.address !== nowBt.address)) {
        prefs.lastBt = nowBt.address; save();
        toast(`Connected to ${nowBt.name}`);
      }
      if (state.lg.status === 'ready' && prevLg !== 'ready') toast('Connected to LG TV');
      if (state.lg.status === 'awaiting_accept' && prevLg !== 'awaiting_accept') toast('Select Accept on the TV screen');
      render();
      maybeAutoConnect();
    } else if (type === 'toast') {
      toast(payload.text);
    } else if (type === 'lgFound') {
      onLgFound(payload);
    }
  };

  function maybeAutoConnect() {
    if (prefs.target === 'bt' && !autoConnectTried.bt && state.bt.registered && !state.bt.connected && prefs.lastBt) {
      autoConnectTried.bt = true;
      A.btConnect(prefs.lastBt);
    }
    if (prefs.target === 'lg' && !autoConnectTried.lg && (state.lg.status === 'idle' || !state.lg.status) && prefs.lastLg) {
      const tv = prefs.tvs.find(t => t.id === prefs.lastLg);
      if (tv) {
        autoConnectTried.lg = true;
        A.lgConnect(tv.ip);
      }
    }
  }

  function currentLgTv() {
    return prefs.tvs.find(t => t.ip === state.lg.ip);
  }

  function render() {
    const led = $('#led');
    const text = $('#statusText');
    led.className = 'led';
    if (prefs.target === 'bt') {
      const bt = state.bt || {};
      if (!bt.supported && bt.supported !== undefined) { led.classList.add('red'); text.textContent = 'No Bluetooth'; }
      else if (bt.enabled === false) { led.classList.add('red'); text.textContent = 'Bluetooth is off'; }
      else if (bt.connected) { led.classList.add('green'); text.textContent = bt.connected.name; }
      else if (bt.error) { led.classList.add('red'); text.textContent = 'Tap to connect'; }
      else if (bt.registered) { led.classList.add('amber'); text.textContent = 'Ready. Tap to connect'; }
      else { text.textContent = 'Starting Bluetooth'; }
    } else {
      const lg = state.lg || {};
      const tv = currentLgTv();
      const name = tv ? tv.name : lg.ip;
      switch (lg.status) {
        case 'ready': led.classList.add('green'); text.textContent = lg.pointer ? name : `${name} (no pointer yet)`; break;
        case 'connecting': led.classList.add('amber'); text.textContent = `Connecting to ${name}`; break;
        case 'awaiting_accept': led.classList.add('amber'); text.textContent = 'Accept on the TV'; break;
        case 'error': led.classList.add('red'); text.textContent = "Can't reach TV"; break;
        default: text.textContent = 'Tap to pick a TV';
      }
    }
    $('#aimBtn').disabled = state.gyro === false;
    renderBtSheet();
    renderLgSheet();
  }

  // Bluetooth sheet
  function renderBtSheet() {
    const bt = state.bt || {};
    const status = $('#btSheetStatus');
    if (bt.enabled === false) status.innerHTML = 'Bluetooth is off. <button type="button" class="key key-text" id="btEnable">Turn on Bluetooth</button>';
    else if (bt.connected) status.textContent = `Connected to ${bt.connected.name}. The phone is acting as its mouse, keyboard and media remote.`;
    else if (bt.error) status.textContent = bt.error;
    else status.textContent = 'Pick a paired PC or TV. New device? Make the phone visible, then pair from that device\u2019s Bluetooth settings.';
    const enableBtn = $('#btEnable');
    if (enableBtn) enableBtn.onclick = () => A.btEnable();

    const list = $('#btDevices');
    list.replaceChildren();
    const devices = (bt.devices || []).filter(d => d.kind !== 'peripheral');
    if (!devices.length) {
      const li = document.createElement('li');
      li.className = 'device-empty';
      li.textContent = 'No paired devices yet.';
      list.append(li);
      return;
    }
    devices.forEach(d => {
      const li = document.createElement('li');
      const isCurrent = bt.connected && bt.connected.address === d.address;
      if (isCurrent) li.classList.add('current');
      const label = { computer: 'Computer', tv: 'TV or media', phone: 'Phone', other: 'Device' }[d.kind] || 'Device';
      li.innerHTML = `<div class="device-name"><strong></strong><small></small></div>`;
      li.querySelector('strong').textContent = d.name;
      li.querySelector('small').textContent = label;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'key key-text';
      btn.textContent = isCurrent ? 'Connected' : 'Connect';
      btn.disabled = isCurrent;
      btn.onclick = () => { buzz(); A.btConnect(d.address); toast(`Connecting to ${d.name}`); };
      li.append(btn);
      list.append(li);
    });
  }

  $('#btVisible').onclick = () => A.btDiscoverable();
  $('#btSettings').onclick = () => A.btSettings();
  $('#btDisconnect').onclick = () => A.btDisconnect();

  // LG sheet
  function renderLgSheet() {
    const lg = state.lg || {};
    $('#lgSheetStatus').textContent = lg.message || 'Pick a TV on your Wi-Fi.';
    const list = $('#lgDevices');
    list.replaceChildren();
    prefs.tvs.forEach(tv => {
      const li = document.createElement('li');
      const isCurrent = lg.ip === tv.ip && (lg.status === 'ready' || lg.status === 'connecting' || lg.status === 'awaiting_accept');
      if (isCurrent && lg.status === 'ready') li.classList.add('current');
      li.innerHTML = `<div class="device-name"><strong></strong><small></small></div>`;
      li.querySelector('strong').textContent = tv.name;
      li.querySelector('small').textContent = tv.ip;

      const power = document.createElement('button');
      power.type = 'button';
      power.className = 'key key-text';
      power.textContent = 'Power on';
      power.onclick = () => { buzz(); A.lgWake(tv.mac || ''); };

      const edit = document.createElement('button');
      edit.type = 'button';
      edit.className = 'key key-text';
      edit.textContent = 'Edit';
      edit.onclick = () => openTvForm(tv);

      const connect = document.createElement('button');
      connect.type = 'button';
      connect.className = 'key key-text';
      connect.textContent = isCurrent && lg.status === 'ready' ? 'Connected' : 'Connect';
      connect.disabled = isCurrent && lg.status === 'ready';
      connect.onclick = () => {
        buzz();
        prefs.lastLg = tv.id; save();
        A.lgConnect(tv.ip);
      };
      li.append(power, edit, connect);
      list.append(li);
    });
    const add = document.createElement('li');
    const addBtn = document.createElement('button');
    addBtn.type = 'button';
    addBtn.className = 'key key-text';
    addBtn.textContent = 'Add a TV';
    addBtn.onclick = () => openTvForm(null);
    add.append(addBtn);
    list.append(add);
  }

  function openTvForm(tv) {
    const form = $('#tvForm');
    form.classList.add('open');
    $('#tvFormTitle').textContent = tv ? `Edit ${tv.name}` : 'Add a TV';
    $('#tvId').value = tv ? tv.id : '';
    $('#tvName').value = tv ? tv.name : `LG TV ${prefs.tvs.length + 1}`;
    $('#tvIp').value = tv ? tv.ip : '';
    $('#tvMac').value = tv ? tv.mac : '';
    $('#tvIp').focus();
  }

  $('#tvFormCancel').onclick = () => $('#tvForm').classList.remove('open');
  $('#tvForm').addEventListener('submit', e => {
    e.preventDefault();
    const id = $('#tvId').value || `lg-${Date.now()}`;
    const entry = { id, name: $('#tvName').value.trim() || 'LG TV', ip: $('#tvIp').value.trim(), mac: $('#tvMac').value.trim() };
    const idx = prefs.tvs.findIndex(t => t.id === id);
    if (idx >= 0) prefs.tvs[idx] = entry; else prefs.tvs.push(entry);
    save();
    $('#tvForm').classList.remove('open');
    renderLgSheet();
    toast(`Saved ${entry.name}`);
  });

  $('#lgFind').onclick = () => { $('#lgFind').disabled = true; $('#lgFind').textContent = 'Searching'; A.lgDiscover(); };
  $('#lgDisconnect').onclick = () => A.lgDisconnect();

  function onLgFound(ips) {
    $('#lgFind').disabled = false;
    $('#lgFind').textContent = 'Find TVs';
    const fresh = (ips || []).filter(ip => !prefs.tvs.some(t => t.ip === ip));
    fresh.forEach((ip, i) => prefs.tvs.push({ id: `lg-${Date.now()}-${i}`, name: `LG TV ${prefs.tvs.length + 1}`, ip, mac: '' }));
    save();
    renderLgSheet();
    toast(!ips || !ips.length ? 'No TVs answered. Check that the TV is on and LG Connect Apps is enabled.'
      : fresh.length ? `Found ${fresh.length} new TV${fresh.length > 1 ? 's' : ''}` : 'Your saved TVs are the only ones on this Wi-Fi');
  }

  // Dialogs
  const connectDialog = $('#connectDialog');
  const settingsDialog = $('#settingsDialog');
  $('#statusBtn').onclick = () => connectDialog.showModal();
  $('#settingsBtn').onclick = () => settingsDialog.showModal();
  $$('dialog [data-close]').forEach(b => b.addEventListener('click', () => b.closest('dialog').close()));
  $$('dialog').forEach(d => d.addEventListener('click', e => { if (e.target === d) d.close(); }));

  // Settings
  const airSpeed = $('#airSpeed');
  const padSpeed = $('#padSpeed');
  airSpeed.value = prefs.airSpeed;
  padSpeed.value = prefs.padSpeed;
  $('#volKeys').checked = prefs.volKeys;
  $('#natural').checked = prefs.natural;
  $('#haptics').checked = prefs.haptics;
  airSpeed.oninput = () => { prefs.airSpeed = Number(airSpeed.value); A.setAirSensitivity(prefs.airSpeed); save(); };
  padSpeed.oninput = () => { prefs.padSpeed = Number(padSpeed.value); save(); };
  $('#volKeys').onchange = e => { prefs.volKeys = e.target.checked; A.setVolumeKeys(prefs.volKeys); save(); };
  $('#natural').onchange = e => { prefs.natural = e.target.checked; save(); };
  $('#haptics').onchange = e => { prefs.haptics = e.target.checked; save(); };

  // Press-and-hold repeat for d-pad, volume, arrows
  function bindPress(el, fire) {
    const repeat = el.hasAttribute('data-repeat') || el.dataset.dpad && el.dataset.dpad !== 'ok';
    let delay = 0;
    let interval = 0;
    const stop = () => { clearTimeout(delay); clearInterval(interval); el.classList.remove('pressed'); };
    el.addEventListener('pointerdown', e => {
      e.preventDefault();
      el.classList.add('pressed');
      buzz();
      fire();
      if (repeat) delay = setTimeout(() => { interval = setInterval(fire, 110); }, 420);
    });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(t => el.addEventListener(t, stop));
    el.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fire(); } });
  }

  $$('[data-media]').forEach(el => bindPress(el, () => A.media(el.dataset.media)));
  $$('[data-dpad]').forEach(el => bindPress(el, () => A.dpad(el.dataset.dpad)));
  $$('[data-key]').forEach(el => bindPress(el, () => A.key(el.dataset.key)));
  $$('[data-lg]').forEach(el => bindPress(el, () => A.lgButton(el.dataset.lg)));
  $$('[data-app]').forEach(el => el.addEventListener('click', () => { buzz(); A.lgLaunch(el.dataset.app); toast(`Opening ${el.textContent}`); }));

  // Air pointer: hold to aim, quick tap clicks
  const aim = $('#aimBtn');
  let aimStart = 0;
  aim.addEventListener('pointerdown', e => {
    e.preventDefault();
    aim.setPointerCapture(e.pointerId);
    aimStart = performance.now();
    aim.classList.add('on');
    A.airMouse(true);
    buzz();
  });
  const aimEnd = () => {
    if (!aim.classList.contains('on')) return;
    aim.classList.remove('on');
    A.airMouse(false);
    if (performance.now() - aimStart < 220) { A.click('left'); buzz(); }
  };
  aim.addEventListener('pointerup', aimEnd);
  aim.addEventListener('pointercancel', aimEnd);
  aim.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); A.click('left'); } });

  // Trackpad gestures
  const pad = $('#pad');
  const strip = $('#scrollStrip');
  const pts = new Map();
  let downAt = 0;
  let travel = 0;
  let maxFingers = 0;
  let holdTimer = 0;
  let dragging = false;
  let scrollAccY = 0;
  let scrollAccX = 0;
  let stripMode = false;
  const SCROLL_STEP = 22;

  // fy/fx: finger travel, positive = finger moving up / left.
  function emitScroll(fy, fx) {
    scrollAccY += fy * (prefs.natural ? -1 : 1);
    scrollAccX += fx * (prefs.natural ? 1 : -1);
    while (Math.abs(scrollAccY) >= SCROLL_STEP) {
      const n = Math.sign(scrollAccY);
      A.scroll(n, 0);
      scrollAccY -= n * SCROLL_STEP;
    }
    while (Math.abs(scrollAccX) >= SCROLL_STEP * 1.5) {
      const n = Math.sign(scrollAccX);
      A.scroll(0, n);
      scrollAccX -= n * SCROLL_STEP * 1.5;
    }
  }

  pad.addEventListener('pointerdown', e => {
    pad.setPointerCapture(e.pointerId);
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    maxFingers = Math.max(maxFingers, pts.size);
    $('#padHint').hidden = true;
    if (pts.size === 1) {
      downAt = performance.now();
      travel = 0;
      stripMode = e.target === strip;
      clearTimeout(holdTimer);
      if (!stripMode) {
        holdTimer = setTimeout(() => {
          if (travel < 10 && pts.size === 1) {
            dragging = true;
            pad.classList.add('dragging');
            A.mouseButton('left', true);
            buzz();
          }
        }, 450);
      }
    } else {
      clearTimeout(holdTimer);
    }
  });

  pad.addEventListener('pointermove', e => {
    const p = pts.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX - p.x;
    const dy = e.clientY - p.y;
    p.x = e.clientX;
    p.y = e.clientY;
    travel += Math.abs(dx) + Math.abs(dy);
    if (travel > 10) clearTimeout(holdTimer);

    if (stripMode && pts.size === 1) {
      emitScroll(-dy * 1.2, 0);
      return;
    }
    if (pts.size >= 2) {
      emitScroll(-dy / pts.size, -dx / pts.size);
      return;
    }
    const speed = Math.hypot(dx, dy);
    const gain = prefs.padSpeed * (1 + Math.min(speed, 40) / 16);
    A.move(dx * gain, dy * gain);
  });

  function padUp(e) {
    if (!pts.has(e.pointerId)) return;
    pts.delete(e.pointerId);
    if (pts.size > 0) return;
    clearTimeout(holdTimer);
    const elapsed = performance.now() - downAt;
    if (dragging) {
      dragging = false;
      pad.classList.remove('dragging');
      A.mouseButton('left', false);
    } else if (!stripMode && elapsed < 260 && travel < 14) {
      A.click(maxFingers >= 2 ? 'right' : 'left');
      buzz();
    }
    maxFingers = 0;
    scrollAccY = 0;
    scrollAccX = 0;
    stripMode = false;
  }
  pad.addEventListener('pointerup', padUp);
  pad.addEventListener('pointercancel', padUp);

  // Physical mouse buttons under the pad support press-and-hold dragging
  $$('[data-mbtn]').forEach(el => {
    el.addEventListener('pointerdown', e => {
      e.preventDefault();
      el.setPointerCapture(e.pointerId);
      el.classList.add('pressed');
      A.mouseButton(el.dataset.mbtn, true);
      buzz();
    });
    const up = () => {
      if (!el.classList.contains('pressed')) return;
      el.classList.remove('pressed');
      A.mouseButton(el.dataset.mbtn, false);
    };
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
  });

  // Keyboard
  const openKb = () => { buzz(); A.showKeyboard(); toast('Typing goes to the connected screen'); };
  $('#kbOpen').onclick = openKb;
  $('#kbQuick').onclick = openKb;
  $('#sendTextForm').addEventListener('submit', e => {
    e.preventDefault();
    const box = $('#sendText');
    const value = box.value;
    if (!value) return;
    A.text(value);
    if ($('#sendEnter').checked) A.key('enter');
    box.value = '';
    box.blur();
    toast('Text sent');
  });

  // Boot
  document.body.dataset.target = prefs.target;
  $$('.target-switch button').forEach(b => b.setAttribute('aria-checked', String(b.dataset.target === prefs.target)));
  setTab(prefs.tab);
  A.setTarget(prefs.target);
  A.setAirSensitivity(prefs.airSpeed);
  A.setVolumeKeys(prefs.volKeys);
  render();
  A.ready();
})();
