/* ============================================================
   JONATHAN — v3.4 SMART BRAIN BRIDGE & COMPANION NLU ENGINE
   - Connects seamlessly with existing jonathan-brain.js (38+ intents)
   - Manages optional MiniLM-L6-v2 Web Worker (ai-worker.js) for
     semantic search across Verses, Stories, Vault Notes & Memories
   - Adds native v3.4 Companion Intents (English & తెలుగు):
       * Local Memory ("remember that...", "what do you remember...", "forget...")
       * Goals ("add goal...", "my goals", "complete goal...")
       * Daily & Weekly Summaries ("daily summary", "weekly summary", "how was my week")
       * Knowledge Vault ("save note...", "search vault for...")
       * Contextual follow-ups ("remember that", "save that to vault", "tell me another")
   ============================================================ */

let brainCorePromise = null;
let brainInstance = null;
let activeCtx = null;

// Short-term in-session conversational context (100% local, never leaves device)
const sessionCtx = {
  lastBotReply: '',
  lastIntent: '',
  lastUserText: '',
  history: []
};

// Optional MiniLM Neural Worker state
const neural = {
  worker: null,
  state: 'idle', // 'idle' | 'loading' | 'ready' | 'error'
  ready: false,
  progress: 0,
  message: 'Ready (Lexical Layer 1 active)',
  listeners: new Set(),
  pendingReqId: 0,
  pendingMap: new Map()
};

function notifyNeural() {
  const snap = getNeuralStatus();
  neural.listeners.forEach((fn) => {
    try { fn(snap); } catch (_) {}
  });
}

function getNeuralStatus() {
  return {
    state: neural.state,
    ready: neural.ready,
    progress: neural.progress,
    message: neural.message
  };
}

function onNeuralStatus(fn) {
  if (typeof fn === 'function') neural.listeners.add(fn);
  return () => neural.listeners.delete(fn);
}

function hasTelugu(str) {
  return /[\u0C00-\u0C7F]/.test(String(str || ''));
}

function pad2(n) {
  return String(Math.max(0, Math.floor(n))).padStart(2, '0');
}

function toLocalDateStr(d = new Date()) {
  const dt = d instanceof Date ? d : new Date(d);
  if (Number.isNaN(dt.getTime())) return '';
  return `${dt.getFullYear()}-${pad2(dt.getMonth() + 1)}-${pad2(dt.getDate())}`;
}

function formatTime12h(time24) {
  if (!time24 || !time24.includes(':')) return '';
  const [hStr, mStr] = time24.split(':');
  let h = Number(hStr);
  const p = h >= 12 ? 'PM' : 'AM';
  h = h % 12 || 12;
  return `${h}:${mStr} ${p}`;
}

/* ============================================================
   1. OPTIONAL MINILM SEMANTIC WORKER BRIDGE (VERSES, STORIES, VAULT)
   ============================================================ */
function postWorkerRpc(type, payload, timeoutMs = 12000) {
  return new Promise((resolve) => {
    if (!neural.worker || !neural.ready) {
      resolve(null);
      return;
    }
    const id = ++neural.pendingReqId;
    const timer = setTimeout(() => {
      neural.pendingMap.delete(id);
      resolve(null);
    }, timeoutMs);
    neural.pendingMap.set(id, (res) => {
      clearTimeout(timer);
      resolve(res);
    });
    try {
      neural.worker.postMessage({ id, type, ...payload });
    } catch (_) {
      clearTimeout(timer);
      neural.pendingMap.delete(id);
      resolve(null);
    }
  });
}

async function indexLibraryInWorker(ctx) {
  if (!neural.worker || !neural.ready || !ctx?.db) return;
  try {
    const [verses, stories] = await Promise.all([
      ctx.db.getAll(ctx.STORES.VERSES).catch(() => []),
      ctx.db.getAll(ctx.STORES.STORIES).catch(() => [])
    ]);
    const vaultNotes = window.JonathanModules?.companion?.listVault?.() || [];
    const memories = window.JonathanModules?.companion?.listMemories?.() || [];

    const docs = [];
    (verses || []).forEach((v) => {
      docs.push({ id: `verse:${v.id}`, kind: 'verse', text: `${v.reference || ''} ${v.text || ''} ${(v.moodTags || []).join(' ')}` });
    });
    (stories || []).forEach((s) => {
      docs.push({ id: `story:${s.id}`, kind: 'story', text: `${s.title || ''} ${s.reference || ''} ${s.takeaway || ''} ${(s.text || '').slice(0, 260)}` });
    });
    vaultNotes.forEach((n) => {
      docs.push({ id: `vault:${n.id}`, kind: 'vault', text: `${n.title || ''} ${(n.tags || []).join(' ')} ${n.content || ''}` });
    });
    memories.forEach((m) => {
      docs.push({ id: `mem:${m.id}`, kind: 'memory', text: `${m.category || ''} ${m.text || ''}` });
    });

    neural.worker.postMessage({ type: 'index', docs });
  } catch (_) {}
}

function startNeural(ctx) {
  activeCtx = ctx || activeCtx;
  if (neural.worker && (neural.state === 'loading' || neural.ready)) {
    if (neural.ready) indexLibraryInWorker(activeCtx);
    return;
  }
  try {
    neural.state = 'loading';
    neural.progress = 5;
    neural.message = 'Starting MiniLM-L6-v2 worker...';
    notifyNeural();

    const w = new Worker('./ai-worker.js', { type: 'module' });
    neural.worker = w;

    w.onmessage = (ev) => {
      const msg = ev.data || {};
      if (msg.id && neural.pendingMap.has(msg.id)) {
        const cb = neural.pendingMap.get(msg.id);
        neural.pendingMap.delete(msg.id);
        cb(msg);
        return;
      }
      if (msg.type === 'progress') {
        neural.progress = Math.max(neural.progress, Math.min(99, Math.round(Number(msg.progress) || 0)));
        neural.message = msg.message || `Downloading MiniLM (${neural.progress}%)...`;
        notifyNeural();
      } else if (msg.type === 'ready') {
        neural.state = 'ready';
        neural.ready = true;
        neural.progress = 100;
        neural.message = 'Neural Engine ready (all-MiniLM-L6-v2 cached offline)';
        notifyNeural();
        indexLibraryInWorker(activeCtx);
      } else if (msg.type === 'error') {
        neural.state = 'error';
        neural.ready = false;
        neural.message = String(msg.error || 'Could not load neural model (Layer 1 still active)');
        notifyNeural();
      }
    };

    w.onerror = (err) => {
      neural.state = 'error';
      neural.ready = false;
      neural.message = String(err?.message || 'Worker error (Layer 1 still active)');
      notifyNeural();
    };

    w.postMessage({ type: 'init' });
  } catch (err) {
    neural.state = 'error';
    neural.ready = false;
    neural.message = String(err?.message || 'Could not start worker');
    notifyNeural();
  }
}

function refreshSemanticIndex(ctx) {
  activeCtx = ctx || activeCtx;
  if (neural.ready) indexLibraryInWorker(activeCtx);
}

async function clearNeural() {
  if (neural.worker) {
    try { neural.worker.terminate(); } catch (_) {}
    neural.worker = null;
  }
  neural.state = 'idle';
  neural.ready = false;
  neural.progress = 0;
  neural.message = 'Cleared (Lexical Layer 1 active)';
  try {
    if (typeof caches !== 'undefined') {
      const names = await caches.keys();
      for (const n of names) {
        if (/transformers|onnx|huggingface/i.test(n)) await caches.delete(n);
      }
    }
  } catch (_) {}
  notifyNeural();
}

/* ============================================================
   2. APP ACTION EXECUTOR FOR EXISTING JONATHAN-BRAIN.JS (38+ INTENTS)
   ============================================================ */
function buildAppActions() {
  return {
    getUserName() {
      return window.JonathanModules?.voice?.getDisplayName?.() || 'friend';
    },
    isTeluguMode() {
      return Boolean(window.JonathanLang?.isTeluguContent?.());
    },
    async setAlarm(o = {}) {
      const ctx = activeCtx;
      const time = o.time || '06:00';
      const label = o.label || 'Alarm';
      try {
        const raw = localStorage.getItem('jonathan_alarms_v1');
        const list = raw ? JSON.parse(raw) : [];
        const nowIso = new Date().toISOString();
        list.push({
          id: ctx?.db?.generateId ? ctx.db.generateId('alarm') : `alarm_${Date.now()}`,
          label,
          time,
          repeatDays: Array.isArray(o.repeatDays) ? o.repeatDays : ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
          enabled: true,
          challenge: o.challenge || 'math',
          difficulty: o.difficulty || 'medium',
          ringtoneMediaId: '',
          createdAt: nowIso,
          updatedAt: nowIso
        });
        localStorage.setItem('jonathan_alarms_v1', JSON.stringify(list));
        if (window.JonathanModules?.alarms?.load && ctx) {
          await window.JonathanModules.alarms.load(ctx);
        }
        if (ctx?.rerender) ctx.rerender();
        return { ok: true, say: `⏰ Done! I set "${label}" for ${formatTime12h(time)}.` };
      } catch (_) {
        return { ok: false };
      }
    },
    async listAlarms() {
      try {
        const raw = localStorage.getItem('jonathan_alarms_v1');
        const list = raw ? JSON.parse(raw) : [];
        const active = list.filter((a) => a.enabled);
        if (!active.length) return { ok: true, say: 'You have no active alarms right now.' };
        const lines = active.map((a) => `• ${formatTime12h(a.time)} — ${a.label || 'Alarm'}`).join('\n');
        return { ok: true, say: `Your active alarms:\n${lines}` };
      } catch (_) {
        return { ok: false };
      }
    },
    async addSlot(o = {}) {
      const ctx = activeCtx;
      if (!ctx?.db) return { ok: false };
      const nowIso = new Date().toISOString();
      const rec = {
        id: ctx.db.generateId('slot'),
        name: (o.name || o.label || 'Routine Slot').trim(),
        startTime: o.time || o.startTime || '08:00',
        endTime: o.endTime || '',
        repeatDays: Array.isArray(o.repeatDays) && o.repeatDays.length ? o.repeatDays : ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
        notes: o.notes || '',
        flags: { alarm: false, diary: false, timer: true, fullScreenReminder: Boolean(o.fullScreenReminder) },
        alarmConfig: { challenge: 'math', difficulty: 'medium', ringtoneMediaId: '' },
        reminderConfig: { soundType: 'ringtone', ringtoneMediaId: '' },
        createdAt: nowIso,
        updatedAt: nowIso
      };
      await ctx.db.put(ctx.STORES.SLOTS, rec);
      if (ctx.refreshData) await ctx.refreshData();
      if (ctx.rerender) ctx.rerender();
      return { ok: true, say: `📅 Added "${rec.name}" at ${formatTime12h(rec.startTime)} to your schedule.` };
    },
    async listSchedule() {
      const slots = Array.isArray(activeCtx?.slots) ? activeCtx.slots : [];
      if (!slots.length) return { ok: true, say: 'Your schedule has no slots yet.' };
      const lines = slots.slice(0, 6).map((s) => `• ${formatTime12h(s.startTime)} — ${s.name}`).join('\n');
      return { ok: true, say: `Here is your schedule:\n${lines}` };
    },
    async addDiaryEntry(o = {}) {
      const ctx = activeCtx;
      if (!ctx?.db) return { ok: false };
      const nowIso = new Date().toISOString();
      const rec = {
        id: ctx.db.generateId('diary'),
        date: toLocalDateStr(new Date()),
        passage: o.passage || '',
        message: o.text || o.message || '',
        prayer: o.prayer || '',
        notes: '',
        createdAt: nowIso,
        updatedAt: nowIso
      };
      await ctx.db.put(ctx.STORES.DIARY_ENTRIES, rec);
      if (ctx.refreshData) await ctx.refreshData();
      if (ctx.rerender) ctx.rerender();
      return { ok: true, say: '📖 Saved that to your Diary Book!' };
    },
    async searchDiary(o = {}) {
      const ctx = activeCtx;
      if (!ctx?.db) return { ok: false };
      const all = await ctx.db.getAll(ctx.STORES.DIARY_ENTRIES);
      const kw = String(o.keyword || o.query || '').toLowerCase();
      const targetDate = o.date ? toLocalDateStr(o.date) : '';
      const hits = (all || []).filter((e) => {
        if (targetDate && e.date === targetDate) return true;
        if (kw) {
          const hay = `${e.passage || ''} ${e.message || ''} ${e.prayer || ''} ${e.notes || ''}`.toLowerCase();
          return hay.includes(kw);
        }
        return false;
      });
      if (ctx?.switchTab) ctx.switchTab('diary');
      if (!hits.length) {
        return { ok: true, say: `I didn't find any diary entries matching ${kw ? `"${kw}"` : targetDate}.` };
      }
      const preview = hits
        .slice(0, 3)
        .map((e) => `• ${e.date || 'Entry'}: ${(e.passage || e.message || e.prayer || '').slice(0, 90)}`)
        .join('\n');
      return { ok: true, say: `Found ${hits.length} diary ${hits.length === 1 ? 'entry' : 'entries'}:\n${preview}` };
    },
    async getVerse(o = {}) {
      const ctx = activeCtx;
      const all = ctx?.db ? await ctx.db.getAll(ctx.STORES.VERSES) : [];
      const wantTe = Boolean(o.telugu || window.JonathanLang?.isTeluguContent?.());
      let pool = (all || []).filter((v) => (v.lang === 'te') === wantTe);
      if (!pool.length) pool = all || [];
      if (o.mood || o.topic) {
        const kw = String(o.mood || o.topic).toLowerCase();
        const tagged = pool.filter((v) =>
          (v.moodTags || []).some((t) => t.toLowerCase().includes(kw)) ||
          `${v.text || ''} ${v.reference || ''}`.toLowerCase().includes(kw)
        );
        if (tagged.length) pool = tagged;
      }
      if (!pool.length) {
        return { ok: true, say: '“The LORD is my shepherd; I shall not want.” — Psalm 23:1' };
      }
      const v = pool[Math.floor(Math.random() * pool.length)];
      return { ok: true, say: `✨ “${v.text}”\n— ${v.reference}` };
    },
    async getStory(o = {}) {
      const ctx = activeCtx;
      const all = ctx?.db ? await ctx.db.getAll(ctx.STORES.STORIES) : [];
      const wantTe = Boolean(o.telugu || window.JonathanLang?.isTeluguContent?.());
      let pool = (all || []).filter((s) => (s.lang === 'te') === wantTe);
      if (!pool.length) pool = all || [];
      if (!pool.length) {
        return { ok: true, say: 'Open the Word tab to explore all built-in English & Telugu Bible stories.' };
      }
      const st = pool[Math.floor(Math.random() * pool.length)];
      const body = String(st.text || '').slice(0, 420);
      return { ok: true, say: `📖 ${st.title}${st.reference ? ` (${st.reference})` : ''}\n\n${body}${st.takeaway ? `\n\n💡 Takeaway: ${st.takeaway}` : ''}` };
    },
    async getJoke(o = {}) {
      const wantTe = Boolean(o.telugu || window.JonathanLang?.isTeluguContent?.());
      const ext = window.JonathanContent?.getJokes?.(wantTe ? 'te' : 'en');
      if (Array.isArray(ext) && ext.length) {
        const pick = ext[Math.floor(Math.random() * ext.length)];
        return { ok: true, say: `😄 ${typeof pick === 'string' ? pick : pick.text}` };
      }
      const fallbackEn = [
        'Why did the electrical engineer stay calm during the storm? Because he knew how to stay grounded!',
        'Why did Noah bring two mosquitoes on the ark? Honestly, I still wonder too!',
        'What kind of car did the apostles drive? A Honda — because they were all in one Accord!'
      ];
      return { ok: true, say: `😄 ${fallbackEn[Math.floor(Math.random() * fallbackEn.length)]}` };
    },
    async getPrayer(o = {}) {
      const wantTe = Boolean(o.telugu || window.JonathanLang?.isTeluguContent?.());
      const ext = window.JonathanContent?.getShortPrayers?.(wantTe ? 'te' : 'en');
      if (Array.isArray(ext) && ext.length) {
        const p = ext[Math.floor(Math.random() * ext.length)];
        return { ok: true, say: `🙏 ${typeof p === 'string' ? p : p.text}` };
      }
      return {
        ok: true,
        say: wantTe
          ? '🙏 ప్రియమైన ప్రభువా, ఈ క్షణంలో నాకు శాంతిని, స్పష్టమైన జ్ఞానాన్ని, బలాన్ని దయచేయుము. ఆమెన్.'
          : '🙏 Dear Lord, fill this moment with Your peace, sharpen my mind, and guide every step I take today. Amen.'
      };
    },
    async openTab(tabId) {
      if (activeCtx?.switchTab) activeCtx.switchTab(tabId);
      return { ok: true };
    }
  };
}

async function ensureBrainCore() {
  if (brainInstance) return brainInstance;
  if (!brainCorePromise) {
    brainCorePromise = import('./jonathan-brain.js')
      .then((mod) => {
        const Ctor = mod.JonathanBrain || mod.default || null;
        if (typeof Ctor === 'function') {
          brainInstance = new Ctor({ actions: buildAppActions() });
        } else if (typeof mod.createJonathanBrain === 'function') {
          brainInstance = mod.createJonathanBrain({ actions: buildAppActions() });
        }
        return brainInstance;
      })
      .catch(() => null);
  }
  return brainCorePromise;
}

/* ============================================================
   3. v3.4 COMPANION INTENTS (MEMORY, GOALS, SUMMARIES, VAULT, CONTEXT)
   ============================================================ */
async function handleCompanionIntents(rawText, ctx) {
  const text = String(rawText || '').trim();
  const lower = text.toLowerCase();
  const comp = window.JonathanModules?.companion;
  if (!comp) return null;
  const isTe = hasTelugu(text) || Boolean(window.JonathanLang?.isTeluguContent?.());

  // A) CONTEXTUAL FOLLOW-UPS ("remember that", "save that to vault")
  if (/^(remember that|save that to memory|keep that in mind)\b/i.test(lower) && sessionCtx.lastBotReply) {
    comp.addMemory(sessionCtx.lastBotReply.slice(0, 220), 'personal', false);
    refreshSemanticIndex(ctx);
    return {
      intent: 'memory_save',
      reply: '🧠 Got it — I saved my previous note into your private Local Memory.',
      quickReplies: ['Show my memories', 'Daily summary', 'Give me a verse']
    };
  }
  if (/^(save that to (my )?vault|save that note)\b/i.test(lower) && sessionCtx.lastBotReply) {
    comp.saveVaultNote({
      title: `Saved from Jonathan (${toLocalDateStr()})`,
      content: sessionCtx.lastBotReply,
      category: 'life',
      tags: ['jonathan']
    });
    refreshSemanticIndex(ctx);
    return {
      intent: 'vault_save',
      reply: '📚 Saved that straight into your Knowledge Vault!',
      quickReplies: ['Open vault', 'Daily summary']
    };
  }

  // B) SAVE MEMORY ("remember that ...", "remember ...", "గుర్తుంచుకో ...")
  const memSaveMatch = text.match(/^(?:please\s+)?(?:remember(?:\s+that)?|don'?t\s+forget(?:\s+that)?|note\s+in\s+memory(?:\s+that)?|గుర్తుంచుకో|గుర్తుపెట్టుకో)[:\s,-]+(.+)$/i);
  if (memSaveMatch && memSaveMatch[1].trim().length > 2) {
    const fact = memSaveMatch[1].trim();
    const cat = /exam|gate|study|syllabus|test|book|class/i.test(fact)
      ? 'study'
      : /pray|bible|church|jesus|god|verse/i.test(fact)
      ? 'faith'
      : /prefer|like|love|favorite|always|never/i.test(fact)
      ? 'preference'
      : 'personal';
    comp.addMemory(fact, cat, false);
    refreshSemanticIndex(ctx);
    return {
      intent: 'memory_save',
      reply: isTe
        ? `🧠 గుర్తుంచుకున్నాను: “${fact}” (మీ ఫోన్‌లోనే సురక్షితంగా సేవ్ చేశాను).`
        : `🧠 Saved to your local memory: “${fact}”. You can view or edit it anytime under More → Companion Hub → Memory.`,
      quickReplies: ['Show my memories', 'Open memory', 'Daily summary']
    };
  }

  // C) FORGET MEMORY
  const memForgetMatch = text.match(/^(?:please\s+)?(?:forget(?:\s+about)?|delete\s+memory(?:\s+about)?|remove\s+memory(?:\s+about)?)[:\s,-]+(.+)$/i);
  if (memForgetMatch && memForgetMatch[1].trim()) {
    const removed = comp.deleteMemory(memForgetMatch[1].trim());
    return {
      intent: 'memory_delete',
      reply: removed
        ? `🗑️ Forgot that memory: “${removed.text}”.`
        : `I couldn't find a saved memory matching “${memForgetMatch[1].trim()}”.`,
      quickReplies: ['Show my memories']
    };
  }

  // D) RECALL / LIST MEMORIES
  if (/(what do you remember|show (my )?memor|list (my )?memor|my memories|open memory)/i.test(lower)) {
    const qMatch = text.match(/remember\s+about\s+(.+)/i);
    const list = qMatch ? comp.searchMemories(qMatch[1]) : comp.listMemories();
    if (/open memory/i.test(lower) && ctx?.openCompanionHub) {
      ctx.openCompanionHub('memory');
    }
    if (!list.length) {
      return {
        intent: 'memory_list',
        reply: qMatch
          ? `I don't have any saved memory about “${qMatch[1].trim()}” yet. Say “Remember that ...” anytime!`
          : 'Your Local Memory is empty right now. Try saying “Remember that my GATE exam is in February”.',
        quickReplies: ['Open memory', 'Daily summary']
      };
    }
    const preview = list.slice(0, 6).map((m) => `• ${m.pinned ? '📌 ' : ''}${m.text}`).join('\n');
    return {
      intent: 'memory_list',
      reply: `🧠 Here is what I remember (${list.length}):\n${preview}`,
      quickReplies: ['Open memory', 'Daily summary']
    };
  }

  // E) DAILY & WEEKLY SUMMARIES
  if (/(weekly summary|week summary|how was my week|last 7 days|ఈ వారం సారాంశం|వారం రిపోర్ట్)/i.test(lower)) {
    const summaryText = comp.buildSpokenSummaryText('week', ctx);
    return {
      intent: 'summary_week',
      reply: `📊 ${summaryText}`,
      quickReplies: ['Daily summary', 'Show my goals', 'Open summary']
    };
  }
  if (/(daily summary|today'?s? summary|how was my day|my progress today|ఈరోజు సారాంశం|ఓపెన్ సమ్మరీ|open summary)/i.test(lower)) {
    if (/open summary/i.test(lower) && ctx?.openCompanionHub) {
      ctx.openCompanionHub('summary');
    }
    const summaryText = comp.buildSpokenSummaryText('today', ctx);
    return {
      intent: 'summary_today',
      reply: `📊 ${summaryText}`,
      quickReplies: ['Weekly summary', 'Show my goals', 'Open summary']
    };
  }

  // F) GOALS TRACKER INTENTS
  const goalAddMatch = text.match(/^(?:add|create|set|new)\s+(?:a\s+)?goal[:\s,-]+(.+)$/i);
  if (goalAddMatch && goalAddMatch[1].trim()) {
    const rawGoal = goalAddMatch[1].trim();
    const numMatch = rawGoal.match(/\b(\d+)\s+([a-zA-Z]+)\b/);
    const target = numMatch ? Number(numMatch[1]) : 1;
    const unit = numMatch ? numMatch[2] : 'steps';
    const cat = /bible|pray|chapter|psalm|church/i.test(rawGoal)
      ? 'faith'
      : /run|walk|exercise|workout|water|sleep/i.test(rawGoal)
      ? 'health'
      : 'study';
    const g = comp.addGoal({ title: rawGoal, category: cat, target, unit });
    if (ctx?.rerender) ctx.rerender();
    return {
      intent: 'goal_add',
      reply: `🎯 Goal added: “${g.title}” (Target: ${g.target} ${g.unit}). You can track it under More → Companion Hub → Goals.`,
      quickReplies: ['Show my goals', 'Open goals', 'Daily summary']
    };
  }

  const goalDoneMatch = text.match(/^(?:complete|finish|mark\s+done)\s+goal[:\s,-]+(.+)$/i);
  if (goalDoneMatch && goalDoneMatch[1].trim()) {
    const g = comp.updateGoalProgress(goalDoneMatch[1].trim(), 0, true);
    if (ctx?.rerender) ctx.rerender();
    return {
      intent: 'goal_complete',
      reply: g
        ? `✅ Updated goal “${g.title}” — ${g.completed ? 'Completed!' : 'Reopened.'}`
        : `I couldn't find a goal matching “${goalDoneMatch[1].trim()}”.`,
      quickReplies: ['Show my goals']
    };
  }

  if (/(show (my )?goals|list (my )?goals|my goals|how are my goals|open goals)/i.test(lower)) {
    if (/open goals/i.test(lower) && ctx?.openCompanionHub) {
      ctx.openCompanionHub('goals');
    }
    const goals = comp.listGoals();
    if (!goals.length) {
      return {
        intent: 'goal_list',
        reply: 'You have no goals added yet. Try saying “Add goal: Finish 10 GATE mock tests”.',
        quickReplies: ['Open goals', 'Daily summary']
      };
    }
    const lines = goals
      .slice(0, 6)
      .map((g) => `• ${g.completed ? '✅' : '🎯'} ${g.title} (${g.current}/${g.target} ${g.unit})`)
      .join('\n');
    return {
      intent: 'goal_list',
      reply: `🎯 Your Goals (${goals.filter((g) => g.completed).length}/${goals.length} completed):\n${lines}`,
      quickReplies: ['Open goals', 'Weekly summary']
    };
  }

  // G) KNOWLEDGE VAULT INTENTS
  const vaultAddMatch = text.match(/^(?:save\s+note|add\s+(?:to\s+)?vault|vault\s+note|save\s+to\s+vault)[:\s,-]+(.+)$/i);
  if (vaultAddMatch && vaultAddMatch[1].trim()) {
    const body = vaultAddMatch[1].trim();
    const parts = body.split(/\s+[-–—:]\s+/);
    const title = parts.length > 1 ? parts[0].trim() : body.slice(0, 44);
    const content = parts.length > 1 ? parts.slice(1).join(' - ').trim() : body;
    const note = comp.saveVaultNote({ title, content, category: 'study', tags: [] });
    refreshSemanticIndex(ctx);
    if (ctx?.rerender) ctx.rerender();
    return {
      intent: 'vault_save',
      reply: `📚 Saved “${note.title}” to your Knowledge Vault!`,
      quickReplies: ['Open vault', 'Search vault']
    };
  }

  const vaultSearchMatch = text.match(/^(?:search\s+(?:my\s+)?vault(?:\s+for)?|find\s+(?:my\s+)?notes?(?:\s+about|\s+on)?|look\s+up\s+in\s+vault)[:\s,-]+(.+)$/i);
  if (vaultSearchMatch && vaultSearchMatch[1].trim()) {
    const q = vaultSearchMatch[1].trim();
    let hits = comp.searchVault(q);

    // Enhance with MiniLM semantic search if neural worker is ready and lexical had few hits
    if (neural.ready && hits.length < 2) {
      const sem = await postWorkerRpc('search', { query: q, kind: 'vault', topK: 3 }, 4000);
      if (Array.isArray(sem?.results)) {
        const allNotes = comp.listVault();
        sem.results.forEach((r) => {
          if (r.score >= 0.32 && String(r.id || '').startsWith('vault:')) {
            const nid = r.id.slice(6);
            const found = allNotes.find((x) => x.id === nid);
            if (found && !hits.some((h) => h.id === found.id)) hits.push(found);
          }
        });
      }
    }

    if (!hits.length) {
      return {
        intent: 'vault_search',
        reply: `📚 No Knowledge Vault notes matched “${q}”. You can add one by saying “Save note: ${q} - your details”.`,
        quickReplies: ['Open vault']
      };
    }
    const preview = hits.slice(0, 3).map((n) => `• ${n.title}: ${n.content.slice(0, 110)}`).join('\n');
    return {
      intent: 'vault_search',
      reply: `📚 Found ${hits.length} note${hits.length === 1 ? '' : 's'} in your Knowledge Vault:\n${preview}`,
      quickReplies: ['Open vault', 'Daily summary']
    };
  }

  if (/(open (my )?vault|show (my )?vault|knowledge vault)/i.test(lower)) {
    if (ctx?.openCompanionHub) ctx.openCompanionHub('vault');
    const notes = comp.listVault();
    return {
      intent: 'vault_open',
      reply: `📚 Opened your Knowledge Vault (${notes.length} saved notes).`,
      quickReplies: ['Daily summary', 'Show my goals']
    };
  }

  return null;
}

/* ============================================================
   4. MAIN SAY() ROUTER (COMPANION v3.4 + JONATHAN BRAIN v3.0 + FALLBACK)
   ============================================================ */
async function say(text, ctx) {
  activeCtx = ctx || activeCtx;
  const clean = String(text || '').trim();
  if (!clean) {
    return { reply: 'Say or type anything — I am listening!', quickReplies: ['Daily summary', 'Give me a verse', 'Show my goals'] };
  }

  // 1) Check v3.4 Companion Intents first (Memory, Goals, Summaries, Vault, Context)
  const compRes = await handleCompanionIntents(clean, activeCtx);
  if (compRes) {
    sessionCtx.lastUserText = clean;
    sessionCtx.lastBotReply = compRes.reply;
    sessionCtx.lastIntent = compRes.intent || 'companion';
    sessionCtx.history.push({ user: clean, bot: compRes.reply });
    if (sessionCtx.history.length > 8) sessionCtx.history.shift();
    return compRes;
  }

  // 2) Delegate to existing JonathanBrain (38+ intents: alarms, schedule, diary, Bible, prayers, jokes, Telugu)
  const brain = await ensureBrainCore();
  if (brain) {
    try {
      const fn = brain.process || brain.handle || brain.respond || brain.say;
      if (typeof fn === 'function') {
        const res = await fn.call(brain, clean, {
          memories: window.JonathanModules?.companion?.listMemories?.() || [],
          history: sessionCtx.history
        });
        if (res && (res.reply || res.text || res.message)) {
          const reply = String(res.reply || res.text || res.message);
          const intent = res.intent || 'brain';
          sessionCtx.lastUserText = clean;
          sessionCtx.lastBotReply = reply;
          sessionCtx.lastIntent = intent;
          sessionCtx.history.push({ user: clean, bot: reply });
          if (sessionCtx.history.length > 8) sessionCtx.history.shift();
          return {
            reply,
            intent,
            quickReplies: Array.isArray(res.quickReplies) && res.quickReplies.length
              ? res.quickReplies
              : ['Daily summary', 'Give me a verse', 'Show my goals']
          };
        }
      }
    } catch (_) {}
  }

  // 3) Smart Local Fallback (checks Local Memory & Knowledge Vault + Bible/Jokes/Prayers)
  const actions = buildAppActions();
  const lower = clean.toLowerCase();
  let fallback = null;

  if (/what can you do|help|features/i.test(lower)) {
    fallback = {
      intent: 'help',
      reply: 'Here is what I can do 100% offline:\n• Alarms & Full-Screen Slot Reminders (“wake me at 6”)\n• Daily & Weekly Summaries (“daily summary”, “weekly summary”)\n• Local Memory (“remember that...”, “what do you remember?”)\n• Goals Tracker (“add goal: ...”, “show my goals”)\n• Knowledge Vault (“save note: ...”, “search vault for...”)\n• Bible Verses, Stories, Short Prayers, Jokes & Diary Search',
      quickReplies: ['Daily summary', 'Show my goals', 'Give me a verse', 'Tell me a joke']
    };
  } else if (/verse|వాక్యం|scripture|bible/i.test(lower)) {
    const r = await actions.getVerse({ telugu: hasTelugu(clean) });
    fallback = { intent: 'verse', reply: r.say, quickReplies: ['Give me a verse', 'Save that to vault', 'Pray for me'] };
  } else if (/story|కథ/i.test(lower)) {
    const r = await actions.getStory({ telugu: hasTelugu(clean) });
    fallback = { intent: 'story', reply: r.say, quickReplies: ['Tell me a story', 'Give me a verse'] };
  } else if (/joke|జోక్|funny|laugh/i.test(lower)) {
    const r = await actions.getJoke({ telugu: hasTelugu(clean) });
    fallback = { intent: 'joke', reply: r.say, quickReplies: ['Tell me a joke', 'Give me a verse'] };
  } else if (/pray|ప్రార్థన|worried|anxious|stressed|tired|sad/i.test(lower)) {
    const r = await actions.getPrayer({ telugu: hasTelugu(clean) });
    fallback = { intent: 'prayer', reply: r.say, quickReplies: ['Give me a verse', 'Daily summary'] };
  } else {
    // Check if the user's message matches a saved Local Memory or Vault Note!
    const memHits = window.JonathanModules?.companion?.searchMemories?.(clean) || [];
    const vaultHits = window.JonathanModules?.companion?.searchVault?.(clean) || [];
    if (memHits.length) {
      fallback = {
        intent: 'memory_context',
        reply: `🧠 From your local memory:\n• ${memHits[0].text}`,
        quickReplies: ['Show my memories', 'Daily summary']
      };
    } else if (vaultHits.length) {
      fallback = {
        intent: 'vault_context',
        reply: `📚 From your Knowledge Vault (${vaultHits[0].title}):\n${vaultHits[0].content.slice(0, 260)}`,
        quickReplies: ['Open vault', 'Daily summary']
      };
    } else if (window.JonathanChat?.reply) {
      const chatRes = window.JonathanChat.reply(clean, activeCtx);
      fallback = {
        intent: 'chat',
        reply: typeof chatRes === 'string' ? chatRes : (chatRes?.text || "I'm here with you! Ask for a verse, daily summary, goals, or say “Remember that...”."),
        quickReplies: ['Daily summary', 'Give me a verse', 'Show my goals', 'Tell me a joke']
      };
    } else {
      fallback = {
        intent: 'fallback',
        reply: "I'm right here with you! Try “Daily summary”, “Show my goals”, “Remember that...”, “Give me a verse”, or “Wake me at 6”.",
        quickReplies: ['What can you do?', 'Daily summary', 'Give me a verse', 'Tell me a joke']
      };
    }
  }

  sessionCtx.lastUserText = clean;
  sessionCtx.lastBotReply = fallback.reply;
  sessionCtx.lastIntent = fallback.intent;
  sessionCtx.history.push({ user: clean, bot: fallback.reply });
  if (sessionCtx.history.length > 8) sessionCtx.history.shift();
  return fallback;
}

window.JonathanBrainBridge = {
  say,
  getNeuralStatus,
  onNeuralStatus,
  startNeural,
  refreshSemanticIndex,
  clearNeural
};
