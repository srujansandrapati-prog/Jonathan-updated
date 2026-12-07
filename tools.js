/* ============================================================
   JONATHAN — v3.4 ALARM CHALLENGE, FULL-SCREEN SLOT REMINDER & BACKUP TOOLS
   - Full-Screen Wake-Up Alarm Screen (Math, Bible Verse, Shake)
   - Stops native Android JonathanAlarmService immediately on solve/snooze
   - Snooze (5 min / 10 min) + Safe Double-Tap Emergency Stop (✕)
   - Speaks Warm Morning Greeting + Verse of the Day after solving
   - Full Offline JSON Export & Restore (all 7 stores + localStorage)
   - Default Alarm Ringtone picker from Media Library
   ============================================================ */
(function () {
  window.JonathanModules = window.JonathanModules || {};

  const DEFAULT_RINGTONE_KEY = 'jonathan_alarm_ringtone_v1';
  const BACKUP_LS_KEYS = [
    'jonathan_lang_v1',
    'jonathan_profile_v1',
    'jonathan_voice_reply_enabled_v1',
    'jonathan_alarms_v1',
    'jonathan_notif_prefs_v1',
    'jonathan_alarm_ringtone_v1',
    'jonathan_content_sync_meta_v1',
    'jonathan_daily_checkin_v1',
    'jonathan_slot_checks_v1',
    'jonathan_prayers_v1',
    'jonathan_nav_state_v1',
    'jonathan_word_subtab_v1',
    'jonathan_word_ui_v1',
    'jonathan_continuous_voice_v1',
    'jonathan_memories_v1',
    'jonathan_goals_v1',
    'jonathan_vault_v1'
  ];

  const TOOLS_STYLES = `
    .alarm-overlay {
      position: fixed;
      inset: 0;
      z-index: 2200;
      background: linear-gradient(160deg, #0f172a 0%, #1e3a8a 55%, #1d4ed8 100%);
      color: #ffffff;
      display: flex;
      flex-direction: column;
      padding: calc(18px + env(safe-area-inset-top)) 18px calc(22px + env(safe-area-inset-bottom));
      overflow-y: auto;
    }

    .alarm-top-bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      margin-bottom: 14px;
    }

    .alarm-live-badge {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 5px 12px;
      border-radius: 999px;
      background: rgba(250, 204, 21, 0.2);
      border: 1px solid rgba(250, 204, 21, 0.55);
      color: #fde68a;
      font-size: 0.78rem;
      font-weight: 700;
      animation: alarmPulse 1.2s ease-in-out infinite;
    }

    @keyframes alarmPulse {
      0%, 100% { opacity: 1; transform: scale(1); }
      50% { opacity: 0.75; transform: scale(0.98); }
    }

    .alarm-close-x {
      padding: 6px 12px;
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.14);
      color: #ffffff;
      font-size: 0.84rem;
      font-weight: 700;
    }

    .alarm-close-x.armed {
      background: #dc2626;
      color: #ffffff;
    }

    .alarm-clock-big {
      text-align: center;
      font-size: 3.1rem;
      font-weight: 800;
      letter-spacing: -0.03em;
      line-height: 1.05;
      margin-top: 6px;
    }

    .alarm-label-big {
      text-align: center;
      font-size: 1.15rem;
      font-weight: 700;
      color: #dbeafe;
      margin: 6px 0 18px;
    }

    .alarm-card-glass {
      background: rgba(255, 255, 255, 0.97);
      color: #0f172a;
      border-radius: 18px;
      padding: 18px;
      box-shadow: 0 20px 45px rgba(15, 23, 42, 0.4);
      max-width: 480px;
      width: 100%;
      margin: 0 auto;
    }

    .alarm-snooze-row {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 10px;
      max-width: 480px;
      width: 100%;
      margin: 14px auto 0;
    }

    .alarm-snooze-btn {
      padding: 12px 10px;
      border-radius: 12px;
      background: rgba(255, 255, 255, 0.16);
      border: 1px solid rgba(255, 255, 255, 0.3);
      color: #ffffff;
      font-size: 0.88rem;
      font-weight: 700;
    }

    .alarm-math-eq {
      font-size: 1.7rem;
      font-weight: 800;
      color: #1e3a8a;
      text-align: center;
      padding: 14px;
      border-radius: 12px;
      background: #eff6ff;
      margin: 10px 0 12px;
    }

    .alarm-shake-bar-bg {
      height: 14px;
      border-radius: 999px;
      background: #e2e8f0;
      overflow: hidden;
      margin: 12px 0;
    }


    .slot-reminder-overlay {
      background: linear-gradient(160deg, #172554 0%, #1e40af 55%, #2563eb 100%);
    }

    .slot-reminder-notes {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 12px;
      padding: 12px 14px;
      font-size: 0.92rem;
      color: #334155;
      line-height: 1.5;
      white-space: pre-wrap;
      margin: 12px 0 14px;
    }

    .alarm-shake-bar-fill {
      height: 100%;
      background: linear-gradient(90deg, #2563eb, #15803d);
      transition: width 0.12s ease;
    }
  `;

  function injectStyles() {
    if (document.getElementById('jonathan-tools-styles')) return;
    const style = document.createElement('style');
    style.id = 'jonathan-tools-styles';
    style.textContent = TOOLS_STYLES;
    document.head.appendChild(style);
  }

  let cachedAudioTracks = [];
  let webAudioCtx = null;
  let webChimeInterval = null;
  let customAudioEl = null;
  let customAudioUrl = null;
  let activeMotionHandler = null;
  let activeOverlayEl = null;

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
          const d = randInt(3, 15);
          list.push({ prompt: `(${a} × ${b}) − ${d} = ?`, answer: a * b - d });
        }
      }
    }
    return list;
  }

  async function stopAllAlarmAudio() {
    // 1) Silence Android native foreground alarm service
    if (window.JonathanModules?.alarms?.stopNativeRinging) {
      await window.JonathanModules.alarms.stopNativeRinging();
    } else if (window.Capacitor?.Plugins?.JonathanAlarm?.stopRinging) {
      try { await window.Capacitor.Plugins.JonathanAlarm.stopRinging(); } catch (_) {}
    }

    // 2) Silence web fallback chime & custom song
    if (webChimeInterval) {
      clearInterval(webChimeInterval);
      webChimeInterval = null;
    }
    if (customAudioEl) {
      try { customAudioEl.pause(); customAudioEl.src = ''; } catch (_) {}
      customAudioEl = null;
    }
    if (customAudioUrl) {
      try { URL.revokeObjectURL(customAudioUrl); } catch (_) {}
      customAudioUrl = null;
    }
    if (activeMotionHandler) {
      window.removeEventListener('devicemotion', activeMotionHandler);
      activeMotionHandler = null;
    }
  }

  function playWebAlarmChimeOnce() {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!webAudioCtx) webAudioCtx = new AC();
      if (webAudioCtx.state === 'suspended') webAudioCtx.resume().catch(() => {});
      const now = webAudioCtx.currentTime;
      [659.25, 880, 1046.5].forEach((freq, i) => {
        const osc = webAudioCtx.createOscillator();
        const gain = webAudioCtx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + i * 0.16);
        gain.gain.setValueAtTime(0.001, now + i * 0.16);
        gain.gain.exponentialRampToValueAtTime(0.18, now + i * 0.16 + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.16 + 0.35);
        osc.connect(gain);
        gain.connect(webAudioCtx.destination);
        osc.start(now + i * 0.16);
        osc.stop(now + i * 0.16 + 0.38);
      });
    } catch (_) {}
  }

  async function startFallbackAlarmSound(ringtoneMediaId, ctx) {
    const rid = ringtoneMediaId || getDefaultRingtoneId();
    if (rid && ctx?.db) {
      try {
        const item = await ctx.db.getById(ctx.STORES.MEDIA_LIBRARY, rid);
        if (item?.blob) {
          customAudioUrl = URL.createObjectURL(item.blob);
          customAudioEl = new Audio(customAudioUrl);
          customAudioEl.loop = true;
          await customAudioEl.play();
          return;
        }
      } catch (_) {}
    }
    playWebAlarmChimeOnce();
    webChimeInterval = setInterval(playWebAlarmChimeOnce, 1800);
  }

  async function pickMorningVerse(ctx) {
    try {
      const all = ctx?.db ? await ctx.db.getAll(ctx.STORES.VERSES) : [];
      const isTe = window.JonathanLang?.isTeluguContent?.() || false;
      const pool = (all || []).filter((v) => (v.lang === 'te') === isTe);
      const list = pool.length ? pool : all;
      if (list && list.length) {
        return list[Math.floor(Math.random() * list.length)];
      }
    } catch (_) {}
    return {
      reference: 'Psalm 118:24 (KJV)',
      text: 'This is the day which the Lord hath made; we will rejoice and be glad in it.'
    };
  }

  function getNowClockStr() {
    return new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  }

  /* ============================================================
     1. FULL-SCREEN ALARM CHALLENGE OVERLAY
     ============================================================ */
  async function launchAlarmChallenge(config, ctx) {
    injectStyles();
    if (activeOverlayEl) {
      activeOverlayEl.remove();
      activeOverlayEl = null;
    }

    const esc = ctx?.escapeHtml || ((s) => String(s || ''));
    const challenge = config?.challenge || 'math';
    const difficulty = config?.difficulty || 'medium';
    const label = config?.slotName || config?.label || 'Morning Wake Up';
    const isNativeRinging = Boolean(config?.isNativeRinging);
    const isTest = Boolean(config?.isTest);

    // If Android native alarm service isn't already ringing loudly, play in-app ringtone/chime
    if (!isNativeRinging) {
      startFallbackAlarmSound(config?.ringtoneMediaId || '', ctx);
    }

    const verseForMorning = await pickMorningVerse(ctx);
    const problems = buildMathProblems(difficulty);
    let mathIdx = 0;
    const shakeTarget = difficulty === 'easy' ? 12 : difficulty === 'hard' ? 28 : 18;
    let shakeCount = 0;
    let dismissArmed = false;

    const overlay = document.createElement('div');
    overlay.id = 'jonathan-alarm-overlay';
    overlay.className = 'alarm-overlay';
    document.body.appendChild(overlay);
    activeOverlayEl = overlay;

    const closeOverlay = async () => {
      await stopAllAlarmAudio();
      if (overlay.parentNode) overlay.remove();
      if (activeOverlayEl === overlay) activeOverlayEl = null;
    };

    const showSuccessScreen = async () => {
      await stopAllAlarmAudio();
      const name = window.JonathanModules?.voice?.getDisplayName?.() || 'friend';
      const isTe = window.JonathanLang?.isTeluguContent?.() || false;
      const greeting = isTe ? `శుభోదయం ${name}! దేవుడు ఈరోజు నిన్ను దీవించును గాక.` : `Good morning ${name}! God bless your day ahead.`;

      overlay.innerHTML = `
        <div style="margin:auto;width:100%;max-width:480px;">
          <div class="alarm-card-glass" style="text-align:center;">
            <div style="font-size:2.4rem;margin-bottom:6px;">🌅</div>
            <h2 style="color:#1e3a8a;font-size:1.35rem;margin-bottom:8px;">${esc(greeting)}</h2>
            <p style="font-size:0.95rem;line-height:1.55;color:#1e293b;background:#eff6ff;padding:14px;border-radius:12px;margin:12px 0;">
              “${esc(verseForMorning.text)}”
              <br/><strong style="display:inline-block;margin-top:6px;color:#1e3a8a;">— ${esc(verseForMorning.reference)}</strong>
            </p>
            <button type="button" id="btn-alarm-done-close" class="btn btn-primary" style="width:100%;padding:12px;">
              ☀️ Start My Day
            </button>
          </div>
        </div>
      `;

      overlay.querySelector('#btn-alarm-done-close')?.addEventListener('click', () => {
        if (window.JonathanModules?.voice?.stopSpeaking) window.JonathanModules.voice.stopSpeaking();
        closeOverlay();
      });

      if (window.JonathanModules?.voice?.speakWarm) {
        window.JonathanModules.voice.speakWarm(`${greeting} ${verseForMorning.text}`);
      }
    };

    const renderChallenge = (errMsg = '') => {
      let bodyHtml = '';
      if (challenge === 'math') {
        const cur = problems[mathIdx];
        bodyHtml = `
          <div style="font-size:0.8rem;font-weight:700;color:#64748b;text-transform:uppercase;">
            Math Challenge • Problem ${mathIdx + 1} of ${problems.length}
          </div>
          <div class="alarm-math-eq">${esc(cur.prompt)}</div>
          ${errMsg ? `<div style="color:#b91c1c;font-size:0.84rem;font-weight:600;margin-bottom:8px;">${esc(errMsg)}</div>` : ''}
          <form id="alarm-math-form" style="display:flex;gap:8px;">
            <input id="alarm-math-input" class="form-input" type="number" inputmode="numeric" placeholder="Answer..." required style="flex:1;font-size:1.15rem;font-weight:700;" />
            <button type="submit" class="btn btn-primary">Check</button>
          </form>
        `;
      } else if (challenge === 'verse') {
        const targetSnippet = (verseForMorning.text || '').split(/\s+/).slice(0, difficulty === 'easy' ? 6 : difficulty === 'hard' ? 14 : 9).join(' ');
        bodyHtml = `
          <div style="font-size:0.8rem;font-weight:700;color:#64748b;text-transform:uppercase;margin-bottom:6px;">
            Type This Verse to Dismiss
          </div>
          <div style="background:#eff6ff;padding:12px;border-radius:10px;font-weight:600;color:#1e3a8a;margin-bottom:10px;line-height:1.5;">
            ${esc(targetSnippet)}
          </div>
          ${errMsg ? `<div style="color:#b91c1c;font-size:0.84rem;font-weight:600;margin-bottom:8px;">${esc(errMsg)}</div>` : ''}
          <form id="alarm-verse-form">
            <input id="alarm-verse-input" class="form-input" type="text" placeholder="Type the words above..." autocomplete="off" required style="margin-bottom:10px;" />
            <button type="submit" class="btn btn-primary" style="width:100%;">✅ Confirm Verse</button>
          </form>
        `;
      } else {
        const pct = Math.min(100, Math.round((shakeCount / shakeTarget) * 100));
        bodyHtml = `
          <div style="font-size:0.8rem;font-weight:700;color:#64748b;text-transform:uppercase;">
            Shake Phone Challenge (${shakeCount} / ${shakeTarget})
          </div>
          <div class="alarm-shake-bar-bg">
            <div class="alarm-shake-bar-fill" style="width:${pct}%;"></div>
          </div>
          <p class="muted" style="font-size:0.84rem;margin-bottom:10px;">Shake your phone briskly—or tap the button below to wake up.</p>
          <button type="button" id="btn-alarm-shake-tap" class="btn btn-primary" style="width:100%;">
            📳 Shake / Tap (${shakeTarget - shakeCount} left)
          </button>
        `;
      }

      overlay.innerHTML = `
        <div class="alarm-top-bar">
          <span class="alarm-live-badge">🔔 ${isTest ? 'TEST RING' : 'RINGING NOW'}</span>
          <button type="button" id="btn-alarm-dismiss-x" class="alarm-close-x ${dismissArmed ? 'armed' : ''}">
            ${isTest ? '✕ Close' : dismissArmed ? 'Tap Again to Stop' : '✕ Stop'}
          </button>
        </div>

        <div class="alarm-clock-big">${esc(getNowClockStr())}</div>
        <div class="alarm-label-big">${esc(label)}</div>

        <div class="alarm-card-glass">${bodyHtml}</div>

        <div class="alarm-snooze-row">
          <button type="button" id="btn-alarm-snooze-5" class="alarm-snooze-btn">😴 Snooze 5 min</button>
          <button type="button" id="btn-alarm-snooze-10" class="alarm-snooze-btn">😴 Snooze 10 min</button>
        </div>
      `;

      overlay.querySelector('#btn-alarm-dismiss-x')?.addEventListener('click', () => {
        if (isTest || dismissArmed) {
          closeOverlay();
          return;
        }
        dismissArmed = true;
        renderChallenge();
      });

      overlay.querySelector('#btn-alarm-snooze-5')?.addEventListener('click', async () => {
        await closeOverlay();
        if (window.JonathanModules?.alarms?.snoozeAlarm) {
          await window.JonathanModules.alarms.snoozeAlarm(config, 5, ctx);
        }
      });

      overlay.querySelector('#btn-alarm-snooze-10')?.addEventListener('click', async () => {
        await closeOverlay();
        if (window.JonathanModules?.alarms?.snoozeAlarm) {
          await window.JonathanModules.alarms.snoozeAlarm(config, 10, ctx);
        }
      });

      if (challenge === 'math') {
        const inp = overlay.querySelector('#alarm-math-input');
        if (inp) setTimeout(() => inp.focus(), 50);
        overlay.querySelector('#alarm-math-form')?.addEventListener('submit', (e) => {
          e.preventDefault();
          const val = Number(inp?.value);
          if (val === problems[mathIdx].answer) {
            mathIdx += 1;
            if (mathIdx >= problems.length) showSuccessScreen();
            else renderChallenge();
          } else {
            renderChallenge('Not quite — try that problem again!');
          }
        });
      } else if (challenge === 'verse') {
        const targetWords = (verseForMorning.text || '')
          .split(/\s+/)
          .slice(0, difficulty === 'easy' ? 6 : difficulty === 'hard' ? 14 : 9)
          .join(' ')
          .toLowerCase()
          .replace(/[^\p{L}\p{M}\p{N}\s]/gu, '')
          .replace(/\s+/g, ' ')
          .trim();
        const inp = overlay.querySelector('#alarm-verse-input');
        if (inp) setTimeout(() => inp.focus(), 50);
        overlay.querySelector('#alarm-verse-form')?.addEventListener('submit', (e) => {
          e.preventDefault();
          const typed = String(inp?.value || '')
            .toLowerCase()
            .replace(/[^\p{L}\p{M}\p{N}\s]/gu, '')
            .replace(/\s+/g, ' ')
            .trim();
          if (typed === targetWords || (typed.length >= Math.floor(targetWords.length * 0.8) && targetWords.includes(typed.slice(0, 10)))) {
            showSuccessScreen();
          } else {
            renderChallenge('Almost there — match the verse text above.');
          }
        });
      } else {
        const stepShake = () => {
          shakeCount += 1;
          if (shakeCount >= shakeTarget) showSuccessScreen();
          else renderChallenge();
        };
        overlay.querySelector('#btn-alarm-shake-tap')?.addEventListener('click', stepShake);
        if (!activeMotionHandler) {
          let lastShakeTs = 0;
          activeMotionHandler = (ev) => {
            const acc = ev.accelerationIncludingGravity || ev.acceleration;
            if (!acc) return;
            const mag = Math.sqrt((acc.x || 0) ** 2 + (acc.y || 0) ** 2 + (acc.z || 0) ** 2);
            const nowTs = Date.now();
            if (mag > 18 && nowTs - lastShakeTs > 260) {
              lastShakeTs = nowTs;
              stepShake();
            }
          };
          window.addEventListener('devicemotion', activeMotionHandler);
        }
      }
    };

    renderChallenge();
  }


  /* ============================================================
     1B. FULL-SCREEN ROUTINE SLOT REMINDER OVERLAY (v3.4)
     ============================================================ */
  async function launchSlotReminderOverlay(config, ctx) {
    injectStyles();
    if (activeOverlayEl) {
      activeOverlayEl.remove();
      activeOverlayEl = null;
    }

    const esc = ctx?.escapeHtml || ((s) => String(s || ''));
    const slotId = config?.id || '';
    const label = config?.slotName || config?.label || 'Routine Slot';
    const slotTime = config?.slotTime || getNowClockStr();
    const slotNotes = String(config?.slotNotes || '').trim();
    const soundType = config?.soundType || 'ringtone';
    const isNativeRinging = Boolean(config?.isNativeRinging);
    const isTest = Boolean(config?.isTest);

    if (!isNativeRinging && soundType !== 'silent') {
      startFallbackAlarmSound(config?.ringtoneMediaId || '', ctx);
    }

    const overlay = document.createElement('div');
    overlay.id = 'jonathan-slot-reminder-overlay';
    overlay.className = 'alarm-overlay slot-reminder-overlay';
    document.body.appendChild(overlay);
    activeOverlayEl = overlay;

    const closeOverlay = async () => {
      await stopAllAlarmAudio();
      if (overlay.parentNode) overlay.remove();
      if (activeOverlayEl === overlay) activeOverlayEl = null;
    };

    const matchedSlot = Array.isArray(ctx?.slots) ? ctx.slots.find((s) => s.id === slotId) : null;

    overlay.innerHTML = `
      <div class="alarm-top-bar">
        <span class="alarm-live-badge">📣 ${isTest ? 'SLOT REMINDER TEST' : 'ROUTINE SLOT TIME'}</span>
        <button type="button" id="btn-slotrem-dismiss" class="alarm-close-x">✕ Dismiss</button>
      </div>

      <div class="alarm-clock-big">${esc(slotTime)}</div>
      <div class="alarm-label-big">${esc(label)}</div>

      <div class="alarm-card-glass">
        <div style="font-size:0.8rem;font-weight:700;color:#1e3a8a;text-transform:uppercase;">
          Time to Begin Your Scheduled Slot
        </div>
        ${
          slotNotes
            ? `<div class="slot-reminder-notes">${esc(slotNotes)}</div>`
            : `<p class="muted" style="margin:10px 0 14px;font-size:0.9rem;">Stay steady and focused — God is with you in every task today.</p>`
        }
        <div style="display:flex;flex-direction:column;gap:9px;">
          <button type="button" id="btn-slotrem-start" class="btn btn-primary" style="width:100%;padding:12px;">
            🎯 Start Slot${matchedSlot?.flags?.timer ? ' & Timer' : ''}
          </button>
          <button type="button" id="btn-slotrem-done" class="btn btn-soft" style="width:100%;padding:11px;">
            ✓ Mark Done Today
          </button>
        </div>
      </div>

      <div class="alarm-snooze-row">
        <button type="button" id="btn-slotrem-snooze-5" class="alarm-snooze-btn">😴 Snooze 5 min</button>
        <button type="button" id="btn-slotrem-snooze-10" class="alarm-snooze-btn">😴 Snooze 10 min</button>
      </div>
    `;

    overlay.querySelector('#btn-slotrem-dismiss')?.addEventListener('click', closeOverlay);

    overlay.querySelector('#btn-slotrem-start')?.addEventListener('click', async () => {
      await closeOverlay();
      if (matchedSlot) {
        if (matchedSlot.flags?.timer && window.JonathanModules?.timer?.startForSlot) {
          try { await window.JonathanModules.timer.startForSlot(matchedSlot, ctx); } catch (_) {}
        }
        if (window.JonathanModules?.media?.openFocusMode) {
          window.JonathanModules.media.openFocusMode(matchedSlot.id, ctx);
        } else if (ctx?.switchTab) {
          ctx.switchTab('today');
        }
      } else if (ctx?.switchTab) {
        ctx.switchTab('today');
      }
      if (ctx?.showToast) ctx.showToast(`🎯 Started: ${label}`);
    });

    overlay.querySelector('#btn-slotrem-done')?.addEventListener('click', async () => {
      await closeOverlay();
      if (slotId && !isTest) {
        try {
          const p2 = (n) => String(n).padStart(2, '0');
          const d = new Date();
          const todayStr = `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
          const raw = localStorage.getItem('jonathan_slot_checks_v1');
          const map = raw ? JSON.parse(raw) : {};
          const list = Array.isArray(map[todayStr]) ? map[todayStr] : [];
          if (!list.includes(slotId)) {
            list.push(slotId);
            map[todayStr] = list;
            localStorage.setItem('jonathan_slot_checks_v1', JSON.stringify(map));
          }
        } catch (_) {}
      }
      if (ctx?.rerender) ctx.rerender();
      if (ctx?.showToast) ctx.showToast(`✓ Marked "${label}" done!`);
    });

    overlay.querySelector('#btn-slotrem-snooze-5')?.addEventListener('click', async () => {
      await closeOverlay();
      if (window.JonathanModules?.alarms?.snoozeSlotReminder) {
        await window.JonathanModules.alarms.snoozeSlotReminder(config, 5, ctx);
      }
    });

    overlay.querySelector('#btn-slotrem-snooze-10')?.addEventListener('click', async () => {
      await closeOverlay();
      if (window.JonathanModules?.alarms?.snoozeSlotReminder) {
        await window.JonathanModules.alarms.snoozeSlotReminder(config, 10, ctx);
      }
    });
  }

  /* ============================================================
     2. RINGTONES & FULL OFFLINE BACKUP / RESTORE
     ============================================================ */
  function getDefaultRingtoneId() {
    try { return localStorage.getItem(DEFAULT_RINGTONE_KEY) || ''; } catch (_) { return ''; }
  }

  function setDefaultRingtoneId(id) {
    try { localStorage.setItem(DEFAULT_RINGTONE_KEY, String(id || '')); } catch (_) {}
  }

  function getAvailableRingtones() {
    return cachedAudioTracks;
  }

  async function exportBackupJson(ctx) {
    try {
      const storesData = {};
      const textStores = [
        ctx.STORES.SLOTS,
        ctx.STORES.SLOT_ATTACHMENTS,
        ctx.STORES.DIARY_ENTRIES,
        ctx.STORES.TIMER_SESSIONS,
        ctx.STORES.VERSES,
        ctx.STORES.STORIES
      ];
      for (const sName of textStores) {
        storesData[sName] = await ctx.db.getAll(sName);
      }
      const lsData = {};
      BACKUP_LS_KEYS.forEach((k) => {
        const v = localStorage.getItem(k);
        if (v !== null) lsData[k] = v;
      });

      const payload = {
        app: 'Jonathan',
        backupVersion: 2,
        exportedAt: new Date().toISOString(),
        stores: storesData,
        localStorage: lsData
      };

      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `jonathan-backup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
      ctx.showToast('💾 Backup JSON exported!');
    } catch (err) {
      ctx.showToast('Export failed: ' + String(err?.message || err));
    }
  }

  async function importBackupFile(file, ctx) {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (!parsed || typeof parsed !== 'object' || !parsed.stores) {
        ctx.showToast('Invalid Jonathan backup file.');
        return;
      }
      for (const [sName, rows] of Object.entries(parsed.stores)) {
        if (!Array.isArray(rows)) continue;
        for (const row of rows) {
          if (row && row.id) await ctx.db.put(sName, row);
        }
      }
      if (parsed.localStorage && typeof parsed.localStorage === 'object') {
        for (const [k, v] of Object.entries(parsed.localStorage)) {
          if (typeof v === 'string') localStorage.setItem(k, v);
        }
      }
      await ctx.refreshData();
      ctx.rerender();
      ctx.showToast('✅ Backup restored successfully!');
    } catch (err) {
      ctx.showToast('Restore failed: ' + String(err?.message || err));
    }
  }

  function renderSystemTools(ctx) {
    const esc = ctx.escapeHtml;
    const defRing = getDefaultRingtoneId();

    return `
      <section class="card">
        <div class="card-header">
          <h2 class="card-title">🎵 Default Alarm Ringtone &amp; Backup</h2>
        </div>

        <div class="form-group">
          <label class="form-label" for="sel-default-alarm-ringtone">Default In-App Ringtone</label>
          <select id="sel-default-alarm-ringtone" class="form-select">
            <option value="" ${!defRing ? 'selected' : ''}>🔔 Built-in Warm Chime (Native Android uses phone alarm tone)</option>
            ${cachedAudioTracks
              .map((t) => `<option value="${esc(t.id)}" ${defRing === t.id ? 'selected' : ''}>🎵 ${esc(t.title)}</option>`)
              .join('')}
          </select>
        </div>

        <div class="btn-row" style="margin-top:6px;">
          <button type="button" id="btn-tools-export-backup" class="btn btn-primary" style="flex:1;">💾 Export Backup (.json)</button>
          <button type="button" id="btn-tools-import-backup" class="btn btn-soft" style="flex:1;">📥 Restore Backup</button>
          <input type="file" id="inp-tools-import-file" accept=".json,application/json" style="display:none;" />
        </div>
      </section>
    `;
  }

  function bindSystemTools(container, ctx) {
    const ringSel = container.querySelector('#sel-default-alarm-ringtone');
    if (ringSel) {
      ringSel.addEventListener('change', () => {
        setDefaultRingtoneId(ringSel.value);
        ctx.showToast('🎵 Default ringtone saved!');
      });
    }

    container.querySelector('#btn-tools-export-backup')?.addEventListener('click', () => exportBackupJson(ctx));

    const impBtn = container.querySelector('#btn-tools-import-backup');
    const impFile = container.querySelector('#inp-tools-import-file');
    if (impBtn && impFile) {
      impBtn.addEventListener('click', () => impFile.click());
      impFile.addEventListener('change', () => {
        const f = impFile.files?.[0];
        if (f) importBackupFile(f, ctx);
        impFile.value = '';
      });
    }
  }

  window.JonathanModules.tools = {
    async load(ctx) {
      injectStyles();
      try {
        const allMedia = ctx?.db ? await ctx.db.getAll(ctx.STORES.MEDIA_LIBRARY) : [];
        cachedAudioTracks = (allMedia || [])
          .filter((m) => m.type === 'audio' || String(m.mimeType || '').startsWith('audio/'))
          .map((m) => ({ id: m.id, title: m.title || m.name || 'Audio Track' }));
      } catch (_) {
        cachedAudioTracks = [];
      }
    },
    getAvailableRingtones,
    getDefaultRingtoneId,
    launchAlarmChallenge,
    launchSlotReminderOverlay,
    renderSystemTools,
    bindSystemTools
  };
})();
