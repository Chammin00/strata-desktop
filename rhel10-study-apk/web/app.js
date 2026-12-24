(function () {
  const STORAGE_KEY = 'rhel10.study.state.v1';
  const QUESTS = window.RHEL10_QUESTS || [];
  const WINGS = window.RHEL10_WINGS || [];
  const MOCK_TASKS = window.RHEL10_MOCK_TASKS || [];
  const FLASHCARDS = window.RHEL10_FLASHCARDS || [];
  const CHEATSHEET = window.RHEL10_CHEATSHEET || [];

  const defaultState = {
    tab: 'labs',
    wingFilter: 'all',
    selectedQuestId: QUESTS[0] ? QUESTS[0].id : null,
    mobileLabOpen: false,
    completedQuests: {},
    questSteps: {},
    questLogs: {},
    showHints: false,
    showSolution: false,
    examNodeFilter: 'all',
    examChecked: {},
    examRevealed: {},
    examSecondsLeft: 180 * 60,
    examRunning: false,
    fcDomain: 'All',
    fcIndex: 0,
    fcFlipped: false,
    fcMastered: {},
    cheatQuery: '',
  };

  let state = loadState();
  let examTimerId = null;

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return { ...defaultState };
      const parsed = JSON.parse(raw);
      return {
        ...defaultState,
        completedQuests: parsed.completedQuests || {},
        examChecked: parsed.examChecked || {},
        fcMastered: parsed.fcMastered || {},
      };
    } catch {
      return { ...defaultState };
    }
  }

  function saveState() {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          completedQuests: state.completedQuests,
          examChecked: state.examChecked,
          fcMastered: state.fcMastered,
        })
      );
    } catch {}
  }

  function haptic(kind) {
    if (window.RhelStudyBridge && window.RhelStudyBridge.haptic) {
      window.RhelStudyBridge.haptic(kind);
    }
  }

  function copyText(text) {
    if (window.RhelStudyBridge && window.RhelStudyBridge.copyText) {
      window.RhelStudyBridge.copyText(text);
    } else if (navigator.clipboard) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
    haptic('tick');
    toast('Copied to clipboard');
  }

  function speakText(text) {
    if (window.RhelStudyBridge && window.RhelStudyBridge.speak) {
      window.RhelStudyBridge.speak(text);
      return;
    }
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.rate = 1.0;
      window.speechSynthesis.speak(u);
    }
  }

  let toastTimer = null;
  function toast(msg) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2000);
  }

  function esc(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function updateHeaderStats() {
    let xp = 0;
    QUESTS.forEach((q) => {
      if (state.completedQuests[q.id]) xp += q.xp || 100;
    });
    const totalItems = QUESTS.length + MOCK_TASKS.length + FLASHCARDS.length;
    const doneItems =
      Object.keys(state.completedQuests).length +
      Object.keys(state.examChecked).length +
      Object.keys(state.fcMastered).length;
    const pct = totalItems > 0 ? Math.round((doneItems / totalItems) * 100) : 0;

    document.getElementById('xpPill').textContent = `${xp} XP`;
    document.getElementById('readyPill').textContent = `${pct}% Ready`;
  }

  function formatTimer(sec) {
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = sec % 60;
    return [h, m, s].map((n) => String(n).padStart(2, '0')).join(':');
  }

  function runTerminalCommand(quest, rawCmd) {
    const cmd = rawCmd.trim();
    if (!cmd) return;
    const logs = state.questLogs[quest.id] ? [...state.questLogs[quest.id]] : [...(quest.initialLogs || [])];
    const doneMap = state.questSteps[quest.id] ? { ...state.questSteps[quest.id] } : {};
    logs.push({ cls: 'cmd', text: `[root@${quest.node || 'node1'} ~]# ${cmd}` });

    let matchedAny = false;
    (quest.steps || []).forEach((st, idx) => {
      if (!doneMap[idx] && st.pattern && st.pattern.test(cmd)) {
        doneMap[idx] = true;
        matchedAny = true;
        logs.push({ cls: 'ok', text: `✓ Verified: ${st.label}` });
      }
    });

    if (!matchedAny) {
      logs.push({ cls: 'info', text: `Executed: ${cmd}` });
    }

    state.questLogs[quest.id] = logs;
    state.questSteps[quest.id] = doneMap;

    const totalSteps = (quest.steps || []).length;
    const completedCount = Object.keys(doneMap).length;
    if (totalSteps > 0 && completedCount >= totalSteps && !state.completedQuests[quest.id]) {
      state.completedQuests[quest.id] = true;
      saveState();
      haptic('success');
      toast(`Quest Complete! +${quest.xp || 100} XP`);
    } else {
      haptic('tick');
    }

    render();
    const termBox = document.getElementById('termBox');
    if (termBox) termBox.scrollTop = termBox.scrollHeight;
  }

  function renderLabs() {
    const filtered = QUESTS.filter((q) => state.wingFilter === 'all' || q.wingId === state.wingFilter);
    const activeQuest =
      filtered.find((q) => q.id === state.selectedQuestId) || filtered[0] || QUESTS[0];
    if (activeQuest) state.selectedQuestId = activeQuest.id;

    const isWide = window.innerWidth >= 740;
    const wingChips = [
      { id: 'all', label: `All (${QUESTS.length})` },
      ...WINGS.map((w) => ({
        id: w.id,
        label: w.shortName.replace(/^\d+\.\s*/, ''),
      })),
    ];

    const listHtml = `
      <div class="quest-list">
        ${filtered
          .map((q) => {
            const done = !!state.completedQuests[q.id];
            const sel = activeQuest && activeQuest.id === q.id;
            return `
              <button type="button" class="quest-card ${sel ? 'selected' : ''} ${done ? 'done' : ''}" data-quest="${esc(q.id)}">
                <div class="quest-card-top">
                  <span class="quest-title">${esc(q.title)}</span>
                  <span class="badge ${done ? 'done' : q.rhel10New ? 'new' : ''}">
                    ${done ? 'DONE' : q.rhel10New ? 'RHEL 10' : `${q.xp || 100} XP`}
                  </span>
                </div>
                <span class="quest-meta">${esc(q.difficulty || '')} · ${esc(q.node || 'node1')} · ${(q.steps || []).length} steps</span>
              </button>
            `;
          })
          .join('')}
      </div>
    `;

    let labHtml = '';
    if (activeQuest) {
      const doneSteps = state.questSteps[activeQuest.id] || {};
      const logs = state.questLogs[activeQuest.id] || (activeQuest.initialLogs || []).map((t) => ({ cls: 'info', text: t }));
      const chips = activeQuest.quickChips || activeQuest.solution || [];

      labHtml = `
        <section class="lab-panel">
          <div class="lab-head">
            <div>
              ${!isWide ? '<button type="button" class="btn" id="backToListBtn" style="margin-bottom:8px;">← All Labs</button>' : ''}
              <h2>${esc(activeQuest.title)}</h2>
              <div class="quest-meta">${esc(activeQuest.difficulty)} · ${esc(activeQuest.node || 'node1')} · +${activeQuest.xp || 100} XP</div>
            </div>
            ${state.completedQuests[activeQuest.id] ? '<span class="badge done">MASTERED</span>' : ''}
          </div>

          <p style="margin:0;font-size:13px;color:#d8dce4;">${esc(activeQuest.description)}</p>

          ${activeQuest.beginnerTip ? `<div class="tip-box"><strong>Tip:</strong> ${esc(activeQuest.beginnerTip)}</div>` : ''}

          <div class="step-list">
            ${(activeQuest.steps || [])
              .map((st, i) => {
                const ok = !!doneSteps[i];
                return `
                  <div class="step-row ${ok ? 'ok' : ''}">
                    <span class="step-dot">${ok ? '✓' : i + 1}</span>
                    <span>${esc(st.label)}</span>
                  </div>
                `;
              })
              .join('')}
          </div>

          <div>
            <div class="quest-meta" style="margin-bottom:5px;">1-Tap Command Chips (tap to run):</div>
            <div class="quick-chips">
              ${chips
                .map((c) => `<button type="button" class="cmd-chip" data-chip="${esc(c)}">${esc(c)}</button>`)
                .join('')}
            </div>
          </div>

          <div id="termBox" class="term-box">
            ${logs
              .map((l) => {
                const obj = typeof l === 'string' ? { cls: 'info', text: l } : l;
                return `<div class="term-line ${obj.cls}">${esc(obj.text)}</div>`;
              })
              .join('')}
          </div>

          <form id="termForm" class="term-input-row">
            <input id="termInput" class="term-input" type="text" placeholder="Type RHEL 10 command..." autocomplete="off" autocapitalize="none" spellcheck="false" />
            <button type="submit" class="btn primary">Run</button>
          </form>

          <div class="btn-row">
            <button type="button" class="btn" id="toggleHintsBtn">${state.showHints ? 'Hide Hints' : 'Hints'}</button>
            <button type="button" class="btn" id="toggleSolBtn">${state.showSolution ? 'Hide Solution' : 'Solution'}</button>
            <button type="button" class="btn" id="resetLabBtn">Reset Lab</button>
            <button type="button" class="btn green" id="markDoneBtn">${state.completedQuests[activeQuest.id] ? 'Unmark' : 'Mark Complete'}</button>
          </div>

          ${
            state.showHints && activeQuest.hints
              ? `<div class="solution-box" style="color:#f4d69c;">${activeQuest.hints.map((h, i) => `${i + 1}. ${esc(h)}`).join('\n')}</div>`
              : ''
          }
          ${
            state.showSolution && activeQuest.solution
              ? `<div class="solution-box">${activeQuest.solution.map((s) => esc(s)).join('\n')}\n\n# ${esc(activeQuest.explanation || '')}</div>`
              : ''
          }
        </section>
      `;
    }

    return `
      <div class="chip-bar">
        ${wingChips
          .map((c) => `<button type="button" class="chip ${state.wingFilter === c.id ? 'active' : ''}" data-wing="${esc(c.id)}">${esc(c.label)}</button>`)
          .join('')}
      </div>
      <div class="labs-split">
        ${isWide || !state.mobileLabOpen ? listHtml : ''}
        ${isWide || state.mobileLabOpen ? labHtml : ''}
      </div>
    `;
  }

  function renderExam() {
    const filtered = MOCK_TASKS.filter((t) => state.examNodeFilter === 'all' || t.node === state.examNodeFilter);
    const totalPts = MOCK_TASKS.reduce((acc, t) => acc + t.points, 0);
    const earnedPts = MOCK_TASKS.reduce((acc, t) => acc + (state.examChecked[t.id] ? t.points : 0), 0);
    const passed = earnedPts >= 210;

    return `
      <div class="exam-banner">
        <div>
          <div class="quest-meta">EX200 3-Hour Mock Arena · 210 pts to pass</div>
          <div id="examClock" class="exam-timer tabular">${formatTimer(state.examSecondsLeft)}</div>
        </div>
        <div>
          <div class="stat-pill ${passed ? 'green' : ''}" style="font-size:13px;margin-bottom:6px;display:inline-block;">
            Score: ${earnedPts} / ${totalPts} pts ${passed ? '(PASS)' : ''}
          </div>
          <div class="btn-row">
            <button type="button" class="btn primary" id="examStartBtn">${state.examRunning ? 'Pause' : 'Start 3h'}</button>
            <button type="button" class="btn" id="examResetBtn">Reset</button>
          </div>
        </div>
      </div>

      <div class="chip-bar">
        <button type="button" class="chip ${state.examNodeFilter === 'all' ? 'active' : ''}" data-node="all">All 22 Tasks</button>
        <button type="button" class="chip ${state.examNodeFilter === 'node1' ? 'active' : ''}" data-node="node1">Node 1 (1–15)</button>
        <button type="button" class="chip ${state.examNodeFilter === 'node2' ? 'active' : ''}" data-node="node2">Node 2 (16–22)</button>
      </div>

      ${filtered
        .map((t) => {
          const checked = !!state.examChecked[t.id];
          const rev = !!state.examRevealed[t.id];
          return `
            <article class="exam-task ${checked ? 'checked' : ''}">
              <div class="exam-task-head">
                <span class="exam-task-title">Task ${t.id}: ${esc(t.title)}</span>
                <span class="badge ${checked ? 'done' : ''}">${t.node} · ${t.points} pts</span>
              </div>
              <p style="margin:6px 0 8px;font-size:12.5px;color:#cbd2dd;">${esc(t.objective)}</p>
              <div class="btn-row">
                <button type="button" class="btn ${checked ? 'green' : ''}" data-exam-check="${t.id}">
                  ${checked ? '✓ Completed' : 'Mark Done'}
                </button>
                <button type="button" class="btn" data-exam-sol="${t.id}">
                  ${rev ? 'Hide Answer' : 'Show Solution'}
                </button>
                <button type="button" class="btn" data-copy-sol="${t.id}">Copy Cmds</button>
              </div>
              ${rev ? `<div class="solution-box" style="margin-top:8px;">${t.commands.map((c) => esc(c)).join('\n')}</div>` : ''}
            </article>
          `;
        })
        .join('')}
    `;
  }

  function renderFlashcards() {
    const domains = ['All', ...Array.from(new Set(FLASHCARDS.map((c) => c.domain)))];
    const deck = FLASHCARDS.filter((c) => state.fcDomain === 'All' || c.domain === state.fcDomain);
    const card = deck[state.fcIndex % deck.length] || FLASHCARDS[0];
    const mastered = !!state.fcMastered[card.id];

    return `
      <div class="fc-wrap">
        <div class="chip-bar">
          ${domains
            .map((d) => `<button type="button" class="chip ${state.fcDomain === d ? 'active' : ''}" data-fcdom="${esc(d)}">${esc(d)}</button>`)
            .join('')}
        </div>

        <button type="button" class="fc-card" id="fcFlipBtn">
          <div class="quest-card-top">
            <span class="badge new">${esc(card.domain)}</span>
            <span class="quest-meta tabular">${(state.fcIndex % deck.length) + 1} / ${deck.length} · ${mastered ? 'Mastered' : 'Learning'}</span>
          </div>
          <div class="fc-q">${esc(card.q)}</div>
          ${
            state.fcFlipped
              ? `<div class="fc-a">${esc(card.a)}</div>`
              : `<div class="quest-meta">Tap card to reveal RHEL 10 answer</div>`
          }
        </button>

        <div class="btn-row">
          <button type="button" class="btn" id="fcPrevBtn">← Prev</button>
          <button type="button" class="btn primary" id="fcSpeakBtn">🔊 Speak</button>
          <button type="button" class="btn ${mastered ? 'green' : ''}" id="fcMasterBtn">${mastered ? '✓ Mastered' : 'Got It'}</button>
          <button type="button" class="btn" id="fcNextBtn">Next →</button>
        </div>
      </div>
    `;
  }

  function renderCheatSheet() {
    const q = state.cheatQuery.trim().toLowerCase();
    const groups = CHEATSHEET.map((g) => ({
      group: g.group,
      items: g.items.filter(
        (it) => !q || it.label.toLowerCase().includes(q) || it.cmd.toLowerCase().includes(q) || g.group.toLowerCase().includes(q)
      ),
    })).filter((g) => g.items.length > 0);

    return `
      <input id="cheatSearch" class="search-input" type="search" placeholder="Search RHEL 10 commands (quadlet, semanage, lvextend, nmcli)..." value="${esc(state.cheatQuery)}" />
      ${groups
        .map(
          (g) => `
          <section class="cheat-group">
            <h3>${esc(g.group)}</h3>
            ${g.items
              .map(
                (it) => `
                <button type="button" class="cheat-row" data-cheat-copy="${esc(it.cmd)}">
                  <span>${esc(it.label)} (tap to copy)</span>
                  <code>${esc(it.cmd)}</code>
                </button>
              `
              )
              .join('')}
          </section>
        `
        )
        .join('')}
    `;
  }

  function bindEvents() {
    const main = document.getElementById('mainView');

    main.querySelectorAll('[data-wing]').forEach((el) => {
      el.addEventListener('click', () => {
        state.wingFilter = el.dataset.wing;
        state.mobileLabOpen = false;
        render();
      });
    });

    main.querySelectorAll('[data-quest]').forEach((el) => {
      el.addEventListener('click', () => {
        state.selectedQuestId = el.dataset.quest;
        state.mobileLabOpen = true;
        state.showHints = false;
        state.showSolution = false;
        haptic('tick');
        render();
      });
    });

    const backBtn = document.getElementById('backToListBtn');
    if (backBtn) {
      backBtn.addEventListener('click', () => {
        state.mobileLabOpen = false;
        render();
      });
    }

    const activeQuest = QUESTS.find((q) => q.id === state.selectedQuestId);
    if (activeQuest) {
      main.querySelectorAll('[data-chip]').forEach((el) => {
        el.addEventListener('click', () => runTerminalCommand(activeQuest, el.dataset.chip));
      });

      const form = document.getElementById('termForm');
      if (form) {
        form.addEventListener('submit', (e) => {
          e.preventDefault();
          const input = document.getElementById('termInput');
          if (input && input.value.trim()) {
            runTerminalCommand(activeQuest, input.value);
          }
        });
      }

      const hintsBtn = document.getElementById('toggleHintsBtn');
      if (hintsBtn) hintsBtn.addEventListener('click', () => { state.showHints = !state.showHints; render(); });

      const solBtn = document.getElementById('toggleSolBtn');
      if (solBtn) solBtn.addEventListener('click', () => { state.showSolution = !state.showSolution; render(); });

      const resetBtn = document.getElementById('resetLabBtn');
      if (resetBtn) {
        resetBtn.addEventListener('click', () => {
          delete state.questSteps[activeQuest.id];
          delete state.questLogs[activeQuest.id];
          render();
        });
      }

      const markBtn = document.getElementById('markDoneBtn');
      if (markBtn) {
        markBtn.addEventListener('click', () => {
          if (state.completedQuests[activeQuest.id]) delete state.completedQuests[activeQuest.id];
          else state.completedQuests[activeQuest.id] = true;
          saveState();
          haptic('success');
          render();
        });
      }
    }

    // Exam events
    const startBtn = document.getElementById('examStartBtn');
    if (startBtn) {
      startBtn.addEventListener('click', () => {
        state.examRunning = !state.examRunning;
        if (state.examRunning) {
          clearInterval(examTimerId);
          examTimerId = setInterval(() => {
            if (!state.examRunning) return;
            state.examSecondsLeft = Math.max(0, state.examSecondsLeft - 1);
            const clockEl = document.getElementById('examClock');
            if (clockEl) clockEl.textContent = formatTimer(state.examSecondsLeft);
          }, 1000);
        } else {
          clearInterval(examTimerId);
        }
        render();
      });
    }

    const examReset = document.getElementById('examResetBtn');
    if (examReset) {
      examReset.addEventListener('click', () => {
        state.examRunning = false;
        clearInterval(examTimerId);
        state.examSecondsLeft = 180 * 60;
        render();
      });
    }

    main.querySelectorAll('[data-node]').forEach((el) => {
      el.addEventListener('click', () => { state.examNodeFilter = el.dataset.node; render(); });
    });

    main.querySelectorAll('[data-exam-check]').forEach((el) => {
      el.addEventListener('click', () => {
        const id = Number(el.dataset.examCheck);
        if (state.examChecked[id]) delete state.examChecked[id];
        else state.examChecked[id] = true;
        saveState();
        haptic('tick');
        render();
      });
    });

    main.querySelectorAll('[data-exam-sol]').forEach((el) => {
      el.addEventListener('click', () => {
        const id = Number(el.dataset.examSol);
        state.examRevealed[id] = !state.examRevealed[id];
        render();
      });
    });

    main.querySelectorAll('[data-copy-sol]').forEach((el) => {
      el.addEventListener('click', () => {
        const id = Number(el.dataset.copySol);
        const task = MOCK_TASKS.find((t) => t.id === id);
        if (task) copyText(task.commands.join('\n'));
      });
    });

    // Flashcards
    main.querySelectorAll('[data-fcdom]').forEach((el) => {
      el.addEventListener('click', () => {
        state.fcDomain = el.dataset.fcdom;
        state.fcIndex = 0;
        state.fcFlipped = false;
        render();
      });
    });

    const fcFlip = document.getElementById('fcFlipBtn');
    if (fcFlip) fcFlip.addEventListener('click', () => { state.fcFlipped = !state.fcFlipped; haptic('tick'); render(); });

    const deck = FLASHCARDS.filter((c) => state.fcDomain === 'All' || c.domain === state.fcDomain);
    const curCard = deck[state.fcIndex % deck.length];

    const fcPrev = document.getElementById('fcPrevBtn');
    if (fcPrev) fcPrev.addEventListener('click', () => { state.fcIndex = (state.fcIndex - 1 + deck.length) % deck.length; state.fcFlipped = false; render(); });

    const fcNext = document.getElementById('fcNextBtn');
    if (fcNext) fcNext.addEventListener('click', () => { state.fcIndex = (state.fcIndex + 1) % deck.length; state.fcFlipped = false; render(); });

    const fcSpeak = document.getElementById('fcSpeakBtn');
    if (fcSpeak && curCard) {
      fcSpeak.addEventListener('click', () => {
        speakText(state.fcFlipped ? `Answer: ${curCard.a}` : `Question: ${curCard.q}`);
      });
    }

    const fcMaster = document.getElementById('fcMasterBtn');
    if (fcMaster && curCard) {
      fcMaster.addEventListener('click', () => {
        if (state.fcMastered[curCard.id]) delete state.fcMastered[curCard.id];
        else state.fcMastered[curCard.id] = true;
        saveState();
        haptic('success');
        render();
      });
    }

    // Cheat sheet
    const search = document.getElementById('cheatSearch');
    if (search) {
      search.addEventListener('input', (e) => {
        state.cheatQuery = e.target.value;
        const pos = search.selectionStart;
        render();
        const nextSearch = document.getElementById('cheatSearch');
        if (nextSearch) {
          nextSearch.focus();
          nextSearch.setSelectionRange(pos, pos);
        }
      });
    }

    main.querySelectorAll('[data-cheat-copy]').forEach((el) => {
      el.addEventListener('click', () => copyText(el.dataset.cheatCopy));
    });
  }

  function render() {
    updateHeaderStats();
    const main = document.getElementById('mainView');
    if (state.tab === 'labs') main.innerHTML = renderLabs();
    else if (state.tab === 'exam') main.innerHTML = renderExam();
    else if (state.tab === 'cards') main.innerHTML = renderFlashcards();
    else main.innerHTML = renderCheatSheet();
    bindEvents();
  }

  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.tab = btn.dataset.tab;
      document.querySelectorAll('.tab-btn').forEach((b) => b.classList.toggle('active', b === btn));
      haptic('tick');
      render();
    });
  });

  window.__handleAndroidBack = function () {
    if (state.tab === 'labs' && state.mobileLabOpen && window.innerWidth < 740) {
      state.mobileLabOpen = false;
      render();
      return true;
    }
    if (state.tab !== 'labs') {
      state.tab = 'labs';
      document.querySelectorAll('.tab-btn').forEach((b) => b.classList.toggle('active', b.dataset.tab === 'labs'));
      render();
      return true;
    }
    return false;
  };

  window.addEventListener('resize', () => {
    if (state.tab === 'labs') render();
  });

  render();
})();
