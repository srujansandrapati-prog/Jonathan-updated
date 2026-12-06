/* ============================================================
   JONATHAN — v3.0 BRAIN BRIDGE (ES Module -> Global Bridge)
   Connects jonathan-brain.js + jonathan-intents.js + ai-worker.js (v2)
   to Jonathan's live modules:
     - Standalone Alarms (alarms.js / localStorage jonathan_alarms_v1)
     - Schedule Slots (IndexedDB slots)
     - Diary Book & Search (IndexedDB diary_entries)
     - Verses & Stories + Semantic Search (IndexedDB verses & stories)
     - Jokes, Short Prayers & Study Pep (data/*.json via JonathanContent)
     - Study Timer, Focus Mode, Music Player, Backup & Voice settings
   Exposes window.JonathanBrainBridge for voice.js & index.html.
   ============================================================ */
import { createJonathan, NeuralClient } from './jonathan-brain.js';

const ALARMS_KEY = 'jonathan_alarms_v1';
const CHECKS_KEY = 'jonathan_slot_checks_v1';
const VOICE_PREF_KEY = 'jonathan_voice_reply_enabled_v1';
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const MOOD_TAG_MAP = {
  anxious: ['anxious', 'guidance'],
  sad: ['discouraged', 'lonely'],
  lonely: ['lonely', 'discouraged'],
  tired: ['tired', 'strength'],
  discouraged: ['discouraged', 'strength'],
  guilty: ['guidance', 'strength'],
  angry: ['anxious', 'guidance'],
  grateful: ['grateful', 'morning'],
  happy: ['grateful', 'morning'],
  encourage: ['strength', 'discouraged'],
};

const pad2 = (n) => String(Math.max(0, Math.floor(n))).padStart(2, '0');
const toHHMM = (t) => (t ? `${pad2(t.h)}:${pad2(t.m)}` : '06:00');
const toLocalDateStr = (d = new Date()) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;

function readAlarms() {
  try {
    const raw = localStorage.getItem(ALARMS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch (_) {
    return [];
  }
}

function writeAlarms(list) {
  try { localStorage.setItem(ALARMS_KEY, JSON.stringify(list)); } catch (_) {}
}

function formatTime12h(time24) {
  if (!time24 || !time24.includes(':')) return '';
  const [hStr, mStr] = time24.split(':');
  let h = Number(hStr);
  const period = h >= 12 ? 'PM' : 'AM';
  h = h % 12 || 12;
  return `${h}:${mStr} ${period}`;
}

function mapRepeatIndicesToDays(rep) {
  if (!Array.isArray(rep) || !rep.length) return [];
  return rep.map((i) => WEEKDAYS[i]).filter(Boolean);
}

let activeCtx = null;
let brain = null;
let neural = null;
let neuralStatus = { state: 'idle', progress: 0, message: 'Not started' };
let indexedVersesCount = 0;
let indexedStoriesCount = 0;
const statusListeners = new Set();

function notifyStatus(m) {
  if (m.type === 'status') {
    neuralStatus = { state: m.state || 'loading', progress: m.progress || 0, message: m.message || '' };
  } else if (m.type === 'progress') {
    neuralStatus = { state: 'loading', progress: m.progress || 0, message: m.file || 'Loading...' };
  } else if (m.type === 'ready') {
    neuralStatus = { state: 'ready', progress: 100, message: `Neural brain ready (${m.count || 0} examples)` };
    if (activeCtx) indexLibraryForSemanticSearch(activeCtx);
  } else if (m.type === 'error') {
    neuralStatus = { state: 'error', progress: 0, message: m.message || 'Neural worker error' };
  } else if (m.type === 'cleared') {
    neuralStatus = { state: 'idle', progress: 0, message: 'Neural cache cleared' };
    indexedVersesCount = 0;
    indexedStoriesCount = 0;
  }
  statusListeners.forEach((fn) => { try { fn(neuralStatus, m); } catch (_) {} });
}

async function indexLibraryForSemanticSearch(ctx) {
  if (!neural || !neural.ready || !ctx?.db) return;
  try {
    const verses = await ctx.db.getAll(ctx.STORES.VERSES);
    if (Array.isArray(verses) && verses.length && verses.length !== indexedVersesCount) {
      const enVerses = verses.filter((v) => v.lang !== 'te');
      const docs = (enVerses.length ? enVerses : verses).map((v) => ({
        id: v.id,
        text: `${v.reference || ''} ${v.text || ''} ${(v.moodTags || []).join(' ')}`.trim(),
      }));
      neural.index('verses', docs);
      indexedVersesCount = verses.length;
    }
    const stories = await ctx.db.getAll(ctx.STORES.STORIES);
    if (Array.isArray(stories) && stories.length && stories.length !== indexedStoriesCount) {
      const enStories = stories.filter((s) => s.lang !== 'te');
      const docs = (enStories.length ? enStories : stories).map((s) => ({
        id: s.id,
        text: `${s.title || ''} ${s.reference || ''} ${s.takeaway || ''} ${(s.text || '').slice(0, 220)}`.trim(),
      }));
      neural.index('stories', docs);
      indexedStoriesCount = stories.length;
    }
  } catch (_) {}
}

function getPreferredLang() {
  return window.JonathanLang?.isTeluguContent?.() ? 'te' : 'en';
}

function pickRandom(arr) {
  if (!Array.isArray(arr) || !arr.length) return null;
  return arr[Math.floor(Math.random() * arr.length)];
}

function buildActions() {
  return {
    /* ---------- STANDALONE ALARMS ---------- */
    async setAlarm(o) {
      const ctx = activeCtx;
      const list = readAlarms();
      const timeStr = toHHMM(o.time);
      const repeatDays = mapRepeatIndicesToDays(o.repeat);
      const nowIso = new Date().toISOString();
      const record = {
        id: ctx?.db?.generateId ? ctx.db.generateId('alarm') : `alarm_${Date.now()}`,
        label: o.label || 'Morning Wake Up',
        time: timeStr,
        repeatDays,
        enabled: true,
        challenge: 'math',
        difficulty: 'medium',
        ringtoneMediaId: '',
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      list.push(record);
      writeAlarms(list);
      if (ctx) {
        if (window.JonathanModules?.alarms?.load) await window.JonathanModules.alarms.load(ctx);
        ctx.rerender();
      }
      return { ok: true, data: record };
    },

    async listAlarms() {
      const ctx = activeCtx;
      const list = readAlarms().sort((a, b) => (a.time || '').localeCompare(b.time || ''));
      if (ctx?.openAlarmsTab) ctx.openAlarmsTab();
      if (!list.length) {
        return { ok: true, say: 'You have no standalone alarms set yet. Tell me a time like "wake me at 6 am" to add one!' };
      }
      const summary = list
        .map((a) => `• ${formatTime12h(a.time)} — ${a.label || 'Alarm'} (${a.enabled ? 'ON' : 'OFF'})`)
        .join('\n');
      return { ok: true, say: `Here are your alarms:\n${summary}`, data: list };
    },

    async cancelAlarm(o) {
      const ctx = activeCtx;
      const list = readAlarms();
      if (!list.length) return { ok: false, say: 'You do not have any alarms set right now.' };
      const targetTime = o.time ? toHHMM(o.time) : null;
      let next;
      if (targetTime) {
        next = list.filter((a) => a.time !== targetTime);
        if (next.length === list.length) {
          return { ok: false, say: `I couldn't find an alarm set for ${formatTime12h(targetTime)}.` };
        }
      } else {
        next = list.map((a) => ({ ...a, enabled: false }));
      }
      writeAlarms(next);
      if (ctx) {
        if (window.JonathanModules?.alarms?.load) await window.JonathanModules.alarms.load(ctx);
        ctx.rerender();
      }
      return {
        ok: true,
        say: targetTime
          ? `Done — I deleted your ${formatTime12h(targetTime)} alarm.`
          : 'Okay, I turned off your alarms.',
      };
    },

    /* ---------- SCHEDULE SLOTS & PROGRESS ---------- */
    async addScheduleSlot(o) {
      const ctx = activeCtx;
      if (!ctx?.db) return { ok: false, say: 'Database is not ready yet.' };
      const nowIso = new Date().toISOString();
      const repeatDays = mapRepeatIndicesToDays(o.repeat);
      const record = {
        id: ctx.db.generateId('slot'),
        name: o.label || 'Reminder',
        startTime: toHHMM(o.time),
        endTime: o.endTime ? toHHMM(o.endTime) : '',
        repeatDays: repeatDays.length ? repeatDays : [...WEEKDAYS],
        notes: '',
        flags: { alarm: false, diary: false, timer: /study|focus|read|exercise|workout/i.test(o.label || '') },
        alarmConfig: { challenge: 'math', difficulty: 'medium', ringtoneMediaId: '' },
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      await ctx.db.put(ctx.STORES.SLOTS, record);
      await ctx.refreshData();
      ctx.rerender();
      return { ok: true, data: record };
    },

    async showSchedule(o) {
      const ctx = activeCtx;
      if (ctx?.switchTab) ctx.switchTab('today');
      const targetDate = o.date || new Date();
      const dayKey = WEEKDAYS[targetDate.getDay()];
      const slots = (ctx?.slots || []).filter((s) => Array.isArray(s.repeatDays) && s.repeatDays.includes(dayKey));
      if (!slots.length) {
        return { ok: true, say: `You have no slots scheduled for ${dayKey}.` };
      }
      const lines = slots.map((s) => `• ${formatTime12h(s.startTime)} — ${s.name}`).join('\n');
      return { ok: true, say: `Here is your schedule for ${dayKey}:\n${lines}`, data: slots };
    },

    async removeScheduleSlot(o) {
      const ctx = activeCtx;
      if (!ctx?.db) return { ok: false };
      const slots = ctx.slots || [];
      const qLabel = String(o.label || '').toLowerCase();
      const qTime = o.time ? toHHMM(o.time) : '';
      const hit = slots.find(
        (s) =>
          (qLabel && (s.name || '').toLowerCase().includes(qLabel)) ||
          (qTime && s.startTime === qTime)
      );
      if (!hit) return { ok: false, say: 'I could not find a matching slot on your schedule.' };
      await ctx.db.delete(ctx.STORES.SLOTS, hit.id);
      await ctx.refreshData();
      ctx.rerender();
      return { ok: true, say: `Removed "${hit.name}" from your schedule.` };
    },

    async checkProgress() {
      const ctx = activeCtx;
      const todayKey = WEEKDAYS[new Date().getDay()];
      const todays = (ctx?.slots || []).filter((s) => Array.isArray(s.repeatDays) && s.repeatDays.includes(todayKey));
      if (!todays.length) return { ok: true, say: 'You have no slots scheduled for today yet.' };
      let doneIds = [];
      try {
        const map = JSON.parse(localStorage.getItem(CHECKS_KEY) || '{}');
        if (Array.isArray(map[toLocalDateStr()])) doneIds = map[toLocalDateStr()];
      } catch (_) {}
      const doneCount = todays.filter((s) => doneIds.includes(s.id)).length;
      const pct = Math.round((doneCount / todays.length) * 100);
      return {
        ok: true,
        say: `You've completed ${doneCount} of ${todays.length} slots today (${pct}%). ${pct >= 70 ? 'Awesome discipline!' : 'Keep taking it one step at a time!'}`,
      };
    },

    /* ---------- PRAYER, BIBLE, DIARY ---------- */
    async startPrayer() {
      const ctx = activeCtx;
      if (ctx?.openPrayerList) ctx.openPrayerList();
      return { ok: true };
    },

    async prayForMe() {
      const isTe = getPreferredLang() === 'te';
      const name = window.JonathanModules?.voice?.getDisplayName?.() || (isTe ? 'మిత్రమా' : 'friend');
      const ext = window.JonathanContent?.getShortPrayers?.(isTe ? 'te' : 'en');
      if (ext && ext.length) {
        const picked = pickRandom(ext);
        const raw = typeof picked === 'string' ? picked : picked.text;
        return { ok: true, say: String(raw || '').replace(/\{name\}/g, name) };
      }
      return {
        ok: true,
        say: isTe
          ? `ప్రభూ, ${name} కోసం నీకు వందనాలు. ఈ క్షణంలో వారి హృదయాన్ని నీ సమాధానంతో నింపు, మంచి జ్ఞానం మరియు నూతన బలం దయచేయుము. ఆమేన్.`
          : `Lord, thank You for ${name}. Fill their heart with Your peace, sharpen their mind with wisdom, and give them fresh strength for today. Amen.`,
      };
    },

    async startBibleReading() {
      const ctx = activeCtx;
      if (ctx?.switchTab) ctx.switchTab('word');
      return { ok: true };
    },

    async writeDiary() {
      const ctx = activeCtx;
      if (window.JonathanModules?.diary?.openWriteForm) window.JonathanModules.diary.openWriteForm();
      if (ctx?.switchTab) ctx.switchTab('diary');
      return { ok: true };
    },

    async openDiary() {
      const ctx = activeCtx;
      if (ctx?.switchTab) ctx.switchTab('diary');
      return { ok: true };
    },

    async searchDiary(o) {
      const ctx = activeCtx;
      if (!ctx?.db) return { ok: false };
      const all = await ctx.db.getAll(ctx.STORES.DIARY_ENTRIES);
      const kw = String(o.keyword || '').toLowerCase();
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
        .map((e) => `• ${e.date || 'Entry'}: ${(e.passage || e.message || e.notes || '').slice(0, 80)}`)
        .join('\n');
      return { ok: true, say: `Found ${hits.length} diary entr${hits.length === 1 ? 'y' : 'ies'}:\n${preview}`, data: hits };
    },

    /* ---------- VERSES, STORIES (WITH SEMANTIC SEARCH!), JOKES & STUDY PEP ---------- */
    async getVerse(o) {
      const ctx = activeCtx;
      if (!ctx?.db) return { ok: false };
      const all = await ctx.db.getAll(ctx.STORES.VERSES);
      if (!all || !all.length) return { ok: false, say: 'No verses found in your database yet.' };
      const lang = getPreferredLang();
      const langPool = all.filter((v) => (v.lang === 'te' ? 'te' : 'en') === lang);
      const pool = langPool.length ? langPool : all;

      let chosen = null;
      // 1) Try semantic search via MiniLM worker when online/cached and query is English
      if (neural && neural.ready && lang === 'en' && (o.topic || o.raw)) {
        const res = await neural.search('verses', o.topic || o.raw, 3);
        if (res && res.length && res[0].score >= 0.32) {
          chosen = pool.find((v) => v.id === res[0].id) || null;
        }
      }
      // 2) Mood tag / topic match
      if (!chosen && (o.mood || o.topic)) {
        const wantedTags = o.mood ? (MOOD_TAG_MAP[o.mood] || [o.mood]) : [o.topic];
        const matched = pool.filter((v) =>
          Array.isArray(v.moodTags) && v.moodTags.some((t) => wantedTags.includes(String(t).toLowerCase()))
        );
        if (matched.length) chosen = pickRandom(matched);
      }
      // 3) Fallback to any verse in preferred language
      if (!chosen) chosen = pickRandom(pool);

      return {
        ok: true,
        data: { ref: chosen.reference || '', text: chosen.text || '' },
      };
    },

    async tellStory(o) {
      const ctx = activeCtx;
      if (!ctx?.db) return { ok: false };
      const all = await ctx.db.getAll(ctx.STORES.STORIES);
      if (!all || !all.length) return { ok: false, say: 'No stories found in your database yet.' };
      const lang = getPreferredLang();
      const langPool = all.filter((s) => (s.lang === 'te' ? 'te' : 'en') === lang);
      const pool = langPool.length ? langPool : all;

      let chosen = null;
      if (neural && neural.ready && lang === 'en' && o.raw) {
        const res = await neural.search('stories', o.raw, 3);
        if (res && res.length && res[0].score >= 0.32) {
          chosen = pool.find((s) => s.id === res[0].id) || null;
        }
      }
      if (!chosen) chosen = pickRandom(pool);
      const body = chosen.takeaway ? `${chosen.text}\n\nTakeaway: ${chosen.takeaway}` : chosen.text;
      return { ok: true, data: { title: chosen.title || '', text: body } };
    },

    async tellJoke() {
      const isTe = getPreferredLang() === 'te';
      const ext = window.JonathanContent?.getJokes?.(isTe ? 'te' : 'en');
      if (ext && ext.length) {
        const j = pickRandom(ext);
        const text = typeof j === 'string' ? j : j.text;
        return { ok: true, say: text };
      }
      return {
        ok: true,
        say: isTe
          ? 'అలారం ఉదయం 5 గంటలకు మోగింది. నేను స్నూజ్ నొక్కాను. మళ్ళీ కళ్లు తెరిచేసరికి 7 అయింది—టైమ్ ట్రావెల్ అంటే ఇదేనేమో! 😄'
          : 'Why did Jonah never trust the ocean? Because something about it seemed a little fishy!',
      };
    },

    async studyPep() {
      const isTe = getPreferredLang() === 'te';
      const name = window.JonathanModules?.voice?.getDisplayName?.() || (isTe ? 'మిత్రమా' : 'friend');
      const ext = window.JonathanContent?.getStudyPep?.(isTe ? 'te' : 'en');
      if (ext && ext.length) {
        const p = pickRandom(ext);
        const raw = typeof p === 'string' ? p : p.text;
        return { ok: true, say: String(raw || '').replace(/\{name\}/g, name) };
      }
      return {
        ok: true,
        say: isTe
          ? `ఈరోజే మొత్తం సిలబస్ పూర్తి చేయాల్సిన అవసరం లేదు ${name}. ముందుగా ఈ 25 నిమిషాలు పూర్తి ఏకాగ్రతతో చదువు!`
          : `You do not need to finish the whole syllabus today, ${name}. Just win the next 25 minutes—consistency beats intensity!`,
      };
    },

    /* ---------- EXERCISE, FOCUS, TIMER, SONGS, BACKUP, SETTINGS ---------- */
    async showExercise() {
      const ctx = activeCtx;
      if (ctx?.switchTab) ctx.switchTab('media');
      return { ok: true };
    },

    async openFocusMode() {
      const ctx = activeCtx;
      const firstSlot = (ctx?.slots || [])[0];
      if (firstSlot && window.JonathanModules?.media?.openFocusMode) {
        window.JonathanModules.media.openFocusMode(firstSlot.id, ctx);
        return { ok: true };
      }
      if (ctx?.switchTab) ctx.switchTab('today');
      return { ok: true, say: 'Open any slot on Today and tap Enter Full-Screen Focus Mode!' };
    },

    async startTimer(o) {
      const ctx = activeCtx;
      const target = (ctx?.slots || []).find((s) =>
        (s.name || '').toLowerCase().includes(String(o.label || 'study').toLowerCase())
      ) || (ctx?.slots || []).find((s) => s.flags?.timer) || (ctx?.slots || [])[0];
      if (target && window.JonathanModules?.timer?.startForSlot) {
        await window.JonathanModules.timer.startForSlot(target, ctx);
        return { ok: true };
      }
      if (ctx?.switchTab) ctx.switchTab('today');
      return { ok: true, say: 'Opened your schedule — tap a slot with a Timer to begin!' };
    },

    async stopTimer() {
      const ctx = activeCtx;
      if (window.JonathanModules?.timer?.stopActive) {
        const res = await window.JonathanModules.timer.stopActive(ctx);
        return { ok: true, data: res || {} };
      }
      return { ok: true, say: 'Timer stopped. Great work!' };
    },

    async studyHistory() {
      const ctx = activeCtx;
      if (ctx?.openTimerHistory) ctx.openTimerHistory();
      return { ok: true };
    },

    async playSong(o) {
      const ctx = activeCtx;
      if (ctx?.switchTab) ctx.switchTab('media');
      if (window.JonathanAudio?.playByQuery) {
        await window.JonathanAudio.playByQuery(o.query || '', ctx);
      }
      return { ok: true };
    },

    async stopSong() {
      if (window.JonathanAudio?.stopAndHide) window.JonathanAudio.stopAndHide();
      return { ok: true };
    },

    async exportBackup() {
      const ctx = activeCtx;
      if (ctx?.openSystemSettings) ctx.openSystemSettings();
      return { ok: true, say: 'Opened System & Backup — tap Export Backup (.json) to download your full backup.' };
    },

    async importBackup() {
      const ctx = activeCtx;
      if (ctx?.openSystemSettings) ctx.openSystemSettings();
      return { ok: true, say: 'Opened System & Backup — tap Import Backup to pick your .json file.' };
    },

    async setVoice(o) {
      try { localStorage.setItem(VOICE_PREF_KEY, o.on ? '1' : '0'); } catch (_) {}
      if (!o.on && window.JonathanModules?.voice?.stopSpeaking) {
        window.JonathanModules.voice.stopSpeaking();
      }
      return { ok: true };
    },

    async setName(o) {
      try {
        const raw = localStorage.getItem('jonathan_profile_v1');
        const prof = raw ? JSON.parse(raw) : {};
        prof.name = o.name;
        localStorage.setItem('jonathan_profile_v1', JSON.stringify(prof));
        if (activeCtx?.rerender) activeCtx.rerender();
      } catch (_) {}
      return { ok: true };
    },
  };
}

function ensureBrain(ctx) {
  if (ctx) activeCtx = ctx;
  if (!brain) {
    neural = new NeuralClient({
      workerUrl: new URL('./ai-worker.js?v=3.0', import.meta.url),
      onStatus: notifyStatus,
    });
    const userName = window.JonathanModules?.voice?.getDisplayName?.() || null;
    brain = createJonathan({
      actions: buildActions(),
      neural,
      userName: userName && userName !== 'friend' ? userName : null,
    });
  } else if (window.JonathanModules?.voice?.getDisplayName) {
    const nm = window.JonathanModules.voice.getDisplayName();
    if (nm && nm !== 'friend') brain.setName(nm);
  }
  return brain;
}

window.JonathanBrainBridge = {
  init(ctx) {
    ensureBrain(ctx);
  },
  startNeural(ctx) {
    ensureBrain(ctx);
    if (neural) neural.start();
  },
  clearNeural() {
    if (neural) neural.clear();
  },
  getNeuralStatus() {
    return { ...neuralStatus, ready: Boolean(neural && neural.ready) };
  },
  onNeuralStatus(fn) {
    statusListeners.add(fn);
    return () => statusListeners.delete(fn);
  },
  refreshSemanticIndex(ctx) {
    if (ctx) activeCtx = ctx;
    indexLibraryForSemanticSearch(activeCtx);
  },
  async say(text, ctx) {
    const b = ensureBrain(ctx);
    return await b.say(text);
  },
  reset() {
    if (brain) brain.reset();
  },
  async debug(text, ctx) {
    const b = ensureBrain(ctx);
    return await b.debug(text);
  },
};
