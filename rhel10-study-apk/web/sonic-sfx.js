/* Sonic the Hedgehog 16-bit Sega Genesis FM/PSG Sound Effects Engine
   Zero external audio dependencies, 100% offline, instant WebAudio playback across all learning APKs & HTML apps. */
(function () {
  'use strict';
  if (window.SonicSFX) return;

  var MUTE_KEY = 'ag_sonic_sfx_muted_v1';
  var ctx = null;
  var muted = false;
  try { muted = localStorage.getItem(MUTE_KEY) === '1'; } catch (_) {}

  function getCtx() {
    try {
      if (!ctx) {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        ctx = new AC();
      }
      if (ctx.state === 'suspended') ctx.resume();
      return ctx;
    } catch (_) {
      return null;
    }
  }

  // Persistent gesture unlock (never { once: true } so Android WebView always unlocks cleanly)
  function unlockAudio() {
    var c = getCtx();
    if (c && c.state === 'suspended') {
      try { c.resume(); } catch (_) {}
    }
  }
  ['pointerdown', 'touchstart', 'click', 'keydown'].forEach(function (ev) {
    window.addEventListener(ev, unlockAudio, { passive: true, capture: true });
  });

  function playFmBell(c, freq, startTime, duration, vol, modRatio, modDepth) {
    var carrier = c.createOscillator();
    var mod = c.createOscillator();
    var modGain = c.createGain();
    var outGain = c.createGain();

    carrier.type = 'sine';
    carrier.frequency.setValueAtTime(freq, startTime);

    mod.type = 'sine';
    mod.frequency.setValueAtTime(freq * (modRatio || 2.0), startTime);
    modGain.gain.setValueAtTime(modDepth || (freq * 1.4), startTime);
    modGain.gain.exponentialRampToValueAtTime(1.0, startTime + duration);

    outGain.gain.setValueAtTime(0.0001, startTime);
    outGain.gain.linearRampToValueAtTime(vol, startTime + 0.008);
    outGain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    mod.connect(modGain);
    modGain.connect(carrier.frequency);
    carrier.connect(outGain);
    outGain.connect(c.destination);

    mod.start(startTime);
    carrier.start(startTime);
    mod.stop(startTime + duration + 0.02);
    carrier.stop(startTime + duration + 0.02);
  }

  function playTone(c, type, startFreq, endFreq, startTime, duration, vol) {
    var osc = c.createOscillator();
    var gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(startFreq, startTime);
    if (endFreq !== startFreq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), startTime + duration);
    }
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(vol, startTime + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }

  var SFX = {
    // Iconic Sonic Ring Collect (shimmering B5 -> E6 -> G#6 -> B6 FM bell chime)
    ring: function (c) {
      var t = c.currentTime;
      playFmBell(c, 987.77, t, 0.14, 0.14, 2.0, 1200);
      playFmBell(c, 1318.51, t + 0.055, 0.22, 0.15, 2.5, 1600);
      playFmBell(c, 1661.22, t + 0.105, 0.28, 0.12, 2.0, 1400);
      playFmBell(c, 1975.53, t + 0.145, 0.34, 0.11, 3.0, 1800);
    },

    // Iconic Sonic Lose Rings scatter (rapid metallic clink cascade)
    loseRings: function (c) {
      var t = c.currentTime;
      var freqs = [1760, 1396, 1567, 1174, 1318, 987, 1108, 880, 783, 659];
      for (var i = 0; i < freqs.length; i++) {
        var st = t + i * 0.042;
        var vol = Math.max(0.03, 0.13 - i * 0.009);
        playFmBell(c, freqs[i], st, 0.11, vol, 2.7, 1500);
      }
    },

    // Sonic Checkpoint Starpost (crisp dual upward electronic chirp — great for Think Pause)
    checkpoint: function (c) {
      var t = c.currentTime;
      playFmBell(c, 880.0, t, 0.11, 0.12, 1.5, 700);
      playFmBell(c, 1108.73, t + 0.09, 0.13, 0.13, 1.5, 900);
      playFmBell(c, 1318.51, t + 0.18, 0.24, 0.14, 2.0, 1000);
    },

    // Classic Sonic Jump (crisp upward square/triangle sweep)
    jump: function (c) {
      var t = c.currentTime;
      playTone(c, 'square', 230, 860, t, 0.16, 0.06);
      playTone(c, 'triangle', 460, 1180, t + 0.02, 0.14, 0.05);
    },

    // Sonic Spring Boing (iconic oscillating pitch-bent bounce)
    spring: function (c) {
      var t = c.currentTime;
      var osc = c.createOscillator();
      var lfo = c.createOscillator();
      var lfoGain = c.createGain();
      var gain = c.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(240, t);
      osc.frequency.exponentialRampToValueAtTime(760, t + 0.26);
      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(34, t);
      lfoGain.gain.setValueAtTime(160, t);
      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.08, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.30);
      osc.connect(gain);
      gain.connect(c.destination);
      osc.start(t); lfo.start(t);
      osc.stop(t + 0.32); lfo.stop(t + 0.32);
    },

    // Sonic Spin Dash rev (fast climbing rev for starting an exam / Car Mode session)
    spindash: function (c) {
      var t = c.currentTime;
      playTone(c, 'sawtooth', 160, 440, t, 0.12, 0.07);
      playTone(c, 'sawtooth', 240, 660, t + 0.11, 0.13, 0.08);
      playTone(c, 'square', 360, 920, t + 0.22, 0.15, 0.06);
    },

    // Sonic Act Clear / Chaos Emerald Victory Fanfare (passing exam or completing task!)
    actClear: function (c) {
      var t = c.currentTime;
      var notes = [
        [523.25, 0.00, 0.12],
        [659.25, 0.11, 0.12],
        [783.99, 0.22, 0.12],
        [1046.50, 0.33, 0.20],
        [783.99, 0.54, 0.11],
        [1046.50, 0.66, 0.45]
      ];
      for (var i = 0; i < notes.length; i++) {
        playFmBell(c, notes[i][0], t + notes[i][1], notes[i][2], 0.13, 2.0, 900);
        playTone(c, 'triangle', notes[i][0] * 0.5, notes[i][0] * 0.5, t + notes[i][1], notes[i][2], 0.06);
      }
    }
  };

  window.SonicSFX = {
    play: function (name) {
      if (muted) return;
      var fn = SFX[name] || SFX.ring;
      var c = getCtx();
      if (!c) return;
      try { fn(c); } catch (_) {}
    },
    isMuted: function () { return muted; },
    setMuted: function (m) {
      muted = !!m;
      try { localStorage.setItem(MUTE_KEY, muted ? '1' : '0'); } catch (_) {}
      if (!muted) window.SonicSFX.play('ring');
    },
    toggleMute: function () {
      window.SonicSFX.setMuted(!muted);
      return muted;
    }
  };

  // Non-destructive universal Sonic SFX feedback hooks across all learning apps (never intercepts typing!)
  document.addEventListener('change', function (e) {
    var el = e.target;
    if (el && el.tagName === 'INPUT' && el.type === 'checkbox') {
      if (el.checked) window.SonicSFX.play('ring');
    }
  }, true);

  document.addEventListener('click', function (e) {
    var btn = e.target && e.target.closest ? e.target.closest('button, a.card, .option-btn, .deck-btn, .car-toggle') : null;
    if (!btn) return;
    var id = (btn.id || '').toLowerCase();
    var cls = String(btn.className || '').toLowerCase();
    var txt = (btn.textContent || '').toLowerCase();

    if (cls.includes('car-toggle') || id.includes('carmode') || id === 'agdockcarbtn') {
      window.SonicSFX.play('spring');
    } else if (id === 'btnplaypause' || id === 'agcarplaybtn' || txt.includes('start timed') || txt.includes('start drive')) {
      window.SonicSFX.play('spindash');
    } else if (id === 'btnnext' || id === 'btnrepeat' || id === 'agcarnext' || id === 'agcarprev' || id === 'btnnextchap') {
      window.SonicSFX.play('jump');
    } else if (cls.includes('answer-cell') || cls.includes('ag-ans')) {
      window.SonicSFX.play('ring');
    } else if (id === 'btnmarkdone' || txt.includes('check all')) {
      window.SonicSFX.play('actClear');
    }
  }, true);
})();
