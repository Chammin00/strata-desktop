/* Universal Mobile & Samsung Galaxy Z Fold 6 Keyboard / Terminal Compatibility Runtime */
(function () {
  'use strict';

  if (window.__CHAM_MOBILE_COMPAT_INIT) return;
  window.__CHAM_MOBILE_COMPAT_INIT = true;

  // Native Android TextToSpeech -> window.speechSynthesis polyfill
  // Android System WebView lacks Web Speech API; this bridges native offline Android TTS cleanly
  // (including sequential sentence chunking and onend callbacks for Car Mode & Read Chapter Aloud).
  (function installNativeTtsPolyfill() {
    if (window.__AG_NARRATOR_V2) return;
    var bridge = window.NativeTTS || window.RhelStudyBridge || window.AndroidBridge;
    if (!bridge || typeof bridge.speak !== 'function') return;
    var hasNativeWebSpeech = ('speechSynthesis' in window) && typeof window.speechSynthesis.speak === 'function';
    if (hasNativeWebSpeech) {
      try {
        if ((window.speechSynthesis.getVoices() || []).length > 0) return;
      } catch (_) {}
    }

    var seq = 0;
    var queue = [];
    var currentUtterance = null;
    var activeId = null;

    function speakNext() {
      if (currentUtterance) return;
      if (!queue.length) {
        synth.speaking = false;
        return;
      }
      currentUtterance = queue.shift();
      var text = String(currentUtterance.text || '').replace(/\s+/g, ' ').trim();
      if (!text) {
        var empty = currentUtterance;
        currentUtterance = null;
        if (typeof empty.onend === 'function') { try { empty.onend({}); } catch (_) {} }
        speakNext();
        return;
      }
      synth.speaking = true;
      activeId = 'ag_tts_' + (++seq);
      if (typeof currentUtterance.onstart === 'function') { try { currentUtterance.onstart({}); } catch (_) {} }
      var rate = Number(currentUtterance.rate || 1.0);
      if (isNaN(rate) || rate < 0.5) rate = 1.0;
      try {
        if (typeof bridge.speakEx === 'function') bridge.speakEx(text, rate, activeId);
        else bridge.speak(text);
      } catch (_) {
        window.__onNativeTtsEnd(activeId);
      }
    }

    window.__onNativeTtsEnd = function (id) {
      if (!activeId || (id && id !== activeId)) return;
      var finished = currentUtterance;
      currentUtterance = null;
      activeId = null;
      if (finished && typeof finished.onend === 'function') { try { finished.onend({}); } catch (_) {} }
      speakNext();
    };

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

    var synth = {
      speaking: false,
      pending: false,
      paused: false,
      onvoiceschanged: null,
      getVoices: function () {
        return [{ name: 'Android Native Voice (Offline)', lang: 'en-US', voiceURI: 'native-android', default: true, localService: true }];
      },
      speak: function (utterance) {
        if (!utterance) return;
        queue.push(utterance);
        if (!currentUtterance) speakNext();
      },
      cancel: function () {
        queue = [];
        currentUtterance = null;
        activeId = null;
        synth.speaking = false;
        try {
          if (typeof bridge.stopSpeaking === 'function') bridge.stopSpeaking();
        } catch (_) {}
      },
      pause: function () { synth.cancel(); },
      resume: function () {}
    };

    try {
      Object.defineProperty(window, 'SpeechSynthesisUtterance', { value: PolyUtterance, configurable: true, writable: true });
      Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true, writable: true });
    } catch (_) {
      window.SpeechSynthesisUtterance = PolyUtterance;
      window.speechSynthesis = synth;
    }
  })();

  var activeField = null;
  var pointerDownPos = null;
  var lastEnterSubmitAt = 0;

  function callNativeShowKeyboard() {
    try {
      if (window.MobileImeBridge && typeof window.MobileImeBridge.showKeyboard === 'function') {
        window.MobileImeBridge.showKeyboard();
        return;
      }
      if (window.RhelStudyBridge && typeof window.RhelStudyBridge.showKeyboard === 'function') {
        window.RhelStudyBridge.showKeyboard();
        return;
      }
      if (window.AndroidBridge && typeof window.AndroidBridge.showKeyboard === 'function') {
        window.AndroidBridge.showKeyboard();
      }
    } catch (_) {}
  }

  function callNativeHideKeyboard() {
    try {
      if (window.MobileImeBridge && typeof window.MobileImeBridge.hideKeyboard === 'function') {
        window.MobileImeBridge.hideKeyboard();
        return;
      }
      if (window.RhelStudyBridge && typeof window.RhelStudyBridge.hideKeyboard === 'function') {
        window.RhelStudyBridge.hideKeyboard();
        return;
      }
      if (window.AndroidBridge && typeof window.AndroidBridge.hideKeyboard === 'function') {
        window.AndroidBridge.hideKeyboard();
      }
    } catch (_) {}
  }

  function isTextEditable(el) {
    if (!el || el.nodeType !== 1) return false;
    var tag = (el.tagName || '').toUpperCase();
    if (tag === 'TEXTAREA') return !el.disabled && !el.readOnly;
    if (tag === 'INPUT') {
      var t = (el.type || 'text').toLowerCase();
      if (
        t === 'checkbox' || t === 'radio' || t === 'button' || t === 'submit' ||
        t === 'reset' || t === 'range' || t === 'color' || t === 'file' || t === 'hidden'
      ) {
        return false;
      }
      return !el.disabled && !el.readOnly;
    }
    return !!el.isContentEditable;
  }

  function isTerminalLikeInput(el) {
    if (!isTextEditable(el)) return false;
    var id = (el.id || '').toLowerCase();
    var cls = (el.className || '').toString().toLowerCase();
    var ph = (el.getAttribute('placeholder') || '').toLowerCase();
    return (
      /term|cmd|cli|pex|bf-in|ws-sb-in|boss-in|vim|drill|code|decoder|shell/.test(id) ||
      /term|terminal|cmd|cli|code-input|decoder/.test(cls) ||
      /command|enter|bash|rhel|linux|powershell|aws|kubectl|sql|vim/.test(ph)
    );
  }

  function configureEditable(el) {
    if (!isTextEditable(el) || el.dataset.chamImeReady === '1') return;
    el.dataset.chamImeReady = '1';
    el.style.userSelect = 'text';
    el.style.webkitUserSelect = 'text';
    el.style.pointerEvents = 'auto';
    el.style.touchAction = 'manipulation';

    if (isTerminalLikeInput(el)) {
      el.setAttribute('autocomplete', 'off');
      el.setAttribute('autocorrect', 'off');
      el.setAttribute('autocapitalize', 'none');
      el.setAttribute('spellcheck', 'false');
      if (!el.getAttribute('inputmode')) el.setAttribute('inputmode', 'text');
      if (el.tagName === 'INPUT' && !el.getAttribute('enterkeyhint')) {
        el.setAttribute('enterkeyhint', 'send');
      }

      // Android soft keyboard Enter / Go fallback for inputs that only listen to keydown('Enter')
      if (el.tagName === 'INPUT') {
        el.addEventListener('keydown', function (e) {
          if (e.key === 'Enter' || e.keyCode === 13) {
            lastEnterSubmitAt = Date.now();
          }
        }, true);

        el.addEventListener('beforeinput', function (e) {
          if (e.inputType === 'insertLineBreak' && Date.now() - lastEnterSubmitAt > 180) {
            e.preventDefault();
            triggerSubmitForInput(el);
          }
        });

        el.addEventListener('keyup', function (e) {
          if ((e.key === 'Enter' || e.keyCode === 13) && Date.now() - lastEnterSubmitAt > 180) {
            triggerSubmitForInput(el);
          }
        });
      }
    }
  }

  function scanEditables(root) {
    if (!root || !root.querySelectorAll) return;
    var nodes = root.querySelectorAll('input, textarea, [contenteditable="true"]');
    for (var i = 0; i < nodes.length; i++) {
      configureEditable(nodes[i]);
    }
  }

  function findVisibleTerminalInput(startEl) {
    var selectors = [
      '#term-input',
      '#termInput',
      '#term-cmd-input',
      '#cmd-input',
      '#pex-input',
      '#bf-in',
      '#cli-tt-in',
      '#ws-sb-in',
      '#boss-in',
      '#ho-vim-cmd',
      '#ho-vim-textarea',
      '.term-input',
      '.terminal-input',
      'input[type="text"]',
      'textarea'
    ];

    var cur = startEl;
    for (var depth = 0; cur && depth < 7; depth++, cur = cur.parentElement) {
      for (var s = 0; s < selectors.length; s++) {
        var found = cur.querySelector(selectors[s]);
        if (found && isTextEditable(found) && isVisible(found)) {
          return found;
        }
      }
    }
    return null;
  }

  function isVisible(el) {
    if (!el) return false;
    var rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  }

  function isTerminalContainerTap(target) {
    if (!target || target.nodeType !== 1) return false;
    if (target.closest('button:not(#output):not(#pex-output), a, select, label, summary')) {
      return false;
    }
    return !!target.closest(
      '#termBox, #term-output, #term-output-area, #output, #pex-output, ' +
      '.term-box, .terminal-window, .terminal-body, .terminal-screen, ' +
      '.term-input-row, .term-prompt-row, .terminal-input-line, .code-input-wrap, ' +
      '.lab-terminal-layout .terminal-window, .sim-console-terminal, #pex-terminal'
    );
  }

  function focusAndShowKeyboard(el) {
    if (!isTextEditable(el)) return;
    configureEditable(el);
    activeField = el;

    try {
      el.focus({ preventScroll: false });
    } catch (_) {
      try { el.focus(); } catch (__) {}
    }

    if (typeof el.selectionStart === 'number' && el.value) {
      try {
        var end = el.value.length;
        el.setSelectionRange(end, end);
      } catch (_) {}
    }

    callNativeShowKeyboard();
    setTimeout(function () {
      if (document.activeElement !== el) {
        try { el.focus(); } catch (_) {}
      }
      callNativeShowKeyboard();
      scrollActiveFieldIntoView();
    }, 65);

    updateCliBarVisibility();
  }

  function scrollActiveFieldIntoView() {
    if (!activeField || !isVisible(activeField)) return;
    try {
      activeField.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'smooth' });
    } catch (_) {
      try { activeField.scrollIntoView(false); } catch (__) {}
    }
  }

  function triggerSubmitForInput(el) {
    if (!el) return;
    lastEnterSubmitAt = Date.now();
    if (el.form) {
      if (typeof el.form.requestSubmit === 'function') {
        el.form.requestSubmit();
        return;
      }
      el.form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
      return;
    }
    // Dispatch synthetic Enter keydown for custom terminal listeners
    el.dispatchEvent(new KeyboardEvent('keydown', {
      key: 'Enter',
      code: 'Enter',
      keyCode: 13,
      which: 13,
      bubbles: true,
      cancelable: true
    }));
  }

  function insertTextAtCursor(el, text) {
    if (!isTextEditable(el)) return;
    var start = typeof el.selectionStart === 'number' ? el.selectionStart : (el.value || '').length;
    var end = typeof el.selectionEnd === 'number' ? el.selectionEnd : start;
    var val = el.value || '';
    el.value = val.slice(0, start) + text + val.slice(end);
    var nextPos = start + text.length;
    try {
      el.setSelectionRange(nextPos, nextPos);
    } catch (_) {}
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }

  // Floating Mobile CLI Quick-Key Bar (auto-disabled if app already provides #symbol-dock)
  var cliBar = null;
  function ensureCliBar() {
    if (cliBar || window.__CHAM_SKIP_CLI_BAR || document.getElementById('symbol-dock')) return cliBar;
    cliBar = document.createElement('div');
    cliBar.id = 'cham-mobile-cli-bar';
    cliBar.setAttribute('role', 'toolbar');
    cliBar.setAttribute('aria-label', 'Mobile terminal quick keys');

    var keys = [
      { label: 'KB', kind: 'kb', title: 'Open Android Keyboard' },
      { label: '-', text: '-' },
      { label: '--', text: '--' },
      { label: '/', text: '/' },
      { label: '|', text: ' | ' },
      { label: '>', text: ' > ' },
      { label: '~', text: '~' },
      { label: '$', text: '$' },
      { label: '_', text: '_' },
      { label: 'sudo', text: 'sudo ' },
      { label: 'Up', kind: 'up', title: 'Previous command' },
      { label: 'Run', kind: 'run', title: 'Execute command' },
      { label: 'Hide', kind: 'close', title: 'Hide keyboard' }
    ];

    keys.forEach(function (item) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = item.label;
      if (item.title) btn.title = item.title;
      if (item.kind === 'kb') btn.className = 'is-kb-btn';
      if (item.kind === 'run') btn.className = 'is-run-btn';
      if (item.kind === 'close') btn.className = 'is-close-btn';

      btn.addEventListener('pointerdown', function (e) {
        // Keep keyboard open & preserve input focus when tapping symbol buttons
        e.preventDefault();
        e.stopPropagation();
        if (!activeField && isTextEditable(document.activeElement)) {
          activeField = document.activeElement;
        }
        if (item.kind === 'kb') {
          if (activeField) focusAndShowKeyboard(activeField);
          else callNativeShowKeyboard();
        } else if (item.kind === 'close') {
          if (activeField) activeField.blur();
          callNativeHideKeyboard();
          hideCliBar();
        } else if (item.kind === 'up' && activeField) {
          activeField.dispatchEvent(new KeyboardEvent('keydown', {
            key: 'ArrowUp', code: 'ArrowUp', keyCode: 38, which: 38, bubbles: true, cancelable: true
          }));
        } else if (item.kind === 'run' && activeField) {
          triggerSubmitForInput(activeField);
          setTimeout(function () {
            if (activeField && document.body.contains(activeField)) {
              try { activeField.focus(); } catch (_) {}
            }
          }, 40);
        } else if (item.text && activeField) {
          insertTextAtCursor(activeField, item.text);
        }
      });

      cliBar.appendChild(btn);
    });

    document.body.appendChild(cliBar);
    return cliBar;
  }

  function showCliBar() {
    var bar = ensureCliBar();
    if (!bar) return;
    bar.classList.add('is-visible');
    document.body.classList.add('cham-cli-bar-open');
  }

  function hideCliBar() {
    if (!cliBar) return;
    cliBar.classList.remove('is-visible');
    document.body.classList.remove('cham-cli-bar-open');
  }

  function updateCliBarVisibility() {
    var el = document.activeElement;
    if (isTextEditable(el) && isTerminalLikeInput(el)) {
      activeField = el;
      showCliBar();
    } else if (!isTextEditable(el)) {
      hideCliBar();
    }
  }

  // Global tap detection: direct input tap OR tap anywhere inside a terminal box
  document.addEventListener('pointerdown', function (e) {
    pointerDownPos = { x: e.clientX || 0, y: e.clientY || 0 };
  }, true);

  document.addEventListener('pointerup', function (e) {
    var target = e.target;
    if (!target || target.closest('#cham-mobile-cli-bar')) return;

    if (pointerDownPos) {
      var dx = Math.abs((e.clientX || 0) - pointerDownPos.x);
      var dy = Math.abs((e.clientY || 0) - pointerDownPos.y);
      if (dx > 14 || dy > 14) return; // Ignore scroll drags
    }

    if (isTextEditable(target)) {
      focusAndShowKeyboard(target);
      return;
    }

    if (isTerminalContainerTap(target)) {
      var input = findVisibleTerminalInput(target);
      if (input) {
        focusAndShowKeyboard(input);
      }
    }
  }, true);

  document.addEventListener('focusin', function (e) {
    var target = e.target;
    if (isTextEditable(target)) {
      configureEditable(target);
      activeField = target;
      callNativeShowKeyboard();
      updateCliBarVisibility();
      setTimeout(scrollActiveFieldIntoView, 140);
    }
  }, true);

  document.addEventListener('focusout', function () {
    setTimeout(function () {
      if (!isTextEditable(document.activeElement)) {
        hideCliBar();
      }
    }, 120);
  }, true);

  // React smoothly when Android IME opens or Z Fold 6 folds/unfolds
  window.__onAndroidImeChange = function (imePx) {
    document.documentElement.style.setProperty('--cham-ime-h', (imePx || 0) + 'px');
    if (imePx > 0) {
      setTimeout(scrollActiveFieldIntoView, 80);
    }
  };

  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', function () {
      if (activeField && document.activeElement === activeField) {
        setTimeout(scrollActiveFieldIntoView, 60);
      }
    });
  }

  // Bridge single-finger touch gestures on 3D Cert Studio canvas (which only binds mouse events)
  function attachCert3DTouchBridge() {
    var container = document.getElementById('studio-canvas-container');
    if (!container || container.dataset.chamTouchBridged === '1') return;
    container.dataset.chamTouchBridged = '1';
    var activeTouchId = null;

    container.addEventListener('touchstart', function (e) {
      if (e.touches.length !== 1) return;
      if (window.studioEngine && typeof window.studioEngine.isModalOpen === 'function' && window.studioEngine.isModalOpen()) return;
      var canvas = container.querySelector('canvas');
      if (!canvas) return;
      var t = e.touches[0];
      activeTouchId = t.identifier;
      canvas.dispatchEvent(new MouseEvent('mousedown', {
        bubbles: true, cancelable: true, clientX: t.clientX, clientY: t.clientY, button: 0
      }));
    }, { passive: true });

    container.addEventListener('touchmove', function (e) {
      if (activeTouchId === null) return;
      if (window.studioEngine && typeof window.studioEngine.isModalOpen === 'function' && window.studioEngine.isModalOpen()) return;
      for (var i = 0; i < e.touches.length; i++) {
        if (e.touches[i].identifier === activeTouchId) {
          var t = e.touches[i];
          window.dispatchEvent(new MouseEvent('mousemove', {
            bubbles: true, cancelable: true, clientX: t.clientX, clientY: t.clientY, button: 0
          }));
          break;
        }
      }
    }, { passive: true });

    container.addEventListener('touchend', function (e) {
      if (activeTouchId === null) return;
      var t = e.changedTouches[0];
      activeTouchId = null;
      if (t) {
        window.dispatchEvent(new MouseEvent('mouseup', {
          bubbles: true, cancelable: true, clientX: t.clientX, clientY: t.clientY, button: 0
        }));
      }
    }, { passive: true });
  }

  // Observe dynamically rendered modals / terminals across all apps
  function boot() {
    scanEditables(document);
    attachCert3DTouchBridge();
    var mo = new MutationObserver(function (mutations) {
      for (var i = 0; i < mutations.length; i++) {
        var added = mutations[i].addedNodes;
        for (var j = 0; j < added.length; j++) {
          var n = added[j];
          if (n && n.nodeType === 1) {
            if (isTextEditable(n)) configureEditable(n);
            else scanEditables(n);
          }
        }
      }
    });
    if (document.body) {
      mo.observe(document.body, { childList: true, subtree: true });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
