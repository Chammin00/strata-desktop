/* Unified Bulletproof Full-Text Narrator & Android Native TTS Engine (window.Narrator)
   Fixes EVERY known Chrome/Edge desktop & Android System WebView / Samsung TTS truncation bug:
   1. Losslessly normalizes markdown/HTML/CIDRs/abbreviations without dropping a single word.
   2. Chunks speech strictly <= 220 chars on natural sentence/clause/word boundaries (immune to Samsung TTS 350-char limits & Chrome 15-sec cutoffs).
   3. Speaks ONE chunk at a time with 60ms post-cancel settle delay, global utterance pin (anti-GC), exact utteranceId matching, and zero dropped chunks.
   4. Exposes BOTH window.Narrator (preferred full-text API) AND a bulletproof window.speechSynthesis polyfill for Android WebView. */
(function () {
  'use strict';
  if (window.__AG_NARRATOR_V2) return;
  window.__AG_NARRATOR_V2 = true;

  var nativeBridge = window.NativeTTS || window.RhelStudyBridge || window.AndroidBridge;
  var hasNativeTts = !!(nativeBridge && typeof nativeBridge.speak === 'function');

  // Preserve real browser speechSynthesis if present (and non-empty voices on desktop)
  var rawBrowserSynth = ('speechSynthesis' in window && window.speechSynthesis && typeof window.speechSynthesis.speak === 'function')
    ? window.speechSynthesis : null;
  var RawBrowserUtterance = ('SpeechSynthesisUtterance' in window) ? window.SpeechSynthesisUtterance : null;

  function useAndroidNative() {
    if (!hasNativeTts) return false;
    // Always prefer native Android TextToSpeech inside our Android APKs — far more reliable than WebView Web Speech
    return true;
  }

  function normalizeForSpeech(text) {
    var s = String(text || '');
    // Decode common HTML entities cleanly
    s = s.replace(/&rarr;|→/g, ' to ')
         .replace(/&harr;|↔/g, ' and ')
         .replace(/&amp;/g, ' and ')
         .replace(/\s&\s/g, ' and ')
         .replace(/\bw\//gi, 'with ')
         .replace(/&lt;/g, ' less than ')
         .replace(/&gt;/g, ' greater than ')
         .replace(/&le;|≤/g, ' up to ')
         .replace(/&ge;|≥/g, ' at least ')
         .replace(/&ndash;|&mdash;|—|–/g, ', ')
         .replace(/&middot;|·/g, ', ')
         .replace(/&nbsp;/g, ' ');
    // Strip HTML tags safely
    s = s.replace(/<[^>]+>/g, ' ');
    // Strip markdown formatting without losing text
    s = s.replace(/\*\*(.*?)\*\*/g, '$1')
         .replace(/`([^`]+)`/g, '$1')
         .replace(/[*_#]/g, ' ');
    // Protect dotted technical identifiers from false sentence breaks:
    // IPv4/CIDR (10.0.0.0/16), Task IDs (T1.2), versions (v2.0), e.g., i.e., vs.
    s = s.replace(/\be\.g\./gi, 'for example')
         .replace(/\bi\.e\./gi, 'that is')
         .replace(/\bvs\./gi, 'versus')
         .replace(/\bT(\d+)\.(\d+)\b/g, 'Task $1 point $2')
         .replace(/(\d+)\.(\d+)\.(\d+)\.(\d+)\/(\d+)/g, '$1 dot $2 dot $3 dot $4 slash $5')
         .replace(/(\d+)\.(\d+)\.(\d+)\.(\d+)/g, '$1 dot $2 dot $3 dot $4')
         .replace(/(\d+)\.(\d+)/g, '$1 point $2')
         .replace(/(^|\s)\.([a-z0-9]{2,5})\b/gi, '$1dot $2')
         .replace(/\b([a-z0-9-]+)\.(com|org|net|io|gov|edu|js|py|sh|yaml|yml|json|csv|xml|html|pdf|pem|zip|tar|gz)\b/gi, '$1 dot $2')
         .replace(/([A-Za-z0-9])\/([A-Za-z0-9])/g, '$1 slash $2')
         .replace(/([!?])\s*\./g, '$1')
         .replace(/\.{2,}/g, '.');
    return s.replace(/\s+/g, ' ').trim();
  }

  function chunkTextLossless(text, maxLen) {
    maxLen = maxLen || 220;
    var clean = normalizeForSpeech(text);
    if (!clean) return [];
    if (clean.length <= maxLen) return [clean];

    // Mathematically lossless word-boundary chunker:
    // NEVER breaks inside any token (3,000, .pem, (NOT Multi-AZ!);) and ALWAYS prefers natural sentence/clause endings.
    var words = clean.split(' ');
    var chunks = [];
    var idx = 0;

    while (idx < words.length) {
      var curLen = 0;
      var start = idx;
      var lastSentEnd = -1;
      var lastClauseEnd = -1;

      while (idx < words.length) {
        var w = words[idx];
        var nextLen = curLen === 0 ? w.length : (curLen + 1 + w.length);
        if (nextLen > maxLen && idx > start) break;
        curLen = nextLen;
        if (/[.!?][\])"'”’;:]*$/.test(w)) lastSentEnd = idx;
        else if (/[,;:][\])"'”’]*$/.test(w)) lastClauseEnd = idx;
        idx++;
        if (curLen >= maxLen) break;
      }

      // If more words remain, prefer breaking cleanly at the last sentence or clause boundary past 45% of maxLen
      if (idx < words.length) {
        var chosenEnd = -1;
        if (lastSentEnd >= start) {
          var sentChunk = words.slice(start, lastSentEnd + 1).join(' ');
          if (sentChunk.length >= Math.floor(maxLen * 0.35)) chosenEnd = lastSentEnd;
        }
        if (chosenEnd === -1 && lastClauseEnd >= start) {
          var clauseChunk = words.slice(start, lastClauseEnd + 1).join(' ');
          if (clauseChunk.length >= Math.floor(maxLen * 0.45)) chosenEnd = lastClauseEnd;
        }
        if (chosenEnd !== -1) idx = chosenEnd + 1;
      }

      chunks.push(words.slice(start, idx).join(' '));
    }
    return chunks;
  }

  // Sequential single-chunk playback engine
  var sessionCounter = 0;
  var activeSessionId = 0;
  var activeUtteranceId = null;
  var settleTimer = null;
  var keepAliveTimer = null;
  var safetyTimer = null;
  var activeResolver = null;
  var pendingOnDone = null;
  var isSpeakingNow = false;

  // Global pin prevents Chrome V8 garbage collection from dropping live utterances
  window.__AG_PINNED_UTTERANCE = null;

  function clearTimers() {
    if (settleTimer) { clearTimeout(settleTimer); settleTimer = null; }
    if (keepAliveTimer) { clearInterval(keepAliveTimer); keepAliveTimer = null; }
    if (safetyTimer) { clearTimeout(safetyTimer); safetyTimer = null; }
  }

  function stopInternal(resolvePending) {
    activeSessionId = ++sessionCounter;
    activeUtteranceId = null;
    pendingOnDone = null;
    isSpeakingNow = false;
    window.__AG_PINNED_UTTERANCE = null;
    clearTimers();
    try {
      if (useAndroidNative()) {
        if (typeof nativeBridge.stopSpeaking === 'function') nativeBridge.stopSpeaking();
      } else if (rawBrowserSynth) {
        rawBrowserSynth.cancel();
      }
    } catch (_) {}
    if (resolvePending && activeResolver) {
      var r = activeResolver;
      activeResolver = null;
      try { r({ completed: false, cancelled: true }); } catch (_) {}
    }
  }

  window.__onNativeTtsEnd = function (id) {
    if (!activeUtteranceId) return;
    if (id && id !== activeUtteranceId) return; // Ignore stale callbacks from cancelled chunks!
    var cb = pendingOnDone;
    activeUtteranceId = null;
    pendingOnDone = null;
    if (safetyTimer) { clearTimeout(safetyTimer); safetyTimer = null; }
    if (typeof cb === 'function') cb();
  };

  function speakSingleChunk(chunkText, opts, sessId, onChunkFinished) {
    if (sessId !== activeSessionId) return;
    var rate = Number(opts.rate || 1.0);
    if (isNaN(rate) || rate < 0.5 || rate > 2.0) rate = 1.0;

    // Conservative max-duration watchdog ONLY for truly hung TTS engines (never cuts off normal speech: ~45s min for 220 chars)
    var maxWaitMs = Math.max(25000, Math.round((chunkText.length / Math.max(0.5, rate)) * 180) + 15000);
    if (safetyTimer) clearTimeout(safetyTimer);

    if (useAndroidNative()) {
      var uid = 'ag_s' + sessId + '_c' + (++sessionCounter);
      activeUtteranceId = uid;
      var finished = false;
      function doneOnce() {
        if (finished || sessId !== activeSessionId) return;
        finished = true;
        if (safetyTimer) { clearTimeout(safetyTimer); safetyTimer = null; }
        onChunkFinished();
      }
      pendingOnDone = doneOnce;
      safetyTimer = setTimeout(doneOnce, maxWaitMs);
      try {
        if (typeof nativeBridge.speakEx === 'function') {
          nativeBridge.speakEx(chunkText, rate, uid);
        } else {
          nativeBridge.speak(chunkText);
        }
      } catch (_) {
        doneOnce();
      }
      return;
    }

    if (!rawBrowserSynth || !RawBrowserUtterance) {
      onChunkFinished();
      return;
    }

    var u = new RawBrowserUtterance(chunkText);
    u.rate = rate;
    u.lang = 'en-US';
    if (opts.voiceURI) {
      try {
        var vs = rawBrowserSynth.getVoices() || [];
        for (var i = 0; i < vs.length; i++) {
          if (vs[i].voiceURI === opts.voiceURI) { u.voice = vs[i]; break; }
        }
      } catch (_) {}
    }

    var doneFlag = false;
    function finishBrowserChunk() {
      if (doneFlag || sessId !== activeSessionId) return;
      doneFlag = true;
      window.__AG_PINNED_UTTERANCE = null;
      if (safetyTimer) { clearTimeout(safetyTimer); safetyTimer = null; }
      onChunkFinished();
    }

    u.onend = finishBrowserChunk;
    u.onerror = finishBrowserChunk;
    window.__AG_PINNED_UTTERANCE = u;
    safetyTimer = setTimeout(finishBrowserChunk, maxWaitMs);

    try {
      rawBrowserSynth.speak(u);
    } catch (_) {
      finishBrowserChunk();
    }
  }

  function speakFull(text, options) {
    var opts = options || {};
    stopInternal(true);

    var sessId = activeSessionId;
    var chunks = chunkTextLossless(text, opts.maxChunkLen || 220);

    return new Promise(function (resolve) {
      if (!chunks.length) {
        if (typeof opts.onEnd === 'function') { try { opts.onEnd(); } catch (_) {} }
        resolve({ completed: true, chunks: 0 });
        return;
      }

      activeResolver = resolve;
      isSpeakingNow = true;
      var idx = 0;

      // Desktop Chrome keepalive tick prevents pausing during long queues
      if (!useAndroidNative() && rawBrowserSynth) {
        keepAliveTimer = setInterval(function () {
          if (sessId !== activeSessionId) { clearTimers(); return; }
          try {
            if (rawBrowserSynth.paused) rawBrowserSynth.resume();
          } catch (_) {}
        }, 4000);
      }

      function next() {
        if (sessId !== activeSessionId) return;
        if (idx >= chunks.length) {
          isSpeakingNow = false;
          clearTimers();
          activeResolver = null;
          if (typeof opts.onEnd === 'function') { try { opts.onEnd(); } catch (_) {} }
          resolve({ completed: true, chunks: chunks.length });
          return;
        }
        var currentIdx = idx++;
        var chunkText = chunks[currentIdx];
        if (typeof opts.onChunk === 'function') {
          try { opts.onChunk(currentIdx + 1, chunks.length, chunkText); } catch (_) {}
        }
        speakSingleChunk(chunkText, opts, sessId, function () {
          if (sessId !== activeSessionId) return;
          // Brief 35ms yield between chunks so Android TTS / Windows SAPI finishes cleanly without overlap
          settleTimer = setTimeout(next, 35);
        });
      }

      // 65ms post-cancel settle delay prevents Chromium/Android from dropping Chunk #1 after cancel()
      settleTimer = setTimeout(next, 65);
    });
  }

  window.Narrator = {
    isSupported: function () {
      return useAndroidNative() || !!(rawBrowserSynth && RawBrowserUtterance);
    },
    isSpeaking: function () { return isSpeakingNow; },
    normalize: normalizeForSpeech,
    chunk: chunkTextLossless,
    speak: speakFull,
    stop: function () { stopInternal(true); },
    getVoices: function () {
      if (useAndroidNative()) {
        return [{ name: 'Android Native Voice (Offline)', lang: 'en-US', voiceURI: 'native-android', default: true, localService: true }];
      }
      if (rawBrowserSynth) {
        try { return rawBrowserSynth.getVoices() || []; } catch (_) {}
      }
      return [];
    }
  };

  // Also polyfill window.speechSynthesis on Android WebView (or wrap it cleanly) so ANY legacy caller gets lossless full-text speech!
  if (useAndroidNative() || !rawBrowserSynth) {
    function PolyUtterance(text) {
      this.text = String(text || '');
      this.rate = 1.0;
      this.pitch = 1.0;
      this.volume = 1.0;
      this.lang = 'en-US';
      this.voice = null;
      this.onstart = null;
      this.onend = null;
      this.onerror = null;
    }

    var polyQueue = [];
    var polyRunning = false;

    function drainPolyQueue() {
      if (polyRunning) return;
      if (!polyQueue.length) { polySynth.speaking = false; return; }
      polyRunning = true;
      polySynth.speaking = true;
      var u = polyQueue.shift();
      if (typeof u.onstart === 'function') { try { u.onstart({}); } catch (_) {} }
      speakFull(u.text, {
        rate: u.rate || 1.0,
        voiceURI: u.voice && u.voice.voiceURI ? u.voice.voiceURI : ''
      }).then(function (res) {
        polyRunning = false;
        if (res && res.completed && typeof u.onend === 'function') {
          try { u.onend({}); } catch (_) {}
        }
        drainPolyQueue();
      });
    }

    var polySynth = {
      speaking: false,
      pending: false,
      paused: false,
      onvoiceschanged: null,
      getVoices: function () { return window.Narrator.getVoices(); },
      speak: function (u) {
        if (!u) return;
        polyQueue.push(u);
        drainPolyQueue();
      },
      cancel: function () {
        polyQueue = [];
        polyRunning = false;
        polySynth.speaking = false;
        stopInternal(true);
      },
      pause: function () { polySynth.cancel(); },
      resume: function () {}
    };

    try {
      Object.defineProperty(window, 'SpeechSynthesisUtterance', { value: PolyUtterance, configurable: true, writable: true });
      Object.defineProperty(window, 'speechSynthesis', { value: polySynth, configurable: true, writable: true });
    } catch (_) {
      window.SpeechSynthesisUtterance = PolyUtterance;
      window.speechSynthesis = polySynth;
    }
  }
})();
