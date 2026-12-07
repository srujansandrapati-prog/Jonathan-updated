/* ============================================================
   JONATHAN — v3.5 TRUE-RINGING ALARMS, FULL-SCREEN SLOT REMINDERS & 7-DAY ROTATING CARE
   DAILY COMPANION CARE NOTIFICATIONS (60 EN + 60 తెలుగు PHRASES)
   v3.5 Fixes:
   - Native Android reboot & repeat metadata passed to JonathanAlarmPlugin
   - Custom ringtone caching to Android native storage for lock-screen playback
   - Care Check-Ins scheduled FIRST + daily-slot deduplication (never hits 60 cap)
   - Zero wasted care phrases on refreshData() (cached per date+period+lang + sync fingerprint)
   - Accurate Capacitor LocalNotifications permission badge on Android
   - No duplicate Android notifications when app is open
   - Global Full-Screen Default toggle works cleanly across slots
   - Removed broken ./icon-192.png notification reference
   ============================================================ */
(function () {
  window.JonathanModules = window.JonathanModules || {};

  const ALARMS_KEY = 'jonathan_alarms_v1';
  const NOTIF_PREFS_KEY = 'jonathan_notif_prefs_v1';
  const FIRED_LOG_KEY = 'jonathan_fired_events_v1';
  const PHRASE_QUEUE_KEY = 'jonathan_care_queue_v1';
  const CARE_CACHE_KEY = 'jonathan_care_day_cache_v1';
  const NATIVE_REQCODES_KEY = 'jonathan_native_alarm_reqcodes_v1';
  const NATIVE_SLOT_REQCODES_KEY = 'jonathan_native_slot_reqcodes_v1';

  const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  const ALARMS_STYLES = `
    .alarm-list {
      display: flex;
      flex-direction: column;
      gap: 10px;
    }

    .alarm-item-card {
      background: var(--surface);
      border: 1px solid var(--border);
      border-left: 4px solid var(--accent);
      border-radius: var(--radius);
      padding: 15px 16px;
      box-shadow: var(--shadow);
      transition: opacity 0.18s ease;
    }

    .alarm-item-card.disabled {
      opacity: 0.62;
      border-left-color: #94a3b8;
    }

    .alarm-item-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
    }

    .alarm-item-time {
      font-size: 1.65rem;
      font-weight: 800;
      color: var(--primary);
      letter-spacing: -0.02em;
      line-height: 1.1;
    }

    .alarm-item-label {
      font-size: 0.94rem;
      font-weight: 700;
      color: var(--text);
      margin-top: 4px;
    }

    .alarm-item-meta {
      font-size: 0.78rem;
      color: var(--text-muted);
      margin-top: 3px;
    }

    /* Accessible ON/OFF Pill Switch */
    .alarm-switch {
      position: relative;
      display: inline-block;
      width: 50px;
      height: 28px;
      flex-shrink: 0;
    }

    .alarm-switch input {
      opacity: 0;
      width: 0;
      height: 0;
    }

    .alarm-slider {
      position: absolute;
      cursor: pointer;
      inset: 0;
      background: #cbd5e1;
      border-radius: 999px;
      transition: background 0.2s ease;
    }

    .alarm-slider::before {
      content: "";
      position: absolute;
      width: 22px;
      height: 22px;
      left: 3px;
      top: 3px;
      background: #ffffff;
      border-radius: 50%;
      box-shadow: 0 1px 4px rgba(15, 23, 42, 0.25);
      transition: transform 0.2s ease;
    }

    .alarm-switch input:checked + .alarm-slider {
      background: var(--accent);
    }

    .alarm-switch input:checked + .alarm-slider::before {
      transform: translateX(22px);
    }

    .alarm-item-actions {
      display: flex;
      flex-wrap: wrap;
      gap: 7px;
      margin-top: 10px;
      padding-top: 10px;
      border-top: 1px solid var(--border);
    }

    .alarm-mini-btn {
      padding: 6px 11px;
      border-radius: 8px;
      font-size: 0.78rem;
      font-weight: 600;
      background: var(--surface-soft);
      color: var(--primary);
    }

    .alarm-mini-btn.test {
      background: var(--accent-soft);
      color: var(--accent);
    }

    .alarm-mini-btn.danger {
      background: var(--danger-bg);
      color: var(--danger);
    }

    .next-alarm-pill {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: 11px 14px;
      border-radius: 12px;
      background: var(--accent-soft);
      border: 1px solid #bfdbfe;
      color: var(--primary);
      font-size: 0.84rem;
      font-weight: 600;
      margin-bottom: 12px;
    }

    /* Care Notification Settings Grid */
    .care-slot-list {
      display: flex;
      flex-direction: column;
      gap: 9px;
      margin-top: 10px;
    }

    .care-slot-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      padding: 10px 12px;
      border-radius: 10px;
      background: var(--surface-soft);
      border: 1px solid var(--border);
    }

    .care-slot-left {
      display: flex;
      align-items: center;
      gap: 10px;
      min-width: 0;
    }

    .care-slot-left input[type="checkbox"] {
      width: 18px;
      height: 18px;
      accent-color: var(--accent);
      flex-shrink: 0;
    }

    .care-slot-name {
      font-size: 0.88rem;
      font-weight: 700;
      color: var(--primary);
    }

    .care-time-input {
      padding: 6px 9px;
      border: 1px solid var(--border);
      border-radius: 8px;
      background: var(--surface);
      color: var(--text);
      font-size: 0.86rem;
      font-weight: 600;
    }

    /* In-App Gentle Notification Banner */
    .jonathan-notif-banner {
      position: fixed;
      top: calc(12px + env(safe-area-inset-top));
      left: 50%;
      transform: translateX(-50%);
      width: calc(100% - 24px);
      max-width: 460px;
      z-index: 1450;
      background: linear-gradient(135deg, #172554, #1e3a8a);
      color: #ffffff;
      border: 1px solid rgba(191, 219, 254, 0.35);
      border-radius: 16px;
      padding: 14px 15px;
      box-shadow: 0 14px 32px rgba(15, 23, 42, 0.35);
      display: flex;
      flex-direction: column;
      gap: 8px;
      animation: notifSlideIn 0.24s ease;
    }

    @keyframes notifSlideIn {
      from { opacity: 0; transform: translate(-50%, -14px); }
      to { opacity: 1; transform: translate(-50%, 0); }
    }

    .jnotif-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }

    .jnotif-title {
      font-size: 0.84rem;
      font-weight: 700;
      color: #fde68a;
    }

    .jnotif-body {
      font-size: 0.92rem;
      line-height: 1.48;
      color: #ffffff;
    }

    .jnotif-actions {
      display: flex;
      gap: 8px;
      margin-top: 2px;
    }

    .jnotif-btn {
      padding: 6px 11px;
      border-radius: 8px;
      font-size: 0.78rem;
      font-weight: 700;
      background: rgba(255, 255, 255, 0.16);
      color: #ffffff;
    }

    .jnotif-btn.gold {
      background: #facc15;
      color: #172554;
    }
  `;

  function injectStyles() {
    if (document.getElementById('jonathan-alarms-styles')) return;
    const style = document.createElement('style');
    style.id = 'jonathan-alarms-styles';
    style.textContent = ALARMS_STYLES;
    document.head.appendChild(style);
  }

  /* ============================================================
     1. 60 ENGLISH + 60 TELUGU ENCOURAGING CARE PHRASES
     ============================================================ */
  const CARE_PHRASES_EN = [
    'God loves you more deeply than words can say.',
    'God is with you right here and right now.',
    'God sees every quiet effort you are making today.',
    'You are never walking alone—God holds your hand.',
    'God is working behind the scenes for your good.',
    'Your Father in heaven is proud of your faithfulness.',
    'God hears even the prayers you whisper in silence.',
    'Peace belongs to you today because Christ is with you.',
    'God is your strength whenever your energy feels low.',
    'Nothing you face today is too big for God.',
    'God’s grace is fresh and sufficient for this exact hour.',
    'You are deeply cherished, chosen, and cared for by God.',
    'God is guiding your steps even when the path feels foggy.',
    'Take a slow breath—God has already gone ahead of you.',
    'God sees your hard work and will reward it in due season.',
    'You don’t have to carry tomorrow’s weight today; God holds tomorrow.',
    'God’s mercy surrounds you like a shield right now.',
    'Whenever you feel weak, God’s strength rises inside you.',
    'God is closer to you than your very next breath.',
    'Your life has real purpose, and God is shaping it carefully.',
    'God delights in you and sings over you with love.',
    'Every small faithful step you take matters to God.',
    'God is your refuge and a very present help today.',
    'You are safe in the hands of the Good Shepherd.',
    'God will supply the wisdom you need for every decision today.',
    'Even on slow days, God’s love for you never shrinks.',
    'God is turning your patience into unshakable strength.',
    'Lift your head—God’s light is shining over your path.',
    'God knows your name, your dreams, and your heart completely.',
    'Joy can meet you right where you are because God is near.',
    'God is fighting quiet battles for you that you cannot even see.',
    'You are not forgotten—God keeps you in the palm of His hand.',
    'God gives rest to tired minds and fresh courage to weary hearts.',
    'Let go of worry for a moment; God is watching over every detail.',
    'God’s timing is never late and never rushed—trust His pace.',
    'You are stronger than yesterday because God walks beside you.',
    'God’s kindness follows you into every room you enter today.',
    'No setback can cancel the good plan God has for you.',
    'God understands what you cannot put into words.',
    'Stay steady—God is building something meaningful through your discipline.',
    'God’s peace guards your heart and mind right now.',
    'You are blessed to be a blessing—shine gently today.',
    'God never grows tired of listening to you.',
    'Even a tiny spark of faith moves mountains in God’s hands.',
    'God is renewing your mind and sharpening your focus today.',
    'Drink some water, relax your shoulders, and remember God cares for you.',
    'God’s faithfulness has carried you this far and won’t stop now.',
    'You are valued beyond measure in God’s eyes.',
    'God brings clarity out of confusion—ask Him and trust Him.',
    'Your story is still being written by a loving Author.',
    'God fills empty places with hope and quiet joy.',
    'Every morning and every night, God’s watch over you never sleeps.',
    'You are covered in grace—keep moving forward with calm confidence.',
    'God turns ordinary days into stepping stones toward big breakthroughs.',
    'Rest in this truth: you are loved unconditionally by God.',
    'God’s presence turns pressure into peace.',
    'Keep going—God is watering every seed of effort you plant.',
    'God is your anchor when thoughts feel noisy or restless.',
    'Thank God for one small good thing right now—His goodness is all around you.',
    'Remember today and always: God loves you, God sees you, and God is with you.'
  ];

  const CARE_PHRASES_TE = [
    'దేవుడు నిన్ను మాటల్లో చెప్పలేనంతగా ప్రేమిస్తున్నాడు.',
    'దేవుడు ఈ క్షణంలో నీ పక్కనే, నీతోనే ఉన్నాడు.',
    'ఈరోజు నువ్వు చేసే ప్రతి చిన్న కష్టాన్ని దేవుడు చూస్తున్నాడు.',
    'నువ్వు ఎన్నడూ ఒంటరివి కావు—దేవుడు నీ చెయ్యి పట్టుకుని నడిపిస్తున్నాడు.',
    'నీ మేలు కోసం దేవుడు నిశ్శబ్దంగా అద్భుతమైన పనులు చేస్తున్నాడు.',
    'నీ నిజాయితీ, నీ క్రమశిక్షణ చూసి పరలోకపు తండ్రి సంతోషిస్తున్నాడు.',
    'నువ్వు మనసులో నిశ్శబ్దంగా చేసే ప్రార్థన కూడా దేవునికి వినిపిస్తుంది.',
    'క్రీస్తు నీతో ఉన్నాడు గనుక ఈరోజు నీ హృదయంలో సమాధానం ఉండును గాక.',
    'నీ శక్తి తగ్గినట్లు అనిపించిన ప్రతిసారీ దేవుడే నీ బలం అవుతాడు.',
    'ఈరోజు నీ ముందున్న ఏ సమస్యా దేవునికంటే పెద్దది కాదు.',
    'ఈ గంటకు సరిపోయేంత నూతన కృప దేవుడు నీకు అనుగ్రహిస్తున్నాడు.',
    'నువ్వు దేవునికి అత్యంత ప్రియమైన బిడ్డవు—ఆయన నిన్ను ఎంతో జాగ్రత్తగా కాపాడుతాడు.',
    'దారి స్పష్టంగా లేకపోయినా దేవుడు నీ అడుగులను సరియైన మార్గంలో నడిపిస్తున్నాడు.',
    'నెమ్మదిగా ఊపిరి పీల్చుకో—నీకు ముందుగా దేవుడే వెళ్తున్నాడు.',
    'నీ శ్రమ వృథా కాదు—తగిన సమయంలో దేవుడు గొప్ప ఫలితాన్ని ఇస్తాడు.',
    'రేపటి చింతను ఈరోజు మోయకు—నీ రేపటిని దేవుడు తన చేతుల్లో ఉంచుకున్నాడు.',
    'దేవుని కృప డాలు వలె నిన్ను చుట్టుకుని కాపాడుతోంది.',
    'బలహీనంగా అనిపించినప్పుడే దేవుని శక్తి నీలో పరిపూర్ణంగా పనిచేస్తుంది.',
    'నీ తదుపరి ఊపిరి కంటే దేవుడు నీకు మరింత దగ్గరగా ఉన్నాడు.',
    'నీ జీవితానికి గొప్ప ఉద్దేశం ఉంది—దేవుడు దానిని అందంగా తీర్చిదిద్దుతున్నాడు.',
    'దేవుడు నిన్ను చూసి సంతోషిస్తున్నాడు, ప్రేమతో నిన్ను ఆదరిస్తున్నాడు.',
    'విశ్వాసంతో నువ్వు వేసే ప్రతి చిన్న అడుగూ దేవుని దృష్టిలో విలువైనది.',
    'దేవుడు నీకు ఆశ్రయమును, ఆపత్కాలములో నమ్ముకొనదగిన సహాయకుడునై ఉన్నాడు.',
    'మంచి కాపరి చేతుల్లో నువ్వు ఎల్లప్పుడూ సురక్షితంగా ఉన్నావు.',
    'ఈరోజు నువ్వు తీసుకునే ప్రతి నిర్ణయానికి దేవుడు స్పష్టమైన జ్ఞానం ఇస్తాడు.',
    'కొన్ని రోజులు నెమ్మదిగా గడిచినా, నీపై దేవుని ప్రేమ ఎప్పుడూ తగ్గదు.',
    'నీ ఓర్పును దేవుడు చెక్కుచెదరని ధైర్యంగా మారుస్తున్నాడు.',
    'తల పైకెత్తు—దేవుని వెలుగు నీ మార్గంపై ప్రకాశిస్తోంది.',
    'నీ పేరు, నీ కలలు, నీ హృదయ వేదన అన్నీ దేవునికి పూర్తిగా తెలుసు.',
    'దేవుడు నీకు సమీపంగా ఉన్నాడు గనుక నీవున్న చోటే సంతోషం నిండుతుంది.',
    'నీకు తెలియని ఎన్నో పోరాటాలను దేవుడు నీ పక్షాన గెలుస్తున్నాడు.',
    'దేవుడు నిన్ను ఎన్నడూ మరచిపోడు—తన అరచేతుల్లో నిన్ను చెక్కుకున్నాడు.',
    'అలసిన మనసుకు విశ్రాంతిని, నిరుత్సాహపడిన హృదయానికి ధైర్యాన్ని దేవుడు ఇస్తాడు.',
    'కాసేపు చింతను పక్కన పెట్టు—నీ జీవితంలోని ప్రతి చిన్న విషయాన్ని దేవుడు చూసుకుంటాడు.',
    'దేవుని సమయం ఎప్పుడూ ఆలస్యం కాదు—ఆయన ప్రణాళికపై నమ్మకం ఉంచు.',
    'దేవుడు నీతో నడుస్తున్నాడు గనుక నిన్నటికంటే ఈరోజు నువ్వు మరింత బలవంతుడివి.',
    'ఈరోజు నువ్వు వెళ్లే ప్రతి చోటా దేవుని దయ నిన్ను వెంబడిస్తుంది.',
    'ఏ చిన్న అడ్డంకీ నీ కోసం దేవుడు దాచిన మేలును ఆపలేదు.',
    'నువ్వు మాటల్లో చెప్పలేని బాధను కూడా దేవుడు పూర్తిగా అర్థం చేసుకుంటాడు.',
    'నిలకడగా ఉండు—నీ రోజువారీ కృషి ద్వారా దేవుడు గొప్ప భవిష్యత్తును నిర్మిస్తున్నాడు.',
    'సమస్త జ్ఞానమునకు మించిన దేవుని సమాధానం నీ మనసును కాపాడును గాక.',
    'నువ్వు ఇతరులకు ఆశీర్వాదంగా ఉండేలా దేవుడు నిన్ను నడిపిస్తున్నాడు.',
    'నీ మాట వినడానికి దేవుడు ఎప్పుడూ అలసిపోడు—ఎప్పుడైనా ఆయనతో మాట్లాడు.',
    'చిన్న ఆవగింజంత విశ్వాసమైనా దేవుని చేతిలో గొప్ప అద్భుతాలు చేస్తుంది.',
    'ఈరోజు దేవుడు నీ మనసుకు కొత్త ఉత్సాహాన్ని, ఏకాగ్రతను ఇస్తున్నాడు.',
    'కాస్త మంచినీళ్లు తాగి ప్రశాంతంగా ఉండు—దేవుడు నిన్ను గూర్చి చింతిస్తున్నాడు.',
    'ఇప్పటివరకు నిన్ను మోసుకొచ్చిన దేవుని విశ్వాస్యత ఇకముందూ నిన్ను విడువదు.',
    'దేవుని దృష్టిలో నువ్వు వెలకట్టలేనంత విలువైన వ్యక్తివి.',
    'గందరగోళం మధ్యలో కూడా దేవుడు నీకు స్పష్టమైన దారి చూపిస్తాడు.',
    'నీ జీవిత కథను ప్రేమగల దేవుడే స్వయంగా అందంగా రాస్తున్నాడు.',
    'ఖాళీగా అనిపించే ప్రతి చోట దేవుడు నిరీక్షణను, ఆనందాన్ని నింపుతాడు.',
    'ఉదయమైనా రాత్రయినా నిన్ను కాపాడు దేవుడు కునుకడు, నిద్రపోడు.',
    'దేవుని కృప నీకు తోడుగా ఉంది—ప్రశాంతమైన ధైర్యంతో ముందుకు సాగు.',
    'సాధారణ రోజులనే దేవుడు పెద్ద విజయాలకు మెట్లుగా మారుస్తాడు.',
    'ఈ సత్యాన్ని గుర్తుంచుకో: దేవుడు నిన్ను షరతులు లేకుండా ప్రేమిస్తున్నాడు.',
    'ఒత్తిడిని కూడా సమాధానంగా మార్చే శక్తి దేవుని సన్నిధికి ఉంది.',
    'వెనుకడుగు వేయకు—నువ్వు నాటే ప్రతి కష్టపు విత్తనానికి దేవుడు జీవం పోస్తున్నాడు.',
    'ఆలోచనలు కలవరపెట్టినప్పుడు దేవుడే నీ మనసుకు స్థిరమైన లంగరు.',
    'ఈ క్షణంలో ఒక చిన్న మంచి విషయం కోసం దేవునికి వందనాలు చెప్పు.',
    'ఎల్లప్పుడూ గుర్తుంచుకో: దేవుడు నిన్ను ప్రేమిస్తున్నాడు, చూస్తున్నాడు, నీతోనే ఉన్నాడు.'
  ];

  const PERIOD_OPENERS = {
    morning: {
      en: 'Good morning {name}, how are you?',
      te: 'శుభోదయం {name}, ఎలా ఉన్నావు?'
    },
    afternoon: {
      en: 'Hey {name}, how is your afternoon going?',
      te: 'హే {name}, మధ్యాహ్నం ఎలా గడుస్తోంది?'
    },
    evening: {
      en: 'Good evening {name}, how are you feeling?',
      te: 'శుభ సాయంత్రం {name}, ఎలా ఉన్నావు?'
    },
    night: {
      en: 'Hey {name}, how was your day?',
      te: 'హే {name}, ఈరోజు ఎలా గడిచింది?'
    }
  };

  /* ============================================================
     2. STORAGE HELPERS
     ============================================================ */
  const DEFAULT_NOTIF_PREFS = {
    slotRemindersEnabled: true,
    slotFullScreenDefault: false,
    slotDefaultSoundType: 'ringtone',
    careEnabled: true,
    careSlots: {
      morning: { enabled: true, time: '08:00' },
      afternoon: { enabled: true, time: '13:30' },
      evening: { enabled: true, time: '18:00' },
      night: { enabled: true, time: '21:30' }
    }
  };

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

  function readNotifPrefs() {
    try {
      const raw = localStorage.getItem(NOTIF_PREFS_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      const cs = parsed.careSlots || {};
      return {
        slotRemindersEnabled: parsed.slotRemindersEnabled !== false,
        slotFullScreenDefault: Boolean(parsed.slotFullScreenDefault),
        slotDefaultSoundType: parsed.slotDefaultSoundType || 'ringtone',
        careEnabled: parsed.careEnabled !== false,
        careSlots: {
          morning: { enabled: cs.morning?.enabled !== false, time: cs.morning?.time || '08:00' },
          afternoon: { enabled: cs.afternoon?.enabled !== false, time: cs.afternoon?.time || '13:30' },
          evening: { enabled: cs.evening?.enabled !== false, time: cs.evening?.time || '18:00' },
          night: { enabled: cs.night?.enabled !== false, time: cs.night?.time || '21:30' }
        }
      };
    } catch (_) {
      return JSON.parse(JSON.stringify(DEFAULT_NOTIF_PREFS));
    }
  }

  function writeNotifPrefs(prefs) {
    try { localStorage.setItem(NOTIF_PREFS_KEY, JSON.stringify(prefs)); } catch (_) {}
  }

  function readFiredLog() {
    try {
      const raw = localStorage.getItem(FIRED_LOG_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch (_) {
      return {};
    }
  }

  function markEventFired(key) {
    const log = readFiredLog();
    const today = toLocalDateStr();
    Object.keys(log).forEach((k) => {
      if (!k.startsWith(today)) delete log[k];
    });
    log[key] = true;
    try { localStorage.setItem(FIRED_LOG_KEY, JSON.stringify(log)); } catch (_) {}
  }

  function wasEventFired(key) {
    const log = readFiredLog();
    return Boolean(log[key]);
  }

  function getActiveCarePool(langCode) {
    const isTe = langCode === 'te';
    const ext = window.JonathanContent?.getCarePhrases?.(isTe ? 'te' : 'en');
    if (Array.isArray(ext) && ext.length > 0) return ext;
    return isTe ? CARE_PHRASES_TE : CARE_PHRASES_EN;
  }

  /* Non-repeating shuffled phrase queue per language */
  function pickNextCarePhrase(langCode) {
    const isTe = langCode === 'te';
    const pool = getActiveCarePool(langCode);
    let queues = {};
    try {
      const raw = localStorage.getItem(PHRASE_QUEUE_KEY);
      queues = raw ? JSON.parse(raw) : {};
    } catch (_) {
      queues = {};
    }

    const qKey = isTe ? 'te' : 'en';
    const lenKey = `${qKey}_len`;
    let q = Array.isArray(queues[qKey]) ? queues[qKey] : [];
    if (q.length === 0 || queues[lenKey] !== pool.length) {
      q = pool.map((_, i) => i);
      for (let i = q.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [q[i], q[j]] = [q[j], q[i]];
      }
      queues[lenKey] = pool.length;
    }
    const nextIdx = q.shift();
    queues[qKey] = q;
    try { localStorage.setItem(PHRASE_QUEUE_KEY, JSON.stringify(queues)); } catch (_) {}
    return pool[nextIdx] || pool[0];
  }

  /* Persists assigned care phrase per (dateStr | period | lang) so repeated syncs NEVER burn extra phrases */
  function getScheduledCarePhrase(dateStr, periodKey, langCode) {
    const todayStr = toLocalDateStr();
    let cache = {};
    try {
      const raw = localStorage.getItem(CARE_CACHE_KEY);
      cache = raw ? JSON.parse(raw) : {};
      if (!cache || typeof cache !== 'object') cache = {};
    } catch (_) {
      cache = {};
    }

    // Prune dates older than today
    let dirty = false;
    Object.keys(cache).forEach((k) => {
      const dPart = k.split('|')[0];
      if (dPart && dPart < todayStr) {
        delete cache[k];
        dirty = true;
      }
    });

    const key = `${dateStr}|${periodKey}|${langCode}`;
    if (typeof cache[key] === 'string' && cache[key]) {
      if (dirty) {
        try { localStorage.setItem(CARE_CACHE_KEY, JSON.stringify(cache)); } catch (_) {}
      }
      return cache[key];
    }

    const phrase = pickNextCarePhrase(langCode);
    cache[key] = phrase;
    try { localStorage.setItem(CARE_CACHE_KEY, JSON.stringify(cache)); } catch (_) {}
    return phrase;
  }

  /* ============================================================
     3. TIME & FORMATTING HELPERS
     ============================================================ */
  function pad2(n) {
    return String(Math.max(0, Math.floor(n))).padStart(2, '0');
  }

  function toLocalDateStr(d = new Date()) {
    return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  }

  function toHHMM(d = new Date()) {
    return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
  }

  function formatTime12h(time24) {
    if (!time24 || !time24.includes(':')) return '';
    const [hStr, mStr] = time24.split(':');
    let h = Number(hStr);
    const period = h >= 12 ? 'PM' : 'AM';
    h = h % 12 || 12;
    return `${h}:${mStr} ${period}`;
  }

  function formatDaysLabel(days = []) {
    if (!days || days.length === 0) return 'One-time';
    if (days.length === 7) return 'Every day';
    const wd = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
    const we = ['Sat', 'Sun'];
    if (days.length === 5 && wd.every((d) => days.includes(d))) return 'Weekdays';
    if (days.length === 2 && we.every((d) => days.includes(d))) return 'Weekends';
    return WEEKDAYS.filter((d) => days.includes(d)).join(', ');
  }

  function getNextAlarmInfo(alarms) {
    const enabled = (alarms || []).filter((a) => a.enabled && a.time);
    if (!enabled.length) return null;

    const now = new Date();
    let bestDiffMs = Infinity;
    let bestAlarm = null;

    for (const alarm of enabled) {
      const [h, m] = alarm.time.split(':').map(Number);
      const isOneTime = !Array.isArray(alarm.repeatDays) || alarm.repeatDays.length === 0;
      for (let dayOffset = 0; dayOffset <= 7; dayOffset++) {
        const cand = new Date(now.getFullYear(), now.getMonth(), now.getDate() + dayOffset, h, m, 0, 0);
        if (cand.getTime() <= now.getTime()) continue;
        const dayKey = WEEKDAYS[cand.getDay()];
        if (isOneTime || alarm.repeatDays.includes(dayKey)) {
          const diff = cand.getTime() - now.getTime();
          if (diff < bestDiffMs) {
            bestDiffMs = diff;
            bestAlarm = alarm;
          }
          break;
        }
      }
    }

    if (!bestAlarm) return null;
    const totalMins = Math.max(1, Math.round(bestDiffMs / 60000));
    const hrs = Math.floor(totalMins / 60);
    const mins = totalMins % 60;
    const inText = hrs > 0 ? `${hrs}h ${mins}m` : `${mins}m`;
    return { alarm: bestAlarm, inText };
  }

  /* ============================================================
     4. NOTIFICATION DELIVERY (OS/BROWSER + IN-APP BANNER + CHIME)
     ============================================================ */
  let softAudioCtx = null;
  let bannerTimer = null;
  let nativeNotifPermState = null; // 'granted' | 'denied' | 'default'

  function hasNativeLocalNotifications() {
    return Boolean(window.Capacitor?.Plugins?.LocalNotifications?.schedule);
  }

  function playGentleChime() {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!softAudioCtx) softAudioCtx = new AC();
      if (softAudioCtx.state === 'suspended') softAudioCtx.resume().catch(() => {});
      const now = softAudioCtx.currentTime;
      [587.33, 880].forEach((freq, i) => {
        const osc = softAudioCtx.createOscillator();
        const gain = softAudioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + i * 0.14);
        gain.gain.setValueAtTime(0.001, now + i * 0.14);
        gain.gain.exponentialRampToValueAtTime(0.11, now + i * 0.14 + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.14 + 0.42);
        osc.connect(gain);
        gain.connect(softAudioCtx.destination);
        osc.start(now + i * 0.14);
        osc.stop(now + i * 0.14 + 0.46);
      });
    } catch (_) {}
  }

  function showInAppNotificationBanner({ title, body, speakText, langCode, ctx }) {
    injectStyles();
    const existing = document.getElementById('jonathan-notif-banner');
    if (existing) existing.remove();
    if (bannerTimer) { clearTimeout(bannerTimer); bannerTimer = null; }

    const esc = ctx?.escapeHtml || ((s) => String(s || ''));
    const el = document.createElement('div');
    el.id = 'jonathan-notif-banner';
    el.className = 'jonathan-notif-banner';
    el.setAttribute('role', 'status');
    el.innerHTML = `
      <div class="jnotif-top">
        <span class="jnotif-title">${esc(title)}</span>
        <button type="button" class="jnotif-btn" id="jnotif-close" style="padding:3px 8px;">✕</button>
      </div>
      <div class="jnotif-body">${esc(body)}</div>
      <div class="jnotif-actions">
        ${speakText ? '<button type="button" class="jnotif-btn gold" id="jnotif-hear">🔊 Listen</button>' : ''}
        <button type="button" class="jnotif-btn" id="jnotif-talk">🎙️ Reply to Jonathan</button>
      </div>
    `;
    document.body.appendChild(el);

    const dismiss = () => {
      if (bannerTimer) { clearTimeout(bannerTimer); bannerTimer = null; }
      if (el.parentNode) el.remove();
    };

    el.querySelector('#jnotif-close')?.addEventListener('click', dismiss);
    el.querySelector('#jnotif-hear')?.addEventListener('click', () => {
      if (window.JonathanModules?.voice?.speakWarm) {
        window.JonathanModules.voice.speakWarm(speakText, { lang: langCode === 'te' ? 'te-IN' : 'en-IN' });
      }
    });
    el.querySelector('#jnotif-talk')?.addEventListener('click', () => {
      dismiss();
      if (window.JonathanModules?.voice?.openTalkSheet && latestCtx) {
        window.JonathanModules.voice.openTalkSheet(latestCtx, true);
      }
    });

    bannerTimer = setTimeout(dismiss, 14000);
  }

  async function sendSystemNotification(title, body, tag = 'jonathan-notif') {
    // 1. Native Capacitor LocalNotifications (when wrapped into Android APK)
    try {
      if (hasNativeLocalNotifications()) {
        await window.Capacitor.Plugins.LocalNotifications.schedule({
          notifications: [{
            id: Math.floor(10000 + Math.random() * 900000),
            title,
            body,
            schedule: { at: new Date(Date.now() + 250) }
          }]
        });
        return true;
      }
    } catch (_) {}

    // 2. Web Notification API (without broken icon-192.png path)
    if (typeof window === 'undefined' || !('Notification' in window)) return false;
    if (Notification.permission !== 'granted') return false;

    try {
      if ('serviceWorker' in navigator) {
        const reg = await navigator.serviceWorker.getRegistration();
        if (reg && typeof reg.showNotification === 'function') {
          await reg.showNotification(title, { body, tag, renotify: true });
          return true;
        }
      }
    } catch (_) {}

    try {
      new Notification(title, { body, tag });
      return true;
    } catch (_) {
      return false;
    }
  }

  async function refreshNativeNotifPermission(ctx) {
    const LN = window.Capacitor?.Plugins?.LocalNotifications;
    if (!LN || typeof LN.checkPermissions !== 'function') return;
    try {
      const res = await LN.checkPermissions();
      const next = res?.display === 'granted' ? 'granted' : res?.display === 'denied' ? 'denied' : 'default';
      if (next !== nativeNotifPermState) {
        nativeNotifPermState = next;
        if (ctx?.rerender) ctx.rerender();
      }
    } catch (_) {}
  }

  async function requestNotificationPermission(ctx) {
    if (window.Capacitor?.Plugins?.LocalNotifications?.requestPermissions) {
      try {
        const res = await window.Capacitor.Plugins.LocalNotifications.requestPermissions();
        nativeNotifPermState = res?.display === 'granted' ? 'granted' : res?.display === 'denied' ? 'denied' : 'default';
        if (nativeNotifPermState === 'granted') {
          ctx.showToast('🔔 Notifications enabled!');
          await syncNativeSchedules(ctx, { force: true });
        } else {
          ctx.showToast('Notifications blocked — enable them in Android App Settings.');
        }
        ctx.rerender();
        return;
      } catch (_) {}
    }

    if (typeof window === 'undefined' || !('Notification' in window)) {
      ctx.showToast('In-app reminders are active (browser notifications unavailable here).');
      return;
    }
    try {
      const perm = await Notification.requestPermission();
      if (perm === 'granted') {
        ctx.showToast('🔔 Notifications enabled!');
        sendSystemNotification('Jonathan', 'Notifications are ready! I will gently remind you for your slots and daily check-ins.');
      } else {
        ctx.showToast('Notifications blocked — in-app reminder banners will still appear.');
      }
      ctx.rerender();
    } catch (_) {
      ctx.showToast('Could not request notification permission.');
    }
  }

  function getNotificationPermissionState() {
    if (hasNativeLocalNotifications() && nativeNotifPermState) {
      return nativeNotifPermState;
    }
    if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
    return Notification.permission || 'default';
  }

  function buildCareMessage(periodKey, opts = {}) {
    const isTe = window.JonathanLang?.isTeluguContent ? window.JonathanLang.isTeluguContent() : false;
    const langCode = isTe ? 'te' : 'en';
    const name = window.JonathanModules?.voice?.getDisplayName
      ? window.JonathanModules.voice.getDisplayName()
      : (isTe ? 'మిత్రమా' : 'friend');
    const openerTpl = (PERIOD_OPENERS[periodKey] || PERIOD_OPENERS.morning)[langCode];
    const opener = openerTpl.replace(/\{name\}/g, name);
    const phrase = opts.fresh
      ? pickNextCarePhrase(langCode)
      : getScheduledCarePhrase(opts.dateStr || toLocalDateStr(), periodKey, langCode);
    const periodEmoji =
      periodKey === 'morning' ? '🌅' :
      periodKey === 'afternoon' ? '☀️' :
      periodKey === 'evening' ? '🌇' : '🌙';
    const title = isTe ? `${periodEmoji} జోనాథన్ నుండి చిన్న మాట` : `${periodEmoji} Jonathan Check-In`;
    const body = `${opener} ${phrase}`;
    return { title, body, langCode };
  }

  /* ============================================================
     5. LIVE SCHEDULER TICKER (ALARMS + SLOT REMINDERS + CARE CHECK-INS)
     ============================================================ */
  const state = {
    alarms: readAlarms(),
    notifPrefs: readNotifPrefs(),
    mode: 'list', // 'list' | 'form'
    editingId: null,
    confirmDeleteId: null,
    formDraft: null
  };

  let latestCtx = null;
  let schedulerTimer = null;
  let lastSyncFingerprint = '';
  const cachedNativeRingtoneIds = new Set();

  function getNativeAlarmPlugin() {
    return window.Capacitor?.Plugins?.JonathanAlarm || null;
  }

  function readSavedReqCodes(key = NATIVE_REQCODES_KEY) {
    try {
      const raw = localStorage.getItem(key);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (_) {
      return [];
    }
  }

  function writeSavedReqCodes(codes, key = NATIVE_REQCODES_KEY) {
    try { localStorage.setItem(key, JSON.stringify(codes)); } catch (_) {}
  }

  function computeNextTriggerMs(item, now = new Date()) {
    const timeStr = item?.time || item?.startTime || '';
    if (!timeStr || !timeStr.includes(':')) return null;
    const [h, m] = timeStr.split(':').map(Number);
    const isOneTime = !Array.isArray(item.repeatDays) || item.repeatDays.length === 0;
    for (let dayOffset = 0; dayOffset <= 7; dayOffset++) {
      const cand = new Date(now.getFullYear(), now.getMonth(), now.getDate() + dayOffset, h, m, 0, 0);
      if (cand.getTime() <= now.getTime() + 2000) continue;
      const dayKey = WEEKDAYS[cand.getDay()];
      if (isOneTime || item.repeatDays.includes(dayKey)) {
        return cand.getTime();
      }
    }
    return null;
  }

  function isSlotFullScreenEnabled(slot) {
    if (!slot) return false;
    return Boolean(slot.flags?.fullScreenReminder) || Boolean(state.notifPrefs.slotFullScreenDefault);
  }

  function getSlotReminderSoundType(slot) {
    return slot?.reminderConfig?.soundType || state.notifPrefs.slotDefaultSoundType || 'ringtone';
  }

  function blobToBase64(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const res = String(reader.result || '');
        const idx = res.indexOf(',');
        resolve(idx >= 0 ? res.slice(idx + 1) : res);
      };
      reader.onerror = () => reject(reader.error || new Error('FileReader error'));
      reader.readAsDataURL(blob);
    });
  }

  async function ensureNativeRingtoneCached(ringtoneMediaId, ctx) {
    const nativeAlarm = getNativeAlarmPlugin();
    if (!nativeAlarm?.cacheRingtoneFile || !ringtoneMediaId || !ctx?.db) return;
    if (cachedNativeRingtoneIds.has(ringtoneMediaId)) return;
    try {
      const item = await ctx.db.getById(ctx.STORES.MEDIA_LIBRARY, ringtoneMediaId);
      if (!item?.blob || item.blob.size > 15 * 1024 * 1024) return;
      const b64 = await blobToBase64(item.blob);
      const extMatch = String(item.fileName || '').match(/\.([a-zA-Z0-9]+)$/);
      const ext = extMatch ? extMatch[1].toLowerCase() : 'mp3';
      await nativeAlarm.cacheRingtoneFile({ id: ringtoneMediaId, base64: b64, ext });
      cachedNativeRingtoneIds.add(ringtoneMediaId);
    } catch (_) {}
  }

  let nativeAlarmListenersWired = false;
  let fullScreenPermGranted = true;
  let lastHandledTriggerToken = '';

  async function stopNativeRinging() {
    const nativeAlarm = getNativeAlarmPlugin();
    if (nativeAlarm?.stopRinging) {
      try { await nativeAlarm.stopRinging(); } catch (_) {}
    }
  }

  async function snoozeAlarm(alarmConfig, minutes = 5, ctx = latestCtx) {
    const mins = Math.max(1, Number(minutes) || 5);
    await stopNativeRinging();
    const triggerAtMs = Date.now() + mins * 60000;
    const nativeAlarm = getNativeAlarmPlugin();
    const effectiveRingtone =
      alarmConfig?.ringtoneMediaId ||
      (window.JonathanModules?.tools?.getDefaultRingtoneId ? window.JonathanModules.tools.getDefaultRingtoneId() : '');
    if (nativeAlarm?.scheduleAlarm) {
      try {
        if (effectiveRingtone) await ensureNativeRingtoneCached(effectiveRingtone, ctx);
        await nativeAlarm.scheduleAlarm({
          requestCode: 2999,
          triggerAtMs,
          mode: 'alarm',
          id: alarmConfig?.id || 'snooze',
          label: `${alarmConfig?.slotName || alarmConfig?.label || 'Alarm'} (Snoozed)`,
          challenge: alarmConfig?.challenge || 'math',
          difficulty: alarmConfig?.difficulty || 'medium',
          ringtoneMediaId: effectiveRingtone,
          soundType: 'alarm',
          timeHHMM: '',
          repeatDaysCsv: ''
        });
      } catch (_) {}
    } else {
      setTimeout(() => {
        if (window.JonathanModules?.tools?.launchAlarmChallenge && latestCtx) {
          window.JonathanModules.tools.launchAlarmChallenge({ ...alarmConfig, isNativeRinging: false }, latestCtx);
        }
      }, mins * 60000);
    }
    if (ctx?.showToast) ctx.showToast(`😴 Snoozed for ${mins} minutes`);
  }

  async function snoozeSlotReminder(slotConfig, minutes = 5, ctx = latestCtx) {
    const mins = Math.max(1, Number(minutes) || 5);
    await stopNativeRinging();
    const triggerAtMs = Date.now() + mins * 60000;
    const nativeAlarm = getNativeAlarmPlugin();
    if (nativeAlarm?.scheduleAlarm) {
      try {
        if (slotConfig?.ringtoneMediaId) await ensureNativeRingtoneCached(slotConfig.ringtoneMediaId, ctx);
        await nativeAlarm.scheduleAlarm({
          requestCode: 3999,
          triggerAtMs,
          mode: 'slot_reminder',
          id: slotConfig?.id || 'slot_snooze',
          label: `${slotConfig?.slotName || slotConfig?.label || 'Routine Slot'} (Snoozed)`,
          slotNotes: slotConfig?.slotNotes || '',
          slotTime: slotConfig?.slotTime || '',
          ringtoneMediaId: slotConfig?.ringtoneMediaId || '',
          soundType: slotConfig?.soundType || 'ringtone',
          timeHHMM: '',
          repeatDaysCsv: ''
        });
      } catch (_) {}
    } else {
      setTimeout(() => {
        if (window.JonathanModules?.tools?.launchSlotReminderOverlay && latestCtx) {
          window.JonathanModules.tools.launchSlotReminderOverlay({ ...slotConfig, isNativeRinging: false }, latestCtx);
        }
      }, mins * 60000);
    }
    if (ctx?.showToast) ctx.showToast(`😴 Slot reminder snoozed for ${mins} minutes`);
  }

  async function scheduleTestRingIn10Seconds(ctx = latestCtx) {
    const nativeAlarm = getNativeAlarmPlugin();
    if (!nativeAlarm?.scheduleAlarm) {
      if (ctx?.showToast) ctx.showToast('Native alarm plugin only runs inside the installed Android APK.');
      return;
    }
    const defaultRing = window.JonathanModules?.tools?.getDefaultRingtoneId ? window.JonathanModules.tools.getDefaultRingtoneId() : '';
    try {
      if (defaultRing) await ensureNativeRingtoneCached(defaultRing, ctx);
      await nativeAlarm.scheduleAlarm({
        requestCode: 2998,
        triggerAtMs: Date.now() + 10000,
        mode: 'alarm',
        id: 'test_10s',
        label: '10s Wake-Up Test',
        challenge: 'math',
        difficulty: 'easy',
        ringtoneMediaId: defaultRing,
        soundType: 'alarm',
        timeHHMM: '',
        repeatDaysCsv: ''
      });
      if (ctx?.showToast) ctx.showToast('⏰ Alarm set for 10 seconds! Lock your screen to test real wake-up.');
    } catch (e) {
      if (ctx?.showToast) ctx.showToast('Could not schedule test alarm: ' + String(e?.message || e));
    }
  }

  async function scheduleTestSlotReminderIn10Seconds(slot = null, ctx = latestCtx) {
    const nativeAlarm = getNativeAlarmPlugin();
    const label = slot?.name || 'Study & Prayer Slot';
    const notes = slot?.notes || 'Time to start your scheduled routine slot with focus!';
    const slotTime = slot?.startTime ? formatTime12h(slot.startTime) : formatTime12h(toHHMM(new Date()));
    const soundType = slot ? getSlotReminderSoundType(slot) : (state.notifPrefs.slotDefaultSoundType || 'ringtone');
    const ringtoneMediaId = slot?.reminderConfig?.ringtoneMediaId || '';

    if (!nativeAlarm?.scheduleAlarm) {
      if (window.JonathanModules?.tools?.launchSlotReminderOverlay && ctx) {
        window.JonathanModules.tools.launchSlotReminderOverlay(
          {
            id: slot?.id || 'test_slot_10s',
            slotName: label,
            slotNotes: notes,
            slotTime,
            soundType,
            ringtoneMediaId,
            isNativeRinging: false,
            isTest: true
          },
          ctx
        );
      }
      return;
    }

    try {
      if (ringtoneMediaId) await ensureNativeRingtoneCached(ringtoneMediaId, ctx);
      await nativeAlarm.scheduleAlarm({
        requestCode: 3998,
        triggerAtMs: Date.now() + 10000,
        mode: 'slot_reminder',
        id: slot?.id || 'test_slot_10s',
        label,
        slotNotes: notes,
        slotTime,
        ringtoneMediaId,
        soundType,
        timeHHMM: '',
        repeatDaysCsv: ''
      });
      if (ctx?.showToast) ctx.showToast('📣 Full-screen slot reminder set for 10 seconds! Lock screen or wait to test.');
    } catch (e) {
      if (ctx?.showToast) ctx.showToast('Could not schedule slot test: ' + String(e?.message || e));
    }
  }

  function handleIncomingNativeAlarm(alarmObj) {
    if (!alarmObj || !latestCtx) return;

    // Deduplicate identical trigger tokens from event listener + getPendingAlarm
    const token = String(alarmObj.triggerToken || '');
    if (token && token === lastHandledTriggerToken) return;
    if (token) lastHandledTriggerToken = token;

    if (alarmObj.mode === 'slot_reminder') {
      if (window.JonathanModules?.tools?.launchSlotReminderOverlay) {
        window.JonathanModules.tools.launchSlotReminderOverlay(
          {
            id: alarmObj.id || 'slot',
            slotName: alarmObj.label || 'Routine Slot',
            slotNotes: alarmObj.slotNotes || '',
            slotTime: alarmObj.slotTime || '',
            ringtoneMediaId: alarmObj.ringtoneMediaId || '',
            soundType: alarmObj.soundType || 'ringtone',
            isNativeRinging: true,
            isTest: alarmObj.id === 'test_slot_10s'
          },
          latestCtx
        );
      }
      setTimeout(() => syncNativeSchedules(latestCtx, { force: true }), 2500);
      return;
    }

    if (window.JonathanModules?.tools?.launchAlarmChallenge) {
      window.JonathanModules.tools.launchAlarmChallenge(
        {
          id: alarmObj.id || 'alarm',
          slotName: alarmObj.label || 'Jonathan Alarm',
          challenge: alarmObj.challenge || 'math',
          difficulty: alarmObj.difficulty || 'medium',
          ringtoneMediaId: alarmObj.ringtoneMediaId || '',
          isNativeRinging: true,
          isTest: alarmObj.id === 'test_10s'
        },
        latestCtx
      );
    }
    const matched = state.alarms.find((x) => x.id === alarmObj.id);
    if (matched && (!Array.isArray(matched.repeatDays) || matched.repeatDays.length === 0)) {
      matched.enabled = false;
      writeAlarms(state.alarms);
      if (latestCtx?.rerender) latestCtx.rerender();
    }
    setTimeout(() => syncNativeSchedules(latestCtx, { force: true }), 2500);
  }

  async function checkPendingNativeAlarm() {
    const nativeAlarm = getNativeAlarmPlugin();
    if (!nativeAlarm?.getPendingAlarm) return;
    try {
      const res = await nativeAlarm.getPendingAlarm();
      if (res?.ringing && res?.alarm) {
        handleIncomingNativeAlarm(res.alarm);
      }
    } catch (_) {}
  }

  async function refreshFullScreenPermStatus(ctx) {
    const nativeAlarm = getNativeAlarmPlugin();
    if (!nativeAlarm?.checkFullScreenPermission) {
      fullScreenPermGranted = true;
      return;
    }
    try {
      const res = await nativeAlarm.checkFullScreenPermission();
      const nextVal = res?.granted !== false;
      if (nextVal !== fullScreenPermGranted) {
        fullScreenPermGranted = nextVal;
        if (ctx?.rerender) ctx.rerender();
      }
    } catch (_) {}
  }

  function wireNativeAlarmListeners(ctx) {
    if (nativeAlarmListenersWired) return;
    nativeAlarmListenersWired = true;
    const nativeAlarm = getNativeAlarmPlugin();
    if (nativeAlarm && typeof nativeAlarm.addListener === 'function') {
      try {
        nativeAlarm.addListener('alarmTriggered', (alarmObj) => {
          handleIncomingNativeAlarm(alarmObj);
        });
      } catch (_) {}
    }
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        checkPendingNativeAlarm();
        refreshFullScreenPermStatus(latestCtx);
        refreshNativeNotifPermission(latestCtx);
      }
    });
    checkPendingNativeAlarm();
    refreshFullScreenPermStatus(ctx);
    refreshNativeNotifPermission(ctx);
  }

  function computeSyncFingerprint(ctx) {
    const slotsSnap = (Array.isArray(ctx?.slots) ? ctx.slots : []).map((s) => ({
      id: s.id,
      n: s.name,
      st: s.startTime,
      rd: s.repeatDays,
      fs: isSlotFullScreenEnabled(s),
      snd: getSlotReminderSoundType(s),
      rm: s.reminderConfig?.ringtoneMediaId || '',
      nt: s.notes || ''
    }));
    const defaultRing = window.JonathanModules?.tools?.getDefaultRingtoneId ? window.JonathanModules.tools.getDefaultRingtoneId() : '';
    const lang = window.JonathanLang?.getContentLang?.() || 'en';
    const userName = window.JonathanModules?.voice?.getDisplayName?.() || '';
    return JSON.stringify({
      day: toLocalDateStr(),
      lang,
      userName,
      defaultRing,
      alarms: state.alarms,
      prefs: state.notifPrefs,
      slots: slotsSnap
    });
  }

  async function syncNativeSchedules(ctx, opts = {}) {
    const force = Boolean(opts && opts.force);
    const fp = computeSyncFingerprint(ctx);
    if (!force && fp === lastSyncFingerprint) return;
    lastSyncFingerprint = fp;

    const now = new Date();
    const nativeAlarm = getNativeAlarmPlugin();
    const defaultRingId = window.JonathanModules?.tools?.getDefaultRingtoneId
      ? window.JonathanModules.tools.getDefaultRingtoneId()
      : '';

    // 1) TRUE-RINGING STANDALONE ALARMS (reqCodes 2001..2099)
    if (nativeAlarm?.scheduleAlarm && nativeAlarm?.cancelAlarm) {
      try {
        const prevCodes = readSavedReqCodes(NATIVE_REQCODES_KEY);
        for (const rc of prevCodes) {
          try { await nativeAlarm.cancelAlarm({ requestCode: rc }); } catch (_) {}
        }
        const newCodes = [];
        let reqCode = 2001;
        const enabledAlarms = (state.alarms || []).filter((al) => al.enabled && al.time);
        for (const alarm of enabledAlarms) {
          const triggerAtMs = computeNextTriggerMs(alarm, now);
          if (!triggerAtMs) continue;
          const effectiveRing = alarm.ringtoneMediaId || defaultRingId;
          if (effectiveRing) await ensureNativeRingtoneCached(effectiveRing, ctx);
          await nativeAlarm.scheduleAlarm({
            requestCode: reqCode,
            triggerAtMs,
            mode: 'alarm',
            id: alarm.id,
            label: alarm.label || 'Morning Wake Up',
            challenge: alarm.challenge || 'math',
            difficulty: alarm.difficulty || 'medium',
            ringtoneMediaId: effectiveRing,
            soundType: 'alarm',
            timeHHMM: alarm.time,
            repeatDaysCsv: Array.isArray(alarm.repeatDays) ? alarm.repeatDays.join(',') : ''
          });
          newCodes.push(reqCode);
          reqCode += 1;
        }
        writeSavedReqCodes(newCodes, NATIVE_REQCODES_KEY);
      } catch (_) {}

      // 2) FULL-SCREEN RINGING SLOT REMINDERS (reqCodes 3001..3099)
      try {
        const prevSlotCodes = readSavedReqCodes(NATIVE_SLOT_REQCODES_KEY);
        for (const rc of prevSlotCodes) {
          try { await nativeAlarm.cancelAlarm({ requestCode: rc }); } catch (_) {}
        }
        const newSlotCodes = [];
        let slotReqCode = 3001;
        if (state.notifPrefs.slotRemindersEnabled && Array.isArray(ctx?.slots)) {
          for (const slot of ctx.slots) {
            if (!slot.startTime || !isSlotFullScreenEnabled(slot)) continue;
            const triggerAtMs = computeNextTriggerMs(slot, now);
            if (!triggerAtMs) continue;
            const slotRing = slot.reminderConfig?.ringtoneMediaId || '';
            if (slotRing) await ensureNativeRingtoneCached(slotRing, ctx);
            await nativeAlarm.scheduleAlarm({
              requestCode: slotReqCode,
              triggerAtMs,
              mode: 'slot_reminder',
              id: slot.id,
              label: slot.name || 'Routine Slot',
              slotNotes: slot.notes || '',
              slotTime: formatTime12h(slot.startTime),
              ringtoneMediaId: slotRing,
              soundType: getSlotReminderSoundType(slot),
              timeHHMM: slot.startTime,
              repeatDaysCsv: Array.isArray(slot.repeatDays) && slot.repeatDays.length ? slot.repeatDays.join(',') : WEEKDAYS.join(',')
            });
            newSlotCodes.push(slotReqCode);
            slotReqCode += 1;
          }
        }
        writeSavedReqCodes(newSlotCodes, NATIVE_SLOT_REQCODES_KEY);
      } catch (_) {}
    }

    // 3) 7-DAY ROTATING CARE CHECK-INS (PRIORITIZED FIRST) + STANDARD SLOT NOTIFICATIONS via LocalNotifications
    if (!hasNativeLocalNotifications()) return;
    try {
      const LN = window.Capacitor.Plugins.LocalNotifications;
      const pending = await LN.getPending();
      if (pending?.notifications?.length) {
        await LN.cancel({ notifications: pending.notifications.map((n) => ({ id: n.id })) });
      }
      const toSchedule = [];
      let nextId = 1001;

      // Prioritize Daily Care Check-Ins FIRST so standard slots never starve them out of the 60-notification limit
      if (state.notifPrefs.careEnabled) {
        for (let dayOffset = 0; dayOffset < 7; dayOffset++) {
          for (const pKey of ['morning', 'afternoon', 'evening', 'night']) {
            const cfg = state.notifPrefs.careSlots[pKey];
            if (!cfg?.enabled || !cfg.time) continue;
            const [h, m] = cfg.time.split(':').map(Number);
            const target = new Date(
              now.getFullYear(),
              now.getMonth(),
              now.getDate() + dayOffset,
              h,
              m,
              0,
              0
            );
            if (target.getTime() <= now.getTime() + 15000) continue;
            const msg = buildCareMessage(pKey, { dateStr: toLocalDateStr(target) });
            toSchedule.push({
              id: nextId++,
              title: msg.title,
              body: msg.body,
              schedule: { at: target, allowWhileIdle: true }
            });
          }
        }
      }

      // Standard non-fullscreen slot reminders (use 1 daily trigger for 7-day slots instead of 7 separate triggers!)
      if (state.notifPrefs.slotRemindersEnabled && Array.isArray(ctx?.slots)) {
        const isTe = window.JonathanLang?.isTeluguContent ? window.JonathanLang.isTeluguContent() : false;
        for (const slot of ctx.slots) {
          if (!slot.startTime) continue;
          if (nativeAlarm && isSlotFullScreenEnabled(slot)) continue;
          const [h, m] = slot.startTime.split(':').map(Number);
          const days = Array.isArray(slot.repeatDays) && slot.repeatDays.length ? slot.repeatDays : WEEKDAYS;
          const title = isTe ? `⏰ సమయం అయింది: ${slot.name}` : `⏰ Slot Time: ${slot.name}`;
          const body = isTe
            ? `${formatTime12h(slot.startTime)} — ${slot.name} మొదలుపెట్టే సమయం!`
            : `It's ${formatTime12h(slot.startTime)} — time for ${slot.name}!`;

          if (days.length === 7) {
            toSchedule.push({
              id: nextId++,
              title,
              body,
              schedule: { on: { hour: h, minute: m }, repeats: true, allowWhileIdle: true }
            });
          } else {
            for (const dKey of days) {
              const weekday = WEEKDAYS.indexOf(dKey) + 1;
              if (weekday < 1) continue;
              toSchedule.push({
                id: nextId++,
                title,
                body,
                schedule: { on: { weekday, hour: h, minute: m }, repeats: true, allowWhileIdle: true }
              });
            }
          }
        }
      }

      if (toSchedule.length > 0) {
        await LN.schedule({ notifications: toSchedule.slice(0, 60) });
      }
    } catch (_) {}
  }

  function runSchedulerTick() {
    if (!latestCtx) return;
    const now = new Date();
    const todayStr = toLocalDateStr(now);
    const todayKey = WEEKDAYS[now.getDay()];
    const curHHMM = toHHMM(now);
    const nativeLN = hasNativeLocalNotifications();

    // 1) STANDALONE ALARMS — Handled natively by JonathanAlarmPlugin on Android
    if (!getNativeAlarmPlugin()) {
      for (const alarm of state.alarms) {
        if (!alarm.enabled || alarm.time !== curHHMM) continue;
        const isOneTime = !Array.isArray(alarm.repeatDays) || alarm.repeatDays.length === 0;
        if (!isOneTime && !alarm.repeatDays.includes(todayKey)) continue;

        const fireKey = `${todayStr}|alarm|${alarm.id}|${curHHMM}`;
        if (wasEventFired(fireKey)) continue;
        markEventFired(fireKey);

        if (isOneTime) {
          alarm.enabled = false;
          writeAlarms(state.alarms);
        }

        sendSystemNotification(`⏰ ${alarm.label || 'Alarm'}`, `It's ${formatTime12h(alarm.time)} — open Jonathan to solve your wake-up challenge!`, `alarm-${alarm.id}`);

        if (window.JonathanModules?.tools?.launchAlarmChallenge) {
          window.JonathanModules.tools.launchAlarmChallenge(
            {
              slotName: alarm.label || 'Alarm',
              challenge: alarm.challenge || 'math',
              difficulty: alarm.difficulty || 'medium',
              ringtoneMediaId: alarm.ringtoneMediaId || ''
            },
            latestCtx
          );
        }
        if (isOneTime) latestCtx.rerender();
        return;
      }
    }

    // 2) REGULAR SLOT-TIME NOTIFICATIONS
    if (state.notifPrefs.slotRemindersEnabled && Array.isArray(latestCtx.slots)) {
      const isTe = window.JonathanLang?.isTeluguContent ? window.JonathanLang.isTeluguContent() : false;
      for (const slot of latestCtx.slots) {
        if (slot.startTime !== curHHMM) continue;
        if (!Array.isArray(slot.repeatDays) || !slot.repeatDays.includes(todayKey)) continue;

        const fireKey = `${todayStr}|slot|${slot.id}|${curHHMM}`;
        if (wasEventFired(fireKey)) continue;
        markEventFired(fireKey);

        const title = isTe ? `⏰ సమయం అయింది: ${slot.name}` : `⏰ Slot Time: ${slot.name}`;
        const body = isTe
          ? `ఇప్పుడు ${formatTime12h(slot.startTime)}. “${slot.name}” మొదలుపెట్టే సమయం అయింది!`
          : `It's ${formatTime12h(slot.startTime)} — time to start “${slot.name}”!`;
        if (!getNativeAlarmPlugin() && isSlotFullScreenEnabled(slot) && window.JonathanModules?.tools?.launchSlotReminderOverlay) {
          sendSystemNotification(title, body, `slot-${slot.id}`);
          window.JonathanModules.tools.launchSlotReminderOverlay(
            {
              id: slot.id,
              slotName: slot.name,
              slotNotes: slot.notes || '',
              slotTime: formatTime12h(slot.startTime),
              ringtoneMediaId: slot.reminderConfig?.ringtoneMediaId || '',
              soundType: getSlotReminderSoundType(slot),
              isNativeRinging: false
            },
            latestCtx
          );
        } else if (!getNativeAlarmPlugin() || !isSlotFullScreenEnabled(slot)) {
          playGentleChime();
          // On native Android, LocalNotifications already delivers the OS notification — avoid sending a duplicate!
          if (!nativeLN) {
            sendSystemNotification(title, body, `slot-${slot.id}`);
          }
          showInAppNotificationBanner({
            title,
            body,
            speakText: body,
            langCode: isTe ? 'te' : 'en',
            ctx: latestCtx
          });
        }
      }
    }

    // 3) DAILY CARE NOTIFICATIONS (Morning / Afternoon / Evening / Night)
    if (state.notifPrefs.careEnabled) {
      for (const pKey of ['morning', 'afternoon', 'evening', 'night']) {
        const cfg = state.notifPrefs.careSlots[pKey];
        if (!cfg?.enabled || cfg.time !== curHHMM) continue;

        const fireKey = `${todayStr}|care|${pKey}|${curHHMM}`;
        if (wasEventFired(fireKey)) continue;
        markEventFired(fireKey);

        const msg = buildCareMessage(pKey, { dateStr: todayStr });
        playGentleChime();
        // On native Android, LocalNotifications already delivers the scheduled OS notification
        if (!nativeLN) {
          sendSystemNotification(msg.title, msg.body, `care-${pKey}`);
        }
        showInAppNotificationBanner({
          title: msg.title,
          body: msg.body,
          speakText: msg.body,
          langCode: msg.langCode,
          ctx: latestCtx
        });
      }
    }
  }

  function startSchedulerLoop() {
    if (schedulerTimer) return;
    schedulerTimer = setInterval(runSchedulerTick, 5000);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') runSchedulerTick();
    });
  }

  /* ============================================================
     6. STANDALONE ALARMS TAB UI (INSIDE TODAY -> ⏰ ALARMS)
     ============================================================ */
  function createEmptyAlarmDraft() {
    return {
      label: 'Morning Wake Up',
      time: '05:30',
      repeatDays: [...WEEKDAYS],
      enabled: true,
      challenge: 'math',
      difficulty: 'medium',
      ringtoneMediaId: ''
    };
  }

  function syncAlarmDraftFromDom(container) {
    if (!state.formDraft) return;
    const g = (sel) => container.querySelector(sel);
    if (g('#st-alarm-label')) state.formDraft.label = g('#st-alarm-label').value;
    if (g('#st-alarm-time')) state.formDraft.time = g('#st-alarm-time').value;
    if (g('#st-alarm-challenge')) state.formDraft.challenge = g('#st-alarm-challenge').value;
    if (g('#st-alarm-difficulty')) state.formDraft.difficulty = g('#st-alarm-difficulty').value;
    if (g('#st-alarm-ringtone')) state.formDraft.ringtoneMediaId = g('#st-alarm-ringtone').value;
  }

  function renderAlarmForm(ctx) {
    const draft = state.formDraft || createEmptyAlarmDraft();
    const isEditing = Boolean(state.editingId);
    const esc = ctx.escapeHtml;
    const songs = window.JonathanModules?.tools?.getAvailableRingtones
      ? window.JonathanModules.tools.getAvailableRingtones()
      : [];

    return `
      <div class="back-bar">
        <button type="button" id="btn-st-alarm-cancel" class="btn-back">← Alarms</button>
        <span class="muted" style="font-weight:600;">${isEditing ? 'Edit Alarm' : 'New Alarm'}</span>
      </div>

      <form id="standalone-alarm-form" class="card">
        <div class="form-group">
          <label class="form-label" for="st-alarm-time">Alarm Time *</label>
          <input id="st-alarm-time" class="form-input" type="time" required style="font-size:1.35rem;font-weight:700;" value="${esc(draft.time)}" />
        </div>

        <div class="form-group">
          <label class="form-label" for="st-alarm-label">Alarm Label</label>
          <input id="st-alarm-label" class="form-input" type="text" placeholder="e.g., Morning Wake Up, Prayer Alarm, Power Nap" value="${esc(draft.label)}" />
        </div>

        <div class="form-group">
          <label class="form-label">Repeat Days</label>
          <div class="preset-row">
            <button type="button" class="preset-btn" data-al-preset="everyday">Every day</button>
            <button type="button" class="preset-btn" data-al-preset="weekdays">Weekdays</button>
            <button type="button" class="preset-btn" data-al-preset="weekends">Weekends</button>
            <button type="button" class="preset-btn" data-al-preset="once">One-time</button>
          </div>
          <div class="day-checkbox-grid">
            ${WEEKDAYS.map(
              (day) => `<button type="button" class="day-check-btn ${draft.repeatDays.includes(day) ? 'selected' : ''}" data-al-day="${day}">${day}</button>`
            ).join('')}
          </div>
          <div class="muted" style="font-size:0.75rem;margin-top:5px;">
            ${draft.repeatDays.length === 0 ? 'Rings once at the next matching time, then turns off automatically.' : `Repeats: ${formatDaysLabel(draft.repeatDays)}`}
          </div>
        </div>

        <div class="time-grid form-group">
          <div>
            <label class="form-label" for="st-alarm-challenge">Wake-Up Challenge</label>
            <select id="st-alarm-challenge" class="form-select">
              <option value="math" ${draft.challenge === 'math' ? 'selected' : ''}>Math Problems</option>
              <option value="verse" ${draft.challenge === 'verse' ? 'selected' : ''}>Type a Bible Verse</option>
              <option value="shake" ${draft.challenge === 'shake' ? 'selected' : ''}>Shake Phone</option>
            </select>
          </div>
          <div>
            <label class="form-label" for="st-alarm-difficulty">Difficulty</label>
            <select id="st-alarm-difficulty" class="form-select">
              <option value="easy" ${draft.difficulty === 'easy' ? 'selected' : ''}>Easy</option>
              <option value="medium" ${draft.difficulty === 'medium' ? 'selected' : ''}>Medium</option>
              <option value="hard" ${draft.difficulty === 'hard' ? 'selected' : ''}>Hard</option>
            </select>
          </div>
        </div>

        <div class="form-group">
          <label class="form-label" for="st-alarm-ringtone">🎵 Alarm Ringtone / Music</label>
          <select id="st-alarm-ringtone" class="form-select">
            <option value="" ${!draft.ringtoneMediaId ? 'selected' : ''}>🔔 Default Alarm Ringtone / Warm Chime</option>
            ${songs
              .map(
                (s) => `<option value="${esc(s.id)}" ${draft.ringtoneMediaId === s.id ? 'selected' : ''}>🎵 ${esc(s.title)}</option>`
              )
              .join('')}
          </select>
          <div class="muted" style="font-size:0.74rem;margin-top:4px;">Selected song rings on lock screen too; once solved, Jonathan speaks your morning greeting &amp; Verse of the Day.</div>
        </div>

        <button type="submit" class="btn btn-primary" style="width:100%;">
          ${isEditing ? '💾 Save Alarm' : '⏰ Set Alarm'}
        </button>
      </form>
    `;
  }

  function renderAlarmsTab(ctx) {
    injectStyles();
    if (state.mode === 'form') return renderAlarmForm(ctx);

    const esc = ctx.escapeHtml;
    const sorted = [...state.alarms].sort((a, b) => (a.time || '').localeCompare(b.time || ''));
    const nextInfo = getNextAlarmInfo(sorted);
    const songs = window.JonathanModules?.tools?.getAvailableRingtones
      ? window.JonathanModules.tools.getAvailableRingtones()
      : [];
    const defaultRingId = window.JonathanModules?.tools?.getDefaultRingtoneId
      ? window.JonathanModules.tools.getDefaultRingtoneId()
      : '';
    const challengeNames = { math: 'Math', verse: 'Bible Verse', shake: 'Shake' };

    const nextBanner = nextInfo
      ? `<div class="next-alarm-pill">
           <span>⏰ Next: <strong>${esc(nextInfo.alarm.label || 'Alarm')}</strong> (${formatTime12h(nextInfo.alarm.time)})</span>
           <span>in ${nextInfo.inText}</span>
         </div>`
      : '';

    const listHtml =
      sorted.length === 0
        ? `<section class="card empty-state">
             <div class="empty-icon">⏰</div>
             <div class="empty-title">No alarms set yet</div>
             <p class="muted">Set standalone wake-up alarms with your favorite music and Math, Verse, or Shake challenges—completely separate from your daily slots.</p>
             <div class="btn-row" style="justify-content:center;">
               <button type="button" id="btn-st-alarm-empty-new" class="btn btn-primary">+ Set an Alarm</button>
             </div>
           </section>`
        : `<div class="alarm-list">
             ${sorted
               .map((a) => {
                 const rid = a.ringtoneMediaId || defaultRingId;
                 const songObj = songs.find((s) => s.id === rid);
                 const ringName = songObj ? songObj.title : 'Warm Chime';
                 const isConfirmDel = state.confirmDeleteId === a.id;
                 return `
                   <article class="alarm-item-card ${a.enabled ? '' : 'disabled'}">
                     <div class="alarm-item-top">
                       <div style="min-width:0;">
                         <div class="alarm-item-time">${formatTime12h(a.time)}</div>
                         <div class="alarm-item-label">${esc(a.label || 'Alarm')}</div>
                         <div class="alarm-item-meta">${formatDaysLabel(a.repeatDays)} • ${challengeNames[a.challenge] || 'Math'} (${esc(a.difficulty || 'medium')}) • 🎵 ${esc(ringName)}</div>
                       </div>
                       <label class="alarm-switch" aria-label="Toggle alarm">
                         <input type="checkbox" data-st-alarm-toggle="${esc(a.id)}" ${a.enabled ? 'checked' : ''} />
                         <span class="alarm-slider"></span>
                       </label>
                     </div>
                     <div class="alarm-item-actions">
                       <button type="button" class="alarm-mini-btn test" data-st-alarm-test="${esc(a.id)}">🔔 Test Ring</button>
                       <button type="button" class="alarm-mini-btn" data-st-alarm-edit="${esc(a.id)}">Edit</button>
                       ${
                         isConfirmDel
                           ? `<button type="button" class="alarm-mini-btn danger" data-st-alarm-confirm-del="${esc(a.id)}">Tap to Delete</button>`
                           : `<button type="button" class="alarm-mini-btn danger" data-st-alarm-del="${esc(a.id)}">Delete</button>`
                       }
                     </div>
                   </article>
                 `;
               })
               .join('')}
           </div>`;

    return `
      <div class="schedule-toolbar">
        <div class="muted" style="font-size:0.84rem;font-weight:600;">
          ⏰ Standalone Alarms (${sorted.filter((a) => a.enabled).length} ON)
        </div>
        <button type="button" id="btn-st-alarm-new" class="btn btn-primary">+ New Alarm</button>
      </div>

      ${nextBanner}
      ${listHtml}

      ${
        !fullScreenPermGranted
          ? `<section class="card" style="margin-top:14px;border-color:#93c5fd;background:var(--accent-soft);">
               <div style="font-weight:700;color:var(--primary);margin-bottom:4px;">🔓 Allow Lock-Screen Wake Permission</div>
               <p class="muted" style="font-size:0.82rem;margin-bottom:10px;">
                 Android 14+ requires one toggle so Jonathan can turn on your screen and ring full-screen automatically when locked.
               </p>
               <button type="button" id="btn-enable-fullscreen-alarm" class="btn btn-primary" style="width:100%;">
                 ⚙️ Enable Full-Screen Alarm Permission
               </button>
             </section>`
          : ''
      }

      <section class="card" style="margin-top:14px;padding:13px 15px;">
        <div style="font-size:0.8rem;color:var(--text-muted);line-height:1.5;margin-bottom:10px;">
          <strong>Native Alarm Engine (v3.5):</strong> Alarms use Android's exact AlarmClock service with custom ringtone support, lock-screen wake, and automatic reboot recovery—even when Jonathan is closed.
        </div>
        <button type="button" id="btn-test-native-alarm-10s" class="btn btn-soft" style="width:100%;">
          ⚡ Test Real Lock-Screen Ring in 10 Seconds
        </button>
      </section>
    `;
  }

  function bindAlarmsTab(container, ctx) {
    latestCtx = ctx;

    if (state.mode === 'form') {
      const cancelBtn = container.querySelector('#btn-st-alarm-cancel');
      if (cancelBtn) {
        cancelBtn.addEventListener('click', () => {
          state.mode = 'list';
          state.editingId = null;
          state.formDraft = null;
          ctx.rerender();
        });
      }

      container.querySelectorAll('[data-al-preset]').forEach((btn) => {
        btn.addEventListener('click', () => {
          syncAlarmDraftFromDom(container);
          const p = btn.dataset.alPreset;
          if (p === 'everyday') state.formDraft.repeatDays = [...WEEKDAYS];
          else if (p === 'weekdays') state.formDraft.repeatDays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
          else if (p === 'weekends') state.formDraft.repeatDays = ['Sat', 'Sun'];
          else if (p === 'once') state.formDraft.repeatDays = [];
          ctx.rerender();
        });
      });

      container.querySelectorAll('[data-al-day]').forEach((btn) => {
        btn.addEventListener('click', () => {
          syncAlarmDraftFromDom(container);
          const day = btn.dataset.alDay;
          const set = new Set(state.formDraft.repeatDays);
          if (set.has(day)) set.delete(day);
          else set.add(day);
          state.formDraft.repeatDays = WEEKDAYS.filter((d) => set.has(d));
          ctx.rerender();
        });
      });

      const form = container.querySelector('#standalone-alarm-form');
      if (form) {
        form.addEventListener('submit', (e) => {
          e.preventDefault();
          syncAlarmDraftFromDom(container);
          const timeVal = (state.formDraft.time || '').trim();
          if (!timeVal) {
            ctx.showToast('Please select an alarm time.');
            return;
          }
          const nowIso = new Date().toISOString();
          if (state.editingId) {
            state.alarms = state.alarms.map((a) =>
              a.id === state.editingId
                ? {
                    ...a,
                    label: (state.formDraft.label || '').trim() || 'Alarm',
                    time: timeVal,
                    repeatDays: [...state.formDraft.repeatDays],
                    challenge: state.formDraft.challenge || 'math',
                    difficulty: state.formDraft.difficulty || 'medium',
                    ringtoneMediaId: state.formDraft.ringtoneMediaId || '',
                    enabled: true,
                    updatedAt: nowIso
                  }
                : a
            );
          } else {
            state.alarms.push({
              id: ctx.db.generateId('alarm'),
              label: (state.formDraft.label || '').trim() || 'Morning Wake Up',
              time: timeVal,
              repeatDays: [...state.formDraft.repeatDays],
              enabled: true,
              challenge: state.formDraft.challenge || 'math',
              difficulty: state.formDraft.difficulty || 'medium',
              ringtoneMediaId: state.formDraft.ringtoneMediaId || '',
              createdAt: nowIso,
              updatedAt: nowIso
            });
          }
          writeAlarms(state.alarms);
          syncNativeSchedules(ctx, { force: true });
          state.mode = 'list';
          state.editingId = null;
          state.formDraft = null;
          ctx.rerender();
          ctx.showToast(`Alarm set for ${formatTime12h(timeVal)}!`);
        });
      }
      return;
    }

    const openNew = () => {
      state.editingId = null;
      state.formDraft = createEmptyAlarmDraft();
      state.mode = 'form';
      ctx.rerender();
    };
    container.querySelector('#btn-st-alarm-new')?.addEventListener('click', openNew);
    container.querySelector('#btn-st-alarm-empty-new')?.addEventListener('click', openNew);
    container.querySelector('#btn-test-native-alarm-10s')?.addEventListener('click', () => scheduleTestRingIn10Seconds(ctx));
    container.querySelector('#btn-enable-fullscreen-alarm')?.addEventListener('click', async () => {
      const p = getNativeAlarmPlugin();
      if (p?.openFullScreenPermissionSettings) {
        try { await p.openFullScreenPermissionSettings(); } catch (_) {}
      }
    });

    container.querySelectorAll('[data-st-alarm-toggle]').forEach((inp) => {
      inp.addEventListener('change', () => {
        const id = inp.dataset.stAlarmToggle;
        state.alarms = state.alarms.map((a) => (a.id === id ? { ...a, enabled: inp.checked } : a));
        writeAlarms(state.alarms);
        syncNativeSchedules(ctx, { force: true });
        ctx.rerender();
        ctx.showToast(inp.checked ? 'Alarm turned ON' : 'Alarm turned OFF');
      });
    });

    container.querySelectorAll('[data-st-alarm-test]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const a = state.alarms.find((x) => x.id === btn.dataset.stAlarmTest);
        if (a && window.JonathanModules?.tools?.launchAlarmChallenge) {
          window.JonathanModules.tools.launchAlarmChallenge(
            {
              slotName: a.label || 'Alarm',
              challenge: a.challenge || 'math',
              difficulty: a.difficulty || 'medium',
              ringtoneMediaId: a.ringtoneMediaId || '',
              isTest: true
            },
            ctx
          );
        }
      });
    });

    container.querySelectorAll('[data-st-alarm-edit]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const a = state.alarms.find((x) => x.id === btn.dataset.stAlarmEdit);
        if (!a) return;
        state.editingId = a.id;
        state.formDraft = {
          label: a.label || 'Alarm',
          time: a.time || '05:30',
          repeatDays: Array.isArray(a.repeatDays) ? [...a.repeatDays] : [],
          enabled: Boolean(a.enabled),
          challenge: a.challenge || 'math',
          difficulty: a.difficulty || 'medium',
          ringtoneMediaId: a.ringtoneMediaId || ''
        };
        state.mode = 'form';
        ctx.rerender();
      });
    });

    container.querySelectorAll('[data-st-alarm-del]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.confirmDeleteId = btn.dataset.stAlarmDel;
        ctx.rerender();
      });
    });

    container.querySelectorAll('[data-st-alarm-confirm-del]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.stAlarmConfirmDel;
        state.alarms = state.alarms.filter((a) => a.id !== id);
        writeAlarms(state.alarms);
        syncNativeSchedules(ctx, { force: true });
        state.confirmDeleteId = null;
        ctx.rerender();
        ctx.showToast('Alarm deleted.');
      });
    });
  }

  /* ============================================================
     7. NOTIFICATIONS & CARE CHECK-IN SETTINGS CARD (IN MORE -> SYSTEM)
     ============================================================ */
  function renderNotificationSettingsCard(ctx) {
    injectStyles();
    const esc = ctx.escapeHtml;
    const prefs = state.notifPrefs;
    const perm = getNotificationPermissionState();
    const permBadge =
      perm === 'granted'
        ? '<span class="badge-ok">🔔 Allowed</span>'
        : perm === 'denied'
        ? '<span class="badge-ok" style="background:var(--danger-bg);color:var(--danger);">Blocked (In-App Active)</span>'
        : '<span class="badge-ok" style="background:#fef3c7;color:#92400e;">Tap to Allow</span>';

    const careRows = [
      { key: 'morning', label: '🌅 Morning Check-In' },
      { key: 'afternoon', label: '☀️ Afternoon Check-In' },
      { key: 'evening', label: '🌇 Evening Check-In' },
      { key: 'night', label: '🌙 Night Check-In' }
    ];

    return `
      <section class="card">
        <div class="card-header">
          <h2 class="card-title">🔔 Slot &amp; Daily Care Notifications</h2>
          ${permBadge}
        </div>
        <p class="muted" style="font-size:0.84rem;margin-bottom:10px;">
          Get notified automatically when each routine slot starts, plus warm morning, afternoon, evening, and night encouragement rotating through <strong>${getActiveCarePool(window.JonathanLang?.isTeluguContent?.() ? 'te' : 'en').length} faith-filled phrases</strong>.
        </p>

        ${
          perm !== 'granted'
            ? `<div class="btn-row" style="margin-top:0;margin-bottom:12px;">
                 <button type="button" id="btn-enable-browser-notifs" class="btn btn-primary" style="width:100%;">
                   🔔 Enable Device Notifications
                 </button>
               </div>`
            : ''
        }

        <div class="toggle-list">
          <label class="toggle-item">
            <div>
              <div class="toggle-title">📅 Slot-Time Start Reminders</div>
              <div class="toggle-desc">Notify automatically whenever a scheduled slot's start time arrives</div>
            </div>
            <input type="checkbox" id="chk-slot-reminders" ${prefs.slotRemindersEnabled ? 'checked' : ''} />
          </label>

          <label class="toggle-item">
            <div>
              <div class="toggle-title">📣 Force Full-Screen Ringing for All Slots</div>
              <div class="toggle-desc">Wake screen with looping ringtone + notification for every scheduled slot</div>
            </div>
            <input type="checkbox" id="chk-slot-fullscreen-default" ${prefs.slotFullScreenDefault ? 'checked' : ''} />
          </label>

          <div class="care-slot-row">
            <span class="care-slot-name">🔔 Default Slot Reminder Sound</span>
            <select id="sel-slot-sound-default" class="care-time-input">
              <option value="ringtone" ${prefs.slotDefaultSoundType === 'ringtone' ? 'selected' : ''}>Phone Ringtone</option>
              <option value="alarm" ${prefs.slotDefaultSoundType === 'alarm' ? 'selected' : ''}>Alarm Tone</option>
              <option value="notification" ${prefs.slotDefaultSoundType === 'notification' ? 'selected' : ''}>Notification Chime</option>
              <option value="silent" ${prefs.slotDefaultSoundType === 'silent' ? 'selected' : ''}>Vibrate Only</option>
            </select>
          </div>

          <label class="toggle-item">
            <div>
              <div class="toggle-title">💛 Daily Care Check-Ins (${getActiveCarePool(window.JonathanLang?.isTeluguContent?.() ? 'te' : 'en').length} Phrases)</div>
              <div class="toggle-desc">“How are you? God loves you / God is with you / God sees you…”</div>
            </div>
            <input type="checkbox" id="chk-care-enabled" ${prefs.careEnabled ? 'checked' : ''} />
          </label>
        </div>

        ${
          prefs.careEnabled
            ? `<div class="care-slot-list">
                 ${careRows
                   .map((row) => {
                     const cfg = prefs.careSlots[row.key] || { enabled: true, time: '08:00' };
                     return `
                       <div class="care-slot-row">
                         <label class="care-slot-left">
                           <input type="checkbox" data-care-enable="${row.key}" ${cfg.enabled ? 'checked' : ''} />
                           <span class="care-slot-name">${row.label}</span>
                         </label>
                         <input type="time" class="care-time-input" data-care-time="${row.key}" value="${esc(cfg.time)}" />
                       </div>
                     `;
                   })
                   .join('')}
               </div>`
            : ''
        }

        <div class="btn-row" style="margin-top:12px;">
          <button type="button" id="btn-save-notif-prefs" class="btn btn-primary" style="flex:1;">💾 Save Notification Settings</button>
          <button type="button" id="btn-test-care-notif" class="btn btn-soft">✨ Test Care</button>
          <button type="button" id="btn-test-slot-fs-notif" class="btn btn-soft">📣 Test Slot Ring (10s)</button>
        </div>
      </section>
    `;
  }

  function bindNotificationSettingsCard(container, ctx) {
    latestCtx = ctx;

    const enableBtn = container.querySelector('#btn-enable-browser-notifs');
    if (enableBtn) {
      enableBtn.addEventListener('click', () => requestNotificationPermission(ctx));
    }

    const slotChk = container.querySelector('#chk-slot-reminders');
    const slotFsChk = container.querySelector('#chk-slot-fullscreen-default');
    const slotSoundSel = container.querySelector('#sel-slot-sound-default');
    if (slotChk) {
      slotChk.addEventListener('change', () => {
        state.notifPrefs.slotRemindersEnabled = slotChk.checked;
        writeNotifPrefs(state.notifPrefs);
        syncNativeSchedules(ctx, { force: true });
      });
    }
    if (slotFsChk) {
      slotFsChk.addEventListener('change', () => {
        state.notifPrefs.slotFullScreenDefault = slotFsChk.checked;
        writeNotifPrefs(state.notifPrefs);
        syncNativeSchedules(ctx, { force: true });
      });
    }
    if (slotSoundSel) {
      slotSoundSel.addEventListener('change', () => {
        state.notifPrefs.slotDefaultSoundType = slotSoundSel.value || 'ringtone';
        writeNotifPrefs(state.notifPrefs);
        syncNativeSchedules(ctx, { force: true });
      });
    }

    const careChk = container.querySelector('#chk-care-enabled');
    if (careChk) {
      careChk.addEventListener('change', () => {
        state.notifPrefs.careEnabled = careChk.checked;
        writeNotifPrefs(state.notifPrefs);
        syncNativeSchedules(ctx, { force: true });
        ctx.rerender();
      });
    }

    const saveBtn = container.querySelector('#btn-save-notif-prefs');
    if (saveBtn) {
      saveBtn.addEventListener('click', () => {
        if (slotChk) state.notifPrefs.slotRemindersEnabled = slotChk.checked;
        if (slotFsChk) state.notifPrefs.slotFullScreenDefault = slotFsChk.checked;
        if (slotSoundSel) state.notifPrefs.slotDefaultSoundType = slotSoundSel.value || 'ringtone';
        if (careChk) state.notifPrefs.careEnabled = careChk.checked;
        container.querySelectorAll('[data-care-enable]').forEach((inp) => {
          const k = inp.dataset.careEnable;
          if (state.notifPrefs.careSlots[k]) state.notifPrefs.careSlots[k].enabled = inp.checked;
        });
        container.querySelectorAll('[data-care-time]').forEach((inp) => {
          const k = inp.dataset.careTime;
          if (state.notifPrefs.careSlots[k] && inp.value) state.notifPrefs.careSlots[k].time = inp.value;
        });
        writeNotifPrefs(state.notifPrefs);
        syncNativeSchedules(ctx, { force: true });
        ctx.showToast('🔔 Notification schedule saved!');
      });
    }

    const testBtn = container.querySelector('#btn-test-care-notif');
    if (testBtn) {
      testBtn.addEventListener('click', () => {
        const hour = new Date().getHours();
        const period = hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : hour < 20 ? 'evening' : 'night';
        const msg = buildCareMessage(period, { fresh: true });
        playGentleChime();
        sendSystemNotification(msg.title, msg.body, 'care-preview');
        showInAppNotificationBanner({
          title: msg.title,
          body: msg.body,
          speakText: msg.body,
          langCode: msg.langCode,
          ctx
        });
      });
    }

    container.querySelector('#btn-test-slot-fs-notif')?.addEventListener('click', () => {
      const sampleSlot = Array.isArray(ctx?.slots) && ctx.slots.length ? ctx.slots[0] : null;
      scheduleTestSlotReminderIn10Seconds(sampleSlot, ctx);
    });
  }

  /* ============================================================
     8. PUBLIC MODULE INTERFACE
     ============================================================ */
  window.JonathanModules.alarms = {
    async load(ctx) {
      latestCtx = ctx;
      injectStyles();
      state.alarms = readAlarms();
      state.notifPrefs = readNotifPrefs();
      startSchedulerLoop();
      wireNativeAlarmListeners(ctx);
      syncNativeSchedules(ctx, { force: false });
    },

    getActiveCount() {
      return state.alarms.filter((a) => a.enabled).length;
    },

    renderAlarmsTab,
    bindAlarmsTab,
    renderNotificationSettingsCard,
    bindNotificationSettingsCard,
    syncNativeSchedules,
    stopNativeRinging,
    snoozeAlarm,
    snoozeSlotReminder,
    scheduleTestSlotReminderIn10Seconds
  };
})();
