/* ============================================================
   JONATHAN — v3.4 PRIVATE OFFLINE COMPANION HUB
   100% On-Device, Zero-Cloud Modules:
     1) 📊 Daily & Weekly Summaries (live stats from Slots, Timers, Diary, Prayers & Goals)
     2) 🎯 Goals Tracker (progress bars, +/- steps, deadlines, categories)
     3) 🧠 Local Memory Manager (user-approved facts & preferences for Jonathan)
     4) 📚 Knowledge Vault (private study/Bible/life notes + Voice Dictation + Search)
   ============================================================ */
(function () {
  window.JonathanModules = window.JonathanModules || {};

  const MEMORIES_KEY = 'jonathan_memories_v1';
  const GOALS_KEY = 'jonathan_goals_v1';
  const VAULT_KEY = 'jonathan_vault_v1';
  const SLOT_CHECKS_KEY = 'jonathan_slot_checks_v1';
  const PRAYERS_KEY = 'jonathan_prayers_v1';
  const COMP_SUB_KEY = 'jonathan_companion_subtab_v1';

  const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  const COMPANION_STYLES = `
    .comp-subnav {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 6px;
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 12px;
      padding: 4px;
      margin-bottom: 14px;
      box-shadow: var(--shadow);
    }

    .comp-sub-btn {
      padding: 8px 4px;
      border-radius: 9px;
      font-size: 0.78rem;
      font-weight: 700;
      color: var(--text-muted);
      text-align: center;
      white-space: nowrap;
    }

    .comp-sub-btn.active {
      background: var(--primary);
      color: #ffffff;
    }

    .comp-metric-grid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 10px;
      margin: 12px 0;
    }

    @media (min-width: 600px) {
      .comp-metric-grid {
        grid-template-columns: repeat(4, 1fr);
      }
    }

    .comp-metric-box {
      background: var(--surface-soft);
      border: 1px solid var(--border);
      border-radius: 12px;
      padding: 12px;
    }

    .comp-metric-num {
      font-size: 1.35rem;
      font-weight: 800;
      color: var(--primary);
      line-height: 1.15;
    }

    .comp-metric-lbl {
      font-size: 0.76rem;
      color: var(--text-muted);
      margin-top: 3px;
      font-weight: 600;
    }

    .comp-bar-bg {
      height: 10px;
      border-radius: 999px;
      background: var(--surface-soft);
      border: 1px solid var(--border);
      overflow: hidden;
      margin: 8px 0;
    }

    .comp-bar-fill {
      height: 100%;
      background: linear-gradient(90deg, var(--primary), var(--accent));
      border-radius: 999px;
      transition: width 0.25s ease;
    }

    .comp-bar-fill.done {
      background: linear-gradient(90deg, #15803d, #22c55e);
    }

    .comp-list {
      display: flex;
      flex-direction: column;
      gap: 10px;
    }

    .comp-item {
      background: var(--surface);
      border: 1px solid var(--border);
      border-left: 4px solid var(--accent);
      border-radius: var(--radius);
      padding: 14px;
      box-shadow: var(--shadow);
    }

    .comp-item.pinned {
      border-left-color: #eab308;
      background: #fefce8;
    }

    .comp-item.completed {
      border-left-color: var(--success);
      opacity: 0.82;
    }

    .comp-item-head {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 10px;
    }

    .comp-item-title {
      font-size: 0.96rem;
      font-weight: 700;
      color: var(--text);
    }

    .comp-item-body {
      font-size: 0.88rem;
      color: #334155;
      white-space: pre-wrap;
      margin-top: 6px;
      line-height: 1.5;
    }

    .comp-item-meta {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 6px;
      margin-top: 8px;
      font-size: 0.74rem;
      color: var(--text-muted);
    }

    .comp-tag {
      display: inline-flex;
      align-items: center;
      padding: 2px 8px;
      border-radius: 999px;
      background: var(--accent-soft);
      color: var(--primary);
      font-size: 0.72rem;
      font-weight: 700;
    }

    .comp-actions {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      margin-top: 10px;
      padding-top: 8px;
      border-top: 1px solid var(--border);
    }

    .comp-mini-btn {
      padding: 5px 10px;
      border-radius: 8px;
      background: var(--surface-soft);
      color: var(--primary);
      font-size: 0.78rem;
      font-weight: 700;
    }

    .comp-mini-btn.primary {
      background: var(--accent-soft);
      color: var(--accent);
    }

    .comp-mini-btn.danger {
      background: var(--danger-bg);
      color: var(--danger);
    }

    .comp-search-row {
      display: flex;
      gap: 8px;
      margin-bottom: 12px;
    }
  `;

  function injectStyles() {
    if (document.getElementById('jonathan-companion-styles')) return;
    const style = document.createElement('style');
    style.id = 'jonathan-companion-styles';
    style.textContent = COMPANION_STYLES;
    document.head.appendChild(style);
  }

  /* ============================================================
     1. STORAGE HELPERS
     ============================================================ */
  function readJsonLS(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      return parsed !== null && parsed !== undefined ? parsed : fallback;
    } catch (_) {
      return fallback;
    }
  }

  function writeJsonLS(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch (_) {}
  }

  function genId(prefix) {
    if (typeof crypto !== 'undefined' && crypto.randomUUID) {
      return `${prefix}_${crypto.randomUUID()}`;
    }
    return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  }

  function pad2(n) {
    return String(Math.max(0, Math.floor(n))).padStart(2, '0');
  }

  function toLocalDateStr(d = new Date()) {
    return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  }

  function getLastNDates(n = 7) {
    const out = [];
    const now = new Date();
    for (let i = 0; i < n; i++) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
      out.push(toLocalDateStr(d));
    }
    return out;
  }

  function formatMinsHuman(totalMins) {
    const m = Math.max(0, Math.round(Number(totalMins) || 0));
    const h = Math.floor(m / 60);
    const rem = m % 60;
    if (h === 0) return `${rem}m`;
    if (rem === 0) return `${h}h`;
    return `${h}h ${rem}m`;
  }

  function scoreMatch(query, text) {
    const q = String(query || '').toLowerCase().trim();
    const hay = String(text || '').toLowerCase();
    if (!q) return 1;
    if (hay.includes(q)) return 10;
    const words = q.split(/\s+/).filter((w) => w.length > 1);
    if (!words.length) return 0;
    let hits = 0;
    for (const w of words) {
      if (hay.includes(w)) hits += 1;
    }
    return hits / words.length;
  }

  const state = {
    subTab: (() => {
      try {
        const s = localStorage.getItem(COMP_SUB_KEY);
        return ['summary', 'goals', 'memory', 'vault'].includes(s) ? s : 'summary';
      } catch (_) { return 'summary'; }
    })(),
    summaryPeriod: 'today', // 'today' | 'week'
    memories: readJsonLS(MEMORIES_KEY, []),
    goals: readJsonLS(GOALS_KEY, []),
    vault: readJsonLS(VAULT_KEY, []),
    diaryEntries: [],
    timerSessions: [],
    memSearch: '',
    vaultSearch: '',
    vaultFilter: 'all',
    showGoalForm: false,
    showVaultForm: false,
    editingVaultId: null,
    vaultDraft: { title: '', category: 'study', tags: '', content: '' },
    confirmDelId: null
  };

  function persistSubTab(tab) {
    state.subTab = tab;
    try { localStorage.setItem(COMP_SUB_KEY, tab); } catch (_) {}
  }

  /* ============================================================
     2. PROGRAMMATIC CRUD API (USED BY UI & SMART BRAIN)
     ============================================================ */
  function listMemories() {
    state.memories = readJsonLS(MEMORIES_KEY, []);
    return [...state.memories].sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)) || String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
  }

  function addMemory(text, category = 'personal', pinned = false) {
    const clean = String(text || '').trim();
    if (!clean) return null;
    const list = listMemories();
    const dup = list.find((m) => m.text.toLowerCase() === clean.toLowerCase());
    if (dup) return dup;
    const item = {
      id: genId('mem'),
      text: clean,
      category: ['personal', 'study', 'faith', 'preference'].includes(category) ? category : 'personal',
      pinned: Boolean(pinned),
      createdAt: new Date().toISOString()
    };
    list.unshift(item);
    state.memories = list;
    writeJsonLS(MEMORIES_KEY, list);
    return item;
  }

  function deleteMemory(idOrQuery) {
    const list = listMemories();
    const byId = list.find((m) => m.id === idOrQuery);
    let removed = null;
    if (byId) {
      removed = byId;
      state.memories = list.filter((m) => m.id !== idOrQuery);
    } else {
      const q = String(idOrQuery || '').toLowerCase().trim();
      if (!q) return null;
      const scored = list
        .map((m) => ({ m, s: scoreMatch(q, m.text) }))
        .filter((x) => x.s >= 0.45)
        .sort((a, b) => b.s - a.s);
      if (!scored.length) return null;
      removed = scored[0].m;
      state.memories = list.filter((m) => m.id !== removed.id);
    }
    writeJsonLS(MEMORIES_KEY, state.memories);
    return removed;
  }

  function searchMemories(query) {
    const list = listMemories();
    const q = String(query || '').trim();
    if (!q) return list;
    return list
      .map((m) => ({ m, s: scoreMatch(q, `${m.text} ${m.category}`) }))
      .filter((x) => x.s >= 0.35)
      .sort((a, b) => b.s - a.s)
      .map((x) => x.m);
  }

  function listGoals() {
    state.goals = readJsonLS(GOALS_KEY, []);
    return [...state.goals].sort((a, b) => Number(Boolean(a.completed)) - Number(Boolean(b.completed)) || String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')));
  }

  function addGoal({ title, category = 'study', target = 1, unit = 'steps', deadline = '' }) {
    const cleanTitle = String(title || '').trim();
    if (!cleanTitle) return null;
    const list = listGoals();
    const nowIso = new Date().toISOString();
    const goal = {
      id: genId('goal'),
      title: cleanTitle,
      category: ['study', 'faith', 'health', 'personal'].includes(category) ? category : 'study',
      target: Math.max(1, Number(target) || 1),
      current: 0,
      unit: String(unit || 'steps').trim() || 'steps',
      deadline: String(deadline || '').trim(),
      completed: false,
      createdAt: nowIso,
      updatedAt: nowIso
    };
    list.unshift(goal);
    state.goals = list;
    writeJsonLS(GOALS_KEY, list);
    return goal;
  }

  function updateGoalProgress(idOrTitle, delta = 1, markDone = false) {
    const list = listGoals();
    let idx = list.findIndex((g) => g.id === idOrTitle);
    if (idx === -1) {
      const q = String(idOrTitle || '').toLowerCase().trim();
      let bestScore = 0;
      list.forEach((g, i) => {
        const s = scoreMatch(q, g.title);
        if (s > bestScore) { bestScore = s; idx = i; }
      });
      if (bestScore < 0.35) idx = -1;
    }
    if (idx === -1) return null;
    const g = { ...list[idx] };
    if (markDone) {
      g.completed = !g.completed;
      if (g.completed) g.current = g.target;
    } else {
      g.current = Math.max(0, Math.min(g.target, (Number(g.current) || 0) + delta));
      g.completed = g.current >= g.target;
    }
    g.updatedAt = new Date().toISOString();
    list[idx] = g;
    state.goals = list;
    writeJsonLS(GOALS_KEY, list);
    return g;
  }

  function deleteGoal(id) {
    state.goals = listGoals().filter((g) => g.id !== id);
    writeJsonLS(GOALS_KEY, state.goals);
  }

  function listVault() {
    state.vault = readJsonLS(VAULT_KEY, []);
    return [...state.vault].sort((a, b) => String(b.updatedAt || b.createdAt || '').localeCompare(String(a.updatedAt || a.createdAt || '')));
  }

  function saveVaultNote({ id, title, content, category = 'study', tags = [] }) {
    const cleanTitle = String(title || '').trim();
    const cleanContent = String(content || '').trim();
    if (!cleanTitle && !cleanContent) return null;
    const list = listVault();
    const nowIso = new Date().toISOString();
    const tagArr = Array.isArray(tags)
      ? tags.map((t) => String(t).trim()).filter(Boolean)
      : String(tags || '').split(',').map((t) => t.trim()).filter(Boolean);

    if (id) {
      const idx = list.findIndex((v) => v.id === id);
      if (idx !== -1) {
        list[idx] = {
          ...list[idx],
          title: cleanTitle || 'Untitled Note',
          content: cleanContent,
          category: ['study', 'bible', 'life', 'idea'].includes(category) ? category : 'study',
          tags: tagArr,
          updatedAt: nowIso
        };
        state.vault = list;
        writeJsonLS(VAULT_KEY, list);
        return list[idx];
      }
    }

    const note = {
      id: genId('vault'),
      title: cleanTitle || cleanContent.slice(0, 42),
      content: cleanContent,
      category: ['study', 'bible', 'life', 'idea'].includes(category) ? category : 'study',
      tags: tagArr,
      createdAt: nowIso,
      updatedAt: nowIso
    };
    list.unshift(note);
    state.vault = list;
    writeJsonLS(VAULT_KEY, list);
    return note;
  }

  function deleteVaultNote(id) {
    state.vault = listVault().filter((v) => v.id !== id);
    writeJsonLS(VAULT_KEY, state.vault);
  }

  function searchVault(query) {
    const list = listVault();
    const q = String(query || '').trim();
    if (!q) return list;
    return list
      .map((n) => ({ n, s: scoreMatch(q, `${n.title} ${n.content} ${(n.tags || []).join(' ')} ${n.category}`) }))
      .filter((x) => x.s >= 0.35)
      .sort((a, b) => b.s - a.s)
      .map((x) => x.n);
  }

  /* ============================================================
     3. DAILY & WEEKLY SUMMARY ENGINE (100% LOCAL ANALYTICS)
     ============================================================ */
  function computeSummary(period = 'today', ctx = null) {
    const isWeek = period === 'week';
    const dates = isWeek ? getLastNDates(7) : [toLocalDateStr()];
    const dateSet = new Set(dates);
    const todayStr = toLocalDateStr();
    const todayKey = WEEKDAYS[new Date().getDay()];

    const slots = Array.isArray(ctx?.slots) ? ctx.slots : [];
    const checksMap = readJsonLS(SLOT_CHECKS_KEY, {});

    let scheduledCount = 0;
    let completedCount = 0;

    if (isWeek) {
      for (const ds of dates) {
        const [y, m, d] = ds.split('-').map(Number);
        const dayKey = WEEKDAYS[new Date(y, m - 1, d).getDay()];
        const daySlots = slots.filter((s) => Array.isArray(s.repeatDays) && s.repeatDays.includes(dayKey));
        scheduledCount += daySlots.length;
        const doneList = Array.isArray(checksMap[ds]) ? checksMap[ds] : [];
        completedCount += doneList.length;
      }
    } else {
      const todaySlots = slots.filter((s) => Array.isArray(s.repeatDays) && s.repeatDays.includes(todayKey));
      scheduledCount = todaySlots.length;
      const doneToday = Array.isArray(checksMap[todayStr]) ? checksMap[todayStr] : [];
      completedCount = doneToday.filter((id) => todaySlots.some((s) => s.id === id)).length;
    }

    // Focus / Timer sessions
    const sessions = (state.timerSessions || []).filter((s) => {
      const rawDate = s.date || (s.startTime ? toLocalDateStr(new Date(s.startTime)) : '');
      return dateSet.has(rawDate);
    });

    let totalSeconds = 0;
    const bySlotMins = {};
    for (const sess of sessions) {
      const secs = Number(sess.durationSeconds || sess.duration || 0);
      totalSeconds += secs;
      const sName = sess.slotName || slots.find((x) => x.id === sess.slotId)?.name || 'Focus Session';
      bySlotMins[sName] = (bySlotMins[sName] || 0) + Math.round(secs / 60);
    }
    const totalFocusMins = Math.round(totalSeconds / 60);
    const topActivities = Object.entries(bySlotMins)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4);

    // Diary entries
    const diaryCount = (state.diaryEntries || []).filter((e) => dateSet.has(e.date)).length;

    // Goals & Prayers
    const goals = listGoals();
    const goalsDone = goals.filter((g) => g.completed).length;
    const prayers = readJsonLS(PRAYERS_KEY, []);
    const activePrayers = Array.isArray(prayers) ? prayers.filter((p) => !p.answered).length : 0;
    const answeredPrayers = Array.isArray(prayers) ? prayers.filter((p) => p.answered).length : 0;

    // Routine streak (consecutive days with >= 1 completed slot or diary entry)
    let streakDays = 0;
    const now = new Date();
    for (let i = 0; i < 30; i++) {
      const ds = toLocalDateStr(new Date(now.getFullYear(), now.getMonth(), now.getDate() - i));
      const hasSlot = Array.isArray(checksMap[ds]) && checksMap[ds].length > 0;
      const hasDiary = (state.diaryEntries || []).some((e) => e.date === ds);
      if (hasSlot || hasDiary) streakDays += 1;
      else if (i > 0) break;
    }

    const completionPct = scheduledCount > 0 ? Math.min(100, Math.round((completedCount / scheduledCount) * 100)) : 0;

    return {
      period,
      scheduledCount,
      completedCount,
      completionPct,
      totalFocusMins,
      sessionsCount: sessions.length,
      topActivities,
      diaryCount,
      goalsTotal: goals.length,
      goalsDone,
      activePrayers,
      answeredPrayers,
      streakDays
    };
  }

  function buildSpokenSummaryText(period = 'today', ctx = null) {
    const s = computeSummary(period, ctx);
    const isTe = window.JonathanLang?.isTeluguContent?.() || false;
    const name = window.JonathanModules?.voice?.getDisplayName?.() || (isTe ? 'మిత్రమా' : 'friend');
    if (isTe) {
      const lbl = period === 'week' ? 'గత 7 రోజుల' : 'ఈరోజు';
      return `${name}, మీ ${lbl} సారాంశం: ${s.completedCount} రొటీన్ స్లాట్లు పూర్తయ్యాయి (${s.completionPct}%). మొత్తం ఫోకస్ సమయం ${formatMinsHuman(s.totalFocusMins)}. డైరీ ఎంట్రీలు ${s.diaryCount}, లక్ష్యాలు ${s.goalsDone}/${s.goalsTotal} పూర్తయ్యాయి. ప్రస్తుత స్ట్రీక్ ${s.streakDays} రోజులు!`;
    }
    const lbl = period === 'week' ? 'Weekly (7-day)' : "Today's";
    return `${lbl} summary for ${name}: You completed ${s.completedCount} of ${s.scheduledCount} routine slots (${s.completionPct}%), logged ${formatMinsHuman(s.totalFocusMins)} of focused timer work across ${s.sessionsCount} sessions, wrote ${s.diaryCount} diary ${s.diaryCount === 1 ? 'entry' : 'entries'}, and finished ${s.goalsDone} of ${s.goalsTotal} goals. Current consistency streak: ${s.streakDays} ${s.streakDays === 1 ? 'day' : 'days'}!`;
  }

  /* ============================================================
     4. UI RENDERERS (SUMMARY | GOALS | MEMORY | VAULT)
     ============================================================ */
  function renderSummaryView(ctx) {
    const esc = ctx.escapeHtml;
    const s = computeSummary(state.summaryPeriod, ctx);
    const isWeek = state.summaryPeriod === 'week';

    const topHtml = s.topActivities.length
      ? `<div style="margin-top:12px;">
           <div class="form-label">⏱️ Top Focus Time Breakdown</div>
           <div class="comp-list" style="gap:6px;">
             ${s.topActivities
               .map(([nm, mins]) => `
                 <div style="display:flex;justify-content:space-between;align-items:center;padding:8px 10px;border-radius:9px;background:var(--surface-soft);font-size:0.86rem;">
                   <span style="font-weight:600;">${esc(nm)}</span>
                   <strong style="color:var(--primary);">${formatMinsHuman(mins)}</strong>
                 </div>
               `)
               .join('')}
           </div>
         </div>`
      : `<p class="muted" style="margin-top:10px;font-size:0.84rem;">Start a timer inside any routine slot to see your study/focus breakdown here.</p>`;

    return `
      <section class="card">
        <div class="card-header">
          <h2 class="card-title">📊 ${isWeek ? 'Weekly (7-Day) Summary' : "Today's Summary"}</h2>
          <div class="segmented">
            <button type="button" class="segmented-btn ${!isWeek ? 'active' : ''}" data-comp-sum-period="today">Today</button>
            <button type="button" class="segmented-btn ${isWeek ? 'active' : ''}" data-comp-sum-period="week">7 Days</button>
          </div>
        </div>

        <div class="comp-metric-grid">
          <div class="comp-metric-box">
            <div class="comp-metric-num">${s.completedCount}/${s.scheduledCount}</div>
            <div class="comp-metric-lbl">Slots Done (${s.completionPct}%)</div>
          </div>
          <div class="comp-metric-box">
            <div class="comp-metric-num">${formatMinsHuman(s.totalFocusMins)}</div>
            <div class="comp-metric-lbl">Focus Time (${s.sessionsCount})</div>
          </div>
          <div class="comp-metric-box">
            <div class="comp-metric-num">${s.diaryCount}</div>
            <div class="comp-metric-lbl">Diary Entries</div>
          </div>
          <div class="comp-metric-box">
            <div class="comp-metric-num">🔥 ${s.streakDays}d</div>
            <div class="comp-metric-lbl">Active Streak</div>
          </div>
        </div>

        <div style="font-size:0.82rem;font-weight:700;color:var(--primary);">Routine Completion (${s.completionPct}%)</div>
        <div class="comp-bar-bg">
          <div class="comp-bar-fill ${s.completionPct >= 100 ? 'done' : ''}" style="width:${s.completionPct}%;"></div>
        </div>

        <div class="muted" style="font-size:0.82rem;margin-top:8px;">
          🎯 Goals Completed: <strong>${s.goalsDone}/${s.goalsTotal}</strong> • 🙏 Prayers: <strong>${s.activePrayers} active</strong>, <strong>${s.answeredPrayers} answered</strong>
        </div>

        ${topHtml}

        <div class="btn-row">
          <button type="button" id="btn-comp-speak-summary" class="btn btn-primary" style="flex:1;">🔊 Listen to Summary</button>
          <button type="button" id="btn-comp-copy-summary" class="btn btn-soft">📋 Copy</button>
        </div>
      </section>
    `;
  }

  function renderGoalsView(ctx) {
    const esc = ctx.escapeHtml;
    const goals = listGoals();

    const formHtml = state.showGoalForm
      ? `<form id="comp-goal-form" class="card">
           <div class="card-header">
             <h3 class="card-title">🎯 New Goal</h3>
             <button type="button" id="btn-comp-goal-cancel" class="comp-mini-btn">✕ Cancel</button>
           </div>
           <div class="form-group">
             <label class="form-label" for="cg-title">Goal Title *</label>
             <input id="cg-title" class="form-input" type="text" required placeholder="e.g., Complete 20 GATE Electrical Mock Tests" />
           </div>
           <div class="time-grid form-group">
             <div>
               <label class="form-label" for="cg-cat">Category</label>
               <select id="cg-cat" class="form-select">
                 <option value="study">📚 Study &amp; Exams</option>
                 <option value="faith">✝️ Faith &amp; Bible</option>
                 <option value="health">🏃 Health &amp; Routine</option>
                 <option value="personal">🌟 Personal</option>
               </select>
             </div>
             <div>
               <label class="form-label" for="cg-deadline">Target Date (optional)</label>
               <input id="cg-deadline" class="form-input" type="date" />
             </div>
           </div>
           <div class="time-grid form-group">
             <div>
               <label class="form-label" for="cg-target">Target Count</label>
               <input id="cg-target" class="form-input" type="number" min="1" max="10000" value="10" />
             </div>
             <div>
               <label class="form-label" for="cg-unit">Unit</label>
               <input id="cg-unit" class="form-input" type="text" placeholder="chapters, tests, days..." value="steps" />
             </div>
           </div>
           <button type="submit" class="btn btn-primary" style="width:100%;">💾 Save Goal</button>
         </form>`
      : '';

    const listHtml = goals.length === 0
      ? `<section class="card empty-state">
           <div class="empty-icon">🎯</div>
           <div class="empty-title">No goals tracked yet</div>
           <p class="muted">Track exam milestones, Bible reading chapters, or daily habits — 100% offline.</p>
         </section>`
      : `<div class="comp-list">
           ${goals
             .map((g) => {
               const pct = Math.min(100, Math.round(((Number(g.current) || 0) / Math.max(1, Number(g.target) || 1)) * 100));
               const isDel = state.confirmDelId === g.id;
               return `
                 <article class="comp-item ${g.completed ? 'completed' : ''}">
                   <div class="comp-item-head">
                     <div>
                       <div class="comp-item-title">${g.completed ? '✅ ' : ''}${esc(g.title)}</div>
                       <div class="comp-item-meta">
                         <span class="comp-tag">${esc(g.category)}</span>
                         <span><strong>${g.current}/${g.target}</strong> ${esc(g.unit || 'steps')} (${pct}%)</span>
                         ${g.deadline ? `<span>• Due ${esc(g.deadline)}</span>` : ''}
                       </div>
                     </div>
                   </div>
                   <div class="comp-bar-bg">
                     <div class="comp-bar-fill ${g.completed ? 'done' : ''}" style="width:${pct}%;"></div>
                   </div>
                   <div class="comp-actions">
                     <button type="button" class="comp-mini-btn primary" data-goal-step="${esc(g.id)}" data-delta="1">+1 Progress</button>
                     <button type="button" class="comp-mini-btn" data-goal-step="${esc(g.id)}" data-delta="-1">−1</button>
                     <button type="button" class="comp-mini-btn" data-goal-done="${esc(g.id)}">${g.completed ? 'Reopen' : '✓ Complete'}</button>
                     ${
                       isDel
                         ? `<button type="button" class="comp-mini-btn danger" data-goal-del-confirm="${esc(g.id)}">Tap to Delete</button>`
                         : `<button type="button" class="comp-mini-btn danger" data-goal-del="${esc(g.id)}">Delete</button>`
                     }
                   </div>
                 </article>
               `;
             })
             .join('')}
         </div>`;

    return `
      <div class="schedule-toolbar">
        <div class="muted" style="font-size:0.84rem;font-weight:700;">🎯 Goals (${goals.filter((g) => g.completed).length}/${goals.length} Done)</div>
        <button type="button" id="btn-comp-new-goal" class="btn btn-primary">+ New Goal</button>
      </div>
      ${formHtml}
      ${listHtml}
    `;
  }

  function renderMemoryView(ctx) {
    const esc = ctx.escapeHtml;
    const allMems = listMemories();
    const visible = state.memSearch ? searchMemories(state.memSearch) : allMems;

    return `
      <section class="card">
        <div class="card-header">
          <h2 class="card-title">🧠 Jonathan's Local Memory</h2>
          <span class="badge-ok">${allMems.length} Saved</span>
        </div>
        <p class="muted" style="font-size:0.82rem;margin-bottom:10px;">
          100% private on your phone. Add personal facts, exam dates, or preferences—or just tell Jonathan <em>"Remember that..."</em> in Smart Brain chat.
        </p>

        <form id="comp-mem-form" style="display:flex;flex-direction:column;gap:8px;">
          <input id="cm-text" class="form-input" type="text" placeholder="e.g., My GATE EE exam is in February; remind me to revise Network Theory" required />
          <div style="display:flex;gap:8px;">
            <select id="cm-cat" class="form-select" style="flex:1;">
              <option value="personal">👤 Personal</option>
              <option value="study">📚 Study</option>
              <option value="faith">✝️ Faith</option>
              <option value="preference">⚙️ Preference</option>
            </select>
            <button type="submit" class="btn btn-primary">💾 Remember</button>
          </div>
        </form>
      </section>

      ${
        allMems.length > 0
          ? `<div class="comp-search-row">
               <input id="cm-search" class="form-input" type="search" placeholder="Search memories..." value="${esc(state.memSearch)}" />
             </div>`
          : ''
      }

      ${
        visible.length === 0
          ? `<section class="card empty-state">
               <div class="empty-icon">🧠</div>
               <div class="empty-title">${allMems.length === 0 ? 'No local memories yet' : 'No matching memories'}</div>
               <p class="muted">You stay in complete control—view, pin, or delete anything Jonathan remembers at any time.</p>
             </section>`
          : `<div class="comp-list">
               ${visible
                 .map((m) => `
                   <article class="comp-item ${m.pinned ? 'pinned' : ''}">
                     <div class="comp-item-title" style="font-weight:600;">${m.pinned ? '📌 ' : ''}${esc(m.text)}</div>
                     <div class="comp-item-meta">
                       <span class="comp-tag">${esc(m.category || 'personal')}</span>
                       <span>${esc((m.createdAt || '').slice(0, 10))}</span>
                     </div>
                     <div class="comp-actions">
                       <button type="button" class="comp-mini-btn" data-mem-pin="${esc(m.id)}">${m.pinned ? 'Unpin' : '📌 Pin'}</button>
                       <button type="button" class="comp-mini-btn danger" data-mem-del="${esc(m.id)}">🗑️ Forget</button>
                     </div>
                   </article>
                 `)
                 .join('')}
             </div>`
      }
    `;
  }

  function renderVaultView(ctx) {
    const esc = ctx.escapeHtml;
    const allNotes = listVault();
    let visible = state.vaultSearch ? searchVault(state.vaultSearch) : allNotes;
    if (state.vaultFilter !== 'all') {
      visible = visible.filter((n) => n.category === state.vaultFilter);
    }

    const formHtml = state.showVaultForm
      ? `<form id="comp-vault-form" class="card">
           <div class="card-header">
             <h3 class="card-title">📚 ${state.editingVaultId ? 'Edit Vault Note' : 'New Knowledge Note'}</h3>
             <button type="button" id="btn-cv-cancel" class="comp-mini-btn">✕ Cancel</button>
           </div>
           <div class="form-group">
             <label class="form-label" for="cv-title">Title *</label>
             <input id="cv-title" class="form-input" type="text" required placeholder="e.g., Synchronous Motor Formula Sheet / Sermon Notes" value="${esc(state.vaultDraft.title)}" />
           </div>
           <div class="time-grid form-group">
             <div>
               <label class="form-label" for="cv-cat">Category</label>
               <select id="cv-cat" class="form-select">
                 <option value="study" ${state.vaultDraft.category === 'study' ? 'selected' : ''}>📚 Study</option>
                 <option value="bible" ${state.vaultDraft.category === 'bible' ? 'selected' : ''}>✝️ Bible</option>
                 <option value="life" ${state.vaultDraft.category === 'life' ? 'selected' : ''}>🌿 Life</option>
                 <option value="idea" ${state.vaultDraft.category === 'idea' ? 'selected' : ''}>💡 Idea</option>
               </select>
             </div>
             <div>
               <label class="form-label" for="cv-tags">Tags (comma separated)</label>
               <input id="cv-tags" class="form-input" type="text" placeholder="gate, machines, grace" value="${esc(state.vaultDraft.tags)}" />
             </div>
           </div>
           <div class="form-group">
             <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
               <label class="form-label" for="cv-content" style="margin:0;">Note Content *</label>
               <button type="button" id="btn-cv-dictate" class="comp-mini-btn primary">🎙️ Dictate</button>
             </div>
             <textarea id="cv-content" class="form-textarea" style="min-height:110px;" required placeholder="Write or dictate key notes, formulas, or insights...">${esc(state.vaultDraft.content)}</textarea>
           </div>
           <button type="submit" class="btn btn-primary" style="width:100%;">💾 Save to Knowledge Vault</button>
         </form>`
      : '';

    return `
      <div class="schedule-toolbar">
        <div class="muted" style="font-size:0.84rem;font-weight:700;">📚 Knowledge Vault (${allNotes.length} Notes)</div>
        <button type="button" id="btn-cv-new" class="btn btn-primary">+ Add Note</button>
      </div>

      ${formHtml}

      <div class="comp-search-row">
        <input id="cv-search" class="form-input" type="search" placeholder="Search notes, formulas, tags..." value="${esc(state.vaultSearch)}" style="flex:1;" />
        <select id="cv-filter" class="form-select" style="width:auto;">
          <option value="all" ${state.vaultFilter === 'all' ? 'selected' : ''}>All</option>
          <option value="study" ${state.vaultFilter === 'study' ? 'selected' : ''}>Study</option>
          <option value="bible" ${state.vaultFilter === 'bible' ? 'selected' : ''}>Bible</option>
          <option value="life" ${state.vaultFilter === 'life' ? 'selected' : ''}>Life</option>
          <option value="idea" ${state.vaultFilter === 'idea' ? 'selected' : ''}>Idea</option>
        </select>
      </div>

      ${
        visible.length === 0
          ? `<section class="card empty-state">
               <div class="empty-icon">📚</div>
               <div class="empty-title">${allNotes.length === 0 ? 'Your Knowledge Vault is empty' : 'No matching notes'}</div>
               <p class="muted">Store study formulas, Bible insights, and personal references offline—searchable anytime by text or Smart Brain.</p>
             </section>`
          : `<div class="comp-list">
               ${visible
                 .map((n) => `
                   <article class="comp-item">
                     <div class="comp-item-title">${esc(n.title)}</div>
                     <div class="comp-item-body">${esc(n.content)}</div>
                     <div class="comp-item-meta">
                       <span class="comp-tag">${esc(n.category || 'study')}</span>
                       ${(n.tags || []).map((t) => `<span class="comp-tag" style="background:var(--surface-soft);color:var(--text-muted);">#${esc(t)}</span>`).join('')}
                       <span>${esc((n.updatedAt || n.createdAt || '').slice(0, 10))}</span>
                     </div>
                     <div class="comp-actions">
                       <button type="button" class="comp-mini-btn" data-vault-speak="${esc(n.id)}">🔊 Listen</button>
                       <button type="button" class="comp-mini-btn" data-vault-edit="${esc(n.id)}">Edit</button>
                       <button type="button" class="comp-mini-btn danger" data-vault-del="${esc(n.id)}">Delete</button>
                     </div>
                   </article>
                 `)
                 .join('')}
             </div>`
      }
    `;
  }

  function renderHub(ctx) {
    injectStyles();
    const nav = `
      <div class="comp-subnav">
        <button type="button" class="comp-sub-btn ${state.subTab === 'summary' ? 'active' : ''}" data-comp-sub="summary">📊 Summary</button>
        <button type="button" class="comp-sub-btn ${state.subTab === 'goals' ? 'active' : ''}" data-comp-sub="goals">🎯 Goals</button>
        <button type="button" class="comp-sub-btn ${state.subTab === 'memory' ? 'active' : ''}" data-comp-sub="memory">🧠 Memory</button>
        <button type="button" class="comp-sub-btn ${state.subTab === 'vault' ? 'active' : ''}" data-comp-sub="vault">📚 Vault</button>
      </div>
    `;

    let body = '';
    if (state.subTab === 'goals') body = renderGoalsView(ctx);
    else if (state.subTab === 'memory') body = renderMemoryView(ctx);
    else if (state.subTab === 'vault') body = renderVaultView(ctx);
    else body = renderSummaryView(ctx);

    return nav + body;
  }

  function bindHub(container, ctx) {
    container.querySelectorAll('[data-comp-sub]').forEach((btn) => {
      btn.addEventListener('click', () => {
        persistSubTab(btn.dataset.compSub);
        ctx.rerender();
      });
    });

    // Summary bindings
    container.querySelectorAll('[data-comp-sum-period]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.summaryPeriod = btn.dataset.compSumPeriod === 'week' ? 'week' : 'today';
        ctx.rerender();
      });
    });

    container.querySelector('#btn-comp-speak-summary')?.addEventListener('click', () => {
      const txt = buildSpokenSummaryText(state.summaryPeriod, ctx);
      if (window.JonathanModules?.voice?.speakWarm) {
        window.JonathanModules.voice.speakWarm(txt);
      } else {
        ctx.showToast(txt);
      }
    });

    container.querySelector('#btn-comp-copy-summary')?.addEventListener('click', async () => {
      const txt = buildSpokenSummaryText(state.summaryPeriod, ctx);
      try {
        await navigator.clipboard.writeText(txt);
        ctx.showToast('📋 Summary copied!');
      } catch (_) {
        ctx.showToast('Summary ready in view.');
      }
    });

    // Goals bindings
    container.querySelector('#btn-comp-new-goal')?.addEventListener('click', () => {
      state.showGoalForm = !state.showGoalForm;
      ctx.rerender();
    });
    container.querySelector('#btn-comp-goal-cancel')?.addEventListener('click', () => {
      state.showGoalForm = false;
      ctx.rerender();
    });
    container.querySelector('#comp-goal-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const title = container.querySelector('#cg-title')?.value || '';
      const category = container.querySelector('#cg-cat')?.value || 'study';
      const deadline = container.querySelector('#cg-deadline')?.value || '';
      const target = Number(container.querySelector('#cg-target')?.value) || 1;
      const unit = container.querySelector('#cg-unit')?.value || 'steps';
      if (!title.trim()) return;
      addGoal({ title, category, target, unit, deadline });
      state.showGoalForm = false;
      ctx.rerender();
      ctx.showToast('🎯 Goal saved!');
    });

    container.querySelectorAll('[data-goal-step]').forEach((btn) => {
      btn.addEventListener('click', () => {
        updateGoalProgress(btn.dataset.goalStep, Number(btn.dataset.delta) || 1, false);
        ctx.rerender();
      });
    });

    container.querySelectorAll('[data-goal-done]').forEach((btn) => {
      btn.addEventListener('click', () => {
        updateGoalProgress(btn.dataset.goalDone, 0, true);
        ctx.rerender();
      });
    });

    container.querySelectorAll('[data-goal-del]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.confirmDelId = btn.dataset.goalDel;
        ctx.rerender();
      });
    });

    container.querySelectorAll('[data-goal-del-confirm]').forEach((btn) => {
      btn.addEventListener('click', () => {
        deleteGoal(btn.dataset.goalDelConfirm);
        state.confirmDelId = null;
        ctx.rerender();
        ctx.showToast('Goal deleted.');
      });
    });

    // Memory bindings
    container.querySelector('#comp-mem-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const txt = container.querySelector('#cm-text')?.value || '';
      const cat = container.querySelector('#cm-cat')?.value || 'personal';
      if (!txt.trim()) return;
      addMemory(txt, cat, false);
      if (window.JonathanBrainBridge?.refreshSemanticIndex) {
        window.JonathanBrainBridge.refreshSemanticIndex(ctx);
      }
      ctx.rerender();
      ctx.showToast('🧠 Saved to local memory!');
    });

    const memSearchEl = container.querySelector('#cm-search');
    if (memSearchEl) {
      memSearchEl.addEventListener('input', () => {
        state.memSearch = memSearchEl.value;
        ctx.rerender();
        const nextInp = document.querySelector('#cm-search');
        if (nextInp) { nextInp.focus(); nextInp.selectionStart = nextInp.selectionEnd = nextInp.value.length; }
      });
    }

    container.querySelectorAll('[data-mem-pin]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.memPin;
        const list = listMemories().map((m) => (m.id === id ? { ...m, pinned: !m.pinned } : m));
        state.memories = list;
        writeJsonLS(MEMORIES_KEY, list);
        ctx.rerender();
      });
    });

    container.querySelectorAll('[data-mem-del]').forEach((btn) => {
      btn.addEventListener('click', () => {
        deleteMemory(btn.dataset.memDel);
        ctx.rerender();
        ctx.showToast('Memory removed.');
      });
    });

    // Vault bindings
    container.querySelector('#btn-cv-new')?.addEventListener('click', () => {
      state.editingVaultId = null;
      state.vaultDraft = { title: '', category: 'study', tags: '', content: '' };
      state.showVaultForm = !state.showVaultForm;
      ctx.rerender();
    });

    container.querySelector('#btn-cv-cancel')?.addEventListener('click', () => {
      state.showVaultForm = false;
      state.editingVaultId = null;
      ctx.rerender();
    });

    const syncVaultDraft = () => {
      const t = container.querySelector('#cv-title');
      const c = container.querySelector('#cv-cat');
      const g = container.querySelector('#cv-tags');
      const b = container.querySelector('#cv-content');
      if (t) state.vaultDraft.title = t.value;
      if (c) state.vaultDraft.category = c.value;
      if (g) state.vaultDraft.tags = g.value;
      if (b) state.vaultDraft.content = b.value;
    };

    container.querySelector('#btn-cv-dictate')?.addEventListener('click', async (ev) => {
      syncVaultDraft();
      const btn = ev.currentTarget;
      if (!window.JonathanModules?.voice?.listenOnce) {
        ctx.showToast('Voice module not ready.');
        return;
      }
      btn.disabled = true;
      btn.textContent = '⏳ Listening...';
      const res = await window.JonathanModules.voice.listenOnce();
      btn.disabled = false;
      btn.textContent = '🎙️ Dictate';
      if (res?.ok && res.text) {
        state.vaultDraft.content = state.vaultDraft.content
          ? `${state.vaultDraft.content.trim()} ${res.text}`
          : res.text;
        ctx.rerender();
      } else if (res?.error) {
        ctx.showToast(res.error);
      }
    });

    container.querySelector('#comp-vault-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      syncVaultDraft();
      if (!state.vaultDraft.title.trim() && !state.vaultDraft.content.trim()) return;
      saveVaultNote({
        id: state.editingVaultId,
        title: state.vaultDraft.title,
        category: state.vaultDraft.category,
        tags: state.vaultDraft.tags,
        content: state.vaultDraft.content
      });
      state.showVaultForm = false;
      state.editingVaultId = null;
      state.vaultDraft = { title: '', category: 'study', tags: '', content: '' };
      if (window.JonathanBrainBridge?.refreshSemanticIndex) {
        window.JonathanBrainBridge.refreshSemanticIndex(ctx);
      }
      ctx.rerender();
      ctx.showToast('📚 Saved to Knowledge Vault!');
    });

    const vSearchEl = container.querySelector('#cv-search');
    if (vSearchEl) {
      vSearchEl.addEventListener('input', () => {
        state.vaultSearch = vSearchEl.value;
        ctx.rerender();
        const nextInp = document.querySelector('#cv-search');
        if (nextInp) { nextInp.focus(); nextInp.selectionStart = nextInp.selectionEnd = nextInp.value.length; }
      });
    }

    container.querySelector('#cv-filter')?.addEventListener('change', (e) => {
      state.vaultFilter = e.target.value || 'all';
      ctx.rerender();
    });

    container.querySelectorAll('[data-vault-speak]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const note = listVault().find((x) => x.id === btn.dataset.vaultSpeak);
        if (note && window.JonathanModules?.voice?.speakWarm) {
          window.JonathanModules.voice.speakWarm(`${note.title}. ${note.content}`);
        }
      });
    });

    container.querySelectorAll('[data-vault-edit]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const note = listVault().find((x) => x.id === btn.dataset.vaultEdit);
        if (!note) return;
        state.editingVaultId = note.id;
        state.vaultDraft = {
          title: note.title || '',
          category: note.category || 'study',
          tags: (note.tags || []).join(', '),
          content: note.content || ''
        };
        state.showVaultForm = true;
        ctx.rerender();
      });
    });

    container.querySelectorAll('[data-vault-del]').forEach((btn) => {
      btn.addEventListener('click', () => {
        deleteVaultNote(btn.dataset.vaultDel);
        ctx.rerender();
        ctx.showToast('Vault note deleted.');
      });
    });
  }

  /* ============================================================
     5. PUBLIC MODULE INTERFACE
     ============================================================ */
  window.JonathanModules.companion = {
    async load(ctx) {
      injectStyles();
      state.memories = readJsonLS(MEMORIES_KEY, []);
      state.goals = readJsonLS(GOALS_KEY, []);
      state.vault = readJsonLS(VAULT_KEY, []);
      try {
        if (ctx?.db) {
          state.diaryEntries = (await ctx.db.getAll(ctx.STORES.DIARY_ENTRIES)) || [];
          state.timerSessions = (await ctx.db.getAll(ctx.STORES.TIMER_SESSIONS)) || [];
        }
      } catch (_) {}
      // Request durable Android WebView storage persistence silently
      try {
        if (navigator.storage?.persist) navigator.storage.persist().catch(() => {});
      } catch (_) {}
    },
    openSubTab(tab) {
      if (['summary', 'goals', 'memory', 'vault'].includes(tab)) {
        persistSubTab(tab);
      }
    },
    listMemories,
    addMemory,
    deleteMemory,
    searchMemories,
    listGoals,
    addGoal,
    updateGoalProgress,
    deleteGoal,
    listVault,
    saveVaultNote,
    deleteVaultNote,
    searchVault,
    computeSummary,
    buildSpokenSummaryText,
    renderHub,
    bindHub
  };
})();
