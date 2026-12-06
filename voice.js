/* ============================================================
   JONATHAN — v3.1 NATIVE ANDROID VOICE & PROFILE MODULE
   - Native Android Text-to-Speech (@capacitor-community/text-to-speech)
     for offline English (en-IN) & Telugu (te-IN) speech output
   - Native Android Microphone (@capacitor-community/speech-recognition)
     for speaking directly to Jonathan in English or Telugu
   - User Profile & Voice Settings card in More -> System & Backup
   ============================================================ */
(function () {
  window.JonathanModules = window.JonathanModules || {};

  const PROFILE_KEY = 'jonathan_profile_v1';
  const VOICE_PREF_KEY = 'jonathan_voice_reply_enabled_v1';

  function hasTelugu(str) {
    return /[\u0C00-\u0C7F]/.test(String(str || ''));
  }

  function readProfile() {
    try {
      const raw = localStorage.getItem(PROFILE_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      return {
        name: typeof parsed.name === 'string' ? parsed.name.trim() : '',
        voiceRate: Number(parsed.voiceRate) || 0.96,
        voiceLang: parsed.voiceLang === 'te-IN' ? 'te-IN' : 'en-IN'
      };
    } catch (_) {
      return { name: '', voiceRate: 0.96, voiceLang: 'en-IN' };
    }
  }

  function writeProfile(prof) {
    try { localStorage.setItem(PROFILE_KEY, JSON.stringify(prof)); } catch (_) {}
  }

  function getNativeTTS() {
    return window.Capacitor?.Plugins?.TextToSpeech || null;
  }

  function getNativeSpeechRec() {
    return window.Capacitor?.Plugins?.SpeechRecognition || null;
  }

  function cleanTextForSpeech(raw) {
    return String(raw || '')
      .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, ' ')
      .replace(/[*_`#•]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  /* ============================================================
     1. NATIVE ANDROID TEXT-TO-SPEECH (WITH WEB FALLBACK)
     ============================================================ */
  async function stopSpeaking() {
    const tts = getNativeTTS();
    if (tts && typeof tts.stop === 'function') {
      try { await tts.stop(); } catch (_) {}
    }
    try {
      if (typeof window !== 'undefined' && window.speechSynthesis) {
        window.speechSynthesis.cancel();
      }
    } catch (_) {}
  }

  async function speakWarm(text, opts = {}) {
    const clean = cleanTextForSpeech(text);
    if (!clean) return false;

    const prof = readProfile();
    const lang = opts.lang || (hasTelugu(clean) ? 'te-IN' : (prof.voiceLang || 'en-IN'));
    const rate = Number(opts.rate) || prof.voiceRate || 0.96;

    const tts = getNativeTTS();
    if (tts && typeof tts.speak === 'function') {
      try {
        try { await tts.stop(); } catch (_) {}
        await tts.speak({
          text: clean,
          lang,
          rate,
          pitch: 1.0,
          volume: 1.0,
          category: 'ambient'
        });
        return true;
      } catch (err) {
        // If te-IN voice pack isn't installed on device, retry with phonetic fallback in en-IN
        if (lang.startsWith('te') && window.JonathanChat?.teluguToPhonetic) {
          try {
            const phonetic = window.JonathanChat.teluguToPhonetic(clean);
            if (phonetic) {
              await tts.speak({ text: phonetic, lang: 'en-IN', rate, pitch: 1.0, volume: 1.0 });
              return true;
            }
          } catch (_) {}
        }
      }
    }

    // Fallback to Web SpeechSynthesis if running outside Capacitor
    try {
      if (typeof window !== 'undefined' && window.speechSynthesis) {
        window.speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(clean);
        u.lang = lang;
        u.rate = rate;
        window.speechSynthesis.speak(u);
        return true;
      }
    } catch (_) {}
    return false;
  }

  /* ============================================================
     2. NATIVE ANDROID SPEECH RECOGNITION (MICROPHONE INPUT)
     ============================================================ */
  async function listenOnce(opts = {}) {
    const prof = readProfile();
    const preferTe = window.JonathanLang?.isTeluguContent?.() || prof.voiceLang === 'te-IN';
    const lang = opts.lang || (preferTe ? 'te-IN' : 'en-IN');

    // Stop Jonathan from talking before opening the mic
    await stopSpeaking();

    const sr = getNativeSpeechRec();
    if (sr && typeof sr.start === 'function') {
      try {
        if (typeof sr.available === 'function') {
          const avail = await sr.available();
          if (avail && avail.available === false) {
            return { ok: false, error: 'Speech recognition is not available on this phone.' };
          }
        }
        if (typeof sr.checkPermissions === 'function' && typeof sr.requestPermissions === 'function') {
          const perm = await sr.checkPermissions();
          if (perm?.speechRecognition !== 'granted') {
            const req = await sr.requestPermissions();
            if (req?.speechRecognition !== 'granted') {
              return { ok: false, error: 'Microphone permission was denied. Please allow Microphone in Android Settings.' };
            }
          }
        }
        const res = await sr.start({
          language: lang,
          maxResults: 1,
          prompt: preferTe ? 'జోనాథన్‌తో మాట్లాడండి...' : 'Speak to Jonathan...',
          partialResults: false,
          popup: true
        });
        const matches = Array.isArray(res?.matches) ? res.matches : [];
        if (matches.length > 0 && matches[0]) {
          return { ok: true, text: String(matches[0]).trim() };
        }
        return { ok: false, error: 'Did not catch that — please try speaking again.' };
      } catch (err) {
        return { ok: false, error: String(err?.message || err || 'Microphone error') };
      }
    }

    // Fallback for desktop browser testing
    const WebSR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (WebSR) {
      return await new Promise((resolve) => {
        try {
          const rec = new WebSR();
          rec.lang = lang;
          rec.interimResults = false;
          rec.maxAlternatives = 1;
          rec.onresult = (ev) => {
            const transcript = ev.results?.[0]?.[0]?.transcript || '';
            resolve(transcript ? { ok: true, text: transcript.trim() } : { ok: false, error: 'No speech detected.' });
          };
          rec.onerror = (ev) => resolve({ ok: false, error: ev.error || 'Mic error' });
          rec.start();
        } catch (err) {
          resolve({ ok: false, error: String(err?.message || 'Mic unavailable') });
        }
      });
    }

    return { ok: false, error: 'Native Speech Recognition plugin not found. Rebuild the Android APK with v3.1.' };
  }

  /* ============================================================
     3. PROFILE & VOICE SETTINGS CARD (IN MORE -> SYSTEM)
     ============================================================ */
  function renderProfileCard(ctx) {
    const esc = ctx.escapeHtml;
    const prof = readProfile();
    const voiceEnabled = localStorage.getItem(VOICE_PREF_KEY) !== '0';
    const hasNativeTTS = Boolean(getNativeTTS());
    const hasNativeMic = Boolean(getNativeSpeechRec());

    return `
      <section class="card">
        <div class="card-header">
          <h2 class="card-title">🎙️ Profile &amp; Native Voice</h2>
          <span class="badge-ok">${hasNativeTTS && hasNativeMic ? 'Native Voice Ready' : 'Voice Ready'}</span>
        </div>

        <div class="form-group" style="margin-bottom:10px;">
          <label class="form-label" for="inp-user-name">Your Name</label>
          <input id="inp-user-name" class="form-input" type="text" placeholder="e.g., Srujan" value="${esc(prof.name)}" />
        </div>

        <div class="time-grid form-group" style="margin-bottom:10px;">
          <div>
            <label class="form-label" for="sel-voice-lang">Voice &amp; Mic Language</label>
            <select id="sel-voice-lang" class="form-select">
              <option value="en-IN" ${prof.voiceLang !== 'te-IN' ? 'selected' : ''}>English (India)</option>
              <option value="te-IN" ${prof.voiceLang === 'te-IN' ? 'selected' : ''}>తెలుగు (Telugu)</option>
            </select>
          </div>
          <div>
            <label class="form-label" for="sel-voice-rate">Speaking Speed</label>
            <select id="sel-voice-rate" class="form-select">
              <option value="0.85" ${prof.voiceRate <= 0.88 ? 'selected' : ''}>Gentle (0.85×)</option>
              <option value="0.96" ${prof.voiceRate > 0.88 && prof.voiceRate < 1.05 ? 'selected' : ''}>Natural (0.96×)</option>
              <option value="1.1" ${prof.voiceRate >= 1.05 ? 'selected' : ''}>Brisk (1.1×)</option>
            </select>
          </div>
        </div>

        <label class="toggle-item" style="margin-bottom:12px;">
          <div>
            <div class="toggle-title">🔊 Speak Jonathan's Replies Aloud</div>
            <div class="toggle-desc">Automatically read answers out loud in Smart Brain chat</div>
          </div>
          <input type="checkbox" id="chk-voice-reply-on" ${voiceEnabled ? 'checked' : ''} />
        </label>

        <div class="btn-row" style="margin-top:0;">
          <button type="button" id="btn-save-profile-v31" class="btn btn-primary" style="flex:1;">💾 Save Voice Settings</button>
          <button type="button" id="btn-test-native-tts" class="btn btn-soft">🔊 Test Voice</button>
        </div>
      </section>
    `;
  }

  function bindProfileCard(container, ctx) {
    const nameInp = container.querySelector('#inp-user-name');
    const langSel = container.querySelector('#sel-voice-lang');
    const rateSel = container.querySelector('#sel-voice-rate');
    const replyChk = container.querySelector('#chk-voice-reply-on');
    const saveBtn = container.querySelector('#btn-save-profile-v31');
    const testBtn = container.querySelector('#btn-test-native-tts');

    if (saveBtn) {
      saveBtn.addEventListener('click', () => {
        const next = {
          name: (nameInp?.value || '').trim(),
          voiceLang: langSel?.value === 'te-IN' ? 'te-IN' : 'en-IN',
          voiceRate: Number(rateSel?.value) || 0.96
        };
        writeProfile(next);
        try { localStorage.setItem(VOICE_PREF_KEY, replyChk?.checked ? '1' : '0'); } catch (_) {}
        ctx.rerender();
        ctx.showToast('🎙️ Voice & profile settings saved!');
      });
    }

    if (testBtn) {
      testBtn.addEventListener('click', async () => {
        const isTe = langSel?.value === 'te-IN';
        const nm = (nameInp?.value || '').trim() || (isTe ? 'మిత్రమా' : 'friend');
        const sample = isTe
          ? `హలో ${nm}! నేను జోనాథన్. నా వాయిస్ ఇప్పుడు స్పష్టంగా వినిపిస్తోంది.`
          : `Hello ${nm}! I am Jonathan. My native Android voice is working clearly.`;
        const ok = await speakWarm(sample, { lang: isTe ? 'te-IN' : 'en-IN', rate: Number(rateSel?.value) || 0.96 });
        if (!ok) ctx.showToast('Could not play voice — check Android TTS engine in phone Settings.');
      });
    }
  }

  /* ============================================================
     4. PUBLIC MODULE INTERFACE
     ============================================================ */
  window.JonathanModules.voice = {
    async load() {},
    getDisplayName() {
      const prof = readProfile();
      return prof.name || 'friend';
    },
    speakWarm,
    stopSpeaking,
    listenOnce,
    renderProfileCard,
    bindProfileCard,
    openTalkSheet(ctx, autoListen) {
      if (typeof window.openSmartBrainModal === 'function') {
        window.openSmartBrainModal(Boolean(autoListen));
      }
    },
    maybeShowWelcome() {}
  };
})();
