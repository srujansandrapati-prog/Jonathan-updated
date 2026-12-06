/* ============================================================
   JONATHAN — PHASE 2 FINALE (v2.1):
   1) INTERACTIVE ALARM CHALLENGE PREVIEW (Math, Bible Verse, Shake)
   2) SINGLE-FILE BACKUP EXPORT & IMPORT (ALL 7 LOCAL TABLES)
   ============================================================ */
(function () {
  window.JonathanModules = window.JonathanModules || {};

  const TOOLS_STYLES = `
    /* Alarm Challenge Full-Screen Overlay */
    .alarm-overlay {
      position: fixed;
      inset: 0;
      z-index: 1500;
      background: linear-gradient(160deg, #172554 0%, #1e3a8a 52%, #0f172a 100%);
      color: #ffffff;
      display: none;
      flex-direction: column;
      overflow-y: auto;
      padding: calc(18px + env(safe-area-inset-top)) 16px calc(24px + env(safe-area-inset-bottom));
    }

    .alarm-overlay.open {
      display: flex;
    }

    .alarm-inner {
      width: 100%;
      max-width: 460px;
      margin: auto;
      display: flex;
      flex-direction: column;
      gap: 14px;
    }

    .alarm-top-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }

    .alarm-badge {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-size: 0.78rem;
      font-weight: 700;
      padding: 5px 11px;
      border-radius: 999px;
      background: rgba(239, 68, 68, 0.25);
      border: 1px solid rgba(248, 113, 113, 0.55);
      color: #fecaca;
    }

    .alarm-badge.solved {
      background: rgba(34, 197, 94, 0.22);
      border-color: rgba(74, 222, 128, 0.55);
      color: #bbf7d0;
    }

    .alarm-ghost-btn {
      padding: 6px 11px;
      border-radius: 9px;
      background: rgba(255, 255, 255, 0.14);
      color: #ffffff;
      font-size: 0.8rem;
      font-weight: 600;
    }

    .alarm-clock-box {
      text-align: center;
      padding: 8px 0;
    }

    .alarm-big-time {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 2.8rem;
      font-weight: 700;
      letter-spacing: 0.03em;
      line-height: 1.1;
    }

    .alarm-slot-label {
      font-size: 1rem;
      font-weight: 600;
      color: #bfdbfe;
      margin-top: 4px;
    }

    .alarm-card {
      background: rgba(255, 255, 255, 0.08);
      border: 1px solid rgba(255, 255, 255, 0.16);
      border-radius: 16px;
      padding: 18px;
      display: flex;
      flex-direction: column;
      gap: 12px;
    }

    .alarm-card.shake-wrong {
      animation: alarmWrongShake 0.32s ease;
      border-color: #f87171;
    }

    @keyframes alarmWrongShake {
      0%, 100% { transform: translateX(0); }
      25% { transform: translateX(-8px); }
      75% { transform: translateX(8px); }
    }

    .alarm-step-pill {
      font-size: 0.76rem;
      font-weight: 700;
      color: #fde68a;
      text-transform: uppercase;
      letter-spacing: 0.05em;
    }

    .alarm-question {
      font-size: 1.85rem;
      font-weight: 700;
      text-align: center;
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      padding: 10px 0;
    }

    .alarm-input {
      width: 100%;
      padding: 12px 14px;
      border-radius: 12px;
      border: 1.5px solid rgba(255, 255, 255, 0.28);
      background: rgba(15, 23, 42, 0.72);
      color: #ffffff;
      font-size: 1.05rem;
    }

    .alarm-input:focus {
      outline: none;
      border-color: #60a5fa;
      box-shadow: 0 0 0 3px rgba(96, 165, 250, 0.25);
    }

    .alarm-verse-target {
      font-family: Georgia, "Times New Roman", serif;
      font-size: 1.02rem;
      line-height: 1.55;
      background: rgba(15, 23, 42, 0.55);
      border-left: 3px solid #facc15;
      padding: 12px;
      border-radius: 0 10px 10px 0;
      color: #fef9c3;
      user-select: none;
      -webkit-user-select: none;
    }

    .alarm-progress-track {
      width: 100%;
      height: 12px;
      background: rgba(255, 255, 255, 0.14);
      border-radius: 999px;
      overflow: hidden;
    }

    .alarm-progress-fill {
      height: 100%;
      background: linear-gradient(90deg, #38bdf8, #4ade80);
      border-radius: 999px;
      transition: width 0.16s ease;
    }

    .alarm-shake-counter {
      font-size: 2.4rem;
      font-weight: 700;
      text-align: center;
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      color: #4ade80;
    }

    .alarm-primary-btn {
      width: 100%;
      padding: 12px 16px;
      border-radius: 12px;
      background: #facc15;
      color: #172554;
      font-size: 0.95rem;
      font-weight: 700;
      text-align: center;
    }

    .alarm-error-msg {
      font-size: 0.82rem;
      color: #fca5a5;
      text-align: center;
      min-height: 18px;
    }

    /* Backup & Import UI */
    .backup-check-row {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 10px 12px;
      border-radius: 10px;
      background: var(--surface-soft);
      border: 1px solid var(--border);
      margin-top: 10px;
      font-size: 0.85rem;
    }

    .backup-check-row input[type="checkbox"] {
      width: 18px;
      height: 18px;
      accent-color: var(--accent);
      flex-shrink: 0;
    }

    .backup-preview-box {
      margin-top: 12px;
      padding: 12px;
      border-radius: 10px;
      border: 1px dashed var(--accent);
      background: var(--accent-soft);
      font-size: 0.84rem;
    }

    .backup-file-label {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      padding: 10px 14px;
      border-radius: 10px;
      background: var(--surface-soft);
      color: var(--text);
      font-size: 0.88rem;
      font-weight: 600;
      cursor: pointer;
    }

    .backup-file-hidden {
      position: absolute;
      width: 1px;
      height: 1px;
      opacity: 0;
      pointer-events: none;
    }
  `;

  function injectStyles() {
    if (document.getElementById('jonathan-tools-styles')) return;
    const style = document.createElement('style');
    style.id = 'jonathan-tools-styles';
    style.textContent = TOOLS_STYLES;
    document.head.appendChild(style);
  }

  /* ============================================================
     1. INTERACTIVE ALARM CHALLENGE ENGINE (MATH / VERSE / SHAKE)
     ============================================================ */
  const FALLBACK_VERSES = [
    { reference: 'Psalm 118:24', text: 'This is the day which the LORD hath made; we will rejoice and be glad in it.' },
    { reference: 'Psalm 56:3', text: 'What time I am afraid, I will trust in thee.' },
    { reference: 'Philippians 4:13', text: 'I can do all things through Christ which strengtheneth me.' },
    { reference: 'Psalm 119:105', text: 'Thy word is a lamp unto my feet, and a light unto my path.' },
    { reference: 'Joshua 1:9', text: 'Be strong and of a good courage; be not afraid, for the LORD thy God is with thee.' }
  ];

  const DEFAULT_RINGTONE_KEY = 'jonathan_alarm_ringtone_v1';

  function getDefaultRingtoneId() {
    try { return localStorage.getItem(DEFAULT_RINGTONE_KEY) || ''; } catch (_) { return ''; }
  }

  function setDefaultRingtoneId(mediaId) {
    try {
      if (!mediaId) localStorage.removeItem(DEFAULT_RINGTONE_KEY);
      else localStorage.setItem(DEFAULT_RINGTONE_KEY, String(mediaId));
    } catch (_) {}
  }

  const alarmState = {
    isOpen: false,
    overlayEl: null,
    ctx: null,
    slotName: 'Morning Wake Up',
    challenge: 'math',
    difficulty: 'medium',
    ringtoneMediaId: '',
    ringtoneTitle: '',
    muted: false,
    solved: false,
    // Audio & vibration handles
    audioCtx: null,
    ringtoneAudio: null,
    ringtoneUrl: null,
    sirenTimer: null,
    vibTimer: null,
    songsCache: [],
    // Challenge data
    mathProblems: [],
    mathIndex: 0,
    mathError: '',
    verseTarget: null,
    verseInput: '',
    verseError: '',
    shakeTarget: 20,
    shakeCount: 0,
    lastShakeAt: 0,
    motionBound: false,
    motionHandler: null,
    morningVerse: null
  };

  function ensureAlarmOverlay() {
    injectStyles();
    if (alarmState.overlayEl && document.body.contains(alarmState.overlayEl)) {
      return alarmState.overlayEl;
    }
    const el = document.createElement('div');
    el.id = 'jonathan-alarm-overlay';
    el.className = 'alarm-overlay';
    document.body.appendChild(el);
    alarmState.overlayEl = el;
    return el;
  }

  function playWarmChime() {
    if (alarmState.muted || alarmState.solved || !alarmState.isOpen) return;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      if (!alarmState.audioCtx) alarmState.audioCtx = new AudioCtx();
      if (alarmState.audioCtx.state === 'suspended') {
        alarmState.audioCtx.resume().catch(() => {});
      }
      const ctxA = alarmState.audioCtx;
      const now = ctxA.currentTime;
      // Warm ascending major chord chime (C5 -> E5 -> G5)
      [523.25, 659.25, 783.99].forEach((freq, idx) => {
        const startAt = now + idx * 0.18;
        const osc = ctxA.createOscillator();
        const gain = ctxA.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, startAt);
        gain.gain.setValueAtTime(0.001, startAt);
        gain.gain.exponentialRampToValueAtTime(0.18, startAt + 0.04);
        gain.gain.exponentialRampToValueAtTime(0.001, startAt + 0.55);
        osc.connect(gain);
        gain.connect(ctxA.destination);
        osc.start(startAt);
        osc.stop(startAt + 0.6);
      });
    } catch (_) {}
  }

  async function startCustomRingtoneIfSet() {
    const targetId = alarmState.ringtoneMediaId || getDefaultRingtoneId();
    if (!targetId || !alarmState.ctx) return false;
    try {
      const item = await alarmState.ctx.db.getById(alarmState.ctx.STORES.MEDIA_LIBRARY, targetId);
      if (!item || !item.blob) return false;
      alarmState.ringtoneTitle = item.title || 'Custom Ringtone';
      const url = URL.createObjectURL(item.blob);
      const audio = new Audio(url);
      audio.loop = true;
      audio.volume = 0.85;
      alarmState.ringtoneUrl = url;
      alarmState.ringtoneAudio = audio;
      await audio.play();
      return true;
    } catch (_) {
      return false;
    }
  }

  function setRingtoneVolume(vol) {
    if (alarmState.ringtoneAudio) {
      try { alarmState.ringtoneAudio.volume = Math.max(0, Math.min(1, vol)); } catch (_) {}
    }
  }

  async function startAlarmSound() {
    stopAlarmSound();
    if (alarmState.muted || alarmState.solved || !alarmState.isOpen) return;

    // Pause background music player if currently playing so alarm audio is clear
    try {
      if (window.JonathanAudio?.getCurrentItem && window.JonathanAudio.getCurrentItem()) {
        window.JonathanAudio.stopAndHide();
      }
    } catch (_) {}

    const hasRingtone = await startCustomRingtoneIfSet();
    if (alarmState.muted || alarmState.solved || !alarmState.isOpen) {
      stopAlarmSound();
      return;
    }

    if (hasRingtone) {
      setRingtoneVolume(0.92);
      const subEl = alarmState.overlayEl?.querySelector('#alarm-ringing-sub');
      if (subEl && alarmState.ringtoneTitle) {
        subEl.textContent = `🎵 Playing: ${alarmState.ringtoneTitle}`;
      }
    } else {
      // No custom ringtone chosen -> loop built-in warm chime cleanly (greeting speaks after challenge is solved!)
      function runChimeCycle() {
        if (alarmState.muted || alarmState.solved || !alarmState.isOpen) return;
        playWarmChime();
        alarmState.sirenTimer = setTimeout(runChimeCycle, 2200);
      }
      runChimeCycle();
    }

    try {
      if (navigator.vibrate) {
        navigator.vibrate([260, 180, 260]);
        alarmState.vibTimer = setInterval(() => {
          if (!alarmState.muted && !alarmState.solved && alarmState.isOpen) {
            navigator.vibrate([220, 160, 220]);
          }
        }, 3200);
      }
    } catch (_) {}
  }

  function stopAlarmSound() {
    if (alarmState.sirenTimer) {
      clearTimeout(alarmState.sirenTimer);
      clearInterval(alarmState.sirenTimer);
      alarmState.sirenTimer = null;
    }
    if (alarmState.vibTimer) {
      clearInterval(alarmState.vibTimer);
      alarmState.vibTimer = null;
    }
    if (alarmState.ringtoneAudio) {
      try {
        alarmState.ringtoneAudio.pause();
        alarmState.ringtoneAudio.removeAttribute('src');
        alarmState.ringtoneAudio.load();
      } catch (_) {}
      alarmState.ringtoneAudio = null;
    }
    if (alarmState.ringtoneUrl) {
      try { URL.revokeObjectURL(alarmState.ringtoneUrl); } catch (_) {}
      alarmState.ringtoneUrl = null;
    }
    if (window.JonathanModules?.voice?.stopSpeaking) {
      window.JonathanModules.voice.stopSpeaking();
    }
    try {
      if (navigator.vibrate) navigator.vibrate(0);
    } catch (_) {}
  }

  function unbindShakeMotion() {
    if (alarmState.motionBound && alarmState.motionHandler) {
      window.removeEventListener('devicemotion', alarmState.motionHandler);
      alarmState.motionBound = false;
      alarmState.motionHandler = null;
    }
  }

  function randInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  function buildMathProblems(difficulty) {
    const count = difficulty === 'easy' ? 2 : difficulty === 'hard' ? 4 : 3;
    const list = [];
    for (let i = 0; i < count; i++) {
      if (difficulty === 'easy') {
        const a = randInt(4, 19);
        const b = randInt(3, 15);
        list.push({ prompt: `${a} + ${b} = ?`, answer: a + b });
      } else if (difficulty === 'medium') {
        const mode = i % 3;
        if (mode === 0) {
          const a = randInt(16, 48);
          const b = randInt(12, 39);
          list.push({ prompt: `${a} + ${b} = ?`, answer: a + b });
        } else if (mode === 1) {
          const a = randInt(35, 89);
          const b = randInt(11, a - 5);
          list.push({ prompt: `${a} − ${b} = ?`, answer: a - b });
        } else {
          const a = randInt(4, 12);
          const b = randInt(3, 9);
          list.push({ prompt: `${a} × ${b} = ?`, answer: a * b });
        }
      } else {
        const a = randInt(6, 14);
        const b = randInt(4, 12);
        const c = randInt(7, 29);
        if (i % 2 === 0) {
          list.push({ prompt: `(${a} × ${b}) + ${c} = ?`, answer: a * b + c });
        } else {
          const base = a * b + c;
          list.push({ prompt: `${base} − ${c} + ${randInt(3, 9)}` });
          const d = randInt(3, 9);
          list[list.length - 1] = { prompt: `(${a} × ${b}) − ${d} = ?`, answer: a * b - d };
        }
      }
    }
    return list;
  }

  function normalizeTextForCompare(str) {
    return String(str || '')
      .toLowerCase()
      .replace(/[^a-z0-9\u0C00-\u0C7F\s]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  async function pickVerseForAlarm(difficulty, ctx) {
    const cLang = window.JonathanLang?.getContentLang ? window.JonathanLang.getContentLang() : 'en';
    let pool = [];
    try {
      const all = await ctx.db.getAll(ctx.STORES.VERSES);
      const filtered = (all || []).filter((v) => (v.lang === 'te' ? 'te' : 'en') === cLang);
      pool = filtered.length ? filtered : all;
    } catch (_) {}
    if (!pool || !pool.length) pool = FALLBACK_VERSES;

    const sortedByLen = [...pool].sort((a, b) => (a.text || '').length - (b.text || '').length);
    let slice = sortedByLen;
    if (difficulty === 'easy') {
      slice = sortedByLen.slice(0, Math.max(1, Math.ceil(sortedByLen.length * 0.4)));
    } else if (difficulty === 'hard') {
      slice = sortedByLen.slice(Math.floor(sortedByLen.length * 0.5));
    }
    return slice[Math.floor(Math.random() * slice.length)] || FALLBACK_VERSES[0];
  }

  function formatCurrentClock() {
    return new Date().toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  }

  function speakSolvedMorningMessage() {
    if (!window.JonathanModules?.voice?.speakWarm) return;
    const voiceMod = window.JonathanModules.voice;
    const isTe = window.JonathanLang?.isTeluguContent ? window.JonathanLang.isTeluguContent() : false;
    const userName = voiceMod.getDisplayName ? voiceMod.getDisplayName() : (isTe ? 'మిత్రమా' : 'friend');
    const rawGreeting = voiceMod.getMorningGreetingText
      ? voiceMod.getMorningGreetingText().trim()
      : (isTe
          ? `శుభోదయం ${userName}. దేవుడు నిన్ను ఎంతో ప్రేమిస్తున్నాడు. లేచి మరో కొత్త రోజు కోసం ఆయనను స్తుతించు.`
          : `Good morning ${userName}. God loves you so much. Get up and praise Him for another day.`);
    const greetingSentence = /[.!?।]$/.test(rawGreeting) ? rawGreeting : `${rawGreeting}.`;
    const mv = alarmState.morningVerse || FALLBACK_VERSES[0];
    const cleanRef = (mv.reference || '').replace(/\s*\(KJV\)/i, '');
    const fullLine = isTe
      ? `${greetingSentence} నేటి వాక్యం, ${cleanRef}. ${mv.text}`
      : `${greetingSentence} Here is your verse for today from ${cleanRef}. ${mv.text}`;
    voiceMod.speakWarm(fullLine, { lang: isTe ? 'te-IN' : 'en-IN' });
  }

  function markAlarmSolved() {
    alarmState.solved = true;
    stopAlarmSound();
    unbindShakeMotion();
    renderAlarmOverlay();

    if (!alarmState.muted) {
      // Brief pause after stopping the ringtone so the spoken morning greeting + verse plays cleanly
      setTimeout(() => {
        if (alarmState.isOpen && alarmState.solved && !alarmState.muted) {
          speakSolvedMorningMessage();
        }
      }, 220);
    }
  }

  function registerShakeHit() {
    if (!alarmState.isOpen || alarmState.solved || alarmState.challenge !== 'shake') return;
    alarmState.shakeCount += 1;
    if (alarmState.shakeCount >= alarmState.shakeTarget) {
      markAlarmSolved();
      return;
    }
    const countEl = alarmState.overlayEl?.querySelector('#alarm-shake-num');
    const fillEl = alarmState.overlayEl?.querySelector('#alarm-shake-fill');
    if (countEl) countEl.textContent = `${alarmState.shakeCount} / ${alarmState.shakeTarget}`;
    if (fillEl) fillEl.style.width = `${Math.min(100, Math.round((alarmState.shakeCount / alarmState.shakeTarget) * 100))}%`;
  }

  function bindShakeMotion() {
    unbindShakeMotion();
    if (typeof window === 'undefined' || !('DeviceMotionEvent' in window)) return;
    alarmState.motionHandler = (e) => {
      const acc = e.accelerationIncludingGravity || e.acceleration;
      if (!acc) return;
      const mag = Math.sqrt((acc.x || 0) ** 2 + (acc.y || 0) ** 2 + (acc.z || 0) ** 2);
      const now = Date.now();
      if (mag > 19 && now - alarmState.lastShakeAt > 220) {
        alarmState.lastShakeAt = now;
        registerShakeHit();
      }
    };
    window.addEventListener('devicemotion', alarmState.motionHandler);
    alarmState.motionBound = true;
  }

  function renderAlarmOverlay() {
    const overlay = ensureAlarmOverlay();
    const ctx = alarmState.ctx;
    if (!ctx || !alarmState.isOpen) return;

    let bodyHtml = '';

    const userName = window.JonathanModules?.voice?.getDisplayName
      ? window.JonathanModules.voice.getDisplayName()
      : 'friend';
    const spokenLine = window.JonathanModules?.voice?.getMorningGreetingText
      ? window.JonathanModules.voice.getMorningGreetingText()
      : `Good morning ${userName}. God loves you so much. Get up and praise Him for another day.`;

    if (alarmState.solved) {
      const mv = alarmState.morningVerse || FALLBACK_VERSES[0];
      const isTe = window.JonathanLang?.isTeluguContent ? window.JonathanLang.isTeluguContent() : false;
      bodyHtml = `
        <section class="alarm-card" style="text-align:center;">
          <div style="font-size:2.4rem;">🌅</div>
          <div style="font-size:1.2rem;font-weight:700;">${isTe ? `శుభోదయం, ${ctx.escapeHtml(userName)}!` : `Good morning, ${ctx.escapeHtml(userName)}!`}</div>
          <p style="font-size:0.9rem;color:#fef08a;font-style:italic;line-height:1.5;">“${ctx.escapeHtml(spokenLine)}”</p>
          <div style="font-size:0.78rem;color:#cbd5e1;margin-top:2px;">${isTe ? 'నేటి బైబిల్ వాక్యం:' : 'Verse of the Day:'}</div>
          <div class="alarm-verse-target" style="text-align:left;">
            “${ctx.escapeHtml(mv.text)}”
            <div style="margin-top:6px;font-family:system-ui,sans-serif;font-size:0.8rem;font-weight:700;color:#fde68a;">
              — ${ctx.escapeHtml(mv.reference)}
            </div>
          </div>
          <div style="display:flex;gap:8px;">
            <button type="button" class="alarm-ghost-btn" id="alarm-replay-verse" style="flex:1;padding:10px;">🔊 ${isTe ? 'మళ్ళీ విను' : 'Replay Greeting & Verse'}</button>
            <button type="button" class="alarm-primary-btn" id="alarm-done-btn" style="flex:1;">${isTe ? 'రోజు మొదలుపెట్టు →' : 'Start My Day →'}</button>
          </div>
        </section>
      `;
    } else if (alarmState.challenge === 'math') {
      const prob = alarmState.mathProblems[alarmState.mathIndex] || { prompt: '7 + 5 = ?', answer: 12 };
      bodyHtml = `
        <form id="alarm-math-form" class="alarm-card" autocomplete="off">
          <div class="alarm-step-pill">
            Math Challenge (${ctx.escapeHtml(alarmState.difficulty)}) • Problem ${alarmState.mathIndex + 1} of ${alarmState.mathProblems.length}
          </div>
          <div class="alarm-question">${ctx.escapeHtml(prob.prompt)}</div>
          <input
            id="alarm-math-input"
            class="alarm-input"
            type="number"
            inputmode="numeric"
            required
            placeholder="Type your answer..."
            autofocus
          />
          <div class="alarm-error-msg" id="alarm-err-box">${ctx.escapeHtml(alarmState.mathError)}</div>
          <button type="submit" class="alarm-primary-btn">Check Answer</button>
        </form>
      `;
    } else if (alarmState.challenge === 'verse') {
      const vt = alarmState.verseTarget || FALLBACK_VERSES[0];
      const targetNorm = normalizeTextForCompare(vt.text);
      const inputNorm = normalizeTextForCompare(alarmState.verseInput);
      const pct = targetNorm.length
        ? Math.min(100, Math.round((inputNorm.length / targetNorm.length) * 100))
        : 0;

      bodyHtml = `
        <form id="alarm-verse-form" class="alarm-card" autocomplete="off">
          <div class="alarm-step-pill">Type the Bible Verse (${ctx.escapeHtml(alarmState.difficulty)})</div>
          <div class="alarm-verse-target">
            ${ctx.escapeHtml(vt.text)}
            <div style="margin-top:6px;font-family:system-ui,sans-serif;font-size:0.78rem;color:#93c5fd;">
              — ${ctx.escapeHtml(vt.reference)}
            </div>
          </div>
          <div class="alarm-progress-track">
            <div class="alarm-progress-fill" id="alarm-verse-fill" style="width:${pct}%;"></div>
          </div>
          <textarea
            id="alarm-verse-input"
            class="alarm-input"
            style="min-height:92px;resize:none;"
            placeholder="Type the verse above (paste is disabled)..."
          >${ctx.escapeHtml(alarmState.verseInput)}</textarea>
          <div class="alarm-error-msg" id="alarm-err-box">${ctx.escapeHtml(alarmState.verseError)}</div>
          <button type="submit" class="alarm-primary-btn">Verify &amp; Stop Alarm</button>
        </form>
      `;
    } else {
      const pct = Math.min(100, Math.round((alarmState.shakeCount / alarmState.shakeTarget) * 100));
      bodyHtml = `
        <section class="alarm-card">
          <div class="alarm-step-pill">Shake Challenge (${ctx.escapeHtml(alarmState.difficulty)})</div>
          <p style="font-size:0.88rem;color:#cbd5e1;text-align:center;">
            Shake your phone vigorously until the bar fills—or tap the button below rapidly if testing on desktop.
          </p>
          <div class="alarm-shake-counter" id="alarm-shake-num">${alarmState.shakeCount} / ${alarmState.shakeTarget}</div>
          <div class="alarm-progress-track">
            <div class="alarm-progress-fill" id="alarm-shake-fill" style="width:${pct}%;"></div>
          </div>
          <button type="button" class="alarm-primary-btn" id="alarm-manual-shake-btn">📳 Shake / Tap Rapidly!</button>
        </section>
      `;
    }

    overlay.innerHTML = `
      <div class="alarm-inner">
        <div class="alarm-top-row">
          <span class="alarm-badge ${alarmState.solved ? 'solved' : ''}">
            ${alarmState.solved ? '✅ Alarm Off' : '⏰ Alarm Preview Ringing'}
          </span>
          <div style="display:flex;gap:6px;">
            ${
              !alarmState.solved
                ? `<button type="button" class="alarm-ghost-btn" id="alarm-mute-btn">
                     ${alarmState.muted ? '🔇 Muted' : '🔊 Sound On'}
                   </button>`
                : ''
            }
            <button type="button" class="alarm-ghost-btn" id="alarm-exit-preview">✕ Close</button>
          </div>
        </div>

        <div class="alarm-clock-box">
          <div class="alarm-big-time">${formatCurrentClock()}</div>
          <div class="alarm-slot-label">${ctx.escapeHtml(alarmState.slotName)}</div>
          ${
            !alarmState.solved
              ? `<p id="alarm-ringing-sub" style="font-size:0.82rem;color:#cbd5e1;margin-top:6px;">${
                  alarmState.ringtoneTitle
                    ? `🎵 Playing: ${ctx.escapeHtml(alarmState.ringtoneTitle)}`
                    : '🔔 Solve the challenge to hear your morning greeting &amp; verse'
                }</p>`
              : ''
          }
        </div>

        ${bodyHtml}
      </div>
    `;

    // Bind Overlay Events
    const closeBtn = overlay.querySelector('#alarm-exit-preview');
    if (closeBtn) closeBtn.addEventListener('click', closeAlarmChallenge);

    const doneBtn = overlay.querySelector('#alarm-done-btn');
    if (doneBtn) doneBtn.addEventListener('click', closeAlarmChallenge);

    const replayBtn = overlay.querySelector('#alarm-replay-verse');
    if (replayBtn) {
      replayBtn.addEventListener('click', () => {
        speakSolvedMorningMessage();
      });
    }

    const muteBtn = overlay.querySelector('#alarm-mute-btn');
    if (muteBtn) {
      muteBtn.addEventListener('click', () => {
        alarmState.muted = !alarmState.muted;
        if (alarmState.muted) stopAlarmSound();
        else startAlarmSound();
        renderAlarmOverlay();
      });
    }

    const mathForm = overlay.querySelector('#alarm-math-form');
    if (mathForm) {
      const inp = overlay.querySelector('#alarm-math-input');
      if (inp) setTimeout(() => inp.focus(), 50);
      mathForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const prob = alarmState.mathProblems[alarmState.mathIndex];
        const val = Number((inp?.value || '').trim());
        if (val === prob.answer) {
          alarmState.mathError = '';
          alarmState.mathIndex += 1;
          if (alarmState.mathIndex >= alarmState.mathProblems.length) {
            markAlarmSolved();
          } else {
            renderAlarmOverlay();
          }
        } else {
          alarmState.mathError = 'Not quite — try again!';
          const errEl = overlay.querySelector('#alarm-err-box');
          if (errEl) errEl.textContent = alarmState.mathError;
          mathForm.classList.remove('shake-wrong');
          void mathForm.offsetWidth;
          mathForm.classList.add('shake-wrong');
          if (inp) { inp.value = ''; inp.focus(); }
        }
      });
    }

    const verseForm = overlay.querySelector('#alarm-verse-form');
    if (verseForm) {
      const inp = overlay.querySelector('#alarm-verse-input');
      const vt = alarmState.verseTarget || FALLBACK_VERSES[0];
      const targetNorm = normalizeTextForCompare(vt.text);

      if (inp) {
        inp.addEventListener('paste', (e) => {
          e.preventDefault();
          alarmState.verseError = 'Typing wakes up your brain — paste is disabled!';
          const errEl = overlay.querySelector('#alarm-err-box');
          if (errEl) errEl.textContent = alarmState.verseError;
        });
        inp.addEventListener('input', () => {
          alarmState.verseInput = inp.value;
          const pct = targetNorm.length
            ? Math.min(100, Math.round((normalizeTextForCompare(inp.value).length / targetNorm.length) * 100))
            : 0;
          const fill = overlay.querySelector('#alarm-verse-fill');
          if (fill) fill.style.width = `${pct}%`;
        });
      }

      verseForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const typedNorm = normalizeTextForCompare(inp?.value || '');
        if (typedNorm === targetNorm) {
          markAlarmSolved();
        } else {
          alarmState.verseError = 'Check your spelling — punctuation & capitalization do not matter.';
          const errEl = overlay.querySelector('#alarm-err-box');
          if (errEl) errEl.textContent = alarmState.verseError;
          verseForm.classList.remove('shake-wrong');
          void verseForm.offsetWidth;
          verseForm.classList.add('shake-wrong');
        }
      });
    }

    const manualShakeBtn = overlay.querySelector('#alarm-manual-shake-btn');
    if (manualShakeBtn) {
      manualShakeBtn.addEventListener('click', registerShakeHit);
    }
  }

  async function launchAlarmChallenge(options, ctx) {
    alarmState.ctx = ctx;
    alarmState.slotName = options?.slotName || 'Morning Wake Up';
    alarmState.challenge = options?.challenge || 'math';
    alarmState.difficulty = options?.difficulty || 'medium';
    alarmState.ringtoneMediaId = options?.ringtoneMediaId || '';
    alarmState.ringtoneTitle = '';
    alarmState.muted = false;
    alarmState.solved = false;
    alarmState.mathIndex = 0;
    alarmState.mathError = '';
    alarmState.verseInput = '';
    alarmState.verseError = '';
    alarmState.shakeCount = 0;
    alarmState.lastShakeAt = 0;

    alarmState.morningVerse = await pickVerseForAlarm('easy', ctx);

    if (alarmState.challenge === 'math') {
      alarmState.mathProblems = buildMathProblems(alarmState.difficulty);
    } else if (alarmState.challenge === 'verse') {
      alarmState.verseTarget = await pickVerseForAlarm(alarmState.difficulty, ctx);
    } else {
      alarmState.shakeTarget =
        alarmState.difficulty === 'easy' ? 12 : alarmState.difficulty === 'hard' ? 35 : 22;
      bindShakeMotion();
    }

    const overlay = ensureAlarmOverlay();
    alarmState.isOpen = true;
    overlay.classList.add('open');
    document.body.style.overflow = 'hidden';
    renderAlarmOverlay();
    startAlarmSound();
  }

  function closeAlarmChallenge() {
    stopAlarmSound();
    unbindShakeMotion();
    alarmState.isOpen = false;
    if (alarmState.overlayEl) {
      alarmState.overlayEl.classList.remove('open');
      alarmState.overlayEl.innerHTML = '';
    }
    document.body.style.overflow = '';
  }

  /* ============================================================
     2. SINGLE-FILE BACKUP EXPORT & IMPORT (ALL 7 LOCAL TABLES)
     ============================================================ */
  const backupState = {
    includeMediaBlobs: true,
    busy: false,
    pendingImport: null, // { fileName, data, summary }
    previewChallenge: 'math',
    previewDifficulty: 'medium'
  };

  function blobToDataUrl(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(blob);
    });
  }

  function dataUrlToBlob(dataUrl, fallbackMime = 'application/octet-stream') {
    const parts = String(dataUrl || '').split(',');
    if (parts.length < 2) return null;
    const mimeMatch = parts[0].match(/:(.*?);/);
    const mime = (mimeMatch && mimeMatch[1]) || fallbackMime;
    const binary = atob(parts[1]);
    const len = binary.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) bytes[i] = binary.charCodeAt(i);
    return new Blob([bytes], { type: mime });
  }

  async function exportAllData(ctx) {
    backupState.busy = true;
    ctx.rerender();

    try {
      const payload = {
        app: 'Jonathan Daily Companion',
        formatVersion: 1,
        exportedAt: new Date().toISOString(),
        includesMediaBlobs: backupState.includeMediaBlobs,
        tables: {},
        preferences: {}
      };

      for (const storeName of Object.values(ctx.STORES)) {
        const rows = await ctx.db.getAll(storeName);
        if (storeName === ctx.STORES.MEDIA_LIBRARY) {
          const serialized = [];
          for (const item of rows) {
            const copy = { ...item };
            if (backupState.includeMediaBlobs && item.blob) {
              try {
                copy.blobDataUrl = await blobToDataUrl(item.blob);
              } catch (_) {
                copy.blobDataUrl = null;
              }
            }
            delete copy.blob;
            serialized.push(copy);
          }
          payload.tables[storeName] = serialized;
        } else {
          payload.tables[storeName] = rows;
        }
      }

      ['jonathan_lang_v1', 'jonathan_alarms_v1', 'jonathan_notif_prefs_v1', 'jonathan_alarm_ringtone_v1', 'jonathan_profile_v1', 'jonathan_nav_state_v1', 'jonathan_word_ui_v1', 'jonathan_word_subtab_v1', 'jonathan_slot_checks_v1', 'jonathan_prayers_v1', 'jonathan_daily_checkin_v1'].forEach((k) => {
        try {
          const v = localStorage.getItem(k);
          if (v !== null) payload.preferences[k] = v;
        } catch (_) {}
      });

      const jsonStr = JSON.stringify(payload, null, 2);
      const blob = new Blob([jsonStr], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const today = new Date().toISOString().slice(0, 10);
      const a = document.createElement('a');
      a.href = url;
      a.download = `jonathan-backup-${today}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 4000);

      ctx.showToast('Backup file downloaded!');
    } catch (_) {
      ctx.showToast('Backup failed — try unchecking large media files.');
    } finally {
      backupState.busy = false;
      ctx.rerender();
    }
  }

  async function restoreBackupData(mode, ctx) {
    if (!backupState.pendingImport || !backupState.pendingImport.data) return;
    backupState.busy = true;
    ctx.rerender();

    try {
      const data = backupState.pendingImport.data;
      const tables = data.tables || {};

      for (const storeName of Object.values(ctx.STORES)) {
        const incoming = Array.isArray(tables[storeName]) ? tables[storeName] : [];
        if (mode === 'replace') {
          await ctx.db.clear(storeName);
        }
        for (const rawItem of incoming) {
          if (!rawItem || !rawItem.id) continue;
          if (storeName === ctx.STORES.MEDIA_LIBRARY) {
            const copy = { ...rawItem };
            if (copy.blobDataUrl) {
              copy.blob = dataUrlToBlob(copy.blobDataUrl, copy.mimeType || 'application/octet-stream');
            }
            delete copy.blobDataUrl;
            if (!copy.blob && mode === 'merge') {
              const existing = await ctx.db.getById(storeName, copy.id);
              if (existing && existing.blob) copy.blob = existing.blob;
            }
            await ctx.db.put(storeName, copy);
          } else {
            await ctx.db.put(storeName, rawItem);
          }
        }
      }

      if (data.preferences && typeof data.preferences === 'object') {
        Object.entries(data.preferences).forEach(([k, v]) => {
          try { localStorage.setItem(k, String(v)); } catch (_) {}
        });
      }

      if (window.JonathanLang?.reload) window.JonathanLang.reload();
      backupState.pendingImport = null;
      await ctx.refreshData();
      ctx.rerender();
      ctx.showToast(mode === 'replace' ? 'Backup restored (replaced all)!' : 'Backup merged safely!');
    } catch (_) {
      ctx.showToast('Could not restore backup file.');
    } finally {
      backupState.busy = false;
      ctx.rerender();
    }
  }

  /* ============================================================
     3. RENDER & BIND MORE -> TOOLS CARDS
     ============================================================ */
  function renderSystemTools(ctx) {
    injectStyles();
    const pending = backupState.pendingImport;

    const importPreviewHtml = pending
      ? `
        <div class="backup-preview-box">
          <div style="font-weight:700;color:var(--primary);margin-bottom:4px;">
            Ready to restore: ${ctx.escapeHtml(pending.fileName)}
          </div>
          <div class="muted" style="font-size:0.8rem;margin-bottom:8px;">
            ${pending.summary}
          </div>
          <div class="btn-row" style="margin-top:8px;">
            <button type="button" class="btn btn-primary" id="btn-backup-import-merge" ${backupState.busy ? 'disabled' : ''}>
              Merge (Keep Existing)
            </button>
            <button type="button" class="btn btn-danger" id="btn-backup-import-replace" ${backupState.busy ? 'disabled' : ''}>
              Replace All
            </button>
            <button type="button" class="btn btn-soft" id="btn-backup-import-cancel">Cancel</button>
          </div>
        </div>
      `
      : '';

    return `
      <section class="card">
        <div class="card-header">
          <h2 class="card-title">${window.JonathanLang ? window.JonathanLang.t('backup_title', '💾 Backup Export & Import') : '💾 Backup Export &amp; Import'}</h2>
          <span class="badge-ok">100% Local</span>
        </div>
        <p class="muted" style="font-size:0.86rem;">
          Save all your slots, diary entries, timer history, verses, stories, and media into a single file so you can move phones or recover anytime.
        </p>

        <label class="backup-check-row">
          <input type="checkbox" id="chk-backup-media" ${backupState.includeMediaBlobs ? 'checked' : ''} />
          <span>Include attached photos, videos &amp; songs in export file</span>
        </label>

        <div class="btn-row">
          <button type="button" class="btn btn-primary" id="btn-backup-export" ${backupState.busy ? 'disabled' : ''}>
            ${backupState.busy ? 'Working...' : '⬇️ Export Backup (.json)'}
          </button>

          <label class="backup-file-label" for="inp-backup-import">
            ⬆️ Import Backup
          </label>
          <input id="inp-backup-import" class="backup-file-hidden" type="file" accept=".json,application/json" />
        </div>

        ${importPreviewHtml}
      </section>

      <section class="card">
        <div class="card-header">
          <h2 class="card-title">${window.JonathanLang ? window.JonathanLang.t('alarm_preview_title', '⏰ Alarm Challenge Preview') : '⏰ Alarm Challenge Preview'}</h2>
          <span class="badge-ok">Interactive</span>
        </div>
        <p class="muted" style="font-size:0.86rem;margin-bottom:10px;">
          Test your morning wake-up challenges right now in the browser. (Native lock-screen wake-up alarm connects in Phase 4.)
        </p>

        <div class="form-group" style="margin-bottom:10px;">
          <label class="form-label" for="default-alarm-ringtone">🎵 Default Alarm Ringtone / Music</label>
          <select id="default-alarm-ringtone" class="form-select">
            <option value="" ${!getDefaultRingtoneId() ? 'selected' : ''}>🔔 Built-in Warm Chime (Greeting plays after challenge)</option>
            ${(alarmState.songsCache || [])
              .map(
                (s) => `<option value="${ctx.escapeHtml(s.id)}" ${getDefaultRingtoneId() === s.id ? 'selected' : ''}>🎵 ${ctx.escapeHtml(s.title)}</option>`
              )
              .join('')}
          </select>
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:8px;flex-wrap:wrap;">
            <label class="backup-file-label" for="inp-upload-alarm-ringtone" style="padding:7px 11px;font-size:0.78rem;">
              ➕ Upload Audio Ringtone
            </label>
            <input id="inp-upload-alarm-ringtone" class="backup-file-hidden" type="file" accept="audio/*" />
            <span class="muted" style="font-size:0.74rem;">Ringtone stops when solved — then Jonathan greets you &amp; reads your verse!</span>
          </div>
        </div>

        <div class="time-grid form-group" style="margin-bottom:10px;">
          <div>
            <label class="form-label" for="preview-alarm-type">Challenge</label>
            <select id="preview-alarm-type" class="form-select">
              <option value="math" ${backupState.previewChallenge === 'math' ? 'selected' : ''}>Math Problems</option>
              <option value="verse" ${backupState.previewChallenge === 'verse' ? 'selected' : ''}>Type a Bible Verse</option>
              <option value="shake" ${backupState.previewChallenge === 'shake' ? 'selected' : ''}>Shake Phone</option>
            </select>
          </div>
          <div>
            <label class="form-label" for="preview-alarm-diff">Difficulty</label>
            <select id="preview-alarm-diff" class="form-select">
              <option value="easy" ${backupState.previewDifficulty === 'easy' ? 'selected' : ''}>Easy</option>
              <option value="medium" ${backupState.previewDifficulty === 'medium' ? 'selected' : ''}>Medium</option>
              <option value="hard" ${backupState.previewDifficulty === 'hard' ? 'selected' : ''}>Hard</option>
            </select>
          </div>
        </div>

        <button type="button" class="btn btn-primary" id="btn-preview-alarm-launch" style="width:100%;">
          ${window.JonathanLang ? window.JonathanLang.t('alarm_test_now', '🔔 Test Alarm Challenge Now') : '🔔 Test Alarm Challenge Now'}
        </button>
      </section>
    `;
  }

  function bindSystemTools(container, ctx) {
    const chk = container.querySelector('#chk-backup-media');
    if (chk) {
      chk.addEventListener('change', () => {
        backupState.includeMediaBlobs = chk.checked;
      });
    }

    const expBtn = container.querySelector('#btn-backup-export');
    if (expBtn) {
      expBtn.addEventListener('click', () => exportAllData(ctx));
    }

    const impInput = container.querySelector('#inp-backup-import');
    if (impInput) {
      impInput.addEventListener('change', async () => {
        const file = impInput.files && impInput.files[0];
        if (!file) return;
        try {
          const text = await file.text();
          const parsed = JSON.parse(text);
          if (!parsed || !parsed.tables || typeof parsed.tables !== 'object') {
            ctx.showToast('Invalid Jonathan backup file.');
            return;
          }
          const t = parsed.tables;
          const summary = [
            `${(t.slots || []).length} slots`,
            `${(t.diary_entries || []).length} diary`,
            `${(t.timer_sessions || []).length} sessions`,
            `${(t.media_library || []).length} media`,
            `${(t.verses || []).length} verses`,
            `${(t.stories || []).length} stories`
          ].join(' • ');

          backupState.pendingImport = { fileName: file.name, data: parsed, summary };
          ctx.rerender();
        } catch (_) {
          ctx.showToast('Could not read backup JSON file.');
        }
      });
    }

    const mergeBtn = container.querySelector('#btn-backup-import-merge');
    if (mergeBtn) mergeBtn.addEventListener('click', () => restoreBackupData('merge', ctx));

    const replaceBtn = container.querySelector('#btn-backup-import-replace');
    if (replaceBtn) replaceBtn.addEventListener('click', () => restoreBackupData('replace', ctx));

    const cancelImpBtn = container.querySelector('#btn-backup-import-cancel');
    if (cancelImpBtn) {
      cancelImpBtn.addEventListener('click', () => {
        backupState.pendingImport = null;
        ctx.rerender();
      });
    }

    const typeSel = container.querySelector('#preview-alarm-type');
    const diffSel = container.querySelector('#preview-alarm-diff');
    if (typeSel) typeSel.addEventListener('change', () => { backupState.previewChallenge = typeSel.value; });
    if (diffSel) diffSel.addEventListener('change', () => { backupState.previewDifficulty = diffSel.value; });

    const ringtoneSel = container.querySelector('#default-alarm-ringtone');
    if (ringtoneSel) {
      ringtoneSel.addEventListener('change', () => {
        setDefaultRingtoneId(ringtoneSel.value);
        ctx.showToast(ringtoneSel.value ? 'Default alarm ringtone saved!' : 'Using built-in warm chime.');
      });
    }

    const ringtoneUp = container.querySelector('#inp-upload-alarm-ringtone');
    if (ringtoneUp) {
      ringtoneUp.addEventListener('change', async () => {
        const file = ringtoneUp.files && ringtoneUp.files[0];
        if (!file) return;
        try {
          let storedBlob = file;
          if (file.size <= 50 * 1024 * 1024 && typeof file.arrayBuffer === 'function') {
            const buf = await file.arrayBuffer();
            storedBlob = new Blob([buf], { type: file.type || 'audio/mpeg' });
          }
          const title = (file.name || 'Alarm Ringtone').replace(/\.[^/.]+$/, '').trim() || 'Alarm Ringtone';
          const record = {
            id: ctx.db.generateId('media'),
            title,
            type: 'song',
            notes: 'Alarm ringtone',
            fileName: file.name,
            mimeType: file.type || 'audio/mpeg',
            size: file.size || storedBlob.size || 0,
            filePath: '',
            blob: storedBlob,
            createdAt: new Date().toISOString()
          };
          await ctx.db.put(ctx.STORES.MEDIA_LIBRARY, record);
          setDefaultRingtoneId(record.id);
          await ctx.refreshData();
          ctx.rerender();
          ctx.showToast(`Alarm ringtone set: ${title}`);
        } catch (_) {
          ctx.showToast('Could not save ringtone audio file.');
        }
      });
    }

    const launchBtn = container.querySelector('#btn-preview-alarm-launch');
    if (launchBtn) {
      launchBtn.addEventListener('click', () => {
        launchAlarmChallenge(
          {
            slotName: 'Alarm Preview Test',
            challenge: backupState.previewChallenge,
            difficulty: backupState.previewDifficulty,
            ringtoneMediaId: getDefaultRingtoneId()
          },
          ctx
        );
      });
    }
  }

  /* ---------- Public Module Interface ---------- */
  window.JonathanModules.tools = {
    async load(ctx) {
      injectStyles();
      try {
        const allMedia = ctx ? await ctx.db.getAll(ctx.STORES.MEDIA_LIBRARY) : [];
        alarmState.songsCache = (allMedia || []).filter((m) => m.type === 'song');
      } catch (_) {
        alarmState.songsCache = [];
      }
    },
    getAvailableRingtones() {
      return [...(alarmState.songsCache || [])];
    },
    getDefaultRingtoneId,
    renderSystemTools,
    bindSystemTools,
    launchAlarmChallenge,
    closeAlarmChallenge
  };
})();
