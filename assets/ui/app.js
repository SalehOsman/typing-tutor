// Typing Tutor (مدرب الطباعة) - Modern Frontend Application Engine
// 100% UTF-8 Arabic - Zero Mojibake - Full Windows 11 Fluent Support

let currentText = "";
let currentTextOriginal = currentText;
let currentTextVersion = 1;
let currentChars = [];
let currentCharsVersion = 1;
let cursor = 0;
let totalKeystrokes = 0;
let correctKeystrokes = 0;
let errorKeystrokes = 0;
let pendingError = false;
let startTime = null;
let timerInterval = null;
let isSoundEnabled = true;
let currentLanguage = "arabic";
let currentLessonId = 1;
let currentLessonMode = 'standard';
let currentLessonData = null;
let currentExerciseType = 'lesson';
let currentArticleId = null;
let currentExerciseRunId = 0;
let currentDictationSpeed = 1.0;
let sampleDictations = [];
let appDialogResolver = null;
let appDialogPreviousActiveElement = null;
let currentFontSize = 24;

function syncCurrentChars(forceRebuild = false) {
  if (forceRebuild || !currentChars || currentCharsVersion !== currentTextVersion) {
    currentChars = Array.from(currentText || '');
    currentCharsVersion = currentTextVersion;
  }
}

let browserLaunchToken = '';

function initBrowserLaunchToken() {
  try {
    if (typeof window !== 'undefined' && window.location && window.location.hash) {
      const rawHash = window.location.hash.replace(/^#/, '');
      const params = new URLSearchParams(rawHash);
      const tok = params.get('t') || '';
      if (tok) {
        browserLaunchToken = tok;
        try {
          if (typeof sessionStorage !== 'undefined') {
            sessionStorage.setItem('tt_browser_token', tok);
          }
        } catch (_) {}
        try {
          if (typeof window.history !== 'undefined' && typeof window.history.replaceState === 'function') {
            const cleanUrl = (window.location.pathname || '/index.html') + (window.location.search || '');
            window.history.replaceState(null, '', cleanUrl);
          }
        } catch (_) {}
        return;
      }
    }
    if (typeof sessionStorage !== 'undefined') {
      const saved = sessionStorage.getItem('tt_browser_token');
      if (saved) browserLaunchToken = saved;
    }
  } catch (_) {}
}

initBrowserLaunchToken();

function getBrowserApiHeaders(extraHeaders = {}) {
  const headers = { ...extraHeaders };
  if (browserLaunchToken) {
    headers['X-TT-Token'] = browserLaunchToken;
  }
  return headers;
}

/* ==========================================================================
   Internationalization (i18n) Engine
   ========================================================================== */

let currentUiLanguage = 'ar';
let i18nDictionaries = { ar: null, en: null };
let activeTranslator = null;

if (typeof window !== 'undefined' && window.I18nDictionaries) {
  if (window.I18nDictionaries.ar) i18nDictionaries.ar = window.I18nDictionaries.ar;
  if (window.I18nDictionaries.en) i18nDictionaries.en = window.I18nDictionaries.en;
  if (window.I18nCore && typeof window.I18nCore.createTranslator === 'function') {
    activeTranslator = window.I18nCore.createTranslator(
      i18nDictionaries[currentUiLanguage],
      i18nDictionaries['ar']
    );
  }
}

function t(key, params) {
  if (activeTranslator) {
    return activeTranslator(key, params);
  }
  const dict = i18nDictionaries[currentUiLanguage] || i18nDictionaries['ar'];
  if (dict && dict[key]) {
    let str = dict[key];
    if (params && typeof params === 'object') {
      for (const [k, v] of Object.entries(params)) {
        str = str.replace(new RegExp(`\\{${k}\\}`, 'g'), String(v));
      }
    }
    return str;
  }
  return key;
}

async function loadI18nDictionaries() {
  if (typeof window !== 'undefined' && window.I18nDictionaries) {
    if (window.I18nDictionaries.ar) i18nDictionaries.ar = window.I18nDictionaries.ar;
    if (window.I18nDictionaries.en) i18nDictionaries.en = window.I18nDictionaries.en;
  }

  const fetchDict = async (lang) => {
    try {
      let url = `i18n/${lang}.json`;
      if (typeof window !== 'undefined' && window.location && window.location.href) {
        try {
          url = new URL(`i18n/${lang}.json`, window.location.href).href;
        } catch (_) {}
      }
      if (typeof fetch === 'function') {
        const res = await fetch(url, { headers: getBrowserApiHeaders() });
        if (res && res.ok) {
          const data = await res.json();
          if (data && typeof data === 'object' && !Array.isArray(data)) {
            return data;
          }
        }
      }
    } catch (_) {}
    return null;
  };

  const [ar, en] = await Promise.all([
    (i18nDictionaries.ar && Object.keys(i18nDictionaries.ar).length > 0) ? Promise.resolve(i18nDictionaries.ar) : fetchDict('ar'),
    (i18nDictionaries.en && Object.keys(i18nDictionaries.en).length > 0) ? Promise.resolve(i18nDictionaries.en) : fetchDict('en')
  ]);

  if (ar) i18nDictionaries.ar = ar;
  if (en) i18nDictionaries.en = en;

  if (window.I18nCore && typeof window.I18nCore.createTranslator === 'function') {
    activeTranslator = window.I18nCore.createTranslator(
      i18nDictionaries[currentUiLanguage],
      i18nDictionaries['ar']
    );
  }
}

function applyUiTranslations() {
  if (typeof document === 'undefined') return;

  // Text content: data-i18n
  if (typeof document.querySelectorAll === 'function') {
    document.querySelectorAll('[data-i18n]').forEach(el => {
      const key = el.getAttribute('data-i18n');
      if (key) {
        el.textContent = t(key);
      }
    });

    // Title: data-i18n-title
    document.querySelectorAll('[data-i18n-title]').forEach(el => {
      const key = el.getAttribute('data-i18n-title');
      if (key) {
        el.setAttribute('title', t(key));
      }
    });

    // Placeholder: data-i18n-placeholder
    document.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
      const key = el.getAttribute('data-i18n-placeholder');
      if (key) {
        el.setAttribute('placeholder', t(key));
      }
    });

    // Aria label: data-i18n-aria-label
    document.querySelectorAll('[data-i18n-aria-label]').forEach(el => {
      const key = el.getAttribute('data-i18n-aria-label');
      if (key) {
        el.setAttribute('aria-label', t(key));
      }
    });
  }

  // Document title
  if (document.title !== undefined && t('app.title')) {
    document.title = t('app.title');
  }
}

function setUiLanguage(lang, persist = true) {
  if (lang !== 'ar' && lang !== 'en') return;
  currentUiLanguage = lang;
  if (persist) {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem('ui_language', lang);
      }
    } catch (_) {}
    if (typeof updateAppSettings === 'function') {
      updateAppSettings({ ui_language: lang });
    }
  }

  if (typeof window !== 'undefined' && window.I18nCore && typeof window.I18nCore.createTranslator === 'function') {
    activeTranslator = window.I18nCore.createTranslator(
      i18nDictionaries[currentUiLanguage],
      i18nDictionaries['ar']
    );
  }

  if (typeof document !== 'undefined') {
    if (document.documentElement) {
      document.documentElement.lang = currentUiLanguage;
      document.documentElement.dir = (currentUiLanguage === 'ar') ? 'rtl' : 'ltr';
      if (typeof document.documentElement.setAttribute === 'function') {
        document.documentElement.setAttribute('lang', currentUiLanguage);
        document.documentElement.setAttribute('dir', (currentUiLanguage === 'ar') ? 'rtl' : 'ltr');
      }
      const uiFont = (currentUiLanguage === 'en')
        ? '"Segoe UI Variable", "Segoe UI", system-ui, -apple-system, sans-serif'
        : '"Cairo", "Almarai", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
      if (document.documentElement.style && typeof document.documentElement.style.setProperty === 'function') {
        document.documentElement.style.setProperty('--font-ui', uiFont);
      }
    }

    const sel = document.getElementById('select-ui-language');
    if (sel && sel.value !== currentUiLanguage) {
      sel.value = currentUiLanguage;
    }

    applyUiTranslations();
    if (typeof updateExerciseFontPicker === 'function') updateExerciseFontPicker();
    if (typeof updateNavLabels === 'function') updateNavLabels();
    if (typeof updateExerciseHeader === 'function') updateExerciseHeader();
    if (typeof populateLessonsDropdown === 'function') populateLessonsDropdown(currentLanguage);
    if (typeof populateTestsDropdown === 'function') populateTestsDropdown(currentLanguage);
    if (typeof populateArticlesDropdown === 'function') populateArticlesDropdown(currentLanguage);
    if (typeof populateDictationDropdown === 'function') populateDictationDropdown(currentLanguage);
    if (typeof renderSampleDictationsList === 'function') renderSampleDictationsList();
    if (typeof updateTrainingLangToggleTooltip === 'function') updateTrainingLangToggleTooltip();
    if (typeof renderUserHeader === 'function') renderUserHeader();
    if (typeof updateStatsDisplay === 'function') updateStatsDisplay();
    if (typeof updateVisualGuide === 'function') updateVisualGuide();
    if (typeof updateResumeCard === 'function') updateResumeCard();
    const profileModal = document.getElementById('modal-profile-selector');
    if (profileModal && profileModal.style.display !== 'none' && typeof checkAndShowProfileSelector === 'function') {
      checkAndShowProfileSelector();
    }
  }
}

async function initI18n() {
  let storedLang = (typeof profileStore !== 'undefined' && profileStore && profileStore.app_settings && profileStore.app_settings.ui_language) || null;
  if (storedLang !== 'ar' && storedLang !== 'en') {
    storedLang = null;
    try {
      if (typeof localStorage !== 'undefined') {
        storedLang = localStorage.getItem('ui_language');
      }
    } catch (_) {}
  }

  if (storedLang === 'ar' || storedLang === 'en') {
    currentUiLanguage = storedLang;
  } else if (typeof window !== 'undefined' && window.I18nCore && typeof window.I18nCore.detectDefaultLanguage === 'function') {
    const navLangs = (typeof navigator !== 'undefined' && navigator.languages) ? navigator.languages : [];
    currentUiLanguage = window.I18nCore.detectDefaultLanguage(navLangs);
  } else {
    currentUiLanguage = 'ar';
  }

  setUiLanguage(currentUiLanguage, false);

  try {
    await loadI18nDictionaries();
    setUiLanguage(currentUiLanguage, false);
  } catch (_) {}

  if (typeof document !== 'undefined') {
    const sel = document.getElementById('select-ui-language');
    if (sel) {
      sel.value = currentUiLanguage;
      sel.addEventListener('change', (e) => {
        setUiLanguage(e.target.value, true);
      });
    }
  }
}

function formatWpmDisplay(val) {
  if (typeof window !== 'undefined' && window.TypingCore && typeof window.TypingCore.formatWpm === 'function') {
    return window.TypingCore.formatWpm(val);
  }
  const n = Number(val);
  return (Number.isFinite(n) && n > 0) ? Math.round(n) : 0;
}

function formatAccuracyDisplay(val) {
  if (typeof window !== 'undefined' && window.TypingCore && typeof window.TypingCore.formatAccuracy === 'function') {
    return window.TypingCore.formatAccuracy(val);
  }
  const n = Number(val);
  return Number.isFinite(n) ? Math.min(100, Math.max(0, Math.round(n))) : 0;
}

function formatLevel(level) {
  if (!level) return (typeof t === 'function') ? t('level.beginner') : 'مبتدئ';
  const str = String(level).trim();
  const normalized = str.toLowerCase();
  if (normalized === 'مبتدئ' || normalized === 'beginner') {
    return (typeof t === 'function') ? t('level.beginner') : str;
  }
  if (normalized === 'متوسط' || normalized === 'intermediate') {
    return (typeof t === 'function') ? t('level.intermediate') : str;
  }
  if (normalized === 'متقدم' || normalized === 'advanced') {
    return (typeof t === 'function') ? t('level.advanced') : str;
  }
  return str;
}

function updateExerciseHeader() {
  if (typeof document === 'undefined') return;
  const titleEl = document.getElementById('exercise-title');
  if (!titleEl) return;
  if (currentExerciseType === 'lesson') {
    const num = (typeof currentLessonId === 'number') ? currentLessonId : 1;
    const stages = getCurriculumStages(currentLanguage);
    let catalogTitle = null;
    for (const stg of stages) {
      const found = (stg.lessons || []).find(l => l.id === num);
      if (found && found.title) {
        catalogTitle = found.title;
        break;
      }
    }
    titleEl.textContent = catalogTitle || t('lesson.fallback_interactive_title', { id: num });
  } else if (currentExerciseType === 'test') {
    const num = currentTestId || 1;
    const tests = getCurriculumTests(currentLanguage);
    const found = tests.find(item => item.id === num);
    titleEl.textContent = (found && found.title) ? found.title : t('test.fallback_title', { id: num });
  }
}

let saveErrorBannerTimer = null;

function showSaveErrorBanner(message) {
  if (typeof document === 'undefined') return;
  let banner = document.getElementById('save-error-banner');
  if (!banner) {
    banner = document.createElement('div');
    banner.id = 'save-error-banner';
    banner.setAttribute('role', 'status');
    banner.setAttribute('aria-live', 'polite');
    banner.style.cssText = [
      'position: fixed',
      'bottom: 16px',
      'left: 16px',
      'z-index: 9999',
      'max-width: 420px',
      'padding: 10px 14px',
      'border-radius: 8px',
      'background: #d83b01',
      'color: #ffffff',
      'font-size: 13px',
      'font-weight: 600',
      'box-shadow: 0 4px 14px rgba(0,0,0,0.25)',
      'pointer-events: none'
    ].join(';');
    document.body.appendChild(banner);
  }
  const prefix = t('save_error.prefix');
  banner.textContent = prefix + (message || t('save_error.default_msg'));
  banner.style.display = 'block';
  if (saveErrorBannerTimer) clearTimeout(saveErrorBannerTimer);
  saveErrorBannerTimer = setTimeout(() => {
    if (banner) banner.style.display = 'none';
  }, 6000);
}

function checkBackendSaveStatus() {
  if (typeof fetch === 'undefined') return;
  fetch('/api/save-status', { headers: getBrowserApiHeaders() })
    .then(res => (res && res.ok ? res.json() : null))
    .then(status => {
      if (status && status.ok === false && status.error) {
        showSaveErrorBanner(status.error);
      }
    })
    .catch(() => {});
}

// Audio Context & Preloaded WAV Sample Buffers for Authentic Keyboard Sounds
let audioCtx = null;
const SOUND_SAMPLE_URLS = {
  mechanical: 'sounds/mechanical.wav',
  mechanical_space: 'sounds/mechanical_space.wav',
  typewriter: 'sounds/typewriter.wav',
  typewriter_space: 'sounds/typewriter_space.wav',
  soft: 'sounds/soft.wav',
  error: 'sounds/error.wav',
  success: 'sounds/success.wav'
};
const audioBuffers = {};
const audioElementCache = {};
let soundSamplesLoading = false;

// Audio Dictation Player State
let dictationAudio = null;
let dictationBlobUrl = null;
let currentDictationId = null;

function initAudio() {
  if (!audioCtx) {
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (Ctx) {
        audioCtx = new Ctx();
      }
    } catch (e) {}
  }
  if (!soundSamplesLoading) {
    preloadSoundSamples();
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    try {
      return audioCtx.resume();
    } catch (e) {}
  }
  return Promise.resolve();
}

function preloadSoundSamples() {
  if (soundSamplesLoading || typeof fetch === 'undefined') return;
  soundSamplesLoading = true;

  Object.entries(SOUND_SAMPLE_URLS).forEach(([key, url]) => {
    try {
      if (typeof Audio !== 'undefined' && !audioElementCache[url]) {
        const el = new Audio(url);
        el.preload = 'auto';
        audioElementCache[url] = el;
      }
    } catch (_) {}

    fetch(url)
      .then(res => (res.ok ? res.arrayBuffer() : Promise.reject(new Error('HTTP ' + res.status))))
      .then(buf => {
        if (!audioCtx) {
          const Ctx = window.AudioContext || window.webkitAudioContext;
          if (Ctx) audioCtx = new Ctx();
        }
        if (audioCtx && audioCtx.decodeAudioData) {
          return new Promise((resolve, reject) => {
            audioCtx.decodeAudioData(buf, resolve, reject);
          });
        }
        return null;
      })
      .then(decoded => {
        if (decoded) {
          audioBuffers[url] = decoded;
        }
      })
      .catch(() => {});
  });
}

function resolveSoundSampleRequest(type, isSpaceKey = false) {
  if (type === 'click') {
    const profile = (window.TypingCore && window.TypingCore.getKeySoundProfile)
      ? window.TypingCore.getKeySoundProfile(currentSoundType)
      : {
          type: 'mechanical',
          sampleUrl: SOUND_SAMPLE_URLS.mechanical,
          spaceSampleUrl: SOUND_SAMPLE_URLS.mechanical_space,
          gain: 0.80
        };
    if (!profile) return null;
    const url = (isSpaceKey && profile.spaceSampleUrl)
      ? profile.spaceSampleUrl
      : (profile.sampleUrl || SOUND_SAMPLE_URLS.mechanical);
    // Subtle natural pitch variation (0.97 - 1.03) so rapid typing feels organic
    const rate = 0.97 + Math.random() * 0.06;
    return { url, gain: profile.gain || 0.80, rate };
  }
  if (type === 'error') {
    return { url: SOUND_SAMPLE_URLS.error, gain: 0.85, rate: 1.0 };
  }
  if (type === 'success' || type === 'level') {
    return { url: SOUND_SAMPLE_URLS.success, gain: 0.80, rate: type === 'level' ? 1.08 : 1.0 };
  }
  return null;
}

function playSound(type, isSpaceKey = false) {
  if (!isSoundEnabled) return;
  const resumePromise = initAudio();
  const req = resolveSoundSampleRequest(type, isSpaceKey);
  if (!req) return;

  const triggerSample = () => {
    if (!isSoundEnabled) return;

    // 1. Zero-latency decoded AudioBuffer playback via WebAudio
    const decodedBuffer = audioBuffers[req.url];
    if (audioCtx && decodedBuffer) {
      try {
        const source = audioCtx.createBufferSource();
        const gainNode = audioCtx.createGain();
        source.buffer = decodedBuffer;
        source.playbackRate.value = req.rate || 1.0;
        gainNode.gain.value = req.gain || 0.80;
        source.connect(gainNode);
        gainNode.connect(audioCtx.destination);
        source.onended = () => {
          try {
            source.disconnect();
            gainNode.disconnect();
          } catch (_) {}
        };
        source.start(0);
        return;
      } catch (_) {}
    }

    // 2. Immediate HTMLAudioElement WAV sample fallback (if buffer still decoding)
    try {
      if (typeof Audio !== 'undefined') {
        const baseAudio = audioElementCache[req.url];
        const player = baseAudio ? baseAudio.cloneNode() : new Audio(req.url);
        player.volume = Math.min(1, Math.max(0, req.gain || 0.80));
        player.playbackRate = req.rate || 1.0;
        const p = player.play();
        if (p && typeof p.catch === 'function') p.catch(() => {});
      }
    } catch (_) {}
  };

  if (audioCtx && audioCtx.state === 'suspended' && resumePromise && typeof resumePromise.then === 'function') {
    resumePromise.then(triggerSample).catch(triggerSample);
  } else {
    triggerSample();
  }
}

/* ==========================================================================
   Multi-User Profile Store & IPC
   ========================================================================== */

let profileStore = {
  active_user: "المتدرب",
  profiles: [
    {
      name: "المتدرب",
      level: "مبتدئ",
      target_wpm: 30,
      total_practice_time_secs: 0,
      best_net_wpm: 0.0,
      avg_accuracy: 100.0,
      history: [],
      is_default: true
    }
  ]
};

function resolveTraineeDisplayName(profileOrName) {
  if (!profileOrName) {
    return (typeof t === 'function') ? t('users.default_name') : 'المتدرب';
  }
  if (typeof profileOrName === 'object') {
    const rawName = profileOrName.name || profileOrName.display_name || '';
    if (profileOrName.is_default === true) {
      return (typeof t === 'function') ? t('users.default_name') : rawName;
    }
    if (profileOrName.is_default === false) {
      return rawName;
    }
    if (rawName === 'المتدرب' || rawName === 'Trainee') {
      return (typeof t === 'function') ? t('users.default_name') : rawName;
    }
    return rawName;
  }
  const name = String(profileOrName);
  const prof = (profileStore && Array.isArray(profileStore.profiles))
    ? profileStore.profiles.find(p => p.name === name)
    : null;
  if (prof) return resolveTraineeDisplayName(prof);
  if (name === 'المتدرب' || name === 'Trainee') {
    return (typeof t === 'function') ? t('users.default_name') : name;
  }
  return name;
}

function escapeUiHtml(str) {
  if (typeof window !== 'undefined' && window.DictationCore && typeof window.DictationCore.escapeHtml === 'function') {
    return window.DictationCore.escapeHtml(String(str ?? ''));
  }
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

let browserHeartbeatTimer = null;
let browserPagehideBound = false;
let desktopPagehideBound = false;
let ipcInFlightCount = 0;
let ipcPendingTail = Promise.resolve();
let isCustomArticlesExplicitlyCleared = false;
const weakKeysDirtyUsers = new Set();
let weakKeysSyncTimer = null;
let legacyStateMigrated = false;

function isDesktopWebViewMode() {
  if (typeof window === 'undefined') return false;
  if (window.__TT_DESKTOP_MODE__ === true) return true;
  const loc = window.location || {};
  return loc.protocol === 'app:' || loc.hostname === 'app.localhost';
}

function ensureAppSettings() {
  if (!profileStore || typeof profileStore !== 'object') return {};
  if (!profileStore.app_settings || typeof profileStore.app_settings !== 'object') {
    profileStore.app_settings = {};
  }
  return profileStore.app_settings;
}

function updateAppSettings(patch) {
  if (!patch || typeof patch !== 'object') return;
  const settings = ensureAppSettings();
  Object.assign(settings, patch);
  sendIpc({
    action: "UpdateAppSettings",
    payload: patch
  });
}

function getWeakKeysMapForUser(username) {
  const user = username || (profileStore && profileStore.active_user) || 'default';
  const prof = (profileStore && Array.isArray(profileStore.profiles))
    ? profileStore.profiles.find(p => p.name === user)
    : null;
  if (prof && prof.weak_keys && typeof prof.weak_keys === 'object' && Object.keys(prof.weak_keys).length > 0) {
    return Object.assign({}, prof.weak_keys);
  }
  try {
    const raw = (typeof localStorage !== 'undefined') ? localStorage.getItem('user_mistakes_' + user) : null;
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed;
      }
    }
  } catch (_) {}
  return {};
}

function scheduleWeakKeysSync() {
  if (weakKeysSyncTimer) {
    clearTimeout(weakKeysSyncTimer);
  }
  weakKeysSyncTimer = setTimeout(() => {
    weakKeysSyncTimer = null;
    flushWeakKeysSync();
  }, 400);
}

function flushWeakKeysSync() {
  if (weakKeysSyncTimer) {
    clearTimeout(weakKeysSyncTimer);
    weakKeysSyncTimer = null;
  }
  if (weakKeysDirtyUsers.size === 0) return;
  const pendingUsers = Array.from(weakKeysDirtyUsers);
  weakKeysDirtyUsers.clear();
  for (const uname of pendingUsers) {
    const prof = (profileStore && Array.isArray(profileStore.profiles))
      ? profileStore.profiles.find(p => p.name === uname)
      : null;
    if (!prof) continue;
    const map = (prof.weak_keys && typeof prof.weak_keys === 'object') ? prof.weak_keys : {};
    sendIpc({
      action: "UpdateWeakKeys",
      payload: {
        username: prof.name,
        mistakes: map,
        merge: false
      }
    });
  }
}

function applyDurableAppStateFromStore(store) {
  if (!store || typeof store !== 'object') return;
  const s = (store.app_settings && typeof store.app_settings === 'object') ? store.app_settings : {};

  if (s.theme === 'dark' || s.theme === 'light') {
    if (typeof document !== 'undefined' && document.documentElement) {
      document.documentElement.setAttribute('data-theme', s.theme);
    }
    try { if (typeof localStorage !== 'undefined') localStorage.setItem('app-theme', s.theme); } catch (_) {}
    if (typeof updateThemeIcon === 'function') updateThemeIcon(s.theme);
  }

  if (s.ui_language === 'ar' || s.ui_language === 'en') {
    try { if (typeof localStorage !== 'undefined') localStorage.setItem('ui_language', s.ui_language); } catch (_) {}
    if (typeof setUiLanguage === 'function' && currentUiLanguage !== s.ui_language) {
      setUiLanguage(s.ui_language, false);
    }
  }

  if (typeof s.font_ar === 'string' && s.font_ar.trim()) {
    try { if (typeof localStorage !== 'undefined') localStorage.setItem('font_ar', s.font_ar); } catch (_) {}
  }
  if (typeof s.font_en === 'string' && s.font_en.trim()) {
    try { if (typeof localStorage !== 'undefined') localStorage.setItem('font_en', s.font_en); } catch (_) {}
  }
  if ((s.font_ar || s.font_en) && typeof updateExerciseFontPicker === 'function') {
    updateExerciseFontPicker();
  }

  if (typeof s.sound_theme === 'string' && ['mechanical', 'typewriter', 'soft', 'mute'].includes(s.sound_theme)) {
    currentSoundType = s.sound_theme;
    isSoundEnabled = (s.sound_theme !== 'mute');
    try { if (typeof localStorage !== 'undefined') localStorage.setItem('key_sound', currentSoundType); } catch (_) {}
    if (typeof syncSoundUi === 'function') syncSoundUi();
  }

  if (typeof s.pace_racer_visible === 'boolean') {
    togglePaceRacerVisibility(s.pace_racer_visible, false);
  }
  if (typeof s.auto_next === 'boolean') {
    toggleAutoNext(s.auto_next, false);
  }
  if (typeof s.show_sample_dictations === 'boolean') {
    setShowSampleDictationsEnabled(s.show_sample_dictations, false);
  }
  if (typeof s.dictation_speed === 'number' && Number.isFinite(s.dictation_speed)) {
    setDictationSpeed(s.dictation_speed, false);
  }
}

function migrateLegacyLocalStorageState() {
  if (legacyStateMigrated || !profileStore || !Array.isArray(profileStore.profiles) || profileStore.profiles.length === 0) {
    return;
  }
  if (typeof localStorage === 'undefined') return;
  legacyStateMigrated = true;

  const settings = ensureAppSettings();
  const settingsPatch = {};
  const setIfMissing = (backendKey, val) => {
    if (settings[backendKey] === undefined || settings[backendKey] === null) {
      settings[backendKey] = val;
      settingsPatch[backendKey] = val;
    }
  };

  try {
    const lsTheme = localStorage.getItem('app-theme');
    if (lsTheme === 'dark' || lsTheme === 'light') setIfMissing('theme', lsTheme);

    const lsLang = localStorage.getItem('ui_language');
    if (lsLang === 'ar' || lsLang === 'en') setIfMissing('ui_language', lsLang);

    const lsFontAr = localStorage.getItem('font_ar');
    if (lsFontAr && typeof ARABIC_FONTS !== 'undefined' && ARABIC_FONTS.some(f => f.value === lsFontAr)) {
      setIfMissing('font_ar', lsFontAr);
    }
    const lsFontEn = localStorage.getItem('font_en');
    if (lsFontEn && typeof ENGLISH_FONTS !== 'undefined' && ENGLISH_FONTS.some(f => f.value === lsFontEn)) {
      setIfMissing('font_en', lsFontEn);
    }

    const lsSound = localStorage.getItem('key_sound');
    if (lsSound && ['mechanical', 'typewriter', 'soft', 'mute'].includes(lsSound)) {
      setIfMissing('sound_theme', lsSound);
    }

    const lsSamples = localStorage.getItem('show_sample_dictations');
    if (lsSamples === 'true' || lsSamples === 'false') {
      setIfMissing('show_sample_dictations', lsSamples === 'true');
    }

    const lsSpeed = localStorage.getItem('dictation_speed');
    if (lsSpeed !== null && String(lsSpeed).trim() !== '') {
      const parsedSpeed = Number(lsSpeed);
      if (Number.isFinite(parsedSpeed) && parsedSpeed > 0) {
        const normSpeed = (window.DictationCore && typeof window.DictationCore.normalizePlaybackRate === 'function')
          ? window.DictationCore.normalizePlaybackRate(parsedSpeed)
          : parsedSpeed;
        setIfMissing('dictation_speed', normSpeed);
      }
    }
  } catch (_) {}

  if (Object.keys(settingsPatch).length > 0) {
    applyDurableAppStateFromStore(profileStore);
    sendIpc({ action: "UpdateAppSettings", payload: settingsPatch });
  }

  try {
    const rawArts = localStorage.getItem('custom_articles');
    if (rawArts) {
      const parsedArts = JSON.parse(rawArts);
      if (Array.isArray(parsedArts) && parsedArts.length > 0) {
        if (!Array.isArray(profileStore.custom_articles)) profileStore.custom_articles = [];
        const existingIds = new Set(profileStore.custom_articles.map(a => a && a.id));
        const missing = parsedArts.filter(a => a && typeof a.id === 'string' && a.title && a.text && !existingIds.has(a.id));
        if (missing.length > 0) {
          profileStore.custom_articles.push(...missing);
          sendIpc({ action: "MigrateCustomArticles", payload: { articles: missing } });
          if (typeof renderCustomArticlesList === 'function') renderCustomArticlesList();
          if (typeof populateArticlesDropdown === 'function') populateArticlesDropdown(currentLanguage);
        }
      }
    }
  } catch (_) {}

  for (const prof of profileStore.profiles) {
    const hasBackendWeak = prof.weak_keys && typeof prof.weak_keys === 'object' && Object.keys(prof.weak_keys).length > 0;
    if (!hasBackendWeak) {
      try {
        const rawWeak = localStorage.getItem('user_mistakes_' + prof.name)
          || (prof.is_default ? localStorage.getItem('user_mistakes_default') : null);
        if (rawWeak) {
          const parsedWeak = JSON.parse(rawWeak);
          if (parsedWeak && typeof parsedWeak === 'object' && !Array.isArray(parsedWeak) && Object.keys(parsedWeak).length > 0) {
            prof.weak_keys = parsedWeak;
            sendIpc({
              action: "UpdateWeakKeys",
              payload: { username: prof.name, mistakes: parsedWeak, merge: true }
            });
          }
        }
      } catch (_) {}
    }

    for (const tier of ['beginner', 'intermediate', 'pro']) {
      try {
        const rawHs = localStorage.getItem('words_war_highscore_' + prof.name + '_' + tier);
        if (rawHs !== null && rawHs !== '') {
          const score = Math.floor(Number(rawHs));
          const backendScore = (prof.words_war_high_scores && typeof prof.words_war_high_scores[tier] === 'number')
            ? prof.words_war_high_scores[tier]
            : 0;
          if (Number.isFinite(score) && score > 0 && score > backendScore) {
            if (!prof.words_war_high_scores || typeof prof.words_war_high_scores !== 'object') {
              prof.words_war_high_scores = {};
            }
            prof.words_war_high_scores[tier] = score;
            sendIpc({
              action: "UpdateWordsWarHighScore",
              payload: { username: prof.name, tier, score }
            });
          }
        }
      } catch (_) {}
    }
  }
}

function hydrateProfileStoreStats(store) {
  if (!store || !Array.isArray(store.profiles)) return;
  if (!window.TypingCore || typeof window.TypingCore.computeProfileAggregateStats !== 'function') return;
  store.profiles.forEach(p => {
    const agg = window.TypingCore.computeProfileAggregateStats(p);
    p.best_net_wpm = agg.bestNetWpm;
    p.total_practice_time_secs = agg.totalPracticeTimeSecs;
    p.avg_accuracy = agg.avgAccuracy;
  });
}

function initProfileStore() {
  initBrowserLaunchToken();
  const desktopMode = isDesktopWebViewMode();
  let isDesktopReload = false;
  if (desktopMode && typeof sessionStorage !== 'undefined') {
    try {
      isDesktopReload = sessionStorage.getItem('tt_webview_booted') === '1';
      sessionStorage.setItem('tt_webview_booted', '1');
    } catch (_) {}
  }

  if (window.__INITIAL_PROFILE_STORE__ && !isDesktopReload) {
    profileStore = window.__INITIAL_PROFILE_STORE__;
    hydrateProfileStoreStats(profileStore);
    applyDurableAppStateFromStore(profileStore);
    migrateLegacyLocalStorageState();
  } else if (typeof fetch !== 'undefined') {
    // Unified backend transport (/api/profile) for Browser Mode and Desktop reloads
    fetch('/api/profile', { headers: getBrowserApiHeaders() })
      .then(res => (res && res.ok ? res.json() : null))
      .then(data => {
        if (data && Array.isArray(data.profiles)) {
          profileStore = data;
          hydrateProfileStoreStats(profileStore);
          applyDurableAppStateFromStore(profileStore);
          migrateLegacyLocalStorageState();
          const active = getActiveProfile();
          if (active) applyActiveUserPreferences(active);
          let initialId = 0;
          if (active && Array.isArray(active.history) && active.history.length > 0 && window.CertificateCore) {
            const pMap = window.CertificateCore.buildLessonProgressMap(active.history, currentLanguage, buildCatalog(currentLanguage));
            const nextRec = window.CertificateCore.resolveNextRecommendedLesson(pMap, currentLanguage, buildCatalog(currentLanguage));
            initialId = (typeof nextRec === 'number') ? nextRec : 0;
          }
          checkAndShowProfileSelector();
          loadLesson(initialId);
          renderUserHeader();
          renderTraineesManagementList();
          if (typeof renderCustomArticlesList === 'function') renderCustomArticlesList();
          if (typeof populateArticlesDropdown === 'function') populateArticlesDropdown(currentLanguage);
          if (typeof populateDictationDropdown === 'function') populateDictationDropdown(currentLanguage);
          if (typeof updateExerciseFontPicker === 'function') updateExerciseFontPicker();
        }
      })
      .catch(() => {});
  }

  if (!desktopPagehideBound && typeof window !== 'undefined') {
    desktopPagehideBound = true;
    window.addEventListener('pagehide', () => {
      flushWeakKeysSync();
    });
  }

  if (!desktopMode) {
    if (!browserHeartbeatTimer) {
      browserHeartbeatTimer = setInterval(() => {
        fetch('/api/heartbeat', { method: 'POST', headers: getBrowserApiHeaders() }).catch(() => {});
      }, 5000);
    }

    if (!browserPagehideBound && typeof window !== 'undefined') {
      browserPagehideBound = true;
      window.addEventListener('pagehide', () => {
        try {
          if (navigator && typeof navigator.sendBeacon === 'function') {
            const q = browserLaunchToken ? `?t=${encodeURIComponent(browserLaunchToken)}` : '';
            navigator.sendBeacon(`/api/bye${q}`);
          }
        } catch (_) {}
      });
    }
  }

  renderUserHeader();
  if (typeof populateLessonsDropdown === 'function') {
    populateLessonsDropdown(currentLanguage);
  }
  if (typeof updateResumeCard === 'function') {
    updateResumeCard();
  }
}

function persistUserPreferences(prefs) {
  const profile = getActiveProfile();
  if (!profile) return;
  profile.preferences = Object.assign({}, profile.preferences || {}, prefs);
  sendIpc({
    action: "UpdatePreferences",
    payload: {
      username: profile.name,
      preferences: {
        training_language: profile.preferences.training_language || currentLanguage || 'arabic',
        font_family: profile.preferences.font_family || 'Cairo',
        font_size: typeof profile.preferences.font_size === 'number' ? profile.preferences.font_size : currentFontSize,
        sound_theme: profile.preferences.sound_theme || currentSoundType || 'mechanical',
        sound_enabled: typeof profile.preferences.sound_enabled === 'boolean' ? profile.preferences.sound_enabled : isSoundEnabled
      }
    }
  });
}

function executeIpcFetch(reqObj) {
  if (typeof fetch === 'undefined') {
    const msg = 'Fetch API unavailable for /api/ipc';
    showSaveErrorBanner(msg);
    return Promise.resolve({ ok: false, error: msg });
  }
  try {
    return fetch('/api/ipc', {
      method: 'POST',
      headers: getBrowserApiHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(reqObj)
    })
      .then(async res => {
        const data = res ? await res.json().catch(() => ({})) : {};
        if (!res || !res.ok) {
          const msg = data.error || (res ? `HTTP ${res.status}` : 'Network error');
          showSaveErrorBanner(msg);
          return { ok: false, error: msg, status: res ? res.status : 0 };
        }
        if (data && ((data.ok === false && data.error) || data.status === 'Error')) {
          const msg = data.error || (typeof data.data === 'string' ? data.data : 'Save error');
          showSaveErrorBanner(msg);
          return { ok: false, error: msg };
        }
        if (isDesktopWebViewMode()) {
          setTimeout(checkBackendSaveStatus, 100);
          setTimeout(checkBackendSaveStatus, 450);
        }
        return data;
      })
      .catch(err => {
        const msg = err && err.message ? err.message : 'Network error';
        showSaveErrorBanner(msg);
        return { ok: false, error: msg };
      });
  } catch (e) {
    const msg = e && e.message ? e.message : 'IPC error';
    console.error("IPC send error:", e);
    showSaveErrorBanner(msg);
    return Promise.resolve({ ok: false, error: msg });
  }
}

function sendIpc(reqObj) {
  const startNow = () => {
    ipcInFlightCount++;
    const p = executeIpcFetch(reqObj).finally(() => {
      ipcInFlightCount--;
    });
    ipcPendingTail = p.catch(() => {});
    return p;
  };
  if (ipcInFlightCount === 0) {
    return startNow();
  }
  const queued = ipcPendingTail.then(startNow, startNow);
  ipcPendingTail = queued.catch(() => {});
  return queued;
}

function getActiveProfile() {
  if (!profileStore || !profileStore.profiles) {
    return { name: "المتدرب", level: "مبتدئ", target_wpm: 30, history: [], is_default: true };
  }
  const found = profileStore.profiles.find(p => p.name === profileStore.active_user);
  return found || profileStore.profiles[0] || { name: "المتدرب", level: "مبتدئ", target_wpm: 30, history: [], is_default: true };
}

function renderUserHeader() {
  const profile = getActiveProfile();
  const nameEl = document.getElementById('user-display-name');
  const levelEl = document.getElementById('user-display-level');
  const avatarEl = document.getElementById('user-avatar-initials');

  const displayName = resolveTraineeDisplayName(profile);

  if (nameEl) nameEl.textContent = displayName;
  if (levelEl) levelEl.textContent = formatLevel(profile.level);
  if (avatarEl) {
    const initials = (window.TypingCore && typeof window.TypingCore.getInitials === 'function')
      ? window.TypingCore.getInitials(displayName)
      : (displayName ? displayName.charAt(0) : '?');
    avatarEl.textContent = initials;
  }
  populateUsersDropdown();
}

function populateUsersDropdown() {
  const container = document.getElementById('users-list-container');
  if (!profileStore || !Array.isArray(profileStore.profiles)) return;

  const activeProfile = getActiveProfile();

  // Update Trainee Menu Header
  const headerAvatar = document.getElementById('trainee-header-avatar');
  const headerName = document.getElementById('trainee-header-name');
  const headerLevel = document.getElementById('trainee-header-level');
  const headerStats = document.getElementById('trainee-header-stats');

  const activeDisplayName = resolveTraineeDisplayName(activeProfile);

  const activeInitials = (window.TypingCore && typeof window.TypingCore.getInitials === 'function')
    ? window.TypingCore.getInitials(activeDisplayName)
    : (activeDisplayName ? activeDisplayName.charAt(0) : '?');

  if (headerAvatar) headerAvatar.textContent = activeInitials;
  if (headerName) {
    headerName.textContent = activeDisplayName;
    headerName.title = activeDisplayName;
  }
  if (headerLevel) headerLevel.textContent = formatLevel(activeProfile.level);
  if (headerStats) {
    const targetWpm = activeProfile.target_wpm || 30;
    const sessions = (Array.isArray(activeProfile.history) ? activeProfile.history.length : 0);
    const activeAgg = (window.TypingCore && typeof window.TypingCore.computeProfileAggregateStats === 'function')
      ? window.TypingCore.computeProfileAggregateStats(activeProfile)
      : { bestNetWpm: activeProfile.best_net_wpm || 0 };
    const bestDisplay = (sessions > 0 && activeAgg.bestNetWpm > 0)
      ? `${Math.round(activeAgg.bestNetWpm)} ${t('stats.wpm_unit')}`
      : (t('users.stats_none') || '—');
    headerStats.textContent = (typeof t === 'function')
      ? t('users.stats_line', { target: targetWpm, best: bestDisplay })
      : `Target ${targetWpm} WPM · Best ${bestDisplay}`;
  }

  if (!container) return;
  container.innerHTML = '';

  profileStore.profiles.forEach(p => {
    const isAct = p.name === profileStore.active_user;
    const row = document.createElement('div');
    row.className = `trainee-row-item ${isAct ? 'active-user' : ''}`;
    row.setAttribute('role', 'menuitem');
    row.setAttribute('tabindex', '0');
    row.setAttribute('data-user-name', p.name);

    const displayName = resolveTraineeDisplayName(p);

    const rowInitials = (window.TypingCore && typeof window.TypingCore.getInitials === 'function')
      ? window.TypingCore.getInitials(displayName)
      : (displayName ? displayName.charAt(0) : '?');

    const sessions = (Array.isArray(p.history) ? p.history.length : 0);
    const rowAgg = (window.TypingCore && typeof window.TypingCore.computeProfileAggregateStats === 'function')
      ? window.TypingCore.computeProfileAggregateStats(p)
      : { bestNetWpm: p.best_net_wpm || 0 };
    const speedDisplay = (sessions > 0 && rowAgg.bestNetWpm > 0)
      ? `${Math.round(rowAgg.bestNetWpm)} ${t('stats.wpm_unit')}`
      : (t('users.stats_none') || '—');

    const escInitials = escapeUiHtml(rowInitials);
    const escName = escapeUiHtml(displayName);
    const escLevel = escapeUiHtml(formatLevel(p.level));
    const escSpeed = escapeUiHtml(speedDisplay);

    row.innerHTML = `
      <div class="trainee-row-avatar">${escInitials}</div>
      <span class="trainee-row-name" title="${escName}">${escName}</span>
      <span class="user-level-tag">${escLevel}</span>
      <span class="trainee-row-speed">${escSpeed}</span>
      <span class="trainee-check">${isAct ? '✓' : ''}</span>
    `;

    row.addEventListener('click', (e) => {
      e.stopPropagation();
      switchActiveUser(p.name);
    });

    container.appendChild(row);
  });
}


let selectedProfileIndex = 0;

function applyActiveUserPreferences(profile) {
  if (!profile) return;
  const prefs = profile.preferences || {};

  const targetLang = (prefs.training_language === 'english' || prefs.training_language === 'arabic')
    ? prefs.training_language
    : ((profile.language === 'english' || profile.language === 'arabic') ? profile.language : 'arabic');

  if (targetLang && targetLang !== currentLanguage) {
    currentLanguage = targetLang;
    updateKeyboardForLanguage(currentLanguage);
    updateNavLabels();
    populateLessonsDropdown(currentLanguage);
    populateTestsDropdown(currentLanguage);
    populateArticlesDropdown(currentLanguage);
    populateDictationDropdown(currentLanguage);
    updateTrainingLangToggleTooltip();
    if (typeof updateExerciseFontPicker === 'function') updateExerciseFontPicker();
  }

  if (prefs.font_family) {
    saveExerciseFont(targetLang, prefs.font_family, false);
    changeFont(prefs.font_family, false);
  }

  if (typeof prefs.font_size === 'number' && prefs.font_size >= 16 && prefs.font_size <= 42) {
    currentFontSize = prefs.font_size;
    const stream = document.getElementById('text-display');
    if (stream) stream.style.fontSize = currentFontSize + 'px';
  }

  if (prefs.sound_theme && ['mechanical', 'typewriter', 'soft', 'mute'].includes(prefs.sound_theme)) {
    currentSoundType = prefs.sound_theme;
    isSoundEnabled = (prefs.sound_theme !== 'mute' && prefs.sound_enabled !== false);
    try {
      localStorage.setItem('key_sound', currentSoundType);
    } catch (_) {}
    syncSoundUi();
  }
}

function getCurriculumLessonTitle(id, lang) {
  const effectiveLang = (lang === 'english') ? 'english' : 'arabic';
  const stages = getCurriculumStages(effectiveLang);
  for (const s of stages) {
    const found = (s.lessons || []).find(l => l.id === id);
    if (found && found.title) return found.title;
  }
  return t('lesson.fallback_title', { id });
}

function hideResumeCard() {
  const card = document.getElementById('resume-card');
  if (card) {
    const ws = document.getElementById('main-workspace');
    if (ws && ws.classList.contains('is-typing')) {
      // In floating responsive focus mode, let CSS opacity/transform handle smooth exit
      return;
    }
    card.style.display = 'none';
  }
}

function updateResumeCard(username) {
  const card = document.getElementById('resume-card');
  if (!card) return;

  if (typeof currentExerciseType !== 'undefined' && currentExerciseType !== 'lesson') {
    card.style.display = 'none';
    return;
  }

  const targetName = (typeof username === 'string' && username.trim().length > 0)
    ? username.trim()
    : (profileStore && profileStore.active_user ? profileStore.active_user : '');

  const profile = (profileStore && Array.isArray(profileStore.profiles))
    ? profileStore.profiles.find(p => (p.name === targetName || p.username === targetName))
    : null;

  const greetingEl = document.getElementById('resume-greeting');
  const summaryEl = document.getElementById('resume-summary');
  const nextInfoEl = document.getElementById('resume-next-info');
  const btnNext = document.getElementById('btn-resume-next');
  const btnRepeat = document.getElementById('btn-resume-repeat');
  const btnBrowse = document.getElementById('btn-resume-browse');

  const displayName = resolveTraineeDisplayName(profile || targetName);
  const greetingText = t('resume.greeting', { name: displayName });
  if (greetingEl) greetingEl.textContent = greetingText;

  const catalog = buildCatalog(currentLanguage);
  const history = (profile && Array.isArray(profile.history)) ? profile.history : [];
  const progressMap = (typeof CertificateCore !== 'undefined' && CertificateCore.buildLessonProgressMap)
    ? CertificateCore.buildLessonProgressMap(history, currentLanguage, catalog)
    : {};

  // Derive previous passed lesson from history (scan in reverse for latest passed Lesson in currentLanguage)
  let previousLessonId = null;
  let previousLessonBest = null;

  for (let i = history.length - 1; i >= 0; i--) {
    const rec = history[i];
    if (rec && rec.exercise_type && rec.exercise_type.type === 'Lesson') {
      const num = rec.exercise_type.number;
      if (typeof num === 'number' && num >= 0) {
        const recLang = (typeof rec.language === 'string' && rec.language.trim().length > 0)
          ? rec.language.trim().toLowerCase()
          : (typeof rec.lesson_title === 'string' && /[\u0600-\u06FF]/.test(rec.lesson_title)
              ? 'arabic'
              : (typeof rec.lesson_title === 'string' && /[A-Za-z]/.test(rec.lesson_title) ? 'english' : null));
        if (recLang === currentLanguage) {
          const goal = { accuracy: 95, wpm: null };
          if (typeof CertificateCore !== 'undefined' && CertificateCore.isPassingSession(rec, 30, goal)) {
            previousLessonId = num;
            previousLessonBest = {
              net_wpm: typeof rec.net_wpm === 'number' ? rec.net_wpm : 0,
              accuracy: typeof rec.accuracy === 'number' ? rec.accuracy : 0
            };
            break;
          }
        }
      }
    }
  }

  // Next recommended lesson
  const nextLessonId = (typeof CertificateCore !== 'undefined' && CertificateCore.resolveNextRecommendedLesson)
    ? CertificateCore.resolveNextRecommendedLesson(progressMap, currentLanguage, catalog)
    : 0;

  const allLessonIds = Object.keys(progressMap);
  const totalLessonsCount = allLessonIds.length || 20;
  const passedLessonsCount = allLessonIds.filter(id => progressMap[id] && progressMap[id].status === 'passed').length;
  const passedPct = Math.round((passedLessonsCount / totalLessonsCount) * 100);

  const tallyEl = document.getElementById('resume-tally-badge');
  if (tallyEl) {
    tallyEl.innerHTML = t('resume.tally', {
      passed: `<bdi>${passedLessonsCount}</bdi>`,
      total: `<bdi>${totalLessonsCount}</bdi>`,
      pct: `<bdi>${passedPct}</bdi>`
    });
  }

  const goalEl = document.getElementById('resume-goal-badge');
  if (goalEl) {
    goalEl.innerHTML = t('resume.goal_statement');
  }

  if (summaryEl) {
    if (previousLessonId !== null) {
      const prevTitle = getCurriculumLessonTitle(previousLessonId, currentLanguage);
      const acc = Math.round((previousLessonBest ? previousLessonBest.accuracy : 95) * 10) / 10;
      const wpm = previousLessonBest ? Math.round(previousLessonBest.net_wpm) : null;
      if (wpm !== null) {
        summaryEl.innerHTML = t('resume.last_completed_with_speed', {
          lesson: escapeUiHtml(prevTitle),
          wpm: `<bdi>${wpm}</bdi>`,
          accuracy: `<bdi>${acc}</bdi>`
        });
      } else {
        summaryEl.innerHTML = t('resume.last_completed', {
          lesson: escapeUiHtml(prevTitle),
          accuracy: `<bdi>${acc}</bdi>`
        });
      }
    } else {
      summaryEl.textContent = t('resume.no_completed');
    }
  }

  if (nextLessonId === null) {
    const allCompletedMsg = t('resume.all_completed');
    if (nextInfoEl) {
      nextInfoEl.textContent = allCompletedMsg;
    }
    if (btnNext) {
      btnNext.textContent = t('resume.btn_test');
      btnNext.onclick = () => {
        loadTest(1);
        hideResumeCard();
      };
    }
  } else {
    const nextTitle = getCurriculumLessonTitle(nextLessonId, currentLanguage);
    if (nextInfoEl) {
      const baseLabel = t('resume.next_lesson', { lesson: escapeUiHtml(nextTitle) });
      nextInfoEl.innerHTML = `<span class="resume-next-title">${baseLabel}</span>`;
    }
    if (btnNext) {
      btnNext.textContent = t('resume.btn_next');
      btnNext.onclick = () => {
        loadLesson(nextLessonId);
        hideResumeCard();
      };
    }
  }

  if (btnRepeat) {
    if (previousLessonId !== null) {
      btnRepeat.style.display = 'inline-flex';
      btnRepeat.disabled = false;
      btnRepeat.onclick = () => {
        loadLesson(previousLessonId);
        hideResumeCard();
      };
    } else {
      btnRepeat.style.display = 'none';
      btnRepeat.disabled = true;
    }
  }

  if (btnBrowse) {
    btnBrowse.onclick = () => {
      toggleDropdown('dropdown-lessons');
      hideResumeCard();
    };
  }

  card.style.display = 'flex';
}

if (typeof window !== 'undefined') {
  window.updateResumeCard = updateResumeCard;
  window.hideResumeCard = hideResumeCard;
  window.getCurriculumLessonTitle = getCurriculumLessonTitle;
}

let isStartupProfileConfirmed = false;

function checkAndShowProfileSelector() {
  const modal = document.getElementById('modal-profile-selector');
  if (!modal) return;
  if (!profileStore || !Array.isArray(profileStore.profiles) || profileStore.profiles.length === 0) {
    modal.style.display = 'none';
    isStartupProfileConfirmed = true;
    const active = getActiveProfile();
    if (active) applyActiveUserPreferences(active);
    if (typeof updateResumeCard === 'function') updateResumeCard();
    return;
  }
  isStartupProfileConfirmed = false;

  const cardsContainer = document.getElementById('profile-selector-cards');
  if (!cardsContainer) return;
  cardsContainer.innerHTML = '';

  const activeIdx = profileStore.profiles.findIndex(p => p.name === profileStore.active_user);
  selectedProfileIndex = activeIdx >= 0 ? activeIdx : 0;

  profileStore.profiles.forEach((p, idx) => {
    const card = document.createElement('div');
    card.className = 'profile-selector-item' + (idx === selectedProfileIndex ? ' selected' : '');
    card.setAttribute('tabindex', '0');
    card.dataset.index = String(idx);
    card.dataset.name = p.name;

    const displayName = resolveTraineeDisplayName(p);
    const initials = (window.TypingCore && TypingCore.getInitials)
      ? TypingCore.getInitials(displayName)
      : (displayName ? displayName.slice(0, 2) : '??');
    const escInitials = escapeUiHtml(initials);
    const escName = escapeUiHtml(displayName);
    const escLevel = escapeUiHtml(formatLevel(p.level));

    const userTrainingLang = (p.preferences && p.preferences.training_language) || p.language || 'arabic';
    let summaryText = t('profile_selector.not_started');
    if (p.history && p.history.length > 0 && window.CertificateCore) {
      const pMap = window.CertificateCore.buildLessonProgressMap(p.history, userTrainingLang);
      const nextRec = window.CertificateCore.resolveNextRecommendedLesson(pMap, userTrainingLang);
      if (typeof nextRec === 'number') {
        const nextTitle = getCurriculumLessonTitle(nextRec, userTrainingLang);
        summaryText = t('profile_selector.next_lesson', { lesson: nextTitle });
      } else {
        summaryText = t('profile_selector.all_completed');
      }
    }
    const escSummary = escapeUiHtml(summaryText);

    card.innerHTML = `
      <div class="profile-selector-avatar">${escInitials}</div>
      <div class="profile-selector-name">${escName}</div>
      <div class="profile-selector-badge">${escLevel}</div>
      <div class="profile-selector-sub">${escSummary}</div>
    `;

    card.addEventListener('click', () => {
      selectProfileByIndex(idx);
      confirmProfileSelection();
    });

    cardsContainer.appendChild(card);
  });

  modal.style.display = 'flex';
  setupProfileSelectorKeyboardNav();
  selectProfileByIndex(selectedProfileIndex);
}

function selectProfileByIndex(idx) {
  const cards = document.querySelectorAll('.profile-selector-item');
  if (!cards.length) return;
  selectedProfileIndex = (idx + cards.length) % cards.length;
  cards.forEach((c, i) => {
    if (i === selectedProfileIndex) {
      c.classList.add('selected');
      c.focus();
    } else {
      c.classList.remove('selected');
    }
  });
}

function confirmProfileSelection() {
  const modal = document.getElementById('modal-profile-selector');
  if (!modal) return;
  const cards = document.querySelectorAll('.profile-selector-item');
  const targetCard = cards[selectedProfileIndex];
  modal.style.display = 'none';
  isStartupProfileConfirmed = true;
  if (targetCard && targetCard.dataset.name) {
    switchActiveUser(targetCard.dataset.name);
  }
  if (typeof updateResumeCard === 'function') updateResumeCard(targetCard ? targetCard.dataset.name : null);
}

function setupProfileSelectorKeyboardNav() {
  const modal = document.getElementById('modal-profile-selector');
  if (!modal || modal._navSetup) return;
  modal._navSetup = true;

  modal.addEventListener('keydown', (e) => {
    if (modal.style.display === 'none') return;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault();
      selectProfileByIndex(selectedProfileIndex + 1);
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault();
      selectProfileByIndex(selectedProfileIndex - 1);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (typeof e.stopPropagation === 'function') {
        e.stopPropagation();
      }
      confirmProfileSelection();
    }
  });

  const btnConfirm = document.getElementById('btn-selector-confirm');
  if (btnConfirm) {
    btnConfirm.addEventListener('click', (e) => {
      e.preventDefault();
      confirmProfileSelection();
    });
  }

  const btnAdd = document.getElementById('btn-selector-add-user');
  if (btnAdd) {
    btnAdd.addEventListener('click', (e) => {
      e.preventDefault();
      modal.style.display = 'none';
      openAddUserModal();
    });
  }
}

function switchActiveUser(name) {
  profileStore.active_user = name;
  renderUserHeader();
  renderTraineesManagementList();
  closeAllDropdowns();
  sendIpc({ action: "SwitchUser", payload: { name } });

  const active = getActiveProfile();
  if (active) applyActiveUserPreferences(active);

  // Resume recommended lesson for switched user
  const activeCatalog = buildCatalog(currentLanguage);
  const activeHistory = (active && Array.isArray(active.history)) ? active.history : [];
  const activeProgress = (typeof CertificateCore !== 'undefined' && CertificateCore.buildLessonProgressMap)
    ? CertificateCore.buildLessonProgressMap(activeHistory, currentLanguage, activeCatalog)
    : {};
  const resumeLessonId = (typeof CertificateCore !== 'undefined' && CertificateCore.resolveNextRecommendedLesson)
    ? CertificateCore.resolveNextRecommendedLesson(activeProgress, currentLanguage, activeCatalog)
    : 0;
  loadLesson(typeof resumeLessonId === 'number' ? resumeLessonId : 0);

  if (typeof updateResumeCard === 'function') updateResumeCard(name);
  if (typeof populateLessonsDropdown === 'function') populateLessonsDropdown(currentLanguage);
}

function deleteUser(name) {
  confirmDeleteTrainee(name);
}

function showAppDialog({ type = 'alert', message = '', confirmText = null, cancelText = null } = {}) {
  return new Promise((resolve) => {
    const modal = document.getElementById('modal-app-dialog');
    const msgEl = document.getElementById('app-dialog-message');
    const btnConfirm = document.getElementById('btn-dialog-confirm');
    const btnCancel = document.getElementById('btn-dialog-cancel');
    if (!modal || !msgEl || !btnConfirm || !btnCancel) {
      resolve(type === 'confirm' ? false : true);
      return;
    }

    if (typeof appDialogResolver === 'function') {
      const prev = appDialogResolver;
      appDialogResolver = null;
      prev(false);
    }

    appDialogPreviousActiveElement = (document.activeElement && typeof document.activeElement.focus === 'function')
      ? document.activeElement
      : null;

    msgEl.textContent = String(message || '');

    const isEn = (currentUiLanguage === 'en');
    const defaultOk = (typeof t === 'function' && t('common.ok') !== 'common.ok') ? t('common.ok') : (isEn ? 'OK' : 'موافق');
    const defaultCancel = (typeof t === 'function' && t('common.cancel') !== 'common.cancel') ? t('common.cancel') : (isEn ? 'Cancel' : 'إلغاء');

    btnConfirm.textContent = confirmText || defaultOk;
    if (type === 'confirm') {
      btnCancel.style.display = 'inline-flex';
      btnCancel.textContent = cancelText || defaultCancel;
    } else {
      btnCancel.style.display = 'none';
    }

    modal.style.display = 'flex';
    modal.classList.add('active');
    modal.setAttribute('aria-hidden', 'false');

    appDialogResolver = resolve;

    btnConfirm.focus();
    setTimeout(() => {
      try { btnConfirm.focus(); } catch (_) {}
    }, 50);
  });
}

function closeAppDialog(result = false) {
  const modal = document.getElementById('modal-app-dialog');
  if (modal) {
    modal.style.display = 'none';
    modal.classList.remove('active');
    modal.setAttribute('aria-hidden', 'true');
  }
  if (typeof appDialogResolver === 'function') {
    const res = appDialogResolver;
    appDialogResolver = null;
    res(Boolean(result));
  }
  if (appDialogPreviousActiveElement && typeof appDialogPreviousActiveElement.focus === 'function') {
    try {
      appDialogPreviousActiveElement.focus();
    } catch (_) {}
    appDialogPreviousActiveElement = null;
  }
}

async function confirmDeleteTrainee(name) {
  if (profileStore.profiles.length <= 1) {
    const msg = t('trainees.cannot_delete_only');
    await showAppDialog({ type: 'alert', message: msg });
    return;
  }
  const confirmMsg = t('users.confirm_delete_full', { name: resolveTraineeDisplayName(name) });
  const confirmed = await showAppDialog({ type: 'confirm', message: confirmMsg });
  if (!confirmed) return;
  profileStore.profiles = profileStore.profiles.filter(p => p.name !== name);
  if (profileStore.active_user === name) {
    profileStore.active_user = profileStore.profiles[0].name;
  }
  try {
    localStorage.removeItem('user_mistakes_' + name);
    const hsPrefix = 'words_war_highscore_' + name + '_';
    for (const tier of ['beginner', 'intermediate', 'pro']) {
      localStorage.removeItem(hsPrefix + tier);
    }
    if (typeof localStorage.length === 'number' && typeof localStorage.key === 'function') {
      const toRemove = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith(hsPrefix)) toRemove.push(k);
      }
      toRemove.forEach(k => localStorage.removeItem(k));
    }
  } catch (_) {}
  renderUserHeader();
  renderTraineesManagementList();
  weakKeysDirtyUsers.delete(name);
  sendIpc({ action: "DeleteUser", payload: { name } });
}

function renderTraineesManagementList() {
  const container = document.getElementById('trainees-management-list');
  if (!container) return;
  container.innerHTML = '';

  const profiles = (profileStore && profileStore.profiles) || [];
  const activeUser = (profileStore && profileStore.active_user) || '';

  if (window.DictationCore && DictationCore.renderTraineeCardHtml) {
    container.innerHTML = profiles.map(p => {
      const isActive = (p.name === activeUser);
      return DictationCore.renderTraineeCardHtml(p, isActive, profiles.length, (typeof t === 'function' ? t : null));
    }).join('');

    container.querySelectorAll('.btn-switch-trainee').forEach(btn => {
      btn.addEventListener('click', () => {
        const name = btn.getAttribute('data-trainee-name');
        if (name) switchActiveUser(name);
      });
    });

    container.querySelectorAll('.btn-delete-trainee').forEach(btn => {
      btn.addEventListener('click', () => {
        const name = btn.getAttribute('data-trainee-name');
        if (name) confirmDeleteTrainee(name);
      });
    });
  } else {
    profiles.forEach(p => {
      const card = document.createElement('div');
      const isActive = (p.name === activeUser);
      card.className = 'trainee-card' + (isActive ? ' is-active' : '');
      const nameEsc = DictationCore ? DictationCore.escapeHtml(p.name) : p.name;
      card.innerHTML = `<div class="trainee-name-bold">${nameEsc}</div>`;
      container.appendChild(card);
    });
  }
}

function openSettingsModal(tabName) {
  closeAllDropdowns();
  const modal = document.getElementById('modal-settings');
  if (modal) modal.style.display = 'flex';
  switchSettingsTab(tabName || 'trainees');
}

function closeSettingsModal() {
  stopMicrophoneRecording();
  const modal = document.getElementById('modal-settings');
  if (modal) modal.style.display = 'none';
}

let sessionIntroGuideSeen = false;
let introGuideAutoTimer = null;

function openIntroGuideModal() {
  closeAllDropdowns();
  const modal = document.getElementById('modal-intro-guide');
  if (modal) {
    modal.style.display = 'flex';
    modal.classList.add('active');
    const startBtn = document.getElementById('btn-start-intro-typing');
    if (startBtn) startBtn.focus();
  }
}

function closeIntroGuideModal() {
  if (introGuideAutoTimer) {
    clearTimeout(introGuideAutoTimer);
    introGuideAutoTimer = null;
  }
  const modal = document.getElementById('modal-intro-guide');
  if (modal) {
    modal.style.display = 'none';
    modal.classList.remove('active');
    sessionIntroGuideSeen = true;
    const stream = document.getElementById('text-display');
    if (stream) stream.focus();
  }
}

let supportModalPreviousActiveElement = null;

function openSupportModal() {
  closeAllDropdowns();
  supportModalPreviousActiveElement = document.activeElement;
  const modal = document.getElementById('modal-support');
  if (modal) {
    modal.style.display = 'flex';
    modal.classList.add('active');
    const kofiBtn = document.getElementById('btn-kofi-link');
    if (kofiBtn) kofiBtn.focus();
  }
}

function closeSupportModal() {
  const modal = document.getElementById('modal-support');
  if (modal) {
    modal.style.display = 'none';
    modal.classList.remove('active');
  }
  if (supportModalPreviousActiveElement && typeof supportModalPreviousActiveElement.focus === 'function') {
    try {
      supportModalPreviousActiveElement.focus();
    } catch (_) {}
  }
}

function switchSettingsTab(tabName) {
  const tabs = ['trainees', 'articles', 'dictations', 'preferences'];
  tabs.forEach(t => {
    const btn = document.getElementById('btn-tab-' + t);
    const pane = document.getElementById('tab-settings-' + t);
    if (btn) btn.classList.toggle('active', t === tabName);
    if (pane) pane.style.display = (t === tabName) ? 'block' : 'none';
  });

  if (tabName === 'trainees') {
    renderTraineesManagementList();
  } else if (tabName === 'articles') {
    renderCustomArticlesList();
  } else if (tabName === 'dictations') {
    const langSelect = document.getElementById('select-custom-dictation-lang');
    if (langSelect) langSelect.value = currentLanguage || 'arabic';
    refreshDictationsList();
    renderCustomDictationsList();
    renderCustomDictationsList();
  }
}

function openAddUserModal() {
  closeAllDropdowns();
  const inputName = document.getElementById('input-user-name');
  const errorMsg = document.getElementById('add-user-error');
  if (inputName) inputName.value = '';
  if (errorMsg) errorMsg.style.display = 'none';
  const modal = document.getElementById('modal-add-user');
  if (modal) modal.style.display = 'flex';
  if (inputName) setTimeout(() => inputName.focus(), 80);
}

function closeAddUserModal() {
  const modal = document.getElementById('modal-add-user');
  if (modal) modal.style.display = 'none';
}

function submitAddNewUser() {
  const inputName = document.getElementById('input-user-name');
  const selectLevel = document.getElementById('select-user-level');
  const inputTarget = document.getElementById('input-target-wpm');
  const errorMsg = document.getElementById('add-user-error');

  const name = (inputName ? inputName.value : '').trim();
  const level = selectLevel ? selectLevel.value : 'مبتدئ';
  const targetWpm = parseInt(inputTarget ? inputTarget.value : '30', 10) || 30;

  if (!name) {
    if (errorMsg) {
      errorMsg.textContent = t('users.error_empty_name');
      errorMsg.style.display = 'block';
    }
    return;
  }

  if (Array.from(name).length > 32) {
    if (errorMsg) {
      errorMsg.textContent = t('users.error_name_too_long');
      errorMsg.style.display = 'block';
    }
    return;
  }

  if (profileStore.profiles.some(p => p.name.toLowerCase() === name.toLowerCase())) {
    if (errorMsg) {
      errorMsg.textContent = t('users.error_duplicate_name');
      errorMsg.style.display = 'block';
    }
    return;
  }

  const newProfile = {
    name,
    level,
    target_wpm: targetWpm,
    total_practice_time_secs: 0,
    best_net_wpm: 0.0,
    avg_accuracy: 100.0,
    history: [],
    is_default: false
  };

  profileStore.profiles.push(newProfile);
  closeAddUserModal();

  sendIpc({
    action: "CreateUser",
    payload: {
      name: name,
      level: level,
      target_wpm: targetWpm,
      language: currentLanguage || "arabic"
    }
  });

  switchActiveUser(name);
}

/* ==========================================================================
   Daily Analytics Dashboard & Pure Vector SVG Chart
   ========================================================================== */

function openAnalyticsModal() {
  closeAllDropdowns();
  const profile = getActiveProfile();

  const displayName = resolveTraineeDisplayName(profile);
  document.getElementById('analytics-student-name').textContent = displayName;
  const targetLabel = t('analytics.target_badge', {
    target: formatWpmDisplay(profile.target_wpm || 30),
    unit: t('stats.wpm_unit')
  });
  document.getElementById('analytics-target-badge').textContent = targetLabel;

  // Aggregate stats (derived from history + live session deltas)
  const agg = (window.TypingCore && typeof window.TypingCore.computeProfileAggregateStats === 'function')
    ? window.TypingCore.computeProfileAggregateStats(profile)
    : { bestNetWpm: profile.best_net_wpm || 0, totalPracticeTimeSecs: profile.total_practice_time_secs || 0, avgNetWpm: 0, avgAccuracy: 100 };
  const bestWpm = formatWpmDisplay(agg.bestNetWpm);
  const totalMins = Math.round(agg.totalPracticeTimeSecs / 60);
  const avgWpm = formatWpmDisplay(agg.avgNetWpm);
  const avgAcc = formatAccuracyDisplay(agg.avgAccuracy);

  document.getElementById('stat-best-wpm').textContent = `${bestWpm} ${t('stats.wpm_unit')}`;
  document.getElementById('stat-avg-wpm').textContent = `${avgWpm} ${t('stats.wpm_unit')}`;
  document.getElementById('stat-avg-accuracy').textContent = `${avgAcc}%`;
  document.getElementById('stat-total-time').textContent = `${totalMins} ${t('analytics.mins_unit')}`;

  renderAnalyticsChart(profile);
  renderSessionsTable(profile);
  updateAnalyticsCertificateButton(profile);

  const modal = document.getElementById('modal-analytics');
  if (modal) modal.style.display = 'flex';
}

function updateAnalyticsCertificateButton(profile) {
  const btn = document.getElementById('btn-analytics-certificate');
  const lbl = document.getElementById('lbl-analytics-certificate') || btn;
  if (!btn) return;

  const isEn = (currentUiLanguage === 'en');
  const targetWpm = (profile && profile.target_wpm) || 30;
  const catalog = buildCatalog(currentLanguage);
  const achievements = (window.CertificateCore && window.CertificateCore.computeAchievements)
    ? window.CertificateCore.computeAchievements((profile && profile.history) || [], targetWpm, catalog, currentLanguage || 'arabic')
    : null;

  const hasPasses = Boolean(
    achievements &&
    ((achievements.lessons && achievements.lessons.length > 0) ||
     (achievements.tests && achievements.tests.length > 0))
  );

  btn.disabled = !hasPasses;
  if (hasPasses) {
    lbl.textContent = isEn ? '🏆 Issue Achievements Certificate' : '🏆 إصدار شهادة الإنجازات';
  } else {
    lbl.textContent = isEn ? 'No achievements recorded yet' : 'لم تُسجَّل إنجازات بعد';
  }
}

function openAchievementsCertificateFromAnalytics() {
  openCertificateModal({ kind: 'achievements' }, null);
}

function closeAnalyticsModal() {
  const modal = document.getElementById('modal-analytics');
  if (modal) modal.style.display = 'none';
}

function renderAnalyticsChart(profile) {
  const wrapper = document.getElementById('analytics-chart-wrapper');
  if (!wrapper) return;

  const history = profile.history || [];
  if (history.length === 0) {
    const emptyMsg = (currentUiLanguage === 'en')
      ? 'No recorded sessions yet for this trainee.<br>Complete your first lesson to view your progress chart here!'
      : 'لا توجد جلسات مسجلة حتى الآن لهذا المتدرب.<br>أكمل أول درس لترى منحنى تقدمك البياني هنا!';
    wrapper.innerHTML = `
      <div class="chart-empty-state">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>
        <p>${emptyMsg}</p>
      </div>
    `;
    return;
  }

  // Draw pure responsive SVG chart
  const data = history.slice(-14); // Last 14 sessions
  const width = 680;
  const height = 220;
  const padL = 40;
  const padR = 20;
  const padT = 20;
  const padB = 30;

  const maxVal = Math.max(60, ...data.map(d => Math.max(d.net_wpm || 0, d.gross_wpm || 0))) + 10;
  const stepX = (width - padL - padR) / Math.max(data.length - 1, 1);

  let netPoints = [];
  let dotsSvg = '';

  data.forEach((d, i) => {
    const x = padL + i * stepX;
    const yNet = padT + (height - padT - padB) * (1 - (d.net_wpm || 0) / maxVal);
    netPoints.push(`${x},${yNet}`);
    const tooltipText = (currentUiLanguage === 'en')
      ? `Session ${i + 1}: ${Math.round(d.net_wpm)} WPM (Accuracy: ${Math.round(d.accuracy)}%)`
      : `جلسة ${i + 1}: ${Math.round(d.net_wpm)} ك/د (دقة: ${Math.round(d.accuracy)}%)`;
    dotsSvg += `
      <circle cx="${x}" cy="${yNet}" r="4" fill="#0078d4" stroke="#ffffff" stroke-width="2">
        <title>${tooltipText}</title>
      </circle>
      <text x="${x}" y="${yNet - 8}" font-size="10" text-anchor="middle" fill="var(--text-main)" font-weight="600">${Math.round(d.net_wpm)}</text>
    `;
  });

  // Target line
  const targetWpm = profile.target_wpm || 30;
  const targetY = padT + (height - padT - padB) * (1 - targetWpm / maxVal);
  const targetLineText = (currentUiLanguage === 'en')
    ? `Target Speed: ${targetWpm}`
    : `هدف السرعة: ${targetWpm}`;

  const svgHtml = `
    <svg viewBox="0 0 ${width} ${height}" class="analytics-svg" preserveAspectRatio="none">
      <!-- Grid lines -->
      <line x1="${padL}" y1="${padT}" x2="${width - padR}" y2="${padT}" stroke="var(--card-border)" stroke-dasharray="3 3"></line>
      <line x1="${padL}" y1="${(padT + height - padB) / 2}" x2="${width - padR}" y2="${(padT + height - padB) / 2}" stroke="var(--card-border)" stroke-dasharray="3 3"></line>
      <line x1="${padL}" y1="${height - padB}" x2="${width - padR}" y2="${height - padB}" stroke="var(--card-border)"></line>

      <!-- Target line -->
      <line x1="${padL}" y1="${targetY}" x2="${width - padR}" y2="${targetY}" stroke="#ffaa00" stroke-width="1.5" stroke-dasharray="4 4"></line>
      <text x="${width - padR - 5}" y="${targetY - 5}" font-size="10" text-anchor="end" fill="#ffaa00" font-weight="700">${targetLineText}</text>

      <!-- Polyline -->
      <polyline points="${netPoints.join(' ')}" fill="none" stroke="#0078d4" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"></polyline>

      <!-- Data Dots -->
      ${dotsSvg}

      <!-- Axis Labels -->
      <text x="${padL - 6}" y="${padT + 4}" font-size="9" text-anchor="end" fill="var(--text-secondary)">${Math.round(maxVal)}</text>
      <text x="${padL - 6}" y="${height - padB + 3}" font-size="9" text-anchor="end" fill="var(--text-secondary)">0</text>
    </svg>
  `;

  wrapper.innerHTML = svgHtml;
}

function formatSessionDateTime(rawDate) {
  if (!rawDate) return (currentUiLanguage === 'en') ? 'Today' : 'اليوم';
  try {
    const d = new Date(rawDate);
    if (isNaN(d.getTime())) {
      return String(rawDate).split('T')[0];
    }
    const yr = d.getFullYear();
    const mo = String(d.getMonth() + 1).padStart(2, '0');
    const da = String(d.getDate()).padStart(2, '0');
    const hr = String(d.getHours()).padStart(2, '0');
    const mi = String(d.getMinutes()).padStart(2, '0');
    return `${yr}-${mo}-${da} ${hr}:${mi}`;
  } catch (_) {
    return String(rawDate).split('T')[0];
  }
}

function renderSessionsTable(profile) {
  const table = document.getElementById('analytics-history-table');
  const tbody = table ? (table.querySelector('tbody') || document.getElementById('tbody-user-sessions')) : document.getElementById('tbody-user-sessions');
  if (!tbody) return;

  const history = profile.history || [];
  if (history.length === 0) {
    const emptyRowMsg = (currentUiLanguage === 'en')
      ? 'No recorded practice sessions yet'
      : 'لا توجد تدريبات مسجلة حتى الآن';
    tbody.innerHTML = `<tr><td colspan="5" style="text-align:center; color:var(--text-secondary);">${emptyRowMsg}</td></tr>`;
    return;
  }

  tbody.innerHTML = history.slice(-10).reverse().map(h => {
    const mins = Math.floor((h.duration_secs || 0) / 60);
    const secs = Math.round((h.duration_secs || 0) % 60);
    const timeStr = `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    const rawDate = h.date_iso || h.timestamp;
    const dateStr = formatSessionDateTime(rawDate);
    let displayTitle = h.lesson_title;
    if (!displayTitle) {
      if (h.exercise_type && typeof h.exercise_type === 'object') {
        const typeName = h.exercise_type.type;
        const num = h.exercise_type.number;
        if (num && num > 0) {
          if (currentUiLanguage === 'en') {
            displayTitle = typeName === 'Test' ? `Test ${num}` : `Lesson ${num}`;
          } else {
            displayTitle = typeName === 'Test' ? `اختبار ${num}` : `الدرس ${num}`;
          }
        }
      }
    }
    if (!displayTitle) {
      displayTitle = t('analytics.general_practice');
    }
    const escDate = (window.DictationCore && DictationCore.escapeHtml) ? DictationCore.escapeHtml(dateStr) : dateStr;
    const escTitle = (window.DictationCore && DictationCore.escapeHtml) ? DictationCore.escapeHtml(displayTitle) : displayTitle;
    return `
      <tr>
        <td>${escDate}</td>
        <td>${escTitle}</td>
        <td style="font-weight:700; color:#0078d4;">${formatWpmDisplay(h.net_wpm)} ${t('stats.wpm_unit')}</td>
        <td style="color:${(h.accuracy || 100) >= 95 ? '#107c41' : '#d83b01'}; font-weight:600;">${formatAccuracyDisplay(h.accuracy)}%</td>
        <td>${timeStr}</td>
      </tr>
    `;
  }).join('');
}

/* ==========================================================================
   Bilingual Dictionaries & Keyboard Dynamic Layout
   ========================================================================== */

/* ==========================================================================
   Curriculum Manifests & Caching (FEAT-24)
   ========================================================================== */

const CURRICULUM_INDEX_STATIC = {
  arabic: {
    language: 'arabic',
    units: [
      { id: 'intro', lessons: ['ar-beginner-00'] },
      { id: 'home-row', lessons: ['ar-beginner-01', 'ar-beginner-02', 'ar-beginner-03', 'ar-beginner-04', 'ar-beginner-05'] },
      { id: 'top-row', lessons: ['ar-beginner-06', 'ar-beginner-07', 'ar-beginner-08', 'ar-beginner-09', 'ar-beginner-10', 'ar-beginner-11'] },
      { id: 'bottom-row', lessons: ['ar-beginner-12', 'ar-beginner-13', 'ar-beginner-14', 'ar-beginner-15', 'ar-beginner-16'] },
      { id: 'shift-symbols', lessons: ['ar-beginner-17'] },
      { id: 'numbers', lessons: ['ar-beginner-18'] },
      { id: 'review', lessons: ['ar-beginner-19'] }
    ],
    test: 'ar-beginner-test'
  },
  english: {
    language: 'english',
    units: [
      { id: 'intro', lessons: ['en-beginner-00'] },
      { id: 'home-row', lessons: ['en-beginner-01', 'en-beginner-02', 'en-beginner-03', 'en-beginner-04', 'en-beginner-05'] },
      { id: 'top-row', lessons: ['en-beginner-06', 'en-beginner-07', 'en-beginner-08', 'en-beginner-09', 'en-beginner-10'] },
      { id: 'bottom-row', lessons: ['en-beginner-11', 'en-beginner-12', 'en-beginner-13', 'en-beginner-14', 'en-beginner-15'] },
      { id: 'shift-symbols', lessons: ['en-beginner-16', 'en-beginner-17'] },
      { id: 'numbers', lessons: ['en-beginner-18'] },
      { id: 'review', lessons: ['en-beginner-19'] }
    ],
    test: 'en-beginner-test'
  }
};

const CURRICULUM_DATA_STATIC = {"lessons":{"arabic":{"0":{"id":"ar-beginner-00","language":"arabic","level":"beginner","order":0,"unit":"intro","new_keys":["ب","ت"],"goal":{"accuracy":95,"wpm":null},"i18n":{"title":"lesson.ar-beginner-00.title","summary":"lesson.ar-beginner-00.summary","tip":"lesson.ar-beginner-00.tip","key_tips":{"ب":"key.ar.ب","ت":"key.ar.ت"}},"stages":[{"type":"introduce","text":"ب ب ب ت ت ت بت تب ببت تبت بب تت بتت تبب بت تب تت بب تبت بتب بت تت تب بب بتب تت بتب تبت بب"},{"type":"review","generated":true}]},"1":{"id":"ar-beginner-01","language":"arabic","level":"beginner","order":1,"unit":"home-row","new_keys":["ن","ي"],"goal":{"accuracy":95,"wpm":null},"i18n":{"title":"lesson.ar-beginner-01.title","summary":"lesson.ar-beginner-01.summary","tip":"lesson.ar-beginner-01.tip","key_tips":{"ن":"key.ar.ن","ي":"key.ar.ي"}},"stages":[{"type":"introduce","text":"ن ن ن ي ي ي ني ين نن يي نين يني ن ي ن ن ي ن ي ي ني نن ين يي نيي ينن نني يين بن تي نب بت بيت بنت تين بني يبني"},{"type":"reinforce","text":"نب ين بت تي نن يي ني ين تب بت بي تت بب تين بني نبي بيتي تبني ين نب تي بت يني نين بتب تبت ين نب تي بن تي بي نبي تبني بني تين يبت نبني بين بنت بيت تبني بيتي بنتي نبت بني تين نبي بيتي ين نب بت تي يني نين نبت"},{"type":"words","text":"بيت بنت تين بين بني يبني تبني نبت بيتي بنتي نبي يبيت تبيت بنيت تبين نبين بنين نبيت يبت نبني تبت ينبني تبيني يبيني تبنيت بت ين نب تي بيتي بنتي بين تين بني بيت نبت نبي تبيت يبيت بنيت"},{"type":"sentences","text":"بنت تبني بيت بني\nبني يبني بيت تين\nبنت تبيت بين بيتي\nبنيت بيت بني بيتي\nبنتي تبني بين تين\nنبي يبني بيتي\nبنت تبني بين بني\nيبني بني بيتي بين تين\nبنتي تبيت بين بيتي"},{"type":"review","generated":true}]},"2":{"id":"ar-beginner-02","language":"arabic","level":"beginner","order":2,"unit":"home-row","new_keys":["م","س","ك","ش"],"goal":{"accuracy":95,"wpm":null},"i18n":{"title":"lesson.ar-beginner-02.title","summary":"lesson.ar-beginner-02.summary","tip":"lesson.ar-beginner-02.tip","key_tips":{"م":"key.ar.م","س":"key.ar.س","ك":"key.ar.ك","ش":"key.ar.ش"}},"stages":[{"type":"introduce","text":"م م س س ك ك ش ش مس كش سم شك مك سش كم شس مش سك شم كس ممم سسس ككك ششش مسكش كشمش مم سس كتب سكت كسب تمسك"},{"type":"reinforce","text":"مس كم شك شم سم بك يت نس مك كم سم كن يش كت مب كمنت شسيب تنمك بيسش سمك كمش مشمس كمس شكم ممسك مشمس شمس سكم مسك كتب سكت سمك شمس كسب تمسك يمسك مشت مشيت كيس شيب شك كم مس نمش سبت ميت كنس يسكب"},{"type":"words","text":"مشمش سمك شمس مسك كتب سكت تمسك كسب مسكن سكين يمسك تمشي يمشي مشت مشيت كيس شيب شك كم مس نمش سبت ميت كنس يسكب تكسب نسيم سمين شتم مسبك تبسم يبتسم سكب سكبت كسبي مكتبي تمشيت تشم"},{"type":"sentences","text":"كتبت بنت مسك\nكسب بني مسكن\nيمسك بني سمك\nتمشي بنت بين بيتي\nمشت بنتي سبت\nسكت بني بين كتب\nتمسك بنتي مشمش\nشمس تمس بيتي\nكسب بني تين\nكتبت بنتي كتب\nيبتسم بني بمسكن كسب"},{"type":"review","generated":true}]},"3":{"id":"ar-beginner-03","language":"arabic","level":"beginner","order":3,"unit":"home-row","new_keys":["ا","ل"],"goal":{"accuracy":95,"wpm":null},"i18n":{"title":"lesson.ar-beginner-03.title","summary":"lesson.ar-beginner-03.summary","tip":"lesson.ar-beginner-03.tip","key_tips":{"ا":"key.ar.ا","ل":"key.ar.ل"}},"stages":[{"type":"introduce","text":"ا ا ا ل ل ل ال لا اا لل الا لال ا ل ا ا ل ا ل ل ال اا لا لل الل لاا اال للا كلاب كتاب مال سال نام مات نبات بستان سلام"},{"type":"reinforce","text":"ال لا بل تل نم يم سم كم كل مل سل كلل ملل سلام كلام لسان نبات بستان كلاب كتاب مال سال نام مات سلال بلابل شال مسلك مكان كان سلك ملك مسلك كمال لبن ليل بلبل سليم سيل تلال لسان سلال شلال"},{"type":"words","text":"باب كتاب كلاب مال سال نام مات نبات بستان سلام كلام لسان نمل سلال بلابل شال مكان كان سلك ملك مسلك كمال لبن ليل بلبل سليم مسالم نبال كاتب سكان مسالك شلال لبان تبيان بنان بيان"},{"type":"sentences","text":"نام بلبل بين تلال\nكان مكان سلام\nكتب كمال كتاب نبات\nسال سيل بين تلال بستان\nكلام كمال سليم\nسكن كمال ببيت سلام\nمال كمال كان لك\nلبن سليم لكل بيت\nباب بيت كمال سليم\nشلال يسيل بين تلال بستان"},{"type":"review","generated":true}]},"4":{"id":"ar-beginner-04","language":"arabic","level":"beginner","order":4,"unit":"home-row","new_keys":["أ","ط"],"goal":{"accuracy":95,"wpm":null},"i18n":{"title":"lesson.ar-beginner-04.title","summary":"lesson.ar-beginner-04.summary","tip":"lesson.ar-beginner-04.tip","key_tips":{"أ":"key.ar.أ","ط":"key.ar.ط"}},"stages":[{"type":"introduce","text":"أ أ أ ط ط ط أط طأ أأ طط أطأ طأط أ ط أ أ ط أ ط ط أط أأ طأ طط أطط طأأ أأط ططأ أب أملس بط طين طبل طلب بطل أمان أمين"},{"type":"reinforce","text":"أط طأ أب أمل ألم أكل بط طين طبل طلب بطل أبطال طاب طال طمس طلاسم أمان أمين أنيس أملس بطاطا أطلس طبل طلب بطل طاب طال طمس أنيس أملس طبال أطلال أنياب أمتنا أطياب طمأن تأمل تألم أنس أنتم"},{"type":"words","text":"أب أمان أمين أنيس أمل ألم أكل بط طين طبل طلب بطل أبطال طاب طال طمس طلاسم بطاطا أطلس أملس أم أمن كأمل طبال أطلال أنياب أمتنا أطياب طمأن تأمل تألم يأكل تأكل نأكل أكلت أكلنا أنس أنتم"},{"type":"sentences","text":"طلب أب طين بستان\nطال ليل أمل\nأكل بط نبات بستان\nبطل أطلس طلب سلام\nأمين كتب كتاب أمان\nطاب مكان بستان أمل\nأمل أكلت تين بستان\nطلب أنيس أمان لكل أم\nأب أكل مشمش بستان"},{"type":"review","generated":true}]},"5":{"id":"ar-beginner-05","language":"arabic","level":"beginner","order":5,"unit":"home-row","new_keys":["،",":","\""],"goal":{"accuracy":95,"wpm":null},"i18n":{"title":"lesson.ar-beginner-05.title","summary":"lesson.ar-beginner-05.summary","tip":"lesson.ar-beginner-05.tip","key_tips":{"،":"key.ar.،",":":"key.ar.:","\"":"key.ar.\""}},"stages":[{"type":"introduce","text":"، ، : : \" \" ،: :\" \"، :، \": ،\" ،، :: \"\" ،:\" \":، ، : \" ، \" : ،\": :،\" ،،: ::\" \"\"، كتب: \"سلام\"، طلب: \"أمان\"، سأل: \"أمل\""},{"type":"reinforce","text":"، : \" ، : \" ،، :: \"\" ،: :\" \"، :، ،\" \": كتب: \"سلام\"، طلب: \"أمان\"، سأل: \"أمل\"، أمن: \"سلام\"، طاب: \"مكان\"، مال: \"بستان\"، كمال: \"أنيس\"، بطل: \"أم\"، كتاب: \"طين\""},{"type":"words","text":"كتب: طلب: سأل: أمل: نال: بطل: كمال: أمين: أنيس: \"أمان\" \"سلام\" \"طين\" \"كتاب\" \"بستان\" \"لبن\" \"مال\" \"مسكن\" كمال، أمين، أنيس، بطل، سلام، أمان، كتاب، بستان، أم، بطاطا، طين، سكين، مسك، مشمش، سمك"},{"type":"sentences","text":"كتب كمال: \"أمان\"، طلب أمين: \"سلام\"\nسأل أب: \"طين بستان\"، أمل أنيس: \"سلام لكل أم\"\nكتب بطل: \"سلام\"، سأل كمال: \"كتاب أمان\"\nطلب أمين: \"بستان سلام\"، كتب أب: \"أمان لكل أم\""},{"type":"review","generated":true}]},"6":{"id":"ar-beginner-06","language":"arabic","level":"beginner","order":6,"unit":"top-row","new_keys":["ع","ق"],"goal":{"accuracy":95,"wpm":null},"i18n":{"title":"lesson.ar-beginner-06.title","summary":"lesson.ar-beginner-06.summary","tip":"lesson.ar-beginner-06.tip","key_tips":{"ع":"key.ar.ع","ق":"key.ar.ق"}},"stages":[{"type":"introduce","text":"ع ع ع ق ق ق عق قع عع قق عقع قعق ع ق ع ع ق ع ق ق عق عع قع قق عقق قعع ععق ققع علم قلم عقل عسل قال سمع قط عقاب قاسم"},{"type":"reinforce","text":"عق قع عم كم عل كل عس قس عن قن عي قي عب قب عت قت عقاب عقل علم قلم عسل قط قال علق قاسم معمل قناع قاطع عالي قطط قاع علام عقال قلق عاقل سباق مقام عسقلان علقم مطلع"},{"type":"words","text":"علم قلم عقاب عقل سمع قط قال علق قاسم عسل مقال معمل قناع قاطع عالي قطط قاع علام عقال قلق عاقل سباق مقام عسقلان علقم مطلع قلع نعاس عقيق عاق عقعق مساق سباق لقان"},{"type":"sentences","text":"الطالب يكتب بالقلم\nقال قاسم: علم سليم\nسمع عاقل مقال كمال\nعسل بستان طعام سليم\nكتب قاسم بالقلم كتاب علم\nقلم كمال كتب سلام\nعقل سليم يطلب علم طيب للكل\nقال كمال: عسل طيب سليم للكل"},{"type":"review","generated":true}]},"7":{"id":"ar-beginner-07","language":"arabic","level":"beginner","order":7,"unit":"top-row","new_keys":["ه","ث"],"goal":{"accuracy":95,"wpm":null},"i18n":{"title":"lesson.ar-beginner-07.title","summary":"lesson.ar-beginner-07.summary","tip":"lesson.ar-beginner-07.tip","key_tips":{"ه":"key.ar.ه","ث":"key.ar.ث"}},"stages":[{"type":"introduce","text":"ه ه ه ث ث ث هث ثه هه ثث هثه ثهث ه ث ه ه ث ه ث ث هث هه ثه ثث هثث ثهه ههث ثثه هم هنا ثمن ثلاث ثعلب مثل تمثال هلال سهم"},{"type":"reinforce","text":"هث ثه هم ثم هن ثن هي ثي هب ثب هت ثت هل ثل هك ثك هس ثس هش ثش هع ثع هق ثق سهم نبه مهل هلال ثياب هبط همس تهام سهام شهاب لهب مهم بهي هاني ثابت ثبت لهيب مهم ثبات مهل"},{"type":"words","text":"هم هنا ثمن ثلاث ثعلب مثل تمثال ثبات سهم نبه مهل هلال ثياب هبط همس تهام سهام ثبات شهاب لهب بهي هاني ثابت ثبت تمام مسالم لهيب هيمان مهل شهب بث همم مهم سها"},{"type":"sentences","text":"هنا بيت سليم\nطلب قاسم كتاب علم سليم\nهنا نبات بستان كمال\nهم هنا بسلام تام\nثمن قلم قاسم قليل\nقال هاني: هنا علم سليم\nشهاب يسطع بين تلال مكانا\nهنا قاسم سليم بهي"},{"type":"review","generated":true}]},"8":{"id":"ar-beginner-08","language":"arabic","level":"beginner","order":8,"unit":"top-row","new_keys":["خ","ص"],"goal":{"accuracy":95,"wpm":null},"i18n":{"title":"lesson.ar-beginner-08.title","summary":"lesson.ar-beginner-08.summary","tip":"lesson.ar-beginner-08.tip","key_tips":{"خ":"key.ar.خ","ص":"key.ar.ص"}},"stages":[{"type":"introduce","text":"خ خ خ ص ص ص خص صخ خخ صص خصخ صخص خ ص خ خ ص خ ص ص خص خخ صخ صص خصص صخخ خخص صصخ خشب خاص خصم نخل مخلص بصل صلب خاتم خيل"},{"type":"reinforce","text":"خص صخ خم صم خن صن خي صي خب صب خت صت خل صل خك صك خس صس خش صش خع صع خق صق خه صه خث كث خشب خاص خصم نخل مخلص بصل صلب خيل صامت صانع خط خاتم صمت خيال خلاص خالص خيم صانع مصانع مخالب"},{"type":"words","text":"خشب خاص خصم نخل مخلص بصل صلب خيل صامت صانع خط خاتم صمت خيال خلاص خالص خيم صانع مصانع مخالب صانعين مصب صب خصب صليب مختص خلاصات صانعات مخصب مصابين خيل صلبان صامتين"},{"type":"sentences","text":"صانع مخلص يصنع خشب بستان\nقال صانع: خشب متين هنا\nبصل بستان طعام طيب سليم\nخط قاسم كتاب خاص\nصانع مخلص كتب كلام سليم\nخلاص العمل بأمان خلق أصيل سليم\nصانع الخشب يتقن عمله بالكامل سليم"},{"type":"review","generated":true}]},"9":{"id":"ar-beginner-09","language":"arabic","level":"beginner","order":9,"unit":"top-row","new_keys":["ح","ض"],"goal":{"accuracy":95,"wpm":null},"i18n":{"title":"lesson.ar-beginner-09.title","summary":"lesson.ar-beginner-09.summary","tip":"lesson.ar-beginner-09.tip","key_tips":{"ح":"key.ar.ح","ض":"key.ar.ض"}},"stages":[{"type":"introduce","text":"ح ح ح ض ض ض حض ضح حح ضض حضح ضحض ح ض ح ح ض ح ض ض حض حح ضح ضض حضض ضحح ححض ضضح حليب حمص صحن لحم ملح حبل حقل صباح حصان"},{"type":"reinforce","text":"حض ضح حم ضم حن ضن حي ضي حب ضب حت ضت حل ضل حك ضك حس ضس حش ضش حع ضع حق ضق حه ضه حث ضث حخ ضخ حص ضص حليب حمص صحن لحم ملح حبل حقل صباح ضاحك حكيم حصان حضن ضخم حطب حمل حماس حبات"},{"type":"words","text":"حليب حمص صحن لحم ملح حبل حقل صباح ضاحك حكيم حصان حضن ضخم حطب حمل حماس حبات ضباب حياك ضياع صحاح مسبح صلح حليم حلال حطام حاصل حماسي مضاحك صحاح ضاحكين حلب صباحي"},{"type":"sentences","text":"حلب حكيم حليب صباح\nحليب صباح طعام صحي طيب\nحل ضاحك مخلص بالصباح\nصحن حليب مع لحم طيب\nحبل متين بحقل قاسم\nضحك حليم مخلص بمكاننا الصباحي\nصلح الصاحب خلق حليم سليم\nحطام الحطب حصل بالصباح الساطع"},{"type":"review","generated":true}]},"10":{"id":"ar-beginner-10","language":"arabic","level":"beginner","order":10,"unit":"top-row","new_keys":["ج","د","ذ"],"goal":{"accuracy":95,"wpm":null},"i18n":{"title":"lesson.ar-beginner-10.title","summary":"lesson.ar-beginner-10.summary","tip":"lesson.ar-beginner-10.tip","key_tips":{"ج":"key.ar.ج","د":"key.ar.د","ذ":"key.ar.ذ"}},"stages":[{"type":"introduce","text":"ج ج د د ذ ذ جد دذ ذج دج ذد جذ جج دد ذذ جدذ ذدج ج د ذ ج ذ د جذد دجذ ججد ددذ ذذج جمل ذهب جديد جبل ذكي جذاب نجد جهاد لذيذ"},{"type":"reinforce","text":"جد دج جذ ذج دخ خد ذد دذ جمل ذهب جديد جبل ذكي جذاب نجد جهاد لذيذ دجاج جلد جند جد ذنب ذيل مداد مسجد جلال جناح دمج جاهد جاد مهد دمع داس جذب جدل جحيم مجد جديدات ذكيين"},{"type":"words","text":"جمل ذهب جديد جبل ذكي جذاب نجد جهاد لذيذ دجاج جلد جند جد ذنب ذيل مداد مسجد جلال جناح دمج جاهد جاد مهد دمع داس جذب جدل جحيم حداد جديدات أجداد مدن أذيال مجد مجاهد أجدادنا"},{"type":"sentences","text":"سكن مجتهد بيت جديد\nذهب ذكي لمسجد الجبل\nجمل صامد يمشي بالجبل\nنال قاسم ذهب جديد\nهذا سياج جديد متين\nطعام لذيذ صحي للجادين\nجهاد الذات خلق جليل سليم هنا\nجد قاسم ذكي جذاب"},{"type":"review","generated":true}]},"11":{"id":"ar-beginner-11","language":"arabic","level":"beginner","order":11,"unit":"top-row","new_keys":["غ","ف","إ"],"goal":{"accuracy":95,"wpm":null},"i18n":{"title":"lesson.ar-beginner-11.title","summary":"lesson.ar-beginner-11.summary","tip":"lesson.ar-beginner-11.tip","key_tips":{"غ":"key.ar.غ","ف":"key.ar.ف","إ":"key.ar.إ"}},"stages":[{"type":"introduce","text":"غ غ ف ف إ إ غف فإ إغ فغ إف غإ غغ فف إإ غفإ إفغ غ ف إ غ إ ف غإف فغإ غغف ففإ إإغ غصن فيل فتح إمام إيمان غيث فضل إنسان نافع"},{"type":"reinforce","text":"غف فغ غإ إغ فإ إف غصن فيل فتح إمام إيمان غيث فضل إنسان فهم فحص فصح إتقان نافع غالي فلاح غمام إحسان إلهام فم غسق غافل فعال غل إفصاح إنفاق إقدام غالي غلمان إعلان فسيح أغصان"},{"type":"words","text":"غصن فيل فتح إمام إيمان غيث فضل إنسان فهم فحص فصح إتقان نافع غالي فلاح غمام إحسان إلهام فم غسق غافل فعال غل إفصاح إنفاق إقدام غلمان فحم أغصان إعلان فسيح فالح أفاعي"},{"type":"sentences","text":"قال الإمام: العلم ثمين هنا\nفتح فلاح باب حقل فسيح\nإتقان العمل فضل عالي حميد\nغيث سقط في حقل جديد\nفهم ذكي يبحث عن علم نافع\nقال الإمام: إيمان صادق أمان للكل\nفضل الإحسان جميل في كل مقام\nإقدام الشاب دليل فهمه السليم"},{"type":"review","generated":true}]},"12":{"id":"ar-beginner-12","language":"arabic","level":"beginner","order":12,"unit":"bottom-row","new_keys":["ة","ر","لا"],"goal":{"accuracy":95,"wpm":null},"i18n":{"title":"lesson.ar-beginner-12.title","summary":"lesson.ar-beginner-12.summary","tip":"lesson.ar-beginner-12.tip","key_tips":{"ة":"key.ar.ة","ر":"key.ar.ر","لا":"key.ar.لا"}},"stages":[{"type":"introduce","text":"ة ة ر ر لا لا ةر رلا لاة رة لار ةلا ةة رر لالا ةرلا لارة ة ر لا ة لا ر ةلار رةلا ةةر ررلا لالاة مدرسة شجرة رحلة ربيع كتابة لا لاعب بلاد"},{"type":"reinforce","text":"ةر رة رلا لار ةلا لاة مدرسة شجرة رحلة ربيع كتابة لا لاعب بلاد رسالة قرية حديقة قطار تجارة رجل راية رمل دار نهر بحر قمر مطر حرية رباط فرس درس جدار درهم صقر سحر عمارة"},{"type":"words","text":"مدرسة شجرة رحلة ربيع كتابة لا لاعب بلاد رسالة قرية حديقة قطار تجارة رجل راية رمل دار نهر بحر قمر مطر حرية رباط فرس درس جدار درهم صقر سحر عمارة ركاب راحة رامي"},{"type":"sentences","text":"لا تترك طلب المعرفة في المدرسة\nرحلة الربيع جميلة للقرية\nكتب التلميذ رسالة شكر للمعلم\nشجرة الحديقة مثمرة بالثمار\nقطار البلاد سريع أمين بين المدن\nجلس الرجل قرب شجرة المدرسة\nالمطالعة مفتاح المعرفة لكل راغب"},{"type":"review","generated":true}]},"13":{"id":"ar-beginner-13","language":"arabic","level":"beginner","order":13,"unit":"bottom-row","new_keys":["و","ؤ"],"goal":{"accuracy":95,"wpm":null},"i18n":{"title":"lesson.ar-beginner-13.title","summary":"lesson.ar-beginner-13.summary","tip":"lesson.ar-beginner-13.tip","key_tips":{"و":"key.ar.و","ؤ":"key.ar.ؤ"}},"stages":[{"type":"introduce","text":"و و و ؤ ؤ ؤ وؤ ؤو وو ؤؤ وؤو ؤوؤ و ؤ و و ؤ و ؤ ؤ وؤ وو ؤو ؤؤ وؤؤ ؤوو ووؤ ؤؤو وطن ورود فؤاد مؤمن نور قمر صوت نوم يوم"},{"type":"reinforce","text":"وؤ ؤو وو ؤؤ وطن ورود فؤاد مؤمن نور قمر صوت نوم يوم وعد لؤلؤ مؤتمر قوة وقت وجوه قلوب موج ثوب مولد شوق واد مؤلف رؤوس لؤي وداد رسول سوق طور فوق حول وجود وقار وفود"},{"type":"words","text":"وطن ورود فؤاد مؤمن نور صوت نوم يوم وعد لؤلؤ مؤتمر قوة وقت وجوه قلوب موج ثوب مولد شوق واد مؤلف رؤوس لؤي وداد رسول سوق طور فوق حول وقار وجود وفود مؤونة ود وثوق"},{"type":"sentences","text":"الوطن غالي في قلوب المؤمنين\nوجوه الطلاب مشرقة بنور العلم\nقال فؤاد: صدق الوعد خلق كريم\nصوت الحق قوي في كل وقت\nوقف المؤمن يدعو بالخير والسلام\nورود الحديقة تفتح في الربيع\nالتعاون قوة والفرقة ضعف"},{"type":"review","generated":true}]},"14":{"id":"ar-beginner-14","language":"arabic","level":"beginner","order":14,"unit":"bottom-row","new_keys":["ز","ء"],"goal":{"accuracy":95,"wpm":null},"i18n":{"title":"lesson.ar-beginner-14.title","summary":"lesson.ar-beginner-14.summary","tip":"lesson.ar-beginner-14.tip","key_tips":{"ز":"key.ar.ز","ء":"key.ar.ء"}},"stages":[{"type":"introduce","text":"ز ز ز ء ء ء زء ءز زز ءء زءز ءزء ز ء ز ز ء ز ء ء زء زز ءز ءء زءء ءزز ززء ءءز زهرة سماء ماء زمن زجاج جزء بدء هواء غزال"},{"type":"reinforce","text":"زء ءز زز ءء زهرة سماء ماء زمن زجاج جزء بدء هواء غزال زميل عزيز فضاء لقاء بناء وفاء براءة زراعة صحراء أزرق زرع نزاهة زمرد زفير إباء هناء زاهر جزاء عذب زاد زوال زيارة زملاء"},{"type":"words","text":"زهرة سماء ماء زمن زجاج جزء بدء هواء غزال زميل عزيز فضاء لقاء بناء وفاء براءة زراعة صحراء أزرق زرع نزاهة زمرد زفير إباء هناء زاهر جزاء عذب زاد زوال زيارة زملاء زهور"},{"type":"sentences","text":"الوطن عزيز والماء عذب\nتفتحت زهرة بيضاء في حديقة المنزل\nسماء بلادنا زرقاء صافية\nالنزاهة والوفاء من أخلاق المؤمن\nشرب الغزال الماء العذب من النهر\nبدء العمل بجد يثمر النجاح\nالهواء نقي في فضاء الصحراء الواسعة"},{"type":"review","generated":true}]},"15":{"id":"ar-beginner-15","language":"arabic","level":"beginner","order":15,"unit":"bottom-row","new_keys":["ظ","ئ"],"goal":{"accuracy":95,"wpm":null},"i18n":{"title":"lesson.ar-beginner-15.title","summary":"lesson.ar-beginner-15.summary","tip":"lesson.ar-beginner-15.tip","key_tips":{"ظ":"key.ar.ظ","ئ":"key.ar.ئ"}},"stages":[{"type":"introduce","text":"ظ ظ ظ ئ ئ ئ ظئ ئظ ظظ ئئ ظئظ ئظئ ظ ئ ظ ظ ئ ظ ئ ئ ظئ ظظ ئظ ئئ ظئئ ئظظ ظظئ ئئظ ظفر ظهر عظيم نظيف بئر فئة ذئب شاطئ طائر"},{"type":"reinforce","text":"ظئ ئظ ظظ ئئ ظفر ظهر عظيم نظيف بئر فئة ذئب شاطئ طائر رسائل وظيفة بيئة هادئ ظلال نظام حفظ حظ انتظار نظر موظف عظمة ظبي فائز قائد صائم بائع رداء ظافر ظلمات كائنات"},{"type":"words","text":"ظفر ظهر عظيم نظيف بئر فئة ذئب شاطئ طائر رسائل وظيفة بيئة هادئ ظلال نظام حفظ حظ انتظار نظر موظف عظمة ظبي فائز قائد صائم بائع رداء ظافر ظلمات كائنات وظائف ظريف"},{"type":"sentences","text":"المظهر النظيف يعكس بيئة راقية\nوقف الطائر الهادئ قرب شاطئ البحر\nحفظ النظام واجب عظيم لكل فرد\nالموظف الأمين يؤدي وظيفته بصدق\nجلسنا في ظلال الأشجار قرب البئر\nرسائل الشكر تبهج النفوس الصادقة"},{"type":"review","generated":true}]},"16":{"id":"ar-beginner-16","language":"arabic","level":"beginner","order":16,"unit":"bottom-row","new_keys":["ى","آ",".","؟"],"goal":{"accuracy":95,"wpm":null},"i18n":{"title":"lesson.ar-beginner-16.title","summary":"lesson.ar-beginner-16.summary","tip":"lesson.ar-beginner-16.tip","key_tips":{"ى":"key.ar.ى","آ":"key.ar.آ",".":"key.ar..","؟":"key.ar.؟"}},"stages":[{"type":"introduce","text":"ى ى آ آ . . ؟ ؟ ىآ .؟ آى ؟. ى. آ؟ .ى ؟آ ى؟ آ. ؟ى .آ ىآ. آ.؟ .؟ى ؟ىآ ىى آآ .. ؟؟ هدى منى فتى على إلى آمال آية آخر قرآن"},{"type":"reinforce","text":"ىآ .؟ آى ؟. هدى منى فتى على إلى آمال آية آخر قرآن مرعى مستشفى نجوى آثار آمن أولى مأوى آفاق مدى ذكرى فتاوى منتهى مألوف كبرى صغرى آبار هل؟ نعم. كيف؟ هنا. متى؟ الآن."},{"type":"words","text":"هدى منى فتى على إلى آمال آية آخر قرآن مرعى مستشفى نجوى آثار آمن أولى مأوى آفاق مدى ذكرى فتاوى منتهى مألوف كبرى صغرى آبار آمالنا آياتهم آفاقها مرعانا أسرى"},{"type":"sentences","text":"هل قرأت آيات من القرآن الكريم؟ نعم، تلوت سورة الضحى.\nسعى الفتى إلى المستشفى لزيارة زميله المريض.\nكتبت منى رسالة إلى هدى بالبريد.\nالعلم يبني الآمال المشرقة للأجيال القادمة.\nهل تحافظ على نظافة البيئة دائما؟ نعم، النظافة من الإيمان."},{"type":"review","generated":true}]},"17":{"id":"ar-beginner-17","language":"arabic","level":"beginner","order":17,"unit":"shift-symbols","new_keys":["لأ","لإ","لآ","؛"],"goal":{"accuracy":95,"wpm":null},"i18n":{"title":"lesson.ar-beginner-17.title","summary":"lesson.ar-beginner-17.summary","tip":"lesson.ar-beginner-17.tip","key_tips":{"لأ":"key.ar.لأ","لإ":"key.ar.لإ","لآ":"key.ar.لآ","؛":"key.ar.؛"}},"stages":[{"type":"introduce","text":"لأ لأ لإ لإ لآ لآ ؛ ؛ لألإ لآ؛ لإلأ ؛لآ لألآ لإ؛ لآلأ ؛لإ لأ؛ لإلآ ؛لأ لآلإ لألإلآ لإلآ؛ لآ؛لأ ؛لألإ لألأ لإلإ لآلآ ؛؛ لأجل لإنشاء لآلئ ملائكة"},{"type":"reinforce","text":"لألإ لآ؛ ؛لأ لأجل لأمر لإنشاء لإتمام لآلئ ملائكة للأوطان للإنسان لأيام لآفاق للإتقان لأبطال لإسعاد لآمال لأداء للإصلاح اجتهد؛ لتنجح. حافظ؛ لتسلم. تعلم؛ لترقى."},{"type":"words","text":"لأجل لأمر لإنشاء لإتمام لآلئ ملائكة للأوطان للإنسان لأيام لآفاق للإتقان لأبطال لإسعاد لآمال لأداء للإصلاح لأجلنا لإتمامها لآلئهم ملائكي لآحاد لآفاقهم بلآلئ لأجله"},{"type":"sentences","text":"اجتهد في دراستك؛ لأن العلم أساس رفعة الأوطان.\nتعمل الدولة لإنشاء المدارس؛ رغبة في نشر المعرفة للجميع.\nحافظ على وقتك؛ لأن الأيام تمضي سريعا دون عودة.\nتزينت السماء بلآلئ النجوم في ليلة مقمرة.\nأخلص في عملك؛ لتنال رضا الله ومحبة الناس."},{"type":"review","generated":true}]},"18":{"id":"ar-beginner-18","language":"arabic","level":"beginner","order":18,"unit":"numbers","new_keys":["0","1","2","3","4","5","6","7","8","9"],"goal":{"accuracy":95,"wpm":null},"i18n":{"title":"lesson.ar-beginner-18.title","summary":"lesson.ar-beginner-18.summary","tip":"lesson.ar-beginner-18.tip","key_tips":{"0":"key.ar.0","1":"key.ar.1","2":"key.ar.2","3":"key.ar.3","4":"key.ar.4","5":"key.ar.5","6":"key.ar.6","7":"key.ar.7","8":"key.ar.8","9":"key.ar.9"}},"stages":[{"type":"introduce","text":"0 1 2 3 4 5 6 7 8 9 01 23 45 67 89 012 345 678 901 234 567 890 123 456 789 098 765 432 109 876 543 210 10 20 30 40 50 100 2026"},{"type":"reinforce","text":"0 1 2 3 4 5 6 7 8 9 10 21 32 43 54 65 76 87 98 100 200 300 400 500 600 700 800 900 1000 2026 في عام 2026 ميلادية بلغ عدد الطلاب 1500 طالب وطالبة بنجاح باهر."},{"type":"words","text":"0 1 2 3 4 5 6 7 8 9 10 15 20 25 30 50 75 100 250 500 1000 1445 2024 2025 2026 رقم عدد حساب زمن هاتف تاريخ مئة ألف مليون أرقام مئتان ثلاثمئة أربعمئة خمسون ستون"},{"type":"sentences","text":"في عام 2026 احتفلت المدرسة بتخريج 150 طالبا متفوقا.\nقرأت اليوم 25 صفحة من كتاب التاريخ في 45 دقيقة.\nتضم مكتبة المدينة أكثر من 5000 عنوان مفيد في شتى العلوم.\nرقم هاتف الطوارئ المجاني هو 999 في خدمة المواطنين دائما."},{"type":"review","generated":true}]},"19":{"id":"ar-beginner-19","language":"arabic","level":"beginner","order":19,"unit":"review","new_keys":[],"goal":{"accuracy":95,"wpm":null},"i18n":{"title":"lesson.ar-beginner-19.title","summary":"lesson.ar-beginner-19.summary","tip":"lesson.ar-beginner-19.tip","key_tips":{}},"stages":[{"type":"introduce","text":"مراجعة شاملة لجميع الحروف والكلمات التي تعلمتها في لوحة المفاتيح العربية من الألف إلى الياء مع الأرقام والرموز الأساسية."},{"type":"reinforce","text":"ابتثجحخدذرزسشصضطظعغفقكلمنهوي ةىءؤئآإأ 0123456789 التدريب المستمر يمنحك السرعة العالية والدقة الفائقة في الطباعة باللمس، فاحرص على الممارسة اليومية المنتظمة."},{"type":"words","text":"العلم العمل الأمل الوطن السلام النجاح المعرفة المستقبل الإتقان الصدق الوفاء التعاون الأخلاق الإيمان الهمة العزيمة الصبر الطموح الإبداع القراءة الكتابة"},{"type":"sentences","text":"القراءة والكتابة هما جناحا المعرفة الإنسانية التي ترتقي بالأمم؛ فاجتهد دائما في طلب العلم النافع لتخدم وطنك وأهلك.\nإن الإتقان في كل عمل أمانة ومسؤولية عظيمة تثمر السعادة والنجاح في الحياة، والتدريب المستمر يصنع الإنجاز المبهر."},{"type":"review","generated":true}]}},"english":{"0":{"id":"en-beginner-00","language":"english","level":"beginner","order":0,"unit":"intro","new_keys":[],"goal":{"accuracy":95,"wpm":null},"i18n":{"title":"lesson.en-beginner-00.title","summary":"lesson.en-beginner-00.summary","tip":"lesson.en-beginner-00.tip","key_tips":{}},"stages":[{"type":"introduce","text":"f j f j ff jj fj jf f f j j jf fj ff jj fff jjj fjf jfj fjj jff ffj jjf jf fj f j j f ff jj"},{"type":"reinforce","text":"jff fjj f fj fff jf f jjj fj fjjf jjj fjf fjj jj jf jjf ffj jj jjj f fjjf jffj jfj fff ff jf fff ff fjj ff jjj jfj fj jjj fjf ffj jffj jfj f ff jf jffj jf jj fjf jff jj fjf fjjf ffj"},{"type":"review","generated":true}]},"1":{"id":"en-beginner-01","language":"english","level":"beginner","order":1,"unit":"home-row","new_keys":["f","j"],"goal":{"accuracy":95,"wpm":null},"i18n":{"title":"lesson.en-beginner-01.title","summary":"lesson.en-beginner-01.summary","tip":"lesson.en-beginner-01.tip","key_tips":{"f":"key.en.f","j":"key.en.j"}},"stages":[{"type":"introduce","text":"f f j j fj jf ff jj fff jjj fjf jfj f j fff jjj jf fj jj ff j f fj jf j f jf fj fff jjj ff jj"},{"type":"reinforce","text":"jffj ff f jjf jff j fjf f fff jf fjj f fff fjjf fj fjf jj fj ff jj jjj fjf jffj ffj jffj jjj fjf jj fj jj jjj f fjf fff jjj f jf j fjf jj f fjf fj jj jff fjjf jf jfj fj jff jf jffj"},{"type":"review","generated":true}]},"2":{"id":"en-beginner-02","language":"english","level":"beginner","order":2,"unit":"home-row","new_keys":["d","k"],"goal":{"accuracy":95,"wpm":null},"i18n":{"title":"lesson.en-beginner-02.title","summary":"lesson.en-beginner-02.summary","tip":"lesson.en-beginner-02.tip","key_tips":{"d":"key.en.d","k":"key.en.k"}},"stages":[{"type":"introduce","text":"d k d k dd kk dk kd ddd kkk dkd kdk dd kk d k d d k k kd dk kkk ddd dk kd df jk fd kj kd dk kk dd"},{"type":"reinforce","text":"dk kd dj kf df jk fd kj dd kk ff jj dk kd f j d k df jk kj kd dd kk ddd kkk fff jjj dkd kdk fjf jfj kd dk kf dj jk df kj fd kk dd jj ff kd dk j f k d fd kj df jk"},{"type":"review","generated":true}]},"3":{"id":"en-beginner-03","language":"english","level":"beginner","order":3,"unit":"home-row","new_keys":["s","l"],"goal":{"accuracy":95,"wpm":null},"i18n":{"title":"lesson.en-beginner-03.title","summary":"lesson.en-beginner-03.summary","tip":"lesson.en-beginner-03.tip","key_tips":{"s":"key.en.s","l":"key.en.l"}},"stages":[{"type":"introduce","text":"s l s l ss ll sl ls sss lll sls lsl ss ll s l s s l l ls sl lll sss sl ls sk ld sf lj fs jl sd lk"},{"type":"reinforce","text":"sl ls sk ld sf lj fs jl ss ll dd kk ff jj sl ls s l d k f j sf lj jl fs ss ll ls sl sss lll ddd kkk fff jjj sls lsl dkd kdk fjf jfj sl ls ld sk fs jl lk sd ls sl"},{"type":"review","generated":true}]},"4":{"id":"en-beginner-04","language":"english","level":"beginner","order":4,"unit":"home-row","new_keys":["a",";"],"goal":{"accuracy":95,"wpm":null},"i18n":{"title":"lesson.en-beginner-04.title","summary":"lesson.en-beginner-04.summary","tip":"lesson.en-beginner-04.tip","key_tips":{"a":"key.en.a",";":"key.en.;"}},"stages":[{"type":"introduce","text":"aa ;;; aa ;;; aa a; a ;; a; aa ;a; a aa ;a aa aaa a; ;a a; a ;;; aa ;a; a ; as ;l ad ;k af ;j fa ja sa la ask fall"},{"type":"reinforce","text":"a; ;a as ;l ad ;k af ;j aa ;; dd ff jj kk ll ss sa l; da k; fa j; fa ja sa la ;a a; ;l as ;k ad ;j af aaa ;;; sss ddd fff lll kkk jjj a;a ;a; ask fall salad all add sad dad"},{"type":"words","text":"ask fall salad all add sad dad lad flask falls alas salsa fad fads dads lads flasks salads adds daff daffs skald skalds sass alfa alfas alfalfa faff faffs dals kaf kafs lass fallal"},{"type":"sentences","text":"all salads fall as a flask falls\ndad asks a lad; a flask falls\na sad lad asks all lads\nall lads ask dad; dad adds salads\na flask falls; a lad asks dad"},{"type":"review","generated":true}]},"5":{"id":"en-beginner-05","language":"english","level":"beginner","order":5,"unit":"home-row","new_keys":["g","h"],"goal":{"accuracy":95,"wpm":null},"i18n":{"title":"lesson.en-beginner-05.title","summary":"lesson.en-beginner-05.summary","tip":"lesson.en-beginner-05.tip","key_tips":{"g":"key.en.g","h":"key.en.h"}},"stages":[{"type":"introduce","text":"g h g h gg hh gh hg ggg hhh ghg hgh gg hh g h g g h h hg gh hhh ggg h g hh gg glad half glass flash flag hall"},{"type":"reinforce","text":"gh hg gf hj gs hl ga h; gg hh ff jj ss ll dd kk aa ;; glad half glass flash flag hall dash shall gas gag hag hash shad shag jag gall lag gala had has slash"},{"type":"words","text":"glad half glass flash flag hall dash shall gas gag hag hash shad shag jag gall lag gala flags halls had has slash fall salad flask ask add dad lad alas salsa fads"},{"type":"sentences","text":"a glad lad has a flash flag\nall lads shall add half a glass\na flash flags all half halls\na lad has a glad dad; all shall dash\na half glass falls as a lad flags"},{"type":"review","generated":true}]},"6":{"id":"en-beginner-06","language":"english","level":"beginner","order":6,"unit":"top-row","new_keys":["t","y"],"goal":{"accuracy":95,"wpm":null},"i18n":{"title":"lesson.en-beginner-06.title","summary":"lesson.en-beginner-06.summary","tip":"lesson.en-beginner-06.tip","key_tips":{"t":"key.en.t","y":"key.en.y"}},"stages":[{"type":"introduce","text":"t y t y tt yy ty yt ttt yyy tyt yty tt yy t y t t y y yt ty yyy ttt y t yy tt that stay flat salt last fast tall day"},{"type":"reinforce","text":"ty yt tf yj td yk ts yl ta y; tg yh tt yy gg hh aa ;; dd kk ss ll ff jj that stay flat salt last fast tall day lay say task hat fat gay stag stalk tasty"},{"type":"words","text":"that stay flat salt last fast tall day lay say task hat fat gay stag stalk tasty stall fatty salty days lays stays flasks halts shaft atlas kayak jay hay glad half"},{"type":"sentences","text":"that tall lad stays fast all day\na fast task shall stay that day\nall lads say that salt stays flat\na fat stag stays at that tall hall\nlast day a fast lad had that flat task"},{"type":"review","generated":true}]},"7":{"id":"en-beginner-07","language":"english","level":"beginner","order":7,"unit":"top-row","new_keys":["r","u"],"goal":{"accuracy":95,"wpm":null},"i18n":{"title":"lesson.en-beginner-07.title","summary":"lesson.en-beginner-07.summary","tip":"lesson.en-beginner-07.tip","key_tips":{"r":"key.en.r","u":"key.en.u"}},"stages":[{"type":"introduce","text":"r u r u rr uu ru ur rrr uuu rur uru rr uu r u r r u u ur ru uuu rrr u r uu rr rust star dark yard rural shut rush"},{"type":"reinforce","text":"ru ur rf uj rd uk rs ul ra u; rg uh rt uy rr uu aa ;; gg hh kk dd ll ss tt yy ff jj rust star dark yard rural shut rush rug fur hurt start hard art truth sugar"},{"type":"words","text":"rust star dark yard rural shut rush rug fur hurt start hard art truth sugar guard trust starry duty furry draft arts yards trusts gust dust tart jar far hart"},{"type":"sentences","text":"a dark star trusts rural truth\nrush hard at duty; guard that yard\na rural start hurts that dark star\nall guards rush fast as stars start\nguard all rural arts; trust truth"},{"type":"review","generated":true}]},"8":{"id":"en-beginner-08","language":"english","level":"beginner","order":8,"unit":"top-row","new_keys":["e","i"],"goal":{"accuracy":95,"wpm":null},"i18n":{"title":"lesson.en-beginner-08.title","summary":"lesson.en-beginner-08.summary","tip":"lesson.en-beginner-08.tip","key_tips":{"e":"key.en.e","i":"key.en.i"}},"stages":[{"type":"introduce","text":"e i e i ee ii ei ie eee iii eie iei ee ii e i e e i i ie ei iii eee i e ii ee life fire site side tell feel hear"},{"type":"reinforce","text":"ei ie ed ik ef ij es il ea i; eg ih et iy er iu ee ii gg hh aa ;; rr uu tt yy ll ss kk dd ff jj life fire site side tell feel hear read file tire rise ride tide free tree"},{"type":"words","text":"life fire site side tell feel hear read file tire rise ride tide free tree light skill still field first great their state street detail dear fear gear heat lead late rate sail tail"},{"type":"sentences","text":"life feels great as light fires rise high\nread that file; tell their true side\nhear the still tide rise at their side\na free tree feels light as tides rise\ntake their first lead; ride free here"},{"type":"review","generated":true}]},"9":{"id":"en-beginner-09","language":"english","level":"beginner","order":9,"unit":"top-row","new_keys":["w","o"],"goal":{"accuracy":95,"wpm":null},"i18n":{"title":"lesson.en-beginner-09.title","summary":"lesson.en-beginner-09.summary","tip":"lesson.en-beginner-09.tip","key_tips":{"w":"key.en.w","o":"key.en.o"}},"stages":[{"type":"introduce","text":"w o w o ww oo wo ow www ooo wow owo ww oo w o w w o o ow wo ooo www o w oo ww work word flow show grow slow look"},{"type":"reinforce","text":"wo ow ws ol wf oj wd ok wa o; wg oh wt oy wr ou we oi ww oo kk dd ss ll aa ;; ee ii gg hh tt yy rr uu work word flow show grow slow look wood good took door floor world whole"},{"type":"words","text":"work word flow show grow slow look wood good took door floor world whole water worth write wrote fellow willow slower yellow wide wild wire wish foot food root tool wool shoot tooth"},{"type":"sentences","text":"good work flows slow like water flow\nshow their whole world how words grow\nlook at that good work at wood floor\nslow water flows to their wide floor\nwrite good words; show true skill here"},{"type":"review","generated":true}]},"10":{"id":"en-beginner-10","language":"english","level":"beginner","order":10,"unit":"top-row","new_keys":["q","p"],"goal":{"accuracy":95,"wpm":null},"i18n":{"title":"lesson.en-beginner-10.title","summary":"lesson.en-beginner-10.summary","tip":"lesson.en-beginner-10.tip","key_tips":{"q":"key.en.q","p":"key.en.p"}},"stages":[{"type":"introduce","text":"q p q p qq pp qp pq qqq ppp qpq pqp qq pp q p q q p p pq qp ppp qqq p q pp qq quiet quit quote pupil power pure"},{"type":"reinforce","text":"qp pq qa p; qf pj qd pk qs pl qg ph qt py qr pu qe pi qw po qq pp quiet quit quote pupil proud power sport shape apply speak speed equip pulse pure plate proof proper equal"},{"type":"words","text":"quiet quit quote pupil proud power sport shape apply speak speed equip pulse pure plate proof proper equal play plot plus pool poor post pour push paper apple sleep deep drop help hope"},{"type":"sentences","text":"a quiet pupil helps speak with pride\nproud pupils keep proper speed at play\nequip all pupils with proper paper sheets\napply high speed to keep that great shape\nput that pure plate aside with quiet hope"},{"type":"review","generated":true}]},"11":{"id":"en-beginner-11","language":"english","level":"beginner","order":11,"unit":"bottom-row","new_keys":["v","m"],"goal":{"accuracy":95,"wpm":null},"i18n":{"title":"lesson.en-beginner-11.title","summary":"lesson.en-beginner-11.summary","tip":"lesson.en-beginner-11.tip","key_tips":{"v":"key.en.v","m":"key.en.m"}},"stages":[{"type":"introduce","text":"v m v m vv mm vm mv vvv mmm vmv mvm vv mm v m v v m m mv vm mmm vvv m v mm vv move view make meet more must value"},{"type":"reinforce","text":"vm mv vf mj vd mk vs ml va m; vg mh vt my vr mu ve mi vw mo vq mp vv mm move view make meet more must value visit river travel summer simple marvel velvet volume movie motive massive smile"},{"type":"words","text":"move view make meet more must value visit river travel summer simple marvel velvet volume movie motive massive vivid silver smart smile smoke storm stream warm wave heavy leave live love"},{"type":"sentences","text":"every visit makes summer more vivid\nmeet me at that river view; make sweet stories\ntravel over silver streams with quiet motives\nwarm summer streams give deep love\ngive them that smooth velvet model"},{"type":"review","generated":true}]},"12":{"id":"en-beginner-12","language":"english","level":"beginner","order":12,"unit":"bottom-row","new_keys":["c",","],"goal":{"accuracy":95,"wpm":null},"i18n":{"title":"lesson.en-beginner-12.title","summary":"lesson.en-beginner-12.summary","tip":"lesson.en-beginner-12.tip","key_tips":{"c":"key.en.c",",":"key.en.,"}},"stages":[{"type":"introduce","text":"c , c , cc ,, c, ,c ccc ,,, c,c ,c, cc ,, c , c c , , ,c c, ,,, ccc , c ,, cc come, care, call, cold, city, clear, fact"},{"type":"reinforce","text":"c, ,c cd ,k cf ,j cs ,l ca ,; cg ,h ct ,y cr ,u ce ,i cw ,o cq ,p cv ,m cc ,, come, care, call, cold, city, clear, fact, act, case, camp, claim, circle, direct, active, catch, carry, create"},{"type":"words","text":"come, care, call, cold, city, clear, fact, act, case, camp, claim, circle, direct, active, catch, carry, create, credit, doctor, music, correct, place, piece, peace, police, price, space, voice"},{"type":"sentences","text":"come, act with clear care, create sweet peace\na clear call, direct, active, came from that city\ncareful acts, cool, quiet, create sweet peace\ncarry cold water, call them home, keep peace\nfacts are clear, correct, direct, simple, practical"},{"type":"review","generated":true}]},"13":{"id":"en-beginner-13","language":"english","level":"beginner","order":13,"unit":"bottom-row","new_keys":["z","n"],"goal":{"accuracy":95,"wpm":null},"i18n":{"title":"lesson.en-beginner-13.title","summary":"lesson.en-beginner-13.summary","tip":"lesson.en-beginner-13.tip","key_tips":{"z":"key.en.z","n":"key.en.n"}},"stages":[{"type":"introduce","text":"z n z n zz nn zn nz zzz nnn znz nzn zz nn z n z z n n nz zn nnn zzz n z nn zz zone, name, near, none, need, fine"},{"type":"reinforce","text":"zn nz za nj zf nh zd nk zs nl zg ny zt nu zr ni ze no zw np zq nm zv n, zc n; zz nn zone, name, near, none, need, fine, done, zoom, zero, zinc, prize, frozen, dozen, citizen, puzzle, modern, nation"},{"type":"words","text":"zone, name, near, none, need, fine, done, zoom, zero, zinc, prize, frozen, dozen, citizen, puzzle, modern, nation, open, rain, run, soon, sound, station, stone, sun, town, train, turn, window"},{"type":"sentences","text":"a fine moon shines near that quiet green zone\nnames of ten citizens won frozen prizes\nno one needs zero zeal in modern nations now\nenter that prize zone, and zoom near fine horizons\ncitizens need modern zones, fine names, and peace"},{"type":"review","generated":true}]},"14":{"id":"en-beginner-14","language":"english","level":"beginner","order":14,"unit":"bottom-row","new_keys":["x","b"],"goal":{"accuracy":95,"wpm":null},"i18n":{"title":"lesson.en-beginner-14.title","summary":"lesson.en-beginner-14.summary","tip":"lesson.en-beginner-14.tip","key_tips":{"x":"key.en.x","b":"key.en.b"}},"stages":[{"type":"introduce","text":"x b x b xx bb xb bx xxx bbb xbx bxb xx bb x b x x b b bx xb bbb xxx b x bb xx back, best, book, boat, bear, box, tax"},{"type":"reinforce","text":"xb bx xs bf xd bj xf bk xa bl xg bh xt by xr bu xe bi xw bo xq bp xv bm xc b, xz bn xx bb back, best, book, boat, bear, box, tax, next, exam, text, fix, six, basic, brave, build, blank, black"},{"type":"words","text":"back, best, book, boat, bear, box, tax, next, exam, text, fix, six, basic, brave, build, blank, black, expert, relax, index, exact, bridge, boxer, extra, labor, public, about, table, bright"},{"type":"sentences","text":"bring that best box back, and relax by the bridge\nbrave experts fix basic texts before the next exam\nsix black boats brought exact boxes back home\nbuild a brave bridge, and fix each exact text box\nread that best book, relax well, and check the box"},{"type":"review","generated":true}]},"15":{"id":"en-beginner-15","language":"english","level":"beginner","order":15,"unit":"bottom-row","new_keys":[".","/"],"goal":{"accuracy":95,"wpm":null},"i18n":{"title":"lesson.en-beginner-15.title","summary":"lesson.en-beginner-15.summary","tip":"lesson.en-beginner-15.tip","key_tips":{".":"key.en..","/":"key.en./"}},"stages":[{"type":"introduce","text":". / . / .. // ./ /. ... /// ./. /./ .. // . / . . / / /. ./ /// ... / . // .. read. write. learn. practice. and/or"},{"type":"reinforce","text":"./ /. .l /; .k /p .j /o .h /i .f /u .d /y .s /t .a /r .. // keep focus. type accurately. build muscle memory. speed comes with regular daily practice. read and write every day."},{"type":"words","text":"read. write. learn. practice. start. finish. today. always. clear. direct. and/or on/off input/output yes/no true/false day/night high/low fast/slow left/right up/down in/out"},{"type":"sentences","text":"type each line accurately. speed follows consistency.\ngood posture protects your hands. practice every day.\ncheck your results on screen. strive for high precision.\nregular practice builds confidence. you improve fast."},{"type":"review","generated":true}]},"16":{"id":"en-beginner-16","language":"english","level":"beginner","order":16,"unit":"shift-symbols","new_keys":["A","B","C","D","E","F","G","H","I","J","K","L","M","N","O","P","Q","R","S","T","U","V","W","X","Y","Z","'"],"goal":{"accuracy":95,"wpm":null},"i18n":{"title":"lesson.en-beginner-16.title","summary":"lesson.en-beginner-16.summary","tip":"lesson.en-beginner-16.tip","key_tips":{"A":"key.en.A","'":"key.en.'"}},"stages":[{"type":"introduce","text":"A B C D E F G H I J K L M N O P Q R S T U V W X Y Z ' AA BB CC DD EE FF GG HH II JJ KK LL MM NN OO PP QQ RR SS TT UU VV WW XX YY ZZ It's London Rome"},{"type":"reinforce","text":"John's team visited London, Cairo, Rome, and Paris. Don't stop practicing; Mary's dedication showed extraordinary results across Europe. Daily dedication brings excellent success."},{"type":"words","text":"John's Mary's London Paris Rome Cairo Europe Africa Asia America Monday Friday Saturday Sunday January April August October It's Don't Dublin Berlin Madrid Tokyo Sydney Canada Mexico"},{"type":"sentences","text":"London and Paris offer rich historic culture.\nMary's report covered European trade agreements.\nIt's always exciting to learn about World History.\nMonday's conference begins promptly at ten o'clock."},{"type":"review","generated":true}]},"17":{"id":"en-beginner-17","language":"english","level":"beginner","order":17,"unit":"shift-symbols","new_keys":["?","!",":","\"","-"],"goal":{"accuracy":95,"wpm":null},"i18n":{"title":"lesson.en-beginner-17.title","summary":"lesson.en-beginner-17.summary","tip":"lesson.en-beginner-17.tip","key_tips":{"?":"key.en.?","!":"key.en.!",":":"key.en.:","\"":"key.en.\"","-":"key.en.-"}},"stages":[{"type":"introduce","text":"? ! : \" - ?? !! :: \"\" -- ?! !: :\" \"- -? !? :! \"- -: ?\"- :!- ?-- ?- !: \"- :? !- Why? Well! Note: \"Hello\" self-made"},{"type":"reinforce","text":"He asked: \"Who solved this high-priority bug?\" \"I did!\" she replied with confidence. Always write clear, well-tested code for every production task; quality is our top-tier standard."},{"type":"words","text":"Why? How? Yes! Stop! \"Good\" \"Great\" \"Start\" \"Done\" well-known self-made full-time part-time high-speed top-tier user-friendly first-class well-built real-time end-to-end all-in-one state-of-the-art"},{"type":"sentences","text":"The captain asked: \"Are all crew members on board?\"\n\"Yes, absolutely!\" cheered the first-class team.\nNotice: Always verify your backup files before upgrading.\nSelf-discipline leads directly to long-term success."},{"type":"review","generated":true}]},"18":{"id":"en-beginner-18","language":"english","level":"beginner","order":18,"unit":"numbers","new_keys":["1","2","3","4","5","6","7","8","9","0"],"goal":{"accuracy":95,"wpm":null},"i18n":{"title":"lesson.en-beginner-18.title","summary":"lesson.en-beginner-18.summary","tip":"lesson.en-beginner-18.tip","key_tips":{"0":"key.en.0","1":"key.en.1","2":"key.en.2","3":"key.en.3","4":"key.en.4","5":"key.en.5","6":"key.en.6","7":"key.en.7","8":"key.en.8","9":"key.en.9"}},"stages":[{"type":"introduce","text":"0 1 2 3 4 5 6 7 8 9 01 23 45 67 89 012 345 678 901 234 567 890 123 456 789 10 20 30 40 50 100 2026"},{"type":"reinforce","text":"0 1 2 3 4 5 6 7 8 9 10 21 32 43 54 65 76 87 98 100 200 300 400 500 600 700 800 900 1000 2026 In 2026, over 1500 students completed level 4 with high scores."},{"type":"words","text":"0 1 2 3 4 5 6 7 8 9 10 15 20 25 30 50 75 100 250 500 1000 1445 2024 2025 2026 Room 101, Flight 747, Route 66, Code 404, Page 365, Total 9999 Unit 202 Area 51"},{"type":"sentences","text":"In 2026, our university awarded degrees to 1500 graduates.\nFlight 747 departs from Gate 28 at exactly 14:30 today.\nThe laboratory recorded 365 successful experiments in 2024.\nCall emergency dispatch at 911 for immediate support."},{"type":"review","generated":true}]},"19":{"id":"en-beginner-19","language":"english","level":"beginner","order":19,"unit":"review","new_keys":[],"goal":{"accuracy":95,"wpm":null},"i18n":{"title":"lesson.en-beginner-19.title","summary":"lesson.en-beginner-19.summary","tip":"lesson.en-beginner-19.tip","key_tips":{}},"stages":[{"type":"introduce","text":"Comprehensive beginner review covering all 26 English letters, digits 0 through 9, and essential punctuation marks."},{"type":"reinforce","text":"abcdefghijklmnopqrstuvwxyz ABCDEFGHIJKLMNOPQRSTUVWXYZ 0123456789 Consistent daily touch typing practice dramatically improves accuracy, speed, and endurance."},{"type":"words","text":"Knowledge Practice Accuracy Speed Excellence Quality Focus Discipline Patience Confidence Victory Success Progress Harmony Horizon Wisdom Mastery Insight Balance Purpose Triumph"},{"type":"sentences","text":"Consistent practice transforms novice typists into fluent masters of keyboard communication.\nMastering touch typing saves hours of daily effort and unlocks boundless professional productivity.\nCelebrate your dedication today: you have completed the entire English beginner curriculum!"},{"type":"review","generated":true}]}}},"tests":{"arabic":{"id":"ar-beginner-test","language":"arabic","level":"beginner","type":"level-test","text":"إن إتقان الطباعة باللمس يمنحك سرعة ودقة فائقة؛ فهو يوفر الوقت والجهد في كتابة النصوص والرسائل الرسمية. جلس الطالب في المكتبة يقرأ كتابا مفيدا عن تاريخ الأمة وحضارتها العريقة. قال الأستاذ لتلاميذه: \"من جد وجد، ومن سار على الدرب القويم وصل إلى مبتغاه العالي.\" في عام 2026 حقق مركز التدريب نجاحا باهرا؛ حيث تخرج 150 متدربا بنسبة نجاح بلغت 98 في المئة. هل أنت مستعد لخوض المرحلة القادمة بثقة واقتدار؟ حافظ على هدوئك وواصل التدريب المستمر كل يوم."},"english":{"id":"en-beginner-test","language":"english","level":"beginner","type":"level-test","text":"Mastering touch typing gives you both speed and accuracy. It saves valuable time and energy when writing reports, emails, and code. The student sat quietly at the desk, reading an inspiring guide about ancient and modern history. The teacher told the class: \"Practice with patience, and you will achieve your highest goals.\" In the year 2026, our training centre helped over 150 learners reach a 98 percent accuracy rate. Are you ready to take the next challenge with confidence? Keep your calm posture and continue your daily practice!"}}};

const curriculumCache = {
  arabic: {
    lessons: { ...CURRICULUM_DATA_STATIC.lessons.arabic },
    test: CURRICULUM_DATA_STATIC.tests.arabic,
    index: CURRICULUM_INDEX_STATIC.arabic
  },
  english: {
    lessons: { ...CURRICULUM_DATA_STATIC.lessons.english },
    test: CURRICULUM_DATA_STATIC.tests.english,
    index: CURRICULUM_INDEX_STATIC.english
  }
};

const ARABIC_ARTICLES = {
  'history': {
    1: { title: "صلاح الدين الأيوبي", category: "تاريخ", text: "ولد القائد الفذ صلاح الدين الأيوبي في تكريت وعاش حياة حافلة بالجهاد والبطولة واستطاع توحيد الصفوف وتحقيق النصر العظيم في معركة حطين التاريخية مسترداً القدس الشريف ومسطراً أروع أمثلة التسامح والشهامة." },
    2: { title: "أفلاطون والفلسفة", category: "تاريخ", text: "يعتبر الفيلسوف اليوناني أفلاطون أحد أبرز مؤسسي الفكر الفلسفي الغربي وقد ترك حوارات رائدة تناولت العدالة والجمال والدولة المثالية وأسس أكاديمية أثينا الشهيرة التي تتلمذ فيها كبار المفكرين." }
  },
  'literat': {
    0: { title: "فن المقامة والبيان", category: "أدب", text: "يمثل فن المقامة لوناً بديعاً من ألوان الأدب العربي الذي يجمع بين السرد القصصي المشوق وبراعة السجع والبلاغة اللغوية الرفيعة متألقاً في مقامات بديع الزمان الهمذاني والحريري." },
    1: { title: "شوقي وحافظ إبراهيم", category: "أدب", text: "شهد مطلع القرن العشرين نهضة شعرية باهرة قادها أمير الشعراء أحمد شوقي وشاعر النيل حافظ إبراهيم حيث عبرا بأصدق المشاعر عن آمال الأمة وثقافتها وصاغا روائع القصائد بأسلوب عربي أصيل." }
  },
  'science': {
    0: { title: "الكيمياء وتطبيقاتها", category: "علوم", text: "تعد الكيمياء علم المادة وتحولاتها وتدخل في صلب حياتنا اليومية من صناعة الأدوية والسبائك المعدنية إلى الطاقة المتجددة وحماية البيئة مقدمة حلولاً تقنية غيرت مسار الحضارة الإنسانية." },
    1: { title: "الذكاء الاصطناعي", category: "علوم", text: "يقود الذكاء الاصطناعي الثورة الصناعية الرابعة من خلال معالجة اللغات الطبيعية وتعلم الآلة والروبوتات الذكية مما يمكن الأنظمة الرقمية من إنجاز مهام دقيقة بكفاءة وسرعة فائقة." }
  },
  'sports': {
    0: { title: "الألعاب الأولمبية", category: "رياضة", text: "تعد الألعاب الأولمبية أكبر حدث رياضي دولي يجمع نخبة الرياضيين من كافة أنحاء العالم ليتنافسوا في أجواء من الروح الرياضية والسلام والتميز محققين أرقاماً قياسية تخلد في سجلات المجد." }
  }
};

const ENGLISH_ARTICLES = {
  'history': {
    1: { title: "The Industrial Revolution", category: "History", text: "The Industrial Revolution marked a profound turning point in human history, fundamentally altering economic structures, labor systems, and daily life through mechanization, steam power, and rapid urbanization." },
    2: { title: "Ancient Philosophy & Logic", category: "History", text: "Classical philosophers laid the groundwork for modern scientific inquiry and ethical reasoning, establishing intellectual academies in ancient Greece that championed rational discourse and critical thinking." }
  },
  'literat': {
    0: { title: "Masterpieces of Literature", category: "Literature", text: "Great literary works transcend temporal and geographic boundaries, reflecting universal human experiences, moral dilemmas, and the timeless pursuit of truth, beauty, and emotional resonance." },
    1: { title: "The Art of Creative Writing", category: "Literature", text: "Effective prose balances vivid imagery with structural rhythm, allowing writers to construct captivating narratives, evoke deep contemplation, and communicate nuanced ideas with clarity." }
  },
  'science': {
    0: { title: "Frontiers of Artificial Intelligence", category: "Science", text: "Artificial intelligence is driving the fourth industrial revolution through advanced machine learning algorithms, natural language understanding, and automated robotics that enhance analytical productivity." },
    1: { title: "Cosmology and Quantum Physics", category: "Science", text: "Modern astrophysicists explore the origin of distant galaxies and quantum phenomena, seeking unified mathematical models to explain gravitational forces, black holes, and dark energy." }
  },
  'sports': {
    0: { title: "The Spirit of the Olympic Games", category: "Sports", text: "The Olympic Games unite world-class athletes from every continent in celebration of fair competition, sportsmanship, and international unity, inspiring generations to reach new heights of human excellence." }
  }
};

const ARTICLES = ARABIC_ARTICLES;

const ARABIC_MAPPINGS = {
  'ذ': { code: 'Backquote', hand: 'left', finger: 'pinky' },
  '1': { code: 'Digit1', hand: 'left', finger: 'pinky' },
  '2': { code: 'Digit2', hand: 'left', finger: 'ring' },
  '3': { code: 'Digit3', hand: 'left', finger: 'middle' },
  '4': { code: 'Digit4', hand: 'left', finger: 'index' },
  '5': { code: 'Digit5', hand: 'left', finger: 'index' },
  '6': { code: 'Digit6', hand: 'right', finger: 'index' },
  '7': { code: 'Digit7', hand: 'right', finger: 'index' },
  '8': { code: 'Digit8', hand: 'right', finger: 'middle' },
  '9': { code: 'Digit9', hand: 'right', finger: 'ring' },
  '0': { code: 'Digit0', hand: 'right', finger: 'pinky' },
  '١': { code: 'Digit1', hand: 'left', finger: 'pinky' },
  '٢': { code: 'Digit2', hand: 'left', finger: 'ring' },
  '٣': { code: 'Digit3', hand: 'left', finger: 'middle' },
  '٤': { code: 'Digit4', hand: 'left', finger: 'index' },
  '٥': { code: 'Digit5', hand: 'left', finger: 'index' },
  '٦': { code: 'Digit6', hand: 'right', finger: 'index' },
  '٧': { code: 'Digit7', hand: 'right', finger: 'index' },
  '٨': { code: 'Digit8', hand: 'right', finger: 'middle' },
  '٩': { code: 'Digit9', hand: 'right', finger: 'ring' },
  '٠': { code: 'Digit0', hand: 'right', finger: 'pinky' },
  'ض': { code: 'KeyQ', hand: 'left', finger: 'pinky' },
  'ص': { code: 'KeyW', hand: 'left', finger: 'ring' },
  'ث': { code: 'KeyE', hand: 'left', finger: 'middle' },
  'ق': { code: 'KeyR', hand: 'left', finger: 'index' },
  'ف': { code: 'KeyT', hand: 'left', finger: 'index' },
  'غ': { code: 'KeyY', hand: 'right', finger: 'index' },
  'ع': { code: 'KeyU', hand: 'right', finger: 'index' },
  'ه': { code: 'KeyI', hand: 'right', finger: 'middle' },
  'خ': { code: 'KeyO', hand: 'right', finger: 'ring' },
  'ح': { code: 'KeyP', hand: 'right', finger: 'pinky' },
  'ج': { code: 'BracketLeft', hand: 'right', finger: 'pinky' },
  'د': { code: 'BracketRight', hand: 'right', finger: 'pinky' },
  'ش': { code: 'KeyA', hand: 'left', finger: 'pinky' },
  'س': { code: 'KeyS', hand: 'left', finger: 'ring' },
  'ي': { code: 'KeyD', hand: 'left', finger: 'middle' },
  'ب': { code: 'KeyF', hand: 'left', finger: 'index' },
  'ل': { code: 'KeyG', hand: 'left', finger: 'index' },
  'ا': { code: 'KeyH', hand: 'right', finger: 'index' },
  'أ': { code: 'KeyH', hand: 'right', finger: 'index', shift: true },
  'إ': { code: 'KeyY', hand: 'right', finger: 'index', shift: true },
  'آ': { code: 'KeyN', hand: 'right', finger: 'index', shift: true },
  'ت': { code: 'KeyJ', hand: 'right', finger: 'index' },
  'ن': { code: 'KeyK', hand: 'right', finger: 'middle' },
  'م': { code: 'KeyL', hand: 'right', finger: 'ring' },
  'ك': { code: 'Semicolon', hand: 'right', finger: 'pinky' },
  'ط': { code: 'Quote', hand: 'right', finger: 'pinky' },
  'ئ': { code: 'KeyZ', hand: 'left', finger: 'pinky' },
  'ء': { code: 'KeyX', hand: 'left', finger: 'ring' },
  'ؤ': { code: 'KeyC', hand: 'left', finger: 'middle' },
  'ر': { code: 'KeyV', hand: 'left', finger: 'index' },
  'لا': { code: 'KeyB', hand: 'left', finger: 'index' },
  'لآ': { code: 'KeyB', hand: 'left', finger: 'index', shift: true },
  'لإ': { code: 'KeyT', hand: 'left', finger: 'index', shift: true },
  'لأ': { code: 'KeyG', hand: 'left', finger: 'index', shift: true },
  'ى': { code: 'KeyN', hand: 'right', finger: 'index' },
  'ة': { code: 'KeyM', hand: 'right', finger: 'index' },
  'و': { code: 'Comma', hand: 'right', finger: 'middle' },
  'ز': { code: 'Period', hand: 'right', finger: 'ring' },
  'ظ': { code: 'Slash', hand: 'right', finger: 'pinky' },
  ' ': { code: 'Space', hand: 'right', finger: 'thumb' }
};

const ENGLISH_MAPPINGS = {
  'q': { code: 'KeyQ', hand: 'left', finger: 'pinky' },
  'w': { code: 'KeyW', hand: 'left', finger: 'ring' },
  'e': { code: 'KeyE', hand: 'left', finger: 'middle' },
  'r': { code: 'KeyR', hand: 'left', finger: 'index' },
  't': { code: 'KeyT', hand: 'left', finger: 'index' },
  'y': { code: 'KeyY', hand: 'right', finger: 'index' },
  'u': { code: 'KeyU', hand: 'right', finger: 'index' },
  'i': { code: 'KeyI', hand: 'right', finger: 'middle' },
  'o': { code: 'KeyO', hand: 'right', finger: 'ring' },
  'p': { code: 'KeyP', hand: 'right', finger: 'pinky' },
  'a': { code: 'KeyA', hand: 'left', finger: 'pinky' },
  's': { code: 'KeyS', hand: 'left', finger: 'ring' },
  'd': { code: 'KeyD', hand: 'left', finger: 'middle' },
  'f': { code: 'KeyF', hand: 'left', finger: 'index' },
  'g': { code: 'KeyG', hand: 'left', finger: 'index' },
  'h': { code: 'KeyH', hand: 'right', finger: 'index' },
  'j': { code: 'KeyJ', hand: 'right', finger: 'index' },
  'k': { code: 'KeyK', hand: 'right', finger: 'middle' },
  'l': { code: 'KeyL', hand: 'right', finger: 'ring' },
  ';': { code: 'Semicolon', hand: 'right', finger: 'pinky' },
  '\'': { code: 'Quote', hand: 'right', finger: 'pinky' },
  'z': { code: 'KeyZ', hand: 'left', finger: 'pinky' },
  'x': { code: 'KeyX', hand: 'left', finger: 'ring' },
  'c': { code: 'KeyC', hand: 'left', finger: 'middle' },
  'v': { code: 'KeyV', hand: 'left', finger: 'index' },
  'b': { code: 'KeyB', hand: 'left', finger: 'index' },
  'n': { code: 'KeyN', hand: 'right', finger: 'index' },
  'm': { code: 'KeyM', hand: 'right', finger: 'index' },
  ',': { code: 'Comma', hand: 'right', finger: 'middle' },
  '.': { code: 'Period', hand: 'right', finger: 'ring' },
  '/': { code: 'Slash', hand: 'right', finger: 'pinky' },
  ' ': { code: 'Space', hand: 'right', finger: 'thumb' }
};

const COMMON_SYMBOLS_MAP = {
  '`': { code: 'Backquote', hand: 'left', finger: 'pinky' },
  '~': { code: 'Backquote', hand: 'left', finger: 'pinky', shift: true },
  '!': { code: 'Digit1', hand: 'left', finger: 'pinky', shift: true },
  '@': { code: 'Digit2', hand: 'left', finger: 'ring', shift: true },
  '#': { code: 'Digit3', hand: 'left', finger: 'middle', shift: true },
  '$': { code: 'Digit4', hand: 'left', finger: 'index', shift: true },
  '%': { code: 'Digit5', hand: 'left', finger: 'index', shift: true },
  '^': { code: 'Digit6', hand: 'right', finger: 'index', shift: true },
  '&': { code: 'Digit7', hand: 'right', finger: 'index', shift: true },
  '*': { code: 'Digit8', hand: 'right', finger: 'middle', shift: true },
  '(': { code: 'Digit9', hand: 'right', finger: 'ring', shift: true },
  ')': { code: 'Digit0', hand: 'right', finger: 'pinky', shift: true },
  '-': { code: 'Minus', hand: 'right', finger: 'pinky' },
  '_': { code: 'Minus', hand: 'right', finger: 'pinky', shift: true },
  '=': { code: 'Equal', hand: 'right', finger: 'pinky' },
  '+': { code: 'Equal', hand: 'right', finger: 'pinky', shift: true },
  '[': { code: 'BracketLeft', hand: 'right', finger: 'pinky' },
  '{': { code: 'BracketLeft', hand: 'right', finger: 'pinky', shift: true },
  ']': { code: 'BracketRight', hand: 'right', finger: 'pinky' },
  '}': { code: 'BracketRight', hand: 'right', finger: 'pinky', shift: true },
  '\\': { code: 'Backslash', hand: 'right', finger: 'pinky' },
  '|': { code: 'Backslash', hand: 'right', finger: 'pinky', shift: true },
  ';': { code: 'Semicolon', hand: 'right', finger: 'pinky' },
  ':': { code: 'Semicolon', hand: 'right', finger: 'pinky', shift: true },
  '\'': { code: 'Quote', hand: 'right', finger: 'pinky' },
  '"': { code: 'Quote', hand: 'right', finger: 'pinky', shift: true },
  ',': { code: 'Comma', hand: 'right', finger: 'middle' },
  '<': { code: 'Comma', hand: 'right', finger: 'middle', shift: true },
  '.': { code: 'Period', hand: 'right', finger: 'ring' },
  '>': { code: 'Period', hand: 'right', finger: 'ring', shift: true },
  '/': { code: 'Slash', hand: 'right', finger: 'pinky' },
  '?': { code: 'Slash', hand: 'right', finger: 'pinky', shift: true },
  '،': { code: 'KeyK', hand: 'right', finger: 'middle', shift: true },
  '؛': { code: 'KeyP', hand: 'right', finger: 'pinky', shift: true },
  '؟': { code: 'Slash', hand: 'right', finger: 'pinky', shift: true },
  'َ': { code: 'KeyQ', hand: 'left', finger: 'pinky', shift: true },
  'ً': { code: 'KeyW', hand: 'left', finger: 'ring', shift: true },
  'ُ': { code: 'KeyE', hand: 'left', finger: 'middle', shift: true },
  'ٌ': { code: 'KeyR', hand: 'left', finger: 'index', shift: true },
  'ِ': { code: 'KeyA', hand: 'left', finger: 'pinky', shift: true },
  'ٍ': { code: 'KeyS', hand: 'left', finger: 'ring', shift: true },
  'ْ': { code: 'KeyX', hand: 'left', finger: 'ring', shift: true },
  'ّ': { code: 'Backquote', hand: 'left', finger: 'pinky', shift: true },
  '\n': { code: 'Enter', hand: 'right', finger: 'pinky' }
};

const ENGLISH_DIGITS_MAP = {
  '1': { code: 'Digit1', hand: 'left', finger: 'pinky' },
  '2': { code: 'Digit2', hand: 'left', finger: 'ring' },
  '3': { code: 'Digit3', hand: 'left', finger: 'middle' },
  '4': { code: 'Digit4', hand: 'left', finger: 'index' },
  '5': { code: 'Digit5', hand: 'left', finger: 'index' },
  '6': { code: 'Digit6', hand: 'right', finger: 'index' },
  '7': { code: 'Digit7', hand: 'right', finger: 'index' },
  '8': { code: 'Digit8', hand: 'right', finger: 'middle' },
  '9': { code: 'Digit9', hand: 'right', finger: 'ring' },
  '0': { code: 'Digit0', hand: 'right', finger: 'pinky' }
};

const ARABIC_SYMBOLS_MAP = {
  '،': { code: 'KeyK', hand: 'right', finger: 'middle', shift: true },
  '.': { code: 'Period', hand: 'right', finger: 'ring', shift: true },
  ',': { code: 'Comma', hand: 'right', finger: 'middle', shift: true },
  '؟': { code: 'Slash', hand: 'right', finger: 'pinky', shift: true },
  ':': { code: 'Semicolon', hand: 'right', finger: 'pinky', shift: true },
  '؛': { code: 'KeyP', hand: 'right', finger: 'pinky', shift: true },
  '"': { code: 'Quote', hand: 'right', finger: 'pinky', shift: true },
  '/': { code: 'KeyL', hand: 'right', finger: 'ring', shift: true },
  '[': { code: 'KeyF', hand: 'left', finger: 'index', shift: true },
  ']': { code: 'KeyD', hand: 'left', finger: 'middle', shift: true },
  'ـ': { code: 'KeyJ', hand: 'right', finger: 'index', shift: true }
};

const ARABIC_DIACRITICS_MAP = {
  'َ': { code: 'KeyQ', hand: 'left', finger: 'pinky', shift: true },
  'ً': { code: 'KeyW', hand: 'left', finger: 'ring', shift: true },
  'ُ': { code: 'KeyE', hand: 'left', finger: 'middle', shift: true },
  'ٌ': { code: 'KeyR', hand: 'left', finger: 'index', shift: true },
  'ِ': { code: 'KeyA', hand: 'left', finger: 'pinky', shift: true },
  'ٍ': { code: 'KeyS', hand: 'left', finger: 'ring', shift: true },
  'ْ': { code: 'KeyX', hand: 'left', finger: 'ring', shift: true },
  'ّ': { code: 'Backquote', hand: 'left', finger: 'pinky', shift: true },
  '\n': { code: 'Enter', hand: 'right', finger: 'pinky' }
};

Object.assign(ARABIC_MAPPINGS, ARABIC_SYMBOLS_MAP, ARABIC_DIACRITICS_MAP);
Object.assign(ENGLISH_MAPPINGS, ENGLISH_DIGITS_MAP, COMMON_SYMBOLS_MAP);

// Add uppercase letters to English mapping with shift: true
for (const [ch, meta] of Object.entries(ENGLISH_MAPPINGS)) {
  if (ch.length === 1 && ch >= 'a' && ch <= 'z') {
    ENGLISH_MAPPINGS[ch.toUpperCase()] = { ...meta, shift: true };
  }
}

const FINGER_NAMES_ARABIC = {
  pinky: 'الخنصر',
  ring: 'البنصر',
  middle: 'الوسطى',
  index: 'السبابة',
  thumb: 'الإبهام'
};

function updateKeyboardForLanguage(lang) {
  const map = lang === 'english'
    ? (window.TypingCore ? window.TypingCore.KEY_LABELS_ENGLISH : {})
    : (window.TypingCore ? window.TypingCore.KEY_LABELS_ARABIC : {});
  for (const [code, labels] of Object.entries(map)) {
    const el = document.querySelector(`.key[data-key="${code}"]`);
    if (el) {
      el.innerHTML = `${labels[0]}<span class="key-sub">${labels[1]}</span>`;
    }
  }

  // Text stream alignment
  const stream = document.getElementById('text-display');
  if (stream) {
    if (lang === 'english') {
      stream.dir = 'ltr';
      stream.style.textAlign = 'left';
    } else {
      stream.dir = 'rtl';
      stream.style.textAlign = 'right';
    }
  }

  const capsEl = document.getElementById('capslock-indicator');
  if (capsEl && lang !== 'english') {
    capsEl.style.display = 'none';
  }
}

function updateNavLabels(lang) {
  const tabLessons = document.querySelector('#nav-tab-lessons span');
  if (tabLessons) tabLessons.textContent = t('nav.lessons');

  const tabTests = document.querySelector('#nav-tab-tests span');
  if (tabTests) tabTests.textContent = t('nav.tests');

  const tabArticles = document.querySelector('#nav-tab-articles span');
  if (tabArticles) tabArticles.textContent = t('nav.articles');

  const tabDictation = document.querySelector('#nav-tab-dictation span');
  if (tabDictation) tabDictation.textContent = t('nav.dictation');

  const tabGame = document.querySelector('#nav-tab-game span');
  if (tabGame) tabGame.textContent = t('nav.game');

  const exInst = document.getElementById('exercise-instruction');
  if (exInst) {
    exInst.textContent = t('nav.instruction');
  }

  const lblHeaderRepeat = document.getElementById('lbl-header-repeat');
  if (lblHeaderRepeat) lblHeaderRepeat.textContent = t('header.repeat');

  const lblHeaderSummary = document.getElementById('lbl-header-summary');
  if (lblHeaderSummary) lblHeaderSummary.textContent = t('header.result');

  const lblHeaderNext = document.getElementById('lbl-header-next');
  if (lblHeaderNext) lblHeaderNext.textContent = t('header.next');

  const lblCompletedMsg = document.getElementById('lbl-completed-bar-msg');
  if (lblCompletedMsg) {
    lblCompletedMsg.textContent = t('completed_bar.msg');
  }

  const lblInlineRepeat = document.getElementById('lbl-inline-repeat');
  if (lblInlineRepeat) lblInlineRepeat.textContent = t('completed_bar.repeat');

  const lblInlineSummary = document.getElementById('lbl-inline-summary');
  if (lblInlineSummary) lblInlineSummary.textContent = t('completed_bar.summary');

  const lblInlineIntensive = document.getElementById('lbl-inline-intensive');
  if (lblInlineIntensive) lblInlineIntensive.textContent = t('summary.btn_intensive_drill');
  const btnInlineIntensive = document.getElementById('btn-inline-intensive');
  if (btnInlineIntensive) btnInlineIntensive.title = t('summary.btn_intensive_drill_title') || 'تمرين شامل ومكثف على نفس الحروف لتثبيت الذاكرة العضلية';

  const lblInlineNext = document.getElementById('lbl-inline-next');
  if (lblInlineNext) lblInlineNext.textContent = t('completed_bar.next');
}

function filterDropdownItems(dropdownId, query) {
  const dropdown = document.getElementById(dropdownId);
  if (!dropdown) return;
  const q = (query || '').trim().toLowerCase();

  const items = dropdown.querySelectorAll('.nav-dropdown-item:not(.action-item)');
  items.forEach(it => {
    const txt = it.textContent.toLowerCase();
    const match = !q || txt.includes(q);
    it.style.display = match ? 'flex' : 'none';
  });

  // Hide stage headers if all items in stage are hidden
  const headers = dropdown.querySelectorAll('.stage-header');
  headers.forEach(h => {
    let next = h.nextElementSibling;
    let anyVisible = false;
    while (next && !next.classList.contains('stage-header') && !next.classList.contains('dropdown-divider')) {
      if (next.classList.contains('nav-dropdown-item') && next.style.display !== 'none') {
        anyVisible = true;
        break;
      }
      next = next.nextElementSibling;
    }
    h.style.display = anyVisible ? 'flex' : 'none';
  });
}

function updateActiveDropdownItem(dropdownId, activeId) {
  const dropdown = document.getElementById(dropdownId);
  if (!dropdown) return;
  dropdown.querySelectorAll('.nav-dropdown-item').forEach(item => {
    const isThis = item.getAttribute('data-id') == activeId;
    item.classList.toggle('active', isThis);
    const checkIcon = item.querySelector('.item-check-icon');
    if (checkIcon) checkIcon.style.display = isThis ? 'inline-block' : 'none';
  });
}

function getCurriculumStages(lang) {
  const isTrainingEn = (lang === 'english');
  const langKey = isTrainingEn ? 'english' : 'arabic';
  const indexObj = (curriculumCache[langKey] && curriculumCache[langKey].index) || CURRICULUM_INDEX_STATIC[langKey];
  if (!indexObj || !Array.isArray(indexObj.units)) return [];

  return indexObj.units.map(unit => {
    const unitTitle = t(`unit.${unit.id}`) || unit.id;
    const lessons = (unit.lessons || []).map(lessonId => {
      const match = lessonId.match(/-(\d+)$/);
      const order = match ? parseInt(match[1], 10) : 0;
      const lessonTitle = t(`lesson.${lessonId}.title`) || (isTrainingEn ? `Lesson ${order}` : `الدرس ${order}`);
      const lessonData = (curriculumCache[langKey] && curriculumCache[langKey].lessons && curriculumCache[langKey].lessons[order])
        || (CURRICULUM_DATA_STATIC.lessons && CURRICULUM_DATA_STATIC.lessons[langKey] && CURRICULUM_DATA_STATIC.lessons[langKey][order]);
      const goal = (lessonData && lessonData.goal) ? lessonData.goal : { accuracy: 95, wpm: null };
      return {
        id: order,
        lessonKey: lessonId,
        title: lessonTitle,
        goal: (lessonData && lessonData.goal) ? lessonData.goal : { accuracy: 95, wpm: null }
      };
    });
    return {
      title: unitTitle,
      lessons
    };
  });
}

function resolveCurriculumTestTitle(testId, _isTrainingEn, _uiLang) {
  const key = `test.${testId}.title`;
  const translated = (typeof t === 'function') ? t(key) : '';
  if (translated && translated !== key && !translated.startsWith('test.')) {
    return translated;
  }
  return t('test.speed_test_fallback');
}

function getCurriculumTests(lang) {
  const isTrainingEn = (lang === 'english');
  const langPrefix = isTrainingEn ? 'en' : 'ar';
  const testId = `${langPrefix}-beginner-test`;
  const beginnerTitle = resolveCurriculumTestTitle(testId, isTrainingEn, currentUiLanguage);
  return [
    { id: 1, testKey: testId, title: beginnerTitle, goal: { accuracy: 95, wpm: 'target' } }
  ];
}

function buildCatalog(lang) {
  const resolvedLang = lang === 'english' ? 'english' : 'arabic';
  return {
    lang: resolvedLang,
    stages: getCurriculumStages(resolvedLang),
    tests: getCurriculumTests(resolvedLang)
  };
}

function populateLessonsDropdown(lang) {
  const dropdown = document.getElementById('dropdown-lessons');
  if (!dropdown) return;
  const stages = getCurriculumStages(lang);
  const wpmUnit = t('stats.wpm_unit');
  const catalog = buildCatalog(lang);
  const profile = getActiveProfile();
  const history = (profile && Array.isArray(profile.history)) ? profile.history : [];
  const progressMap = (typeof CertificateCore !== 'undefined' && CertificateCore.buildLessonProgressMap)
    ? CertificateCore.buildLessonProgressMap(history, lang, catalog)
    : {};
  const nextRecommendedId = (typeof CertificateCore !== 'undefined' && CertificateCore.resolveNextRecommendedLesson)
    ? CertificateCore.resolveNextRecommendedLesson(progressMap, lang, catalog)
    : null;

  let html = `
    <div class="dropdown-search-box">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="dropdown-search-icon"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
      <input type="text" class="dropdown-search-input" placeholder="${escapeUiHtml(t('dropdown.search_lessons'))}">
    </div>
  `;

  stages.forEach(stg => {
    const passedInStage = (stg.lessons || []).filter(l => progressMap[l.id] && progressMap[l.id].status === 'passed').length;
    const totalInStage = (stg.lessons || []).length;
    html += `<div class="stage-header">${escapeUiHtml(stg.title)} <span class="stage-counter">${passedInStage}/${totalInStage}</span></div>`;
    stg.lessons.forEach(l => {
      const numFormatted = l.id < 10 ? `0${l.id}` : `${l.id}`;
      const isActive = currentLessonId === l.id;
      const p = progressMap[l.id] || { status: 'unstarted', attempts: 0, best: null };

      let badgeHtml = '';
      let tooltip = '';
      if (p.status === 'passed' && p.best) {
        const roundedWpm = Math.round(p.best.net_wpm);
        const roundedAcc = Math.round(p.best.accuracy * 10) / 10;
        const d = (typeof formatCertDateDisplay === 'function' && p.firstPassDate) ? formatCertDateDisplay(p.firstPassDate) : (p.firstPassDate || '');
        tooltip = t('dropdown.lesson_passed_tooltip', {
          wpm: roundedWpm,
          unit: wpmUnit,
          accuracy: roundedAcc,
          attempts: p.attempts,
          date: d
        });
        badgeHtml = `<span class="lesson-status-badge badge-passed" title="${escapeUiHtml(tooltip)}">✓ ${roundedWpm} ${escapeUiHtml(wpmUnit)} · ${roundedAcc}%</span>`;
      } else if (l.id === nextRecommendedId) {
        tooltip = t('dropdown.lesson_next_tooltip');
        badgeHtml = `<span class="lesson-status-badge badge-next" title="${escapeUiHtml(tooltip)}">${escapeUiHtml(t('dropdown.next_badge'))}</span>`;
      } else if (p.status === 'attempted' && p.best) {
        const roundedWpm = Math.round(p.best.net_wpm);
        const roundedAcc = Math.round(p.best.accuracy * 10) / 10;
        tooltip = t('dropdown.lesson_attempted_tooltip', {
          attempts: p.attempts,
          wpm: roundedWpm,
          unit: wpmUnit,
          accuracy: roundedAcc
        });
        badgeHtml = `<span class="lesson-status-badge badge-attempted" title="${escapeUiHtml(tooltip)}">○ ${roundedWpm} ${escapeUiHtml(wpmUnit)}</span>`;
      }

      html += `
        <div class="nav-dropdown-item ${isActive ? 'active' : ''}" data-id="${l.id}" title="${escapeUiHtml(tooltip)}">
          <div style="display:flex; align-items:center; overflow:hidden; text-overflow:ellipsis; flex:1; min-width:0;">
            <span class="lesson-badge">${numFormatted}</span>
            <span style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${escapeUiHtml(l.title)}</span>
          </div>
          ${badgeHtml}
          <svg class="item-check-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"></polyline></svg>
        </div>
      `;
    });
  });

  html += `<div class="dropdown-divider"></div>`;
  html += `
    <div class="nav-dropdown-item action-item" id="btn-weak-keys-drill" data-action="weak-keys">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width: 14px; height: 14px;"><circle cx="12" cy="12" r="10"></circle><circle cx="12" cy="12" r="6"></circle><circle cx="12" cy="12" r="2"></circle></svg>
      <span>${t('dropdown.weak_keys')}</span>
    </div>
  `;

  dropdown.innerHTML = html;
}

function populateTestsDropdown(lang) {
  const dropdown = document.getElementById('dropdown-tests');
  if (!dropdown) return;

  let timerHtml = `
    <div class="timer-selector-bar">
      <span class="timer-label">${t('tests.duration_label')}</span>
      <div class="timer-chips">
        <button class="chip-btn ${testTimeLimitSeconds === 0 ? 'active' : ''}" id="chip-time-0" data-duration="0">${t('tests.duration_open')}</button>
        <button class="chip-btn ${testTimeLimitSeconds === 60 ? 'active' : ''}" id="chip-time-60" data-duration="60">${t('tests.duration_1min')}</button>
        <button class="chip-btn ${testTimeLimitSeconds === 120 ? 'active' : ''}" id="chip-time-120" data-duration="120">${t('tests.duration_2min')}</button>
        <button class="chip-btn ${testTimeLimitSeconds === 180 ? 'active' : ''}" id="chip-time-180" data-duration="180">${t('tests.duration_3min')}</button>
        <button class="chip-btn ${testTimeLimitSeconds === 300 ? 'active' : ''}" id="chip-time-300" data-duration="300">${t('tests.duration_5min')}</button>
      </div>
    </div>
    <div class="dropdown-divider"></div>
  `;

  const tests = getCurriculumTests(lang);

  dropdown.innerHTML = timerHtml + tests.map(tItem => {
    const numFormatted = tItem.id < 10 ? `0${tItem.id}` : `${tItem.id}`;
    const isActive = (currentLessonId === tItem.id && document.getElementById('nav-tab-tests')?.classList.contains('active'));
    return `
      <div class="nav-dropdown-item ${isActive ? 'active' : ''}" data-id="${tItem.id}">
        <div style="display:flex; align-items:center;">
          <span class="lesson-badge">${numFormatted}</span>
          <span>${tItem.title}</span>
        </div>
        <svg class="item-check-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"></polyline></svg>
      </div>
    `;
  }).join('');
}

function populateArticlesDropdown(lang) {
  const dropdown = document.getElementById('dropdown-articles');
  if (!dropdown) return;
  const isTrainingEn = (lang === 'english');
  const articlesMap = isTrainingEn ? ENGLISH_ARTICLES : ARABIC_ARTICLES;

  const catKeyMap = {
    history: t('category.history'),
    literat: t('category.literat'),
    science: t('category.science'),
    sports: t('category.sports'),
    general: t('category.general')
  };

  let html = '';
  for (const [catKey, catItems] of Object.entries(articlesMap)) {
    for (const [idx, item] of Object.entries(catItems)) {
      const catLabel = catKeyMap[catKey] || item.category;
      const escCat = (window.DictationCore && DictationCore.escapeHtml) ? DictationCore.escapeHtml(catLabel) : catLabel;
      const escTitle = (window.DictationCore && DictationCore.escapeHtml) ? DictationCore.escapeHtml(item.title) : item.title;
      const escKey = (window.DictationCore && DictationCore.escapeHtml) ? DictationCore.escapeHtml(catKey) : catKey;
      html += `<div class="nav-dropdown-item btn-load-article" data-cat-key="${escKey}" data-cat-idx="${idx}"><span>${escCat}: ${escTitle}</span></div>`;
    }
  }

  // Append custom user articles
  const customArticles = getCustomArticles();
  if (customArticles.length > 0) {
    html += `<div class="dropdown-divider"></div><div class="user-dropdown-header">${t('articles.custom_header')}</div>`;
    customArticles.forEach(item => {
      const escTitle = (window.DictationCore && DictationCore.escapeHtml) ? DictationCore.escapeHtml(item.title) : item.title;
      const escId = (window.DictationCore && DictationCore.escapeHtml) ? DictationCore.escapeHtml(item.id) : item.id;
      html += `<div class="nav-dropdown-item btn-load-custom-article" data-article-id="${escId}"><span>✨ [${t('articles.custom_badge')}] ${escTitle}</span></div>`;
    });
  }

  dropdown.innerHTML = html;

  dropdown.querySelectorAll('.btn-load-article').forEach(el => {
    el.addEventListener('click', () => {
      const k = el.getAttribute('data-cat-key');
      const i = parseInt(el.getAttribute('data-cat-idx'), 10);
      if (k && !isNaN(i)) loadArticle(k, i);
    });
  });

  dropdown.querySelectorAll('.btn-load-custom-article').forEach(el => {
    el.addEventListener('click', () => {
      const id = el.getAttribute('data-article-id');
      if (id) loadCustomArticle(id);
    });
  });
}

function isShowSampleDictationsEnabled() {
  if (typeof profileStore !== 'undefined' && profileStore && profileStore.app_settings && typeof profileStore.app_settings.show_sample_dictations === 'boolean') {
    return profileStore.app_settings.show_sample_dictations;
  }
  try {
    const val = localStorage.getItem('show_sample_dictations');
    if (val === null) return true;
    return val === 'true';
  } catch (_) {
    return true;
  }
}

function setShowSampleDictationsEnabled(enabled, persist = true) {
  const flag = Boolean(enabled);
  try {
    localStorage.setItem('show_sample_dictations', String(flag));
  } catch (_) {}
  if (persist) {
    updateAppSettings({ show_sample_dictations: flag });
  } else {
    ensureAppSettings().show_sample_dictations = flag;
  }
  const toggle = document.getElementById('toggle-show-samples');
  if (toggle) toggle.checked = flag;
  populateDictationDropdown(currentLanguage);
}

function populateDictationDropdown(lang) {
  const dropdown = document.getElementById('dropdown-dictation');
  if (!dropdown) return;
  const showSamples = isShowSampleDictationsEnabled();
  const merged = (window.DictationCore && typeof window.DictationCore.mergeDictationLists === 'function')
    ? window.DictationCore.mergeDictationLists(sampleDictations, storedDictations, lang, showSamples)
    : [
        ...(showSamples ? sampleDictations.filter(d => (d.language || '').toLowerCase() === lang) : []),
        ...storedDictations.filter(d => (d.language || '').toLowerCase() === lang)
      ];

  if (merged.length === 0) {
    const emptyMsg = t('dictation.empty_msg');
    const btnText = t('dictation.add_btn');
    dropdown.innerHTML = `
      <div style="padding: 12px; font-size: 13px; color: var(--text-secondary); text-align: center;">
        <p style="margin: 0 0 8px 0;">${emptyMsg}</p>
        <button class="btn btn-primary btn-sm" data-action="open-dictation-settings">${btnText}</button>
      </div>
    `;
    return;
  }

  let html = '';
  merged.forEach((item, idx) => {
    const prefix = t('dictation.track_prefix', { num: idx + 1 });
    const titleEsc = (window.DictationCore && DictationCore.escapeHtml) ? DictationCore.escapeHtml(item.title) : item.title;
    const badge = item.is_sample
      ? `<span class="dictation-sample-badge">${t('dictation.sample_badge')}</span>`
      : '';
    html += `<div class="nav-dropdown-item" data-dictation-id="${item.id}"><span>${prefix}: ${titleEsc}</span>${badge}</div>`;
  });

  dropdown.innerHTML = html;

  dropdown.querySelectorAll('.nav-dropdown-item[data-dictation-id]').forEach(el => {
    el.addEventListener('click', () => {
      const id = el.getAttribute('data-dictation-id');
      if (id) loadDictation(id);
    });
  });
}

function updateTrainingLangToggleTooltip() {
  const btn = document.getElementById('btn-toggle-lang');
  if (btn) {
    btn.title = (currentLanguage === "arabic")
      ? t('tooltip.switch_training_to_en')
      : t('tooltip.switch_training_to_ar');
  }
}

function toggleLanguage() {
  currentLanguage = (currentLanguage === "arabic") ? "english" : "arabic";
  persistUserPreferences({ training_language: currentLanguage });
  updateKeyboardForLanguage(currentLanguage);
  updateNavLabels();
  populateLessonsDropdown(currentLanguage);
  populateTestsDropdown(currentLanguage);
  populateArticlesDropdown(currentLanguage);
  populateDictationDropdown(currentLanguage);
  updateTrainingLangToggleTooltip();
  if (typeof updateExerciseFontPicker === 'function') updateExerciseFontPicker();

  // Reload the appropriate active mode in the newly selected language
  if (document.getElementById('nav-tab-articles')?.classList.contains('active')) {
    loadArticle('history', 1);
  } else if (document.getElementById('nav-tab-dictation')?.classList.contains('active')) {
    const filtered = window.DictationCore
      ? DictationCore.filterDictationsByLanguage(storedDictations, currentLanguage)
      : storedDictations.filter(d => (d.language || '').toLowerCase() === currentLanguage);
    if (filtered.length > 0) {
      loadDictation(filtered[0].id);
    } else {
      stopDictationAudio();
      currentDictationId = null;
      currentText = '';
      currentTextOriginal = '';
      resetExerciseState();
      renderExerciseText();
    }
  } else if (document.getElementById('nav-tab-tests')?.classList.contains('active')) {
    loadTest(currentLessonId || 1);
  } else if (document.getElementById('nav-tab-game')?.classList.contains('active')) {
    startGameMode();
  } else if (currentExerciseType === 'weak-keys') {
    if (!startWeakKeysDrill(true)) {
      loadLesson(typeof currentLessonId === 'number' ? currentLessonId : 1);
    }
  } else {
    loadLesson(typeof currentLessonId === 'number' ? currentLessonId : 1);
  }
}

/* ==========================================================================
   Day/Night Theme Toggle
   ========================================================================== */

function initTheme() {
  const fromStore = (typeof profileStore !== 'undefined' && profileStore && profileStore.app_settings && profileStore.app_settings.theme) || null;
  let fromLs = null;
  try { fromLs = (typeof localStorage !== 'undefined') ? localStorage.getItem('app-theme') : null; } catch (_) {}
  const saved = (fromStore === 'dark' || fromStore === 'light') ? fromStore : (fromLs || 'light');
  document.documentElement.setAttribute('data-theme', saved);
  updateThemeIcon(saved);
}

function toggleTheme() {
  const current = document.documentElement.getAttribute('data-theme') || 'light';
  const next = current === 'dark' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', next);
  try { localStorage.setItem('app-theme', next); } catch (_) {}
  updateThemeIcon(next);
  updateAppSettings({ theme: next });
}

function updateThemeIcon(theme) {
  const icon = document.getElementById('icon-theme');
  if (!icon) return;
  if (theme === 'dark') {
    // Sun icon for dark mode (click to switch to light)
    icon.innerHTML = `
      <circle cx="12" cy="12" r="5"></circle>
      <line x1="12" y1="1" x2="12" y2="3"></line>
      <line x1="12" y1="21" x2="12" y2="23"></line>
      <line x1="4.22" y1="4.22" x2="5.64" y2="5.64"></line>
      <line x1="18.36" y1="18.36" x2="19.78" y2="19.78"></line>
      <line x1="1" y1="12" x2="3" y2="12"></line>
      <line x1="21" y1="12" x2="23" y2="12"></line>
      <line x1="4.22" y1="19.78" x2="5.64" y2="18.36"></line>
      <line x1="18.36" y1="5.64" x2="19.78" y2="4.22"></line>
    `;
  } else {
    // Moon icon for light mode (click to switch to dark)
    icon.innerHTML = `<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path>`;
  }
}

/* ==========================================================================
   Lesson Loading & Stream Rendering
   ========================================================================== */

function startExercise(spec) {
  if (!spec || typeof spec !== 'object') return 0;
  const runId = ++currentExerciseRunId;

  if (timerInterval) {
    clearInterval(timerInterval);
    timerInterval = null;
  }

  stopDictationAudio();
  exitGameMode();
  closeAllDropdowns();
  closeSummaryModal();

  if (spec.type) {
    currentExerciseType = spec.type;
  }
  if (spec.id !== undefined) {
    currentLessonId = spec.id;
  }
  if (spec.dictationId !== undefined) {
    currentDictationId = spec.dictationId;
  }
  if (spec.articleId !== undefined) {
    currentArticleId = spec.articleId;
  }

  const rawText = spec.text || '';
  const normalized = (window.TypingCore && typeof window.TypingCore.normalizeExerciseText === 'function')
    ? window.TypingCore.normalizeExerciseText(rawText)
    : rawText;
  currentText = normalized;
  currentTextOriginal = normalized;

  if (spec.title) {
    const titleEl = document.getElementById('exercise-title');
    if (titleEl) {
      titleEl.textContent = spec.title;
    }
  }

  resetExerciseState();
  renderExerciseText(true);
  updateVisualGuide();

  return runId;
}

function loadLesson(num, mode = 'standard') {
  setActiveNavTab('nav-tab-lessons');
  const lessonNum = Number(num);
  currentLessonId = lessonNum;
  currentLessonMode = (mode === 'intensive') ? 'intensive' : 'standard';
  currentExerciseType = 'lesson';
  currentArticleId = null;

  const isAr = (currentLanguage !== 'english');
  const langPath = isAr ? 'arabic' : 'english';

  let lessonData = curriculumCache[langPath].lessons[lessonNum] || curriculumCache[langPath].lessons[1];
  currentLessonData = lessonData;

  let text = '';
  let title = '';
  if (lessonData && Array.isArray(lessonData.stages)) {
    if (window.TypingCore && typeof window.TypingCore.composeLessonText === 'function') {
      text = window.TypingCore.composeLessonText(lessonData, lessonNum, currentLessonMode);
    } else {
      const stageTexts = lessonData.stages
        .filter(s => s && s.text && !s.generated)
        .map(s => String(s.text).trim())
        .filter(Boolean);
      const isIntroOrHomeRow = (lessonData.unit === 'intro' || lessonData.unit === 'home-row' || lessonNum <= 5);
      text = stageTexts.join(isIntroOrHomeRow ? ' ' : '\n');
    }
    if (lessonData.i18n && lessonData.i18n.title) {
      title = t(lessonData.i18n.title);
    }
  }

  if (!title) {
    const stages = getCurriculumStages(currentLanguage);
    for (const stg of stages) {
      const found = (stg.lessons || []).find(l => l.id === num);
      if (found && found.title) { title = found.title; break; }
    }
  }
  if (!title) {
    title = t('lesson.fallback_interactive_title', { id: num });
  }

  if (currentLessonMode === 'intensive') {
    const intensiveBadge = t('lesson.badge_intensive');
    title = `${title} (${intensiveBadge})`;
  }

  startExercise({
    type: 'lesson',
    id: num,
    title,
    text
  });

  updateActiveDropdownItem('dropdown-lessons', num);

  const btnIntroGuide = document.getElementById('btn-show-intro-guide');
  if (btnIntroGuide) {
    if (lessonNum === 0) {
      btnIntroGuide.style.display = 'inline-flex';
      const selectorModal = document.getElementById('modal-profile-selector');
      const selectorOpen = selectorModal && selectorModal.style.display !== 'none';
      if (!sessionIntroGuideSeen && !selectorOpen && isStartupProfileConfirmed) {
        if (introGuideAutoTimer) clearTimeout(introGuideAutoTimer);
        introGuideAutoTimer = setTimeout(() => {
          introGuideAutoTimer = null;
          openIntroGuideModal();
        }, 50);
      }
    } else {
      btnIntroGuide.style.display = 'none';
    }
  }
}

let isExerciseCompleted = false;
let lastExercisePassed = true;

function hasIntensiveDrill(lessonNum, lessonData) {
  const num = (typeof lessonNum === 'number') ? lessonNum : Number(currentLessonId || 0);
  if (num <= 0) return false;
  const isAr = (currentLanguage !== 'english');
  const langPath = isAr ? 'arabic' : 'english';
  const data = lessonData || currentLessonData || (
    (curriculumCache && curriculumCache[langPath] && curriculumCache[langPath].lessons)
      ? curriculumCache[langPath].lessons[num]
      : null
  );
  if (window.TypingCore && typeof window.TypingCore.hasIntensiveDrill === 'function') {
    return window.TypingCore.hasIntensiveDrill(data, num);
  }
  if (!data || !Array.isArray(data.stages)) {
    return num >= 1;
  }
  const stages = data.stages.filter(s => s && s.text && !s.generated);
  const totalLength = stages.reduce((acc, s) => acc + String(s.text).length, 0);
  return stages.length > 1 && totalLength > 250;
}

function setExerciseCompletedUi(completed) {
  isExerciseCompleted = Boolean(completed);
  const ws = document.getElementById('main-workspace');
  if (ws) {
    ws.classList.remove('is-typing');
  }
  const card = document.getElementById('resume-card');
  if (card && currentExerciseType === 'lesson') {
    card.style.display = 'flex';
  }
  const completedBar = document.getElementById('exercise-completed-bar');
  if (completedBar) {
    completedBar.style.display = isExerciseCompleted ? 'flex' : 'none';
  }
  const btnInlineIntensive = document.getElementById('btn-inline-intensive');
  if (btnInlineIntensive) {
    const showIntensive = isExerciseCompleted &&
      currentExerciseType === 'lesson' &&
      hasIntensiveDrill(currentLessonId, currentLessonData) &&
      Boolean(lastExercisePassed) &&
      currentLessonMode !== 'intensive';
    btnInlineIntensive.style.display = showIntensive ? 'inline-flex' : 'none';
  }
  const lblCompletedMsg = document.getElementById('lbl-completed-bar-msg');
  if (lblCompletedMsg) {
    lblCompletedMsg.textContent = lastExercisePassed
      ? (t('completed_bar.msg') || '🎉 تم إنهاء التمرين! ماذا تريد أن تفعل الآن؟ (Space للإعادة / Enter للدرس التالي):')
      : (t('completed_bar.retry_msg') || '⚠️ انتهى التمرين دون اجتياز شرط الدقة (المطلوب ≥ 95%). اضغط Space أو Enter لإعادة التمرين:');
  }
  const btnHeaderSummary = document.getElementById('btn-header-summary');
  if (btnHeaderSummary) {
    btnHeaderSummary.style.display = isExerciseCompleted ? 'inline-flex' : 'none';
  }
  if (isExerciseCompleted) {
    if (typeof populateLessonsDropdown === 'function') {
      populateLessonsDropdown(currentLanguage);
    }
    if (typeof updateResumeCard === 'function') {
      updateResumeCard();
    }
  }
}

function resetExerciseState() {
  if (introGuideAutoTimer) {
    clearTimeout(introGuideAutoTimer);
    introGuideAutoTimer = null;
  }
  cursor = 0;
  totalKeystrokes = 0;
  correctKeystrokes = 0;
  errorKeystrokes = 0;
  pendingError = false;
  startTime = null;
  const ws = document.getElementById('main-workspace');
  if (ws) {
    ws.classList.remove('is-typing');
  }
  const card = document.getElementById('resume-card');
  if (card && currentExerciseType === 'lesson') {
    card.style.display = 'flex';
  }
  setExerciseCompletedUi(false);
  if (appKeyEventCollector) {
    appKeyEventCollector.reset();
  }
  if (timerInterval) {
    clearInterval(timerInterval);
    timerInterval = null;
  }
  if (
    typeof document !== 'undefined' &&
    document.activeElement &&
    document.activeElement !== document.body &&
    typeof document.activeElement.blur === 'function'
  ) {
    try {
      document.activeElement.blur();
    } catch (_) {}
  }
  updateStatsDisplay();
}

function renderExerciseText(forceRebuild = true) {
  const container = document.getElementById('text-display');
  if (!container) return;

  currentTextVersion++;
  syncCurrentChars(true);

  if (forceRebuild || container.children.length !== currentChars.length) {
    container.innerHTML = '';
    const fragment = document.createDocumentFragment();
    for (let idx = 0; idx < currentChars.length; idx++) {
      const span = document.createElement('span');
      span.className = 'char-box';
      span.textContent = currentChars[idx];
      if (currentChars[idx] === '\n') {
        span.classList.add('char-newline');
      }

      if (idx < cursor) {
        span.classList.add('char-correct');
      } else if (idx === cursor) {
        span.classList.add('char-current');
        if (pendingError) {
          span.classList.add('char-error');
        }
      } else {
        span.classList.add('char-pending');
      }

      fragment.appendChild(span);
    }
    container.appendChild(fragment);
  }

  // Keep the line being typed as the second visible line
  lastScrolledLineTop = null;
  keepCurrentLineSecond(container, false);
}

let lastScrolledLineTop = null;

/**
 * Scrolls the exercise box so the line holding the cursor is the SECOND visible line:
 * one line of context above it, the upcoming text below it. The first line of the text
 * stays first (nothing above it), and the box never scrolls past its end. Scrolls only
 * when the cursor moves to a new line, so typing within a line causes no movement.
 */
function keepCurrentLineSecond(container, smooth = true) {
  if (!container || !container.children || typeof container.getBoundingClientRect !== 'function') return;
  const span = container.children[Math.min(cursor, container.children.length - 1)];
  if (!span || typeof span.getBoundingClientRect !== 'function') return;

  const style = getComputedStyle(container);
  const lineHeight = parseFloat(style.lineHeight) || span.offsetHeight || 0;
  if (!lineHeight) return;
  const paddingTop = parseFloat(style.paddingTop) || 0;
  const spanTop = span.getBoundingClientRect().top - container.getBoundingClientRect().top
    + (container.scrollTop || 0) - paddingTop;
  const maxScroll = Math.max(0, (container.scrollHeight || 0) - (container.clientHeight || 0));
  const plan = window.TypingCore.computeSecondLineScroll(spanTop, lineHeight, maxScroll);
  if (lastScrolledLineTop === plan.lineTop) return;
  lastScrolledLineTop = plan.lineTop;
  if (Math.abs((container.scrollTop || 0) - plan.scrollTop) < 1) return;
  if (typeof container.scrollTo === 'function') {
    container.scrollTo({ top: plan.scrollTop, behavior: smooth ? 'smooth' : 'auto' });
  } else {
    container.scrollTop = plan.scrollTop;
  }
}

function appendExerciseSpans(oldLength, newLength) {
  const container = document.getElementById('text-display');
  if (!container) return;

  const fragment = document.createDocumentFragment();
  for (let idx = oldLength; idx < newLength; idx++) {
    const span = document.createElement('span');
    span.className = 'char-box char-pending';
    span.textContent = currentChars[idx];
    if (currentChars[idx] === '\n') {
      span.classList.add('char-newline');
    }
    fragment.appendChild(span);
  }
  container.appendChild(fragment);
}

function applySpanClassUpdates(updates) {
  const container = document.getElementById('text-display');
  if (!container || !Array.isArray(updates)) return;

  for (const item of updates) {
    const span = container.children[item.index];
    if (span) {
      span.className = 'char-box';
      if (currentChars[item.index] === '\n') {
        span.classList.add('char-newline');
      }
      if (item.state === 'correct') {
        span.classList.add('char-correct');
      } else if (item.state === 'current') {
        span.classList.add('char-current');
      } else if (item.state === 'error') {
        span.classList.add('char-current', 'char-error');
      } else if (item.state === 'pending') {
        span.classList.add('char-pending');
      }
    }
  }

  keepCurrentLineSecond(container, true);
}

/* ==========================================================================
   Visual Guide: Active Key & Glowing Finger Dock
   ========================================================================== */

function updateVisualGuide() {
  // Clear previous active keys
  document.querySelectorAll('.key.active, .key.shift-active').forEach(k => {
    k.classList.remove('active', 'shift-active');
  });

  // Clear previous active fingers
  document.querySelectorAll('.finger-col.active, .finger-col.shift-active').forEach(f => {
    f.classList.remove('active', 'shift-active');
  });

  const badgeLeft = document.getElementById('badge-left-finger');
  const badgeRight = document.getElementById('badge-right-finger');
  if (badgeLeft) badgeLeft.textContent = '-';
  if (badgeRight) badgeRight.textContent = '-';

  syncCurrentChars();

  if (cursor >= currentChars.length) return;

  const targetChar = currentChars[cursor];
  const nextChar = (cursor + 1 < currentChars.length) ? currentChars[cursor + 1] : '';
  const pair = targetChar + nextChar;

  const map = currentLanguage === 'english' ? ENGLISH_MAPPINGS : ARABIC_MAPPINGS;

  // Highlight Lam-Alef pair if applicable in Arabic mode
  let displayChar = targetChar;
  let info = null;
  if (currentLanguage === 'arabic' && map[pair]) {
    info = map[pair];
    displayChar = pair;
  } else {
    info = map[targetChar] || map[targetChar.toLowerCase()] || (currentLanguage === 'arabic' ? COMMON_SYMBOLS_MAP[targetChar] : null) || { code: 'Space', hand: 'right', finger: 'thumb' };
  }

  // Highlight physical key
  if (info.code) {
    const keyEl = document.querySelector(`.key[data-key="${info.code}"]`);
    if (keyEl) keyEl.classList.add('active');
  }

  // Highlight shift if needed
  if (info.shift) {
    // If typing with left hand, use right shift; if right hand, use left shift
    const shiftKey = info.hand === 'left' ? 'ShiftRight' : 'ShiftLeft';
    const shiftEl = document.querySelector(`.key[data-key="${shiftKey}"]`);
    if (shiftEl) shiftEl.classList.add('shift-active');

    // Also highlight shift finger on opposite hand
    const oppHandPrefix = info.hand === 'left' ? 'hand-r-' : 'hand-l-';
    const oppPinky = document.getElementById(oppHandPrefix + 'pinky');
    if (oppPinky) oppPinky.classList.add('shift-active');
  }

  // Highlight finger on active hand
  const handPrefix = info.hand === 'left' ? 'hand-l-' : 'hand-r-';
  const fingerEl = document.getElementById(handPrefix + info.finger);
  if (fingerEl) {
    fingerEl.classList.add('active');
  }

  // Update finger badge label
  const fingerKey = 'guide.finger_' + info.finger;
  const fingerName = (typeof t === 'function' && t(fingerKey) !== fingerKey)
    ? t(fingerKey)
    : (FINGER_NAMES_ARABIC[info.finger] || info.finger);
  const spaceLabel = (typeof t === 'function' && t('guide.space') !== 'guide.space')
    ? t('guide.space')
    : (currentUiLanguage === 'ar' ? 'مسافة' : 'Space');
  const enterLabel = (typeof t === 'function' && t('guide.enter') !== 'guide.enter')
    ? t('guide.enter')
    : (currentUiLanguage === 'ar' ? 'إدخال' : 'Enter');
  let charLabel = displayChar;
  if (displayChar === ' ') {
    charLabel = spaceLabel;
  } else if (displayChar === '\n') {
    charLabel = enterLabel;
  }
  const labelText = `${fingerName} (${charLabel})`;

  if (info.hand === 'left') {
    if (badgeLeft) badgeLeft.textContent = labelText;
  } else {
    if (badgeRight) badgeRight.textContent = labelText;
  }

  // Dual-hand badge support: if Shift is required, indicate shift pinky on opposite hand!
  if (info.shift) {
    const shiftFingerKey = 'guide.finger_pinky';
    const shiftFingerName = (typeof t === 'function' && t(shiftFingerKey) !== shiftFingerKey)
      ? t(shiftFingerKey)
      : (FINGER_NAMES_ARABIC.pinky || (currentUiLanguage === 'ar' ? 'الخنصر' : 'Pinky'));
    const shiftBadgeText = `${shiftFingerName} (⇧ Shift)`;

    if (info.hand === 'left') {
      if (badgeRight) badgeRight.textContent = shiftBadgeText;
    } else {
      if (badgeLeft) badgeLeft.textContent = shiftBadgeText;
    }
  }
}

/* ==========================================================================
   Typing Input Engine & Real-Time Metrics
   ========================================================================== */

function handleKeystroke(charEntered, isBackspace = false) {
  const ws = document.getElementById('main-workspace');
  if (ws && !ws.classList.contains('is-typing')) {
    ws.classList.add('is-typing');
  }
  if (typeof hideResumeCard === 'function') hideResumeCard();
  syncCurrentChars();

  if (cursor >= currentChars.length) {
    if (testTimeLimitSeconds > 0) {
      const elapsedSecs = startTime ? Math.max((Date.now() - startTime) / 1000, 1) : 1;
      if (elapsedSecs < testTimeLimitSeconds) {
        currentText += " " + (currentTextOriginal || currentText);
        const oldLen = currentChars.length;
        currentTextVersion++;
        syncCurrentChars(true);
        appendExerciseSpans(oldLen, currentChars.length);
        updateVisualGuide();
      } else {
        return;
      }
    } else {
      return;
    }
  }

  if (!startTime) {
    startTime = Date.now();
    const runId = currentExerciseRunId;
    timerInterval = setInterval(() => {
      if (runId !== currentExerciseRunId) {
        clearInterval(timerInterval);
        timerInterval = null;
        return;
      }
      updateStatsDisplay();
    }, 1000);
  }

  if (isBackspace) {
    if (pendingError) {
      const oldErr = pendingError;
      pendingError = false;
      const updates = (window.TypingCore && window.TypingCore.computeSpanUpdates)
        ? window.TypingCore.computeSpanUpdates(cursor, cursor, oldErr, false)
        : [{ index: cursor, state: 'current' }];
      applySpanClassUpdates(updates);
      updateVisualGuide();
      playSound('click');
    }
    return;
  }

  const match = (window.TypingCore && window.TypingCore.matchKeystroke)
    ? window.TypingCore.matchKeystroke(currentChars, cursor, charEntered)
    : (charEntered === currentChars[cursor] ? { status: 'correct', advance: 1 } : { status: 'error', advance: 0 });

  if (match.status === 'ignored') {
    return;
  }

  if (pendingError) {
    // Already in error state; must press backspace or type correct char/ligature
    if (match.status === 'correct') {
      const oldCursor = cursor;
      const oldErr = pendingError;
      pendingError = false;
      cursor += match.advance;

      if (window.TypingCore && window.TypingCore.applyKeystrokeStats) {
        const stats = window.TypingCore.applyKeystrokeStats({ totalKeystrokes, correctKeystrokes, errorKeystrokes }, match);
        totalKeystrokes = stats.totalKeystrokes;
        correctKeystrokes = stats.correctKeystrokes;
        errorKeystrokes = stats.errorKeystrokes;
      } else {
        totalKeystrokes += match.advance;
        correctKeystrokes += match.advance;
      }

      playSound('click', charEntered === ' ');
      const updates = (window.TypingCore && window.TypingCore.computeSpanUpdates)
        ? window.TypingCore.computeSpanUpdates(oldCursor, cursor, oldErr, false)
        : [];
      applySpanClassUpdates(updates);
      updateVisualGuide();
      checkCompletion();
    } else {
      errorKeystrokes++;
      totalKeystrokes++;
      playSound('error');
    }
    updateStatsDisplay();
    return;
  }

  if (match.status === 'correct') {
    const oldCursor = cursor;
    cursor += match.advance;

    if (window.TypingCore && window.TypingCore.applyKeystrokeStats) {
      const stats = window.TypingCore.applyKeystrokeStats({ totalKeystrokes, correctKeystrokes, errorKeystrokes }, match);
      totalKeystrokes = stats.totalKeystrokes;
      correctKeystrokes = stats.correctKeystrokes;
      errorKeystrokes = stats.errorKeystrokes;
    } else {
      totalKeystrokes += match.advance;
      correctKeystrokes += match.advance;
    }

    playSound('click', charEntered === ' ');

    // Proactive buffer extension for timed tests: keep plenty of runway ahead!
    if (testTimeLimitSeconds > 0 && (currentChars.length - cursor) <= 60) {
      const elapsedSecs = startTime ? Math.max((Date.now() - startTime) / 1000, 1) : 1;
      if (elapsedSecs < testTimeLimitSeconds) {
        currentText += " " + (currentTextOriginal || currentText);
        const oldLen = currentChars.length;
        currentTextVersion++;
        syncCurrentChars(true);
        appendExerciseSpans(oldLen, currentChars.length);
      }
    }

    const updates = (window.TypingCore && window.TypingCore.computeSpanUpdates)
      ? window.TypingCore.computeSpanUpdates(oldCursor, cursor, false, false)
      : [];
    applySpanClassUpdates(updates);
    updateVisualGuide();
    checkCompletion();
  } else {
    const oldCursor = cursor;
    pendingError = true;

    if (window.TypingCore && window.TypingCore.applyKeystrokeStats) {
      const stats = window.TypingCore.applyKeystrokeStats({ totalKeystrokes, correctKeystrokes, errorKeystrokes }, match);
      totalKeystrokes = stats.totalKeystrokes;
      correctKeystrokes = stats.correctKeystrokes;
      errorKeystrokes = stats.errorKeystrokes;
    } else {
      errorKeystrokes++;
      totalKeystrokes++;
    }

    const expectedPair = currentChars[cursor] + (currentChars[cursor + 1] || '');
    const mistakeUnit = (currentLanguage === 'arabic' && window.TypingCore && Array.isArray(window.TypingCore.LAM_ALEF_KEYS) && window.TypingCore.LAM_ALEF_KEYS.includes(expectedPair))
      ? expectedPair
      : currentChars[cursor];
    recordUserMistake(mistakeUnit);
    playSound('error');
    const updates = (window.TypingCore && window.TypingCore.computeSpanUpdates)
      ? window.TypingCore.computeSpanUpdates(oldCursor, cursor, false, true)
      : [{ index: oldCursor, state: 'error' }];
    applySpanClassUpdates(updates);
    updateVisualGuide();
  }

  updateStatsDisplay();
}

let testTimeLimitSeconds = 0;
let currentSoundType = 'mechanical';
let isPaceRacerVisible = true;
let isAutoNextEnabled = true;

function recordUserMistake(char) {
  if (!char || char === ' ' || char === '\n' || char === '\r') return;
  const user = (profileStore && profileStore.active_user) || 'default';
  const storageKey = 'user_mistakes_' + user;
  const mistakes = getWeakKeysMapForUser(user);
  mistakes[char] = (mistakes[char] || 0) + 1;
  const activeProf = getActiveProfile();
  if (activeProf && activeProf.name === user) {
    activeProf.weak_keys = mistakes;
  }
  try {
    localStorage.setItem(storageKey, JSON.stringify(mistakes));
  } catch (e) {}
  weakKeysDirtyUsers.add(user);
  scheduleWeakKeysSync();
}

function setTestDuration(secs) {
  testTimeLimitSeconds = secs;
  const chips = [0, 60, 120, 180, 300];
  chips.forEach(s => {
    const el = document.getElementById('chip-time-' + s);
    if (el) el.classList.toggle('active', s === secs);
  });
  resetExerciseState();
  renderExerciseText(true);
  updateVisualGuide();
}

function updatePaceRacer(liveNetWpm, elapsedSecs) {
  const profile = getActiveProfile();
  const targetWpm = (profile && profile.target_wpm) || 30;
  const targetEl = document.getElementById('pace-target-text');
  if (targetEl) targetEl.textContent = t('pace.target_label', { wpm: formatWpmDisplay(targetWpm), unit: t('stats.wpm_unit') });

  const badge = document.getElementById('pace-delta-badge');
  const userMarker = document.getElementById('pace-user-marker');
  const ghostMarker = document.getElementById('pace-ghost-marker');
  const trackFill = document.getElementById('pace-track-fill');
  const userLabel = document.getElementById('pace-user-marker-val');

  if (!badge || !userMarker) return;

  if (!startTime || elapsedSecs < 3) {
    badge.className = 'pace-badge pace-badge-neutral';
    badge.textContent = t('pace.measuring');
    if (userLabel) userLabel.textContent = `0 ${t('stats.wpm_unit')}`;
    userMarker.style.left = '0%';
    if (trackFill) trackFill.style.width = '0%';
    if (ghostMarker) ghostMarker.style.left = '50%';
    return;
  }

  const maxScale = Math.max(80, targetWpm * 1.6);
  const ghostPct = Math.min(95, Math.max(5, (targetWpm / maxScale) * 100));
  const userPct = Math.min(95, Math.max(5, (liveNetWpm / maxScale) * 100));

  if (ghostMarker) ghostMarker.style.left = `${ghostPct}%`;
  userMarker.style.left = `${userPct}%`;
  if (trackFill) trackFill.style.width = `${userPct}%`;
  if (userLabel) userLabel.textContent = `${formatWpmDisplay(liveNetWpm)} ${t('stats.wpm_unit')}`;

  const delta = Math.round(liveNetWpm - targetWpm);
  if (delta >= 0) {
    badge.className = 'pace-badge pace-badge-ahead';
    badge.textContent = t('pace.ahead', { delta: formatWpmDisplay(delta), unit: t('stats.wpm_unit') });
  } else {
    badge.className = 'pace-badge pace-badge-behind';
    badge.textContent = t('pace.behind', { delta: formatWpmDisplay(Math.abs(delta)), unit: t('stats.wpm_unit') });
  }
}

function updateStatsDisplay() {
  const now = Date.now();
  const elapsedSecs = startTime ? Math.max((now - startTime) / 1000, 1) : 0;
  const elapsedMins = elapsedSecs / 60;

  // Format time (countdown if timed test, otherwise count up)
  let timeStr = '00:00';
  if (testTimeLimitSeconds > 0) {
    const remaining = Math.max(0, testTimeLimitSeconds - Math.floor(elapsedSecs));
    const mins = Math.floor(remaining / 60);
    const secs = remaining % 60;
    timeStr = `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    if (remaining <= 0 && cursor > 0) {
      checkCompletion(true);
      return;
    }
  } else {
    const mins = Math.floor(elapsedSecs / 60);
    const secs = Math.floor(elapsedSecs % 60);
    timeStr = `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  }

  // WPM calculations (standard: 5 keystrokes = 1 word, 1 word penalty per error matching Rust engine)
  const metrics = (window.TypingCore && typeof window.TypingCore.calculateTypingMetrics === 'function')
    ? window.TypingCore.calculateTypingMetrics({ totalKeystrokes, correctKeystrokes, errorKeystrokes, elapsedSecs })
    : {
        grossWpm: elapsedMins > 0 ? Math.round((totalKeystrokes / 5) / elapsedMins) : 0,
        netWpm: elapsedMins > 0 ? Math.max(0, Math.round(((totalKeystrokes / 5) - errorKeystrokes) / elapsedMins)) : 0,
        accuracy: totalKeystrokes > 0 ? Math.max(0, (correctKeystrokes / totalKeystrokes) * 100) : 100
      };
  const grossWpm = metrics.grossWpm;
  const netWpm = metrics.netWpm;
  const accuracy = metrics.accuracy;
  const displayNetWpm = formatWpmDisplay(netWpm);
  const displayGrossWpm = formatWpmDisplay(grossWpm);
  const displayAccuracy = formatAccuracyDisplay(accuracy);

  // Rating
  let rating = t('stats.rating_ready');
  if (cursor > 0) {
    if (accuracy >= 98 && netWpm >= 45) rating = t('stats.rating_excellent');
    else if (accuracy >= 95 && netWpm >= 30) rating = t('stats.rating_very_good');
    else if (accuracy >= 90) rating = t('stats.rating_good');
    else rating = t('stats.rating_needs_practice');
  }

  const elTime = document.getElementById('val-time');
  const elAcc = document.getElementById('val-acc');
  const elNet = document.getElementById('val-net-wpm');
  const elGross = document.getElementById('val-gross-wpm');
  const elCorrect = document.getElementById('val-correct');
  const elErrors = document.getElementById('val-errors');
  const elRating = document.getElementById('val-rating');

  if (elTime) elTime.textContent = timeStr;
  if (elAcc) elAcc.textContent = `${displayAccuracy}%`;
  if (elNet) elNet.textContent = `${displayNetWpm} ${t('stats.wpm_unit')}`;
  if (elGross) elGross.textContent = `${displayGrossWpm} ${t('stats.wpm_unit')}`;
  if (elCorrect) elCorrect.textContent = correctKeystrokes;
  if (elErrors) elErrors.textContent = errorKeystrokes;
  if (elRating) elRating.textContent = rating;

  updatePaceRacer(netWpm, elapsedSecs);
}

function checkCompletion(forceFinish = false) {
  syncCurrentChars();

  if (!forceFinish && cursor < currentChars.length) return;

  // Timed test buffer loop: if time remains, seamlessly append text so user types continuously!
  if (!forceFinish && testTimeLimitSeconds > 0) {
    const elapsedSecs = startTime ? Math.max((Date.now() - startTime) / 1000, 1) : 1;
    if (elapsedSecs < testTimeLimitSeconds) {
      currentText += " " + (currentTextOriginal || currentText);
      const oldLen = currentChars.length;
      currentTextVersion++;
      syncCurrentChars(true);
      appendExerciseSpans(oldLen, currentChars.length);
      updateVisualGuide();
      return;
    }
  }

  if (dictationAudio && !dictationAudio.paused) {
    dictationAudio.pause();
    updateDictationPlayButton(false);
  }

  if (timerInterval) {
    clearInterval(timerInterval);
    timerInterval = null;
  }

  playSound('success');

  const elapsedSecs = startTime ? Math.max((Date.now() - startTime) / 1000, 1) : 1;
  const elapsedMins = elapsedSecs / 60;
  const finalMetrics = (window.TypingCore && typeof window.TypingCore.calculateTypingMetrics === 'function')
    ? window.TypingCore.calculateTypingMetrics({ totalKeystrokes, correctKeystrokes, errorKeystrokes, elapsedSecs })
    : {
        grossWpm: Math.round((totalKeystrokes / 5) / elapsedMins),
        netWpm: Math.max(0, Math.round(((totalKeystrokes / 5) - errorKeystrokes) / elapsedMins)),
        accuracy: Math.max(0, (correctKeystrokes / Math.max(totalKeystrokes, 1)) * 100)
      };
  const grossWpm = finalMetrics.grossWpm;
  const netWpm = finalMetrics.netWpm;
  const accuracy = finalMetrics.accuracy;

  // Determine pass status before updating UI to eliminate stale state
  const activeProf = getActiveProfile();
  const currentTargetWpm = (activeProf && typeof activeProf.target_wpm === 'number') ? activeProf.target_wpm : 30;
  const isLessonCheck = currentExerciseType === 'lesson';
  const isTestCheck = currentExerciseType === 'test';
  let evalGoal = null;
  if (isLessonCheck) {
    evalGoal = { accuracy: 95, wpm: null };
  } else if (isTestCheck) {
    evalGoal = { accuracy: 95, wpm: currentTargetWpm };
  }
  const isPassed = (window.CertificateCore && window.CertificateCore.isPassingSession)
    ? window.CertificateCore.isPassingSession({ net_wpm: netWpm, accuracy: accuracy }, currentTargetWpm, evalGoal)
    : (isLessonCheck ? accuracy >= 95 : (netWpm >= currentTargetWpm && accuracy >= 95));
  lastExercisePassed = Boolean(isPassed);

  setExerciseCompletedUi(true);

  // Save session to user profile (never store rounded accuracy)
  saveSessionResult(elapsedSecs, netWpm, grossWpm, accuracy);

  // Show summary modal
  showSummaryModal(elapsedSecs, netWpm, grossWpm, accuracy);
}

let summaryCertificateContext = null;

function saveSessionResult(durationSecs, netWpm, grossWpm, accuracy) {
  const profile = getActiveProfile();
  const isLesson = currentExerciseType === 'lesson';
  const isTest = currentExerciseType === 'test';
  const isDictation = currentExerciseType === 'dictation';
  const isArticle = currentExerciseType === 'article' || currentExerciseType === 'custom-article';
  const isWeakKeys = currentExerciseType === 'weak-keys';
  const lessonId = (isLesson || isTest) ? ((typeof currentLessonId === "number" && currentLessonId >= 0) ? currentLessonId : null) : null;
  const titleEl = document.getElementById('exercise-title');
  const lessonTitle = titleEl ? titleEl.textContent.trim() : (isTest ? 'اختبار' : 'تمرين');
  const nowIso = new Date().toISOString();
  const sessionLang = currentLanguage || 'arabic';

  let exerciseType = null;
  if (isTest) {
    exerciseType = { type: 'Test', number: lessonId || 0 };
  } else if (isDictation) {
    const dict = findDictationById(currentDictationId);
    const isSample = dict ? (dict.is_sample || dict.isSample) : false;
    let dictId = currentDictationId || 'unknown';
    if (isSample && !dictId.startsWith('sample:')) {
      dictId = 'sample:' + dictId;
    }
    exerciseType = { type: 'Dictation', id: dictId };
  } else if (isArticle) {
    let artCategory = currentExerciseType === 'custom-article' ? 'custom' : 'general';
    let artFilename = (lessonTitle || 'article') + '.txt';
    if (typeof currentArticleId === 'string' && currentArticleId.includes('/')) {
      const slashIdx = currentArticleId.indexOf('/');
      artCategory = currentArticleId.slice(0, slashIdx) || artCategory;
      artFilename = `${artCategory}_${currentArticleId.slice(slashIdx + 1)}.txt`;
    } else if (currentExerciseType === 'custom-article' && currentArticleId) {
      const customArt = getCustomArticles().find(a => a.id === currentArticleId);
      if (customArt) {
        if (customArt.category) artCategory = customArt.category;
        artFilename = `${customArt.id}.txt`;
      }
    }
    exerciseType = {
      type: 'Article',
      category: artCategory,
      filename: artFilename,
      title: lessonTitle
    };
  } else if (isWeakKeys) {
    exerciseType = { type: 'WeakKeys', target_keys: [] };
  } else {
    exerciseType = { type: 'Lesson', number: lessonId || 0 };
  }

  const session = {
    exercise_type: exerciseType,
    lesson_id: lessonId,
    lesson_title: lessonTitle,
    language: sessionLang,
    duration_secs: durationSecs,
    net_wpm: netWpm,
    gross_wpm: grossWpm,
    accuracy: accuracy,
    date_iso: nowIso,
    timestamp: nowIso
  };

  profile.history = profile.history || [];
  profile.history.push(session);
  profile.total_practice_time_secs = (profile.total_practice_time_secs || 0) + durationSecs;
  if (netWpm > (profile.best_net_wpm || 0)) {
    profile.best_net_wpm = netWpm;
  }

  // Flush any pending weak-key updates and save session to backend via IPC strictly with { action, payload } schema
  flushWeakKeysSync();
  sendIpc({
    action: "SaveSessionResult",
    payload: {
      target_user: (profile && profile.name) || profileStore.active_user,
      lesson_id: lessonId,
      lesson_title: lessonTitle,
      language: sessionLang,
      date_iso: nowIso,
      wpm: grossWpm,
      net_wpm: netWpm,
      accuracy: accuracy,
      errors: errorKeystrokes,
      duration_seconds: durationSecs,
      is_test: isTest,
      exercise_type: exerciseType
    }
  });

  renderUserHeader();
  if (typeof populateLessonsDropdown === 'function') {
    populateLessonsDropdown(currentLanguage);
  }
  if (typeof updateResumeCard === 'function') {
    updateResumeCard();
  }
}

/* ==========================================================================
   Summary Modal & Keyboard Shortcuts (Enter -> Next, Space -> Repeat)
   ========================================================================== */

function showSummaryModal(elapsedSecs, netWpm, grossWpm, accuracy) {
  const mins = Math.floor(elapsedSecs / 60);
  const secs = Math.floor(elapsedSecs % 60);
  const timeStr = `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  const displayNetWpm = formatWpmDisplay(netWpm);
  const displayGrossWpm = formatWpmDisplay(grossWpm);

  // Safe accuracy display prevents rounding e.g. 94.7% to 95% which confuses trainees upon failure
  const safeAccuracyDisplay = (accuracy < 95.0 && accuracy >= 94.5)
    ? (Math.floor(accuracy * 10) / 10).toFixed(1)
    : formatAccuracyDisplay(accuracy);

  document.getElementById('summary-time').textContent = timeStr;
  document.getElementById('summary-acc').textContent = `${safeAccuracyDisplay}%`;
  document.getElementById('summary-net-wpm').textContent = `${displayNetWpm} ${t('stats.wpm_unit')}`;
  document.getElementById('summary-gross-wpm').textContent = `${displayGrossWpm} ${t('stats.wpm_unit')}`;
  document.getElementById('summary-correct').textContent = correctKeystrokes;
  document.getElementById('summary-errors').textContent = errorKeystrokes;
  document.getElementById('summary-total').textContent = totalKeystrokes;

  let rating = t('stats.rating_excellent');
  let tip = t('summary.tip_default');
  if (accuracy < 90) {
    rating = t('stats.rating_needs_practice');
    tip = t('summary.tip_accuracy');
  } else if (netWpm < 25) {
    rating = t('stats.rating_good');
    tip = t('summary.tip_flow');
  }

  document.getElementById('summary-rating').textContent = rating;
  document.getElementById('summary-tip').textContent = tip;

  const btnCert = document.getElementById('btn-modal-certificate');
  const btnNext = document.getElementById('btn-modal-next');
  const btnRepeat = document.getElementById('btn-modal-repeat');
  const statusBanner = document.getElementById('summary-status-banner');

  const profile = getActiveProfile();
  const targetWpm = (profile && profile.target_wpm) || 30;
  const isLesson = (currentExerciseType === 'lesson');
  const isTest = (currentExerciseType === 'test');
  const isLessonOrTest = (isLesson || isTest) && (typeof currentLessonId === "number" && currentLessonId >= 0);

  let currentGoal = null;
  if (isLesson) {
    currentGoal = { accuracy: 95, wpm: null };
  } else if (isTest) {
    currentGoal = { accuracy: 95, wpm: targetWpm };
  }

  const passed = (window.CertificateCore && window.CertificateCore.isPassingSession)
    ? window.CertificateCore.isPassingSession({ net_wpm: netWpm, accuracy: accuracy }, targetWpm, currentGoal)
    : (netWpm >= targetWpm && accuracy >= 95);

  lastExercisePassed = Boolean(passed);

  if (statusBanner) {
    if (!isLessonOrTest) {
      statusBanner.style.display = 'none';
      if (btnNext) {
        btnNext.className = 'btn btn-primary';
        const badge = btnNext.querySelector('.kbd-badge');
        if (badge) badge.textContent = 'Enter ↵';
      }
      if (btnRepeat) {
        btnRepeat.className = 'btn btn-secondary';
        const badge = btnRepeat.querySelector('.kbd-badge');
        if (badge) badge.textContent = 'Space ␣';
      }
    } else {
      statusBanner.style.display = 'flex';
      if (passed) {
        statusBanner.className = 'summary-status-banner status-passed';
        if (isTest) {
          statusBanner.innerHTML = t('summary.status_test_passed', { wpm: `<bdi>${displayNetWpm}</bdi>`, acc: `<bdi>${safeAccuracyDisplay}</bdi>` }) ||
            `🏆 مبروك! اجتزت الاختبار بنجاح: سرعة <bdi>${displayNetWpm} ك/د</bdi> ودقة <bdi>${safeAccuracyDisplay}%</bdi>.`;
        } else {
          statusBanner.innerHTML = t('summary.status_lesson_passed', { acc: `<bdi>${safeAccuracyDisplay}</bdi>` }) ||
            `🎉 أحسنت! حققت دقة <bdi>${safeAccuracyDisplay}%</bdi> (المطلوب <bdi>≥ 95%</bdi>). انتقل للدرس التالي.`;
        }
        if (btnNext) {
          btnNext.className = 'btn btn-primary';
          const badge = btnNext.querySelector('.kbd-badge');
          if (badge) badge.textContent = 'Enter ↵';
          setTimeout(() => btnNext.focus(), 50);
        }
        if (btnRepeat) {
          btnRepeat.className = 'btn btn-secondary';
          const badge = btnRepeat.querySelector('.kbd-badge');
          if (badge) badge.textContent = 'Space ␣';
        }
      } else {
        statusBanner.className = 'summary-status-banner status-retry';
        if (isTest) {
          if (accuracy >= 95 && netWpm < targetWpm) {
            statusBanner.innerHTML = t('summary.status_test_speed_retry', { acc: `<bdi>${safeAccuracyDisplay}</bdi>`, wpm: `<bdi>${displayNetWpm}</bdi>`, target: `<bdi>${targetWpm}</bdi>` }) ||
              `⚡ دقتك ممتازة (<bdi>${safeAccuracyDisplay}%</bdi>)، لكن سرعتك (<bdi>${displayNetWpm} ك/د</bdi>) أقل من الهدف المطلوب (<bdi>${targetWpm} ك/د</bdi>). أعد الاختبار لتحقيق السرعة.`;
          } else {
            statusBanner.innerHTML = t('summary.status_test_retry', { target: `<bdi>${targetWpm}</bdi>` }) ||
              `🎯 لم يتحقق شرط الاختبار (دقة <bdi>≥ 95%</bdi> وسرعة <bdi>≥ ${targetWpm} ك/د</bdi>). كرر التمرين لرفع الأداء.`;
          }
        } else {
          statusBanner.innerHTML = t('summary.status_lesson_retry', { acc: `<bdi>${safeAccuracyDisplay}</bdi>` }) ||
            `🎯 دقة المحاولة <bdi>${safeAccuracyDisplay}%</bdi>. يلزم تحقيق <bdi>95%</bdi> على الأقل لاجتياز الدرس. أعد المحاولة لتثبيت الحركات.`;
        }
        if (btnRepeat) {
          btnRepeat.className = 'btn btn-primary';
          const badge = btnRepeat.querySelector('.kbd-badge');
          if (badge) badge.textContent = 'Space ␣ / Enter ↵';
          setTimeout(() => btnRepeat.focus(), 50);
        }
        if (btnNext) {
          btnNext.className = 'btn btn-outline';
          const badge = btnNext.querySelector('.kbd-badge');
          if (badge) badge.textContent = '';
        }
      }
    }
  }

  summaryCertificateContext = null;
  if (isLessonOrTest && passed && window.CertificateCore) {
    const catalog = buildCatalog(currentLanguage);
    const achievements = window.CertificateCore.computeAchievements(
      (profile && profile.history) || [],
      targetWpm,
      catalog,
      currentLanguage || 'arabic'
    );
    summaryCertificateContext = window.CertificateCore.resolveSummaryCertificateRequests(
      achievements,
      { exerciseType: currentExerciseType, id: currentLessonId, passed: true }
    );
  }

  if (btnCert) {
    const spanEl = btnCert.querySelector('span');
    if (spanEl) {
      spanEl.textContent = t('summary.btn_certificate');
    }
    if (passed && summaryCertificateContext && summaryCertificateContext.defaultRequest) {
      btnCert.style.display = 'inline-flex';
    } else {
      btnCert.style.display = 'none';
    }
  }

  const btnIntensive = document.getElementById('btn-modal-intensive');
  if (btnIntensive) {
    if (currentExerciseType === 'lesson' && hasIntensiveDrill(currentLessonId, currentLessonData) && passed && currentLessonMode !== 'intensive') {
      btnIntensive.style.display = 'inline-flex';
    } else {
      btnIntensive.style.display = 'none';
    }
  }

  const modal = document.getElementById('modal-summary');
  if (modal) modal.style.display = 'flex';
}

function startWeakKeysDrillFromSummary() {
  closeSummaryModal();
  startWeakKeysDrill();
}

function startWeakKeysDrill(silentIfEmpty = false) {
  closeAllDropdowns();
  const isEn = (currentLanguage === 'english');
  const user = (profileStore && profileStore.active_user) || 'default';
  const mistakes = getWeakKeysMapForUser(user);

  let drill = null;
  if (window.TypingCore && typeof window.TypingCore.buildWeakKeysDrill === 'function') {
    drill = window.TypingCore.buildWeakKeysDrill(mistakes, currentLanguage);
  } else {
    const sortedChars = Object.entries(mistakes)
      .filter(([ch, count]) => {
        if (typeof count !== 'number' || count <= 0 || !ch) return false;
        return isEn
          ? (/^[\x21-\x7E]+$/.test(ch) && !/[\u0600-\u06FF]/.test(ch))
          : (/[\u0600-\u06FF]/.test(ch) && !/[a-zA-Z]/.test(ch));
      })
      .sort((a, b) => b[1] - a[1])
      .map(entry => entry[0]);

    if (sortedChars.length > 0) {
      const weakKeys = sortedChars.slice(0, 5);
      const fallbackPool = isEn
        ? ['e', 'r', 't', 'a', 's', 'd', 'f', 'j']
        : ['ب', 'ي', 'س', 'ش', 'ت', 'ن', 'م', 'ك'];
      const drillChars = [...weakKeys.slice(0, 4)];
      for (const fb of fallbackPool) {
        if (drillChars.length >= 4) break;
        if (!drillChars.includes(fb)) drillChars.push(fb);
      }
      const [c1, c2, c3, c4] = drillChars;
      drill = {
        weakKeys,
        drillChars,
        drillText: `${c1}${c2}${c3} ${c1}${c3}${c2} ${c2}${c1}${c3} ${c3}${c2}${c1} ${c4}${c1}${c2} ` +
                   `${c1}${c1} ${c2}${c2} ${c3}${c3} ${c4}${c4} ${c1}${c2} ${c2}${c3} ${c3}${c4} ` +
                   `${c3}${c1}${c4} ${c2}${c4}${c1} ${c4}${c3}${c2} ${c1}${c4}${c2} ${c3}${c1}${c2}`,
        title: isEn
          ? `Weak Keys Adaptive Drill: Focus on (${weakKeys.join(', ')})`
          : `تمرين نقاط الضعف الذكي: التركيز على الحروف (${weakKeys.join('، ')})`
      };
    }
  }

  if (!drill) {
    if (!silentIfEmpty) {
      const langKey = (currentLanguage === 'english') ? 'common.language_english' : 'common.language_arabic';
      const langName = (typeof t === 'function' && t(langKey) !== langKey)
        ? t(langKey)
        : (currentLanguage === 'english' ? 'English' : 'العربية');
      const msg = (typeof t === 'function' && t('weak_keys.no_mistakes') !== 'weak_keys.no_mistakes')
        ? t('weak_keys.no_mistakes', { lang: langName })
        : `No mistakes recorded yet in ${langName} for this trainee! Practice some lessons first and the system will automatically analyze your weak keys.`;
      showAppDialog({ type: 'alert', message: msg });
    }
    return false;
  }

  const weakSep = (currentUiLanguage === 'en') ? ', ' : '، ';
  const localizedWeakTitle = (typeof t === 'function')
    ? t('weak_keys.drill_title', { keys: drill.weakKeys.join(weakSep) })
    : drill.title;

  startExercise({
    type: 'weak-keys',
    id: 'weak-keys',
    title: localizedWeakTitle || drill.title,
    text: drill.drillText
  });
  return true;
}

/* ==========================================================================
   Achievement Certificate Modal (Truthful, Evidence-Based)
   ========================================================================== */

function formatCertDateDisplay(isoStr) {
  if (!isoStr || typeof isoStr !== 'string') return '';
  return isoStr.split('T')[0];
}

function escapeCertHtml(str) {
  if (window.DictationCore && window.DictationCore.escapeHtml) {
    return window.DictationCore.escapeHtml(String(str ?? ''));
  }
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getSwitcherLabel(req) {
  if (!req) return '';
  if (req.kind === 'course') return t('cert.switcher_course');
  if (req.kind === 'stage') return t('cert.switcher_stage', { num: req.id + 1 });
  if (req.kind === 'lesson') return t('cert.switcher_lesson', { id: req.id });
  if (req.kind === 'test') return t('cert.switcher_test', { id: req.id });
  return t('cert.switcher_achievements');
}

function openCertificateModal(request, switcherOptions) {
  if (!window.CertificateCore) return;
  const certModal = document.getElementById('modal-certificate');
  if (!certModal) return;

  const effectiveRequest = request || (summaryCertificateContext && summaryCertificateContext.defaultRequest) || null;
  const effectiveOptions = switcherOptions !== undefined
    ? switcherOptions
    : (request ? null : (summaryCertificateContext && summaryCertificateContext.options));

  if (!effectiveRequest) return;

  const profile = getActiveProfile();
  const targetWpm = (profile && profile.target_wpm) || 30;
  const isEn = (currentUiLanguage === 'en');
  const catalog = buildCatalog(currentLanguage);
  const achievements = window.CertificateCore.computeAchievements(
    (profile && profile.history) || [],
    targetWpm,
    catalog,
    currentLanguage || 'arabic'
  );

  const cert = window.CertificateCore.certificateFor(achievements, effectiveRequest, catalog, { uiLanguage: currentUiLanguage });
  if (!cert) return;

  const paperEl = document.getElementById('certificate-printable-area');
  if (paperEl) {
    paperEl.dir = isEn ? 'ltr' : 'rtl';
  }

  const titleEl = document.getElementById('cert-main-title');
  if (titleEl) titleEl.textContent = cert.title;

  const subtitleEl = document.getElementById('cert-subtitle');
  const targetLabel = t('cert.target', { target: targetWpm });
  if (subtitleEl) {
    if (cert.kind === 'course') {
      subtitleEl.textContent = t('cert.subtitle_course', { target: targetLabel });
    } else if (cert.kind === 'stage') {
      subtitleEl.textContent = t('cert.subtitle_stage', { target: targetLabel });
    } else if (cert.kind === 'test') {
      subtitleEl.textContent = t('cert.subtitle_test', { target: targetLabel });
    } else if (cert.kind === 'achievements') {
      subtitleEl.textContent = t('cert.subtitle_achievements', { target: targetLabel });
    } else {
      subtitleEl.textContent = t('cert.subtitle_lesson', { target: targetLabel });
    }
  }

  const attestEl = document.getElementById('cert-attest');
  if (attestEl) {
    attestEl.textContent = t('cert.attest');
  }

  const nameEl = document.getElementById('cert-trainee-name');
  const certTraineeDisplayName = resolveTraineeDisplayName(profile);
  if (nameEl) nameEl.textContent = certTraineeDisplayName;

  const praiseEl = document.getElementById('cert-praise');
  const metricsBand = document.getElementById('cert-metrics-band');
  const rowsContainer = document.getElementById('cert-rows-container');
  const wpmEl = document.getElementById('cert-net-wpm');
  const accEl = document.getElementById('cert-accuracy');
  const dateEl = document.getElementById('cert-date');

  const lblWpm = document.getElementById('lbl-cert-net-wpm');
  const lblAcc = document.getElementById('lbl-cert-accuracy');
  const lblDate = document.getElementById('lbl-cert-date');
  if (lblWpm) lblWpm.textContent = t('cert.lbl_best_speed');
  if (lblAcc) lblAcc.textContent = t('cert.lbl_passing_accuracy');
  if (lblDate) lblDate.textContent = t('cert.lbl_best_date');

  const lblDept = document.getElementById('lbl-cert-dept');
  const lblSeal = document.getElementById('lbl-cert-seal');
  const lblSerial = document.getElementById('lbl-cert-serial');
  const lblPrintBtn = document.getElementById('lbl-btn-print-cert');
  const btnCloseCert = document.getElementById('btn-close-certificate');
  if (lblDept) lblDept.textContent = t('cert.dept');
  if (lblSeal) lblSeal.textContent = t('cert.seal');
  if (lblSerial) lblSerial.textContent = t('cert.serial');
  if (lblPrintBtn) lblPrintBtn.textContent = t('cert.btn_print');
  if (btnCloseCert) btnCloseCert.textContent = t('common.close_esc');

  const wpmUnit = t('stats.wpm_unit');

  if (cert.kind === 'lesson' || cert.kind === 'test') {
    const r = cert.rows[0];
    const best = r.best || { net_wpm: 0, accuracy: 0, date_iso: r.firstPassDate };
    const bestDateDisp = formatCertDateDisplay(best.date_iso);
    const firstDateDisp = formatCertDateDisplay(r.firstPassDate);
    if (praiseEl) {
      const firstNote = firstDateDisp && firstDateDisp !== bestDateDisp
        ? t('cert.first_pass_note', { date: firstDateDisp })
        : '';
      if (cert.kind === 'lesson') {
        praiseEl.textContent = t('cert.praise_lesson', {
          title: r.title,
          stage: r.stageTitle,
          wpm: Math.round(best.net_wpm),
          unit: wpmUnit,
          target: targetLabel,
          accuracy: Math.round(best.accuracy * 10) / 10,
          date: bestDateDisp,
          firstNote
        });
      } else {
        praiseEl.textContent = t('cert.praise_test', {
          title: r.title,
          wpm: Math.round(best.net_wpm),
          unit: wpmUnit,
          target: targetLabel,
          accuracy: Math.round(best.accuracy * 10) / 10,
          date: bestDateDisp,
          firstNote
        });
      }
    }
    if (metricsBand) metricsBand.style.display = 'grid';
    if (wpmEl) wpmEl.textContent = `${Math.round(best.net_wpm)} ${wpmUnit}`;
    if (accEl) accEl.textContent = `${Math.round(best.accuracy * 10) / 10}%`;
    if (dateEl) dateEl.textContent = bestDateDisp;
    if (rowsContainer) rowsContainer.innerHTML = '';
  } else if (cert.kind === 'stage') {
    const compDate = formatCertDateDisplay(cert.completedDate);
    if (praiseEl) {
      praiseEl.textContent = t('cert.praise_stage', {
        count: cert.rows.length,
        target: targetLabel,
        date: compDate
      });
    }
    if (metricsBand) metricsBand.style.display = 'none';
    if (wpmEl) wpmEl.textContent = '';
    if (accEl) accEl.textContent = '';
    if (dateEl) dateEl.textContent = compDate;

    if (rowsContainer) {
      const thLesson = t('cert.th_lesson');
      const thWpm = t('cert.th_best_session_speed');
      const thAcc = t('cert.th_session_accuracy');
      const thDate = t('cert.th_session_date_first');
      const rowsHtml = cert.rows.map(r => {
        const best = r.best || { net_wpm: 0, accuracy: 0, date_iso: r.firstPassDate };
        const bestDate = formatCertDateDisplay(best.date_iso);
        const firstDate = formatCertDateDisplay(r.firstPassDate);
        const dateCell = (firstDate && firstDate !== bestDate) ? `${bestDate} (${firstDate})` : (bestDate || firstDate);
        return `
        <tr>
          <td>${escapeCertHtml(r.title)}</td>
          <td>${Math.round(best.net_wpm)} ${escapeCertHtml(wpmUnit)}</td>
          <td>${Math.round(best.accuracy * 10) / 10}%</td>
          <td>${escapeCertHtml(dateCell)}</td>
        </tr>
      `;
      }).join('');
      rowsContainer.innerHTML = `
        <table class="cert-table">
          <thead>
            <tr>
              <th>${escapeCertHtml(thLesson)}</th>
              <th>${escapeCertHtml(thWpm)}</th>
              <th>${escapeCertHtml(thAcc)}</th>
              <th>${escapeCertHtml(thDate)}</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      `;
    }
  } else if (cert.kind === 'course') {
    const compDate = formatCertDateDisplay(cert.completedDate);
    if (praiseEl) {
      praiseEl.textContent = t('cert.praise_course', { target: targetLabel, date: compDate });
    }
    if (metricsBand) metricsBand.style.display = 'none';
    if (wpmEl) wpmEl.textContent = '';
    if (accEl) accEl.textContent = '';
    if (dateEl) dateEl.textContent = compDate;

    if (rowsContainer) {
      const thStage = t('cert.th_stage');
      const thLessons = t('cert.th_lessons_passed');
      const thDate = t('cert.th_completion_date');
      const rowsHtml = cert.rows.map(r => `
        <tr>
          <td>✔ ${escapeCertHtml(r.title)}</td>
          <td>${r.passed} / ${r.total}</td>
          <td>${escapeCertHtml(formatCertDateDisplay(r.completedDate))}</td>
        </tr>
      `).join('');
      rowsContainer.innerHTML = `
        <table class="cert-table">
          <thead>
            <tr>
              <th>${escapeCertHtml(thStage)}</th>
              <th>${escapeCertHtml(thLessons)}</th>
              <th>${escapeCertHtml(thDate)}</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      `;
    }
  } else if (cert.kind === 'achievements') {
    const startDisp = formatCertDateDisplay(cert.firstSessionDate);
    const endDisp = formatCertDateDisplay(cert.lastSessionDate);
    if (praiseEl) {
      praiseEl.textContent = t('cert.praise_achievements', {
        start: startDisp,
        end: endDisp,
        target: targetLabel
      });
    }
    if (metricsBand) metricsBand.style.display = 'none';
    if (wpmEl) wpmEl.textContent = '';
    if (accEl) accEl.textContent = '';
    if (dateEl) dateEl.textContent = endDisp;

    if (rowsContainer) {
      const thStage = t('cert.th_stage_unit');
      const thLessons = t('cert.th_passed');
      const thStatus = t('cert.th_status');
      const thSpeed = t('cert.th_best_session_speed');
      const thAcc = t('cert.th_session_accuracy');
      const thSessDate = t('cert.th_session_date');

      const stagesRows = (cert.stages || []).map(s => {
        const badgeClass = s.completed ? 'cert-status-badge is-completed' : 'cert-status-badge is-progress';
        const badgeText = s.completed
          ? t('cert.completed_on', { date: formatCertDateDisplay(s.completedDate) })
          : t('cert.passed_of_lessons', { passed: s.passed, total: s.total });
        const best = s.best || null;
        const speedText = best ? `${Math.round(best.net_wpm)} ${wpmUnit}` : '—';
        const accText = best ? `${Math.round(best.accuracy * 10) / 10}%` : '—';
        const sessDateText = best && best.date_iso ? formatCertDateDisplay(best.date_iso) : '—';

        return `
          <tr>
            <td style="font-weight:700;">${escapeCertHtml(s.title)}</td>
            <td style="text-align:center;">${s.passed} / ${s.total}</td>
            <td style="text-align:center;"><span class="${badgeClass}">${escapeCertHtml(badgeText)}</span></td>
            <td style="text-align:center; font-weight:600;">${escapeCertHtml(speedText)}</td>
            <td style="text-align:center; font-weight:600;">${escapeCertHtml(accText)}</td>
            <td style="text-align:center;">${escapeCertHtml(sessDateText)}</td>
          </tr>
        `;
      }).join('');

      let testsSection = '';
      if (cert.tests && cert.tests.length > 0) {
        const thTest = t('cert.th_test');
        const thTestSpeed = t('cert.th_speed');
        const thTestAcc = t('cert.th_accuracy');
        const thTestDate = t('cert.th_date');
        const testRows = cert.tests.map(tst => {
          const best = tst.best || { net_wpm: 0, accuracy: 0, date_iso: tst.firstPassDate };
          const d = formatCertDateDisplay(best.date_iso || tst.firstPassDate);
          return `
            <tr>
              <td style="font-weight:700;">✔ ${escapeCertHtml(tst.title)}</td>
              <td style="text-align:center; font-weight:600;">${Math.round(best.net_wpm)} ${escapeCertHtml(wpmUnit)}</td>
              <td style="text-align:center; font-weight:600;">${Math.round(best.accuracy * 10) / 10}%</td>
              <td style="text-align:center;">${escapeCertHtml(d)}</td>
            </tr>
          `;
        }).join('');
        testsSection = `
          <h4 style="margin: 12px 0 6px; font-size: 13px; color: var(--primary-color);">${escapeCertHtml(t('cert.passed_tests_heading'))}</h4>
          <table class="cert-table cert-ach-tests-table">
            <thead>
              <tr>
                <th>${escapeCertHtml(thTest)}</th>
                <th>${escapeCertHtml(thTestSpeed)}</th>
                <th>${escapeCertHtml(thTestAcc)}</th>
                <th>${escapeCertHtml(thTestDate)}</th>
              </tr>
            </thead>
            <tbody>${testRows}</tbody>
          </table>
        `;
      }

      rowsContainer.innerHTML = `
        <table class="cert-table cert-ach-stages-table">
          <thead>
            <tr>
              <th>${escapeCertHtml(thStage)}</th>
              <th>${escapeCertHtml(thLessons)}</th>
              <th>${escapeCertHtml(thStatus)}</th>
              <th>${escapeCertHtml(thSpeed)}</th>
              <th>${escapeCertHtml(thAcc)}</th>
              <th>${escapeCertHtml(thSessDate)}</th>
            </tr>
          </thead>
          <tbody>${stagesRows}</tbody>
        </table>
        ${testsSection}
      `;
    }
  }

  // Render switcher bar if multiple options exist for this session
  const switcherBar = document.getElementById('cert-switcher-bar');
  if (switcherBar) {
    if (Array.isArray(effectiveOptions) && effectiveOptions.length > 1) {
      switcherBar.innerHTML = '';
      effectiveOptions.forEach(opt => {
        const btn = document.createElement('button');
        const isCurrent = (opt.kind === effectiveRequest.kind && (opt.id === undefined || opt.id === effectiveRequest.id));
        btn.className = `btn btn-sm ${isCurrent ? 'btn-gold' : 'btn-secondary'} cert-switch-btn`;
        btn.textContent = getSwitcherLabel(opt, isEn);
        btn.addEventListener('click', () => {
          openCertificateModal(opt, effectiveOptions);
        });
        switcherBar.appendChild(btn);
      });
      switcherBar.style.display = 'flex';
    } else {
      switcherBar.innerHTML = '';
      switcherBar.style.display = 'none';
    }
  }

  const serialEl = document.getElementById('cert-serial-num');
  if (serialEl) serialEl.textContent = `ATT-${Date.now().toString().slice(-6)}`;

  certModal.style.display = 'flex';
}

function closeCertificateModal() {
  const certModal = document.getElementById('modal-certificate');
  if (certModal) certModal.style.display = 'none';
}

function printCertificate() {
  window.print();
}

/* ==========================================================================
   Custom Articles & Dictations Engine
   ========================================================================== */

function getCustomArticles() {
  if (typeof profileStore !== 'undefined' && profileStore && Array.isArray(profileStore.custom_articles)) {
    if (profileStore.custom_articles.length > 0 || isCustomArticlesExplicitlyCleared) {
      return profileStore.custom_articles;
    }
  }
  try {
    const raw = localStorage.getItem('custom_articles');
    return raw ? JSON.parse(raw) : [];
  } catch (e) {
    return [];
  }
}

function saveCustomArticle() {
  const titleEl = document.getElementById('input-custom-article-title');
  const catEl = document.getElementById('select-custom-article-category');
  const textEl = document.getElementById('textarea-custom-article-text');
  const feedback = document.getElementById('article-feedback');

  const title = (titleEl ? titleEl.value : '').trim();
  const category = catEl ? catEl.value : 'general';
  const text = (textEl ? textEl.value : '').trim();

  if (!title || title.length < 2) {
    if (feedback) {
      feedback.className = 'form-feedback error';
      feedback.textContent = t('articles.error_title');
    }
    return;
  }
  if (!text || text.length < 15) {
    if (feedback) {
      feedback.className = 'form-feedback error';
      feedback.textContent = t('articles.error_text');
    }
    return;
  }

  const articles = [...getCustomArticles()];
  const newArt = {
    id: 'c_art_' + Date.now(),
    category: category,
    title: title,
    text: text,
    createdAt: new Date().toISOString()
  };
  articles.unshift(newArt);
  if (typeof profileStore !== 'undefined' && profileStore && typeof profileStore === 'object') {
    profileStore.custom_articles = articles;
  }
  isCustomArticlesExplicitlyCleared = false;
  try {
    localStorage.setItem('custom_articles', JSON.stringify(articles));
  } catch (_) {}
  sendIpc({
    action: "SaveCustomArticle",
    payload: {
      id: newArt.id,
      category: newArt.category,
      title: newArt.title,
      text: newArt.text,
      createdAt: newArt.createdAt
    }
  });

  if (titleEl) titleEl.value = '';
  if (textEl) textEl.value = '';
  if (feedback) {
    feedback.className = 'form-feedback success';
    feedback.textContent = t('articles.save_success');
    setTimeout(() => { if (feedback) feedback.textContent = ''; }, 3000);
  }

  renderCustomArticlesList();
  populateArticlesDropdown(currentLanguage);
}

async function deleteCustomArticle(id) {
  const confirmMsg = t('articles.confirm_delete');
  const confirmed = await showAppDialog({ type: 'confirm', message: confirmMsg });
  if (!confirmed) return;
  let articles = getCustomArticles();
  articles = articles.filter(a => a.id !== id);
  if (typeof profileStore !== 'undefined' && profileStore && typeof profileStore === 'object') {
    profileStore.custom_articles = articles;
  }
  isCustomArticlesExplicitlyCleared = (articles.length === 0);
  try {
    localStorage.setItem('custom_articles', JSON.stringify(articles));
  } catch (e) {}
  sendIpc({
    action: "DeleteCustomArticle",
    payload: { id }
  });
  renderCustomArticlesList();
  populateArticlesDropdown(currentLanguage);
}

function renderCustomArticlesList() {
  const container = document.getElementById('custom-articles-list');
  if (!container) return;
  const articles = getCustomArticles();
  if (articles.length === 0) {
    const noArtMsg = t('articles.custom_empty');
    container.innerHTML = `<div style="font-size: 12px; color: var(--text-secondary); padding: 8px;">${escapeUiHtml(noArtMsg)}</div>`;
    return;
  }

  if (window.DictationCore && DictationCore.renderCustomArticleRowHtml) {
    container.innerHTML = articles.map(a => DictationCore.renderCustomArticleRowHtml(a, (typeof t === 'function' ? t : null))).join('');
  } else {
    container.innerHTML = articles.map(a => {
      const escTitle = (window.DictationCore && DictationCore.escapeHtml) ? DictationCore.escapeHtml(a.title) : a.title;
      const escCat = (window.DictationCore && DictationCore.escapeHtml) ? DictationCore.escapeHtml(a.category) : a.category;
      const escId = (window.DictationCore && DictationCore.escapeHtml) ? DictationCore.escapeHtml(a.id) : a.id;
      return `
        <div class="custom-item-row">
          <div>
            <span class="custom-item-title">${escTitle}</span>
            <span class="custom-item-meta">(${escCat})</span>
          </div>
          <button class="btn btn-secondary btn-sm btn-delete-custom-article" data-article-id="${escId}">حذف</button>
        </div>
      `;
    }).join('');
  }

  container.querySelectorAll('.btn-delete-custom-article').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-article-id');
      if (id) deleteCustomArticle(id);
    });
  });
}

function loadCustomArticle(id) {
  const articles = getCustomArticles();
  const art = articles.find(a => a.id === id);
  if (!art) return;
  setActiveNavTab('nav-tab-articles');
  const title = t('articles.custom_title_prefix', { title: art.title });

  startExercise({
    type: 'custom-article',
    articleId: id,
    title,
    text: art.text
  });
}

let storedDictations = [];
let currentDictationMode = 'upload';
let mediaRecorder = null;
let recordAudioChunks = [];
let recordedAudioBlob = null;
let recordTimerInterval = null;
let recordStartTime = null;
const MAX_RECORD_SECONDS = 600; // 10 minutes

function getCustomDictations() {
  return storedDictations;
}

let activeMicStream = null;
let currentPreviewBlobUrl = null;

function stopAllMicTracks() {
  if (activeMicStream) {
    try {
      activeMicStream.getTracks().forEach(t => {
        try { t.stop(); } catch (_) {}
      });
    } catch (_) {}
    activeMicStream = null;
  }
}

function revokeCurrentPreviewUrl() {
  if (currentPreviewBlobUrl) {
    try {
      URL.revokeObjectURL(currentPreviewBlobUrl);
    } catch (_) {}
    currentPreviewBlobUrl = null;
  }
}

function showMigrationNotice(failedTitles) {
  if (!failedTitles || failedTitles.length === 0) return;
  let banner = document.getElementById('dictation-migration-notice');
  if (!banner) {
    banner = document.createElement('div');
    banner.id = 'dictation-migration-notice';
    banner.className = 'migration-notice-banner';
    banner.style.cssText = 'background: #fff4ce; color: #3b3a39; border-bottom: 1px solid #edebe9; padding: 8px 16px; font-size: 13px; display: flex; justify-content: space-between; align-items: center; z-index: 1000;';
    const mainFrame = document.querySelector('.win-frame') || document.body;
    mainFrame.insertBefore(banner, mainFrame.firstChild);
  }
  const escapedTitles = failedTitles.map(title => escapeUiHtml(title)).join(currentUiLanguage === 'en' ? ', ' : '، ');
  const prefix = escapeUiHtml(t('dictation.migration_notice_prefix'));
  const body = escapeUiHtml(t('dictation.migration_notice_body', { titles: escapedTitles }));
  banner.innerHTML = `
    <div>⚠️ <strong>${prefix}</strong> ${body}</div>
    <button class="btn btn-secondary btn-sm" style="padding: 2px 8px; font-size: 11px;" data-action="close-banner">${t('common.close')}</button>
  `;
  const closeBtn = banner.querySelector('[data-action="close-banner"]');
  if (closeBtn) {
    closeBtn.addEventListener('click', () => {
      banner.remove();
    });
  }
}

function switchDictationMode(mode) {
  currentDictationMode = mode;
  const btnUpload = document.getElementById('btn-mode-upload');
  const btnRecord = document.getElementById('btn-mode-record');
  const panelUpload = document.getElementById('dictation-upload-panel');
  const panelRecord = document.getElementById('dictation-record-panel');

  if (mode === 'record') {
    if (btnRecord) btnRecord.classList.add('active');
    if (btnUpload) btnUpload.classList.remove('active');
    if (panelRecord) panelRecord.style.display = 'block';
    if (panelUpload) panelUpload.style.display = 'none';
  } else {
    if (btnUpload) btnUpload.classList.add('active');
    if (btnRecord) btnRecord.classList.remove('active');
    if (panelUpload) panelUpload.style.display = 'block';
    if (panelRecord) panelRecord.style.display = 'none';
  }
}

async function startMicrophoneRecording() {
  const errEl = document.getElementById('dictation-mic-error');
  if (errEl) {
    errEl.style.display = 'none';
    errEl.textContent = '';
  }

  revokeCurrentPreviewUrl();
  recordedAudioBlob = null;
  recordAudioChunks = [];

  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    if (errEl) {
      errEl.style.display = 'block';
      errEl.textContent = t('dictation.error_mic_not_supported');
    }
    return;
  }

  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    activeMicStream = stream;
  } catch (err) {
    console.warn("Microphone access error:", err);
    if (errEl) {
      errEl.style.display = 'block';
      const name = err.name || '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        errEl.textContent = t('dictation.error_mic_permission');
      } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
        errEl.textContent = t('dictation.error_mic_not_found');
      } else if (name === 'NotSupportedError') {
        errEl.textContent = t('dictation.error_mic_not_supported');
      } else {
        errEl.textContent = t('dictation.mic_error_generic', { reason: err.message || 'error' });
      }
    }
    return;
  }

  try {
    let mimeType = '';
    if (typeof MediaRecorder !== 'undefined') {
      if (MediaRecorder.isTypeSupported('audio/webm')) mimeType = 'audio/webm';
      else if (MediaRecorder.isTypeSupported('audio/ogg')) mimeType = 'audio/ogg';
    }

    try {
      mediaRecorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
    } catch (ctorErr) {
      console.warn("MediaRecorder constructor failure:", ctorErr);
      stopAllMicTracks();
      if (errEl) {
        errEl.style.display = 'block';
        errEl.textContent = t('dictation.mic_error_init');
      }
      return;
    }

    mediaRecorder.onerror = (e) => {
      console.warn("MediaRecorder runtime error:", e);
      stopMicrophoneRecording();
      if (errEl) {
        errEl.style.display = 'block';
        errEl.textContent = t('dictation.mic_error_runtime');
      }
    };

    mediaRecorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) {
        recordAudioChunks.push(e.data);
      }
    };

    mediaRecorder.onstop = () => {
      stopAllMicTracks();
      const type = (mediaRecorder && mediaRecorder.mimeType) || 'audio/webm';
      recordedAudioBlob = new Blob(recordAudioChunks, { type });
      const previewContainer = document.getElementById('dictation-record-preview-container');
      const audioPreview = document.getElementById('dictation-record-audio-preview');
      revokeCurrentPreviewUrl();
      currentPreviewBlobUrl = URL.createObjectURL(recordedAudioBlob);
      if (audioPreview) {
        audioPreview.src = currentPreviewBlobUrl;
      }
      if (previewContainer) previewContainer.style.display = 'flex';

      const btnStart = document.getElementById('btn-record-dictation-start');
      const btnStop = document.getElementById('btn-record-dictation-stop');
      if (btnStart) btnStart.style.display = 'inline-flex';
      if (btnStop) btnStop.style.display = 'none';
    };

    mediaRecorder.start(250);
    recordStartTime = Date.now();

    const btnStart = document.getElementById('btn-record-dictation-start');
    const btnStop = document.getElementById('btn-record-dictation-stop');
    const previewContainer = document.getElementById('dictation-record-preview-container');
    if (btnStart) btnStart.style.display = 'none';
    if (btnStop) btnStop.style.display = 'inline-flex';
    if (previewContainer) previewContainer.style.display = 'none';

    const timerEl = document.getElementById('dictation-record-timer');
    if (recordTimerInterval) clearInterval(recordTimerInterval);
    recordTimerInterval = setInterval(() => {
      const elapsed = Math.floor((Date.now() - recordStartTime) / 1000);
      const m = String(Math.floor(elapsed / 60)).padStart(2, '0');
      const s = String(elapsed % 60).padStart(2, '0');
      if (timerEl) timerEl.textContent = `${m}:${s} / 10:00`;

      if (elapsed >= MAX_RECORD_SECONDS) {
        stopMicrophoneRecording();
      }
    }, 500);

  } catch (err) {
    console.warn("Recording initialization error:", err);
    stopAllMicTracks();
    if (errEl) {
      errEl.style.display = 'block';
      errEl.textContent = t('dictation.mic_error_start');
    }
  }
}

function stopMicrophoneRecording() {
  if (recordTimerInterval) {
    clearInterval(recordTimerInterval);
    recordTimerInterval = null;
  }
  if (mediaRecorder && mediaRecorder.state !== 'inactive') {
    try {
      mediaRecorder.stop();
    } catch (_) {}
  }
  stopAllMicTracks();
  const btnStart = document.getElementById('btn-record-dictation-start');
  const btnStop = document.getElementById('btn-record-dictation-stop');
  if (btnStart) btnStart.style.display = 'inline-flex';
  if (btnStop) btnStop.style.display = 'none';
}

function resetMicrophoneRecording() {
  stopMicrophoneRecording();
  revokeCurrentPreviewUrl();
  recordedAudioBlob = null;
  recordAudioChunks = [];
  const previewContainer = document.getElementById('dictation-record-preview-container');
  const audioPreview = document.getElementById('dictation-record-audio-preview');
  if (audioPreview) audioPreview.src = '';
  if (previewContainer) previewContainer.style.display = 'none';
  const timerEl = document.getElementById('dictation-record-timer');
  if (timerEl) timerEl.textContent = '00:00 / 10:00';
}

async function refreshDictationsList() {
  try {
    const res = await fetch('/api/dictations', {
      headers: getBrowserApiHeaders()
    });
    if (res.ok) {
      storedDictations = await res.json();
      if (!Array.isArray(storedDictations)) storedDictations = [];
    }
  } catch (e) {
    console.warn("Failed to fetch dictations from backend:", e);
  }
  populateDictationDropdown(currentLanguage);
  renderCustomDictationsList();
}

async function migrateLegacyDictations() {
  try {
    const raw = localStorage.getItem('custom_dictations');
    if (!raw) return;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return;

    const pending = window.DictationCore ? DictationCore.getPendingMigrations(parsed) : [];
    let remaining = [...parsed];
    const failedTitles = [];

    for (const item of pending) {
      if (item.migration_failed_permanent) {
        failedTitles.push(item.title || item.id);
        continue;
      }
      if (!item.audioDataUrl) {
        const idx = remaining.findIndex(d => d.id === item.id);
        if (idx !== -1) remaining[idx].migration_failed_permanent = true;
        failedTitles.push(item.title || item.id);
        continue;
      }
      try {
        const audioBytes = DictationCore.decodeDataUrlToUint8Array(item.audioDataUrl);
        if (audioBytes.length === 0) {
          const idx = remaining.findIndex(d => d.id === item.id);
          if (idx !== -1) remaining[idx].migration_failed_permanent = true;
          failedTitles.push(item.title || item.id);
          continue;
        }
        const payload = DictationCore.encodeDictationPayload({
          title: item.title,
          text: item.text,
          language: item.language,
          legacy_id: item.legacy_id
        }, audioBytes);

        const res = await fetch('/api/dictations', {
          method: 'POST',
          headers: getBrowserApiHeaders(),
          body: payload
        });

        if (res.ok) {
          remaining = DictationCore.removeMigratedDictation(remaining, item.id);
        } else if (res.status >= 400 && res.status < 500) {
          const idx = remaining.findIndex(d => d.id === item.id);
          if (idx !== -1) remaining[idx].migration_failed_permanent = true;
          failedTitles.push(item.title || item.id);
        }
      } catch (err) {
        console.warn("Migration error for item:", item.id, err);
      }
    }

    if (remaining.length === 0) {
      localStorage.removeItem('custom_dictations');
    } else {
      localStorage.setItem('custom_dictations', JSON.stringify(remaining));
    }

    if (failedTitles.length > 0) {
      showMigrationNotice(failedTitles);
    }
  } catch (e) {
    console.warn("Legacy dictations migration exception:", e);
  }
}

async function saveCustomDictation() {
  const titleEl = document.getElementById('input-custom-dictation-title');
  const langEl = document.getElementById('select-custom-dictation-lang');
  const fileEl = document.getElementById('input-custom-dictation-file');
  const textEl = document.getElementById('textarea-custom-dictation-text');
  const feedback = document.getElementById('dictation-feedback');

  const title = (titleEl ? titleEl.value : '').trim();
  const text = (textEl ? textEl.value : '').trim();
  const language = (langEl ? langEl.value : currentLanguage) || currentLanguage;

  let audioBytes = null;

  if (currentDictationMode === 'record') {
    if (!recordedAudioBlob || recordedAudioBlob.size === 0) {
      if (feedback) {
        feedback.className = 'form-feedback error';
        feedback.textContent = t('dictation.error_record_first');
      }
      return;
    }
    const arrayBuffer = await recordedAudioBlob.arrayBuffer();
    audioBytes = new Uint8Array(arrayBuffer);
  } else {
    const file = fileEl && fileEl.files && fileEl.files[0];
    if (!file) {
      if (feedback) {
        feedback.className = 'form-feedback error';
        feedback.textContent = t('dictation.error_choose_file');
      }
      return;
    }
    const arrayBuffer = await file.arrayBuffer();
    audioBytes = new Uint8Array(arrayBuffer);
  }

  const validation = window.DictationCore
    ? DictationCore.validateDictationInput({ title, text, language, sizeBytes: audioBytes.length })
    : { valid: true };

  if (!validation.valid) {
    if (feedback) {
      feedback.className = 'form-feedback error';
      let msg = t('dictation.error_invalid_input');
      switch (validation.code) {
        case 'ERR_TITLE_TOO_SHORT':
          msg = t('dictation.error_title_too_short');
          break;
        case 'ERR_TEXT_TOO_SHORT':
          msg = t('dictation.error_text_too_short');
          break;
        case 'ERR_INVALID_LANGUAGE':
          msg = t('dictation.error_invalid_language');
          break;
        case 'ERR_AUDIO_TOO_LARGE':
          msg = t('dictation.error_audio_too_large');
          break;
      }
      feedback.textContent = msg;
    }
    return;
  }

  try {
    const payload = DictationCore.encodeDictationPayload({ title, text, language }, audioBytes);
    const response = await fetch('/api/dictations', {
      method: 'POST',
      headers: getBrowserApiHeaders(),
      body: payload
    });

    if (!response.ok) {
      const errJson = await response.json().catch(() => ({}));
      if (feedback) {
        feedback.className = 'form-feedback error';
        let msg = errJson.error;
        if (response.status === 413) {
          msg = t('dictation.error_save_413');
        } else if (response.status === 400) {
          msg = errJson.error || t('dictation.error_save_400');
        } else if (response.status === 500) {
          msg = errJson.error || t('dictation.error_save_500');
        }
        feedback.textContent = msg || t('dictation.error_save_failed');
      }
      return;
    }

    if (titleEl) titleEl.value = '';
    if (fileEl) fileEl.value = '';
    if (textEl) textEl.value = '';
    revokeCurrentPreviewUrl();
    resetMicrophoneRecording();

    if (feedback) {
      feedback.className = 'form-feedback success';
      feedback.textContent = t('dictation.save_success');
      setTimeout(() => { if (feedback) feedback.textContent = ''; }, 3000);
    }

    await refreshDictationsList();
  } catch (err) {
    console.error("Save dictation error:", err);
    if (feedback) {
      feedback.className = 'form-feedback error';
      feedback.textContent = t('dictation.error_send_failed');
    }
  }
}

async function deleteCustomDictation(id) {
  const confirmMsg = t('dictation.confirm_delete');
  const confirmed = await showAppDialog({ type: 'confirm', message: confirmMsg });
  if (!confirmed) return;
  try {
    const res = await fetch(`/api/dictations/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: getBrowserApiHeaders()
    });
    if (res.ok) {
      if (currentDictationId === id) {
        stopDictationAudio();
        currentDictationId = null;
      }
      await refreshDictationsList();
    }
  } catch (e) {
    console.error("Delete dictation error:", e);
  }
}

function renderCustomDictationsList() {
  const container = document.getElementById('custom-dictations-list');
  if (!container) return;
  if (!storedDictations || storedDictations.length === 0) {
    const noDicMsg = t('dictation.empty_msg');
    container.innerHTML = `<div style="font-size: 12px; color: var(--text-secondary); padding: 8px;">${escapeUiHtml(noDicMsg)}</div>`;
    return;
  }

  if (window.DictationCore && DictationCore.renderCustomDictationRowHtml) {
    container.innerHTML = storedDictations.map(d => DictationCore.renderCustomDictationRowHtml(d, (typeof t === 'function' ? t : null))).join('');
  } else {
    container.innerHTML = storedDictations.map(d => {
      const escTitle = (window.DictationCore && DictationCore.escapeHtml) ? DictationCore.escapeHtml(d.title) : d.title;
      const langLabel = d.language === 'english' ? 'English' : 'عربي';
      const sizeKb = ((d.size_bytes || 0) / 1024).toFixed(1);
      return `
        <div class="custom-item-row">
          <div>
            <span class="custom-item-title">${escTitle}</span>
            <span class="custom-item-meta">(${langLabel} - ${sizeKb} KB)</span>
          </div>
          <div style="display: flex; gap: 6px;">
            <button class="btn btn-primary btn-sm btn-practice-dictation" data-dictation-id="${d.id}">تدرب الآن</button>
            <button class="btn btn-secondary btn-sm btn-delete-dictation" data-dictation-id="${d.id}">حذف</button>
          </div>
        </div>
      `;
    }).join('');
  }

  container.querySelectorAll('.btn-practice-dictation').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-dictation-id');
      if (id) loadDictation(id);
    });
  });

  container.querySelectorAll('.btn-delete-dictation').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-dictation-id');
      if (id) deleteCustomDictation(id);
    });
  });
}

function loadCustomDictation(id) {
  loadDictation(id);
}

/* ==========================================================================
   Preferences Controls & Sound Synchronization
   ========================================================================== */

function syncSoundUi() {
  if (dictationAudio) {
    dictationAudio.muted = !isSoundEnabled;
  }
  const select = document.getElementById('select-sound-type');
  if (select) {
    select.value = currentSoundType;
  }
  const btn = document.getElementById('btn-toggle-sound');
  if (btn) {
    btn.style.opacity = isSoundEnabled ? '1' : '0.5';
  }
  const icon = document.getElementById('icon-sound');
  if (icon) {
    if (isSoundEnabled) {
      icon.innerHTML = `<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07"></path>`;
    } else {
      icon.innerHTML = `<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><line x1="23" y1="9" x2="17" y2="15"></line><line x1="17" y1="9" x2="23" y2="15"></line>`;
    }
  }
}

function initSoundPreference() {
  const fromStore = (typeof profileStore !== 'undefined' && profileStore && profileStore.app_settings && profileStore.app_settings.sound_theme) || null;
  let fromLs = null;
  try {
    fromLs = localStorage.getItem('key_sound');
  } catch (e) {}
  const saved = (fromStore && ['mechanical', 'typewriter', 'soft', 'mute'].includes(fromStore))
    ? fromStore
    : fromLs;
  if (saved && ['mechanical', 'typewriter', 'soft', 'mute'].includes(saved)) {
    currentSoundType = saved;
    isSoundEnabled = (saved !== 'mute');
  }
  syncSoundUi();
}

function changeSoundType(val) {
  currentSoundType = val;
  try {
    localStorage.setItem('key_sound', val);
  } catch (e) {}
  isSoundEnabled = (val !== 'mute');
  syncSoundUi();
  updateAppSettings({ sound_theme: val });
  persistUserPreferences({ sound_theme: val, sound_enabled: (val !== "mute") });
  if (isSoundEnabled) {
    playSound('click');
  }
}

function togglePaceRacerVisibility(visible, persist = true) {
  const flag = Boolean(visible);
  isPaceRacerVisible = flag;
  const bar = document.getElementById('pace-racer-bar');
  if (bar) bar.style.display = flag ? 'flex' : 'none';
  const toggle = document.getElementById('toggle-pace-racer');
  if (toggle) toggle.checked = flag;
  if (persist) {
    updateAppSettings({ pace_racer_visible: flag });
  } else {
    ensureAppSettings().pace_racer_visible = flag;
  }
}

function toggleAutoNext(enabled, persist = true) {
  const flag = Boolean(enabled);
  isAutoNextEnabled = flag;
  const toggle = document.getElementById('toggle-auto-next');
  if (toggle) toggle.checked = flag;
  if (persist) {
    updateAppSettings({ auto_next: flag });
  } else {
    ensureAppSettings().auto_next = flag;
  }
}

function closeSummaryModal() {
  const modal = document.getElementById('modal-summary');
  if (modal) modal.style.display = 'none';
}

function reopenSummaryModal() {
  const modal = document.getElementById('modal-summary');
  if (modal) modal.style.display = 'flex';
}

function goToNextLesson() {
  closeSummaryModal();
  if (currentExerciseType === 'dictation') {
    const showSamples = isShowSampleDictationsEnabled();
    const merged = (window.DictationCore && typeof window.DictationCore.mergeDictationLists === 'function')
      ? window.DictationCore.mergeDictationLists(sampleDictations, storedDictations, currentLanguage, showSamples)
      : storedDictations.filter(d => (d.language || '').toLowerCase() === currentLanguage);
    if (merged.length > 0) {
      const currIdx = merged.findIndex(d => d.id === currentDictationId);
      const nextIdx = currIdx !== -1 ? (currIdx + 1) % merged.length : 0;
      loadDictation(merged[nextIdx].id);
    }
    return;
  }
  if (currentExerciseType === 'custom-article') {
    const customArticles = getCustomArticles();
    if (customArticles.length > 0) {
      const currIdx = customArticles.findIndex(a => a.id === currentArticleId);
      const nextIdx = currIdx !== -1 ? (currIdx + 1) % customArticles.length : 0;
      loadCustomArticle(customArticles[nextIdx].id);
      return;
    }
  }
  if (currentExerciseType === 'article' || currentExerciseType === 'custom-article') {
    const articlesSource = (currentLanguage === 'english') ? ENGLISH_ARTICLES : ARABIC_ARTICLES;
    const flatList = [];
    for (const [catKey, catItems] of Object.entries(articlesSource)) {
      for (const idxKey of Object.keys(catItems)) {
        flatList.push({ cat: catKey, idx: idxKey });
      }
    }
    if (flatList.length > 0) {
      const currIdx = flatList.findIndex(item => `${item.cat}/${item.idx}` === currentArticleId);
      const nextIdx = currIdx !== -1 ? (currIdx + 1) % flatList.length : 0;
      loadArticle(flatList[nextIdx].cat, flatList[nextIdx].idx);
    }
    return;
  }
  if (currentExerciseType === 'test') {
    const tests = getCurriculumTests(currentLanguage);
    let nextTest = (currentLessonId || 1) + 1;
    if (nextTest > tests.length) nextTest = 1;
    loadTest(nextTest);
    return;
  }
  const stages = getCurriculumStages(currentLanguage);
  const allLessons = stages.flatMap(s => s.lessons);
  const maxLessons = allLessons.length;
  let nextLesson = (currentLessonId !== undefined ? currentLessonId : 0) + 1;
  if (nextLesson >= maxLessons) nextLesson = 0;
  loadLesson(nextLesson);
}

function nextLesson() {
  goToNextLesson();
}

function repeatCurrentLesson() {
  closeSummaryModal();
  const target = (window.TypingCore && typeof window.TypingCore.resolveRepeatTarget === 'function')
    ? window.TypingCore.resolveRepeatTarget({
        currentExerciseType,
        currentDictationId,
        currentLessonId,
        currentArticleId
      })
    : { kind: currentExerciseType || 'lesson', id: (typeof currentLessonId === 'number' ? currentLessonId : 1) };

  if (target.kind === 'dictation') {
    loadDictation(target.id);
    return;
  }
  if (target.kind === 'test') {
    loadTest(target.id);
    return;
  }
  if (target.kind === 'article') {
    if (target.category && target.index !== null && target.index !== undefined) {
      loadArticle(target.category, target.index);
    } else if (typeof target.id === 'string' && target.id.includes('/')) {
      const parts = target.id.split('/');
      loadArticle(parts[0], parts[1]);
    } else {
      loadArticle();
    }
    return;
  }
  if (target.kind === 'custom-article') {
    loadCustomArticle(target.id);
    return;
  }
  if (target.kind === 'weak-keys') {
    startWeakKeysDrill();
    return;
  }
  loadLesson(typeof target.id === 'number' ? target.id : 1, currentLessonMode);
}

function repeatLesson() {
  repeatCurrentLesson();
}

/* ==========================================================================
   Navigation Dropdowns & Helpers
   ========================================================================== */

function toggleDropdown(id) {
  const el = document.getElementById(id);
  if (!el) return;
  const isOpen = el.classList.contains('show');
  closeAllDropdowns();
  if (!isOpen) {
    el.classList.add('show');
  }
}

function closeAllDropdowns() {
  document.querySelectorAll('.nav-dropdown.show').forEach(d => d.classList.remove('show'));
}

function setActiveNavTab(tabId) {
  document.querySelectorAll('.nav-tab-btn').forEach(btn => btn.classList.remove('active'));
  const target = document.getElementById(tabId);
  if (target) target.classList.add('active');
}

function loadTest(num) {
  setActiveNavTab('nav-tab-tests');
  const testNum = Number(num);
  currentLessonId = testNum;
  currentExerciseType = 'test';
  currentArticleId = null;

  const isAr = (currentLanguage !== 'english');
  const langPath = isAr ? 'arabic' : 'english';

  let testData = curriculumCache[langPath].test;

  let text = testData ? testData.text : '';
  const testId = `${isAr ? 'ar' : 'en'}-beginner-test`;
  let title = resolveCurriculumTestTitle(testId, !isAr, currentUiLanguage);

  if (!text) {
    text = isAr
      ? 'إن إتقان الطباعة باللمس يمنحك سرعة ودقة فائقة؛ فهو يوفر الوقت والجهد في كتابة النصوص والرسائل الرسمية.'
      : 'Mastering touch typing gives you both speed and accuracy. It saves valuable time and energy.';
  }

  startExercise({
    type: 'test',
    id: num,
    title,
    text
  });

  updateActiveDropdownItem('dropdown-tests', num);
}

function loadArticle(cat, idx) {
  setActiveNavTab('nav-tab-articles');
  const isEn = (currentLanguage === 'english');
  const articlesSource = isEn ? ENGLISH_ARTICLES : ARABIC_ARTICLES;
  const targetCat = cat || Object.keys(articlesSource)[0];
  const catObj = articlesSource[targetCat] || articlesSource[Object.keys(articlesSource)[0]];
  const targetIdx = (idx !== undefined && idx !== null && String(idx) !== '') ? String(idx) : Object.keys(catObj)[0];
  const art = catObj[targetIdx] || catObj[Object.keys(catObj)[0]] || {
    title: t('article.general_title'),
    category: t('article.general_category'),
    text: isEn ? "Knowledge is the true foundation of human civilization and progress." : "العلم أساس التقدم والحضارة وبناء المجتمعات القوية."
  };
  const title = t('article.title_prefix', { category: art.category, title: art.title });

  startExercise({
    type: 'article',
    articleId: `${targetCat}/${targetIdx}`,
    title,
    text: art.text
  });
}

/* ==========================================================================
   Audio Dictation Interactive Player Engine
   ========================================================================== */

function formatAudioTime(seconds) {
  if (isNaN(seconds) || seconds < 0) return '00:00';
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
}

function updateDictationPlayButton(isPlaying) {
  const iconPlay = document.getElementById('icon-dictation-play');
  const iconPause = document.getElementById('icon-dictation-pause');
  const labelToggle = document.getElementById('label-dictation-toggle');
  const eq = document.getElementById('audio-equalizer');
  
  if (isPlaying) {
    if (iconPlay) iconPlay.style.display = 'none';
    if (iconPause) iconPause.style.display = 'block';
    if (labelToggle) labelToggle.textContent = t('audio_player.pause_label');
    if (eq) eq.classList.add('playing');
  } else {
    if (iconPlay) iconPlay.style.display = 'block';
    if (iconPause) iconPause.style.display = 'none';
    if (labelToggle) labelToggle.textContent = t('audio_player.play_label');
    if (eq) eq.classList.remove('playing');
  }
}

let dictationAbortController = null;
let dictationPlayToken = 0;

function initDictationSpeed() {
  const fromStore = (typeof profileStore !== 'undefined' && profileStore && profileStore.app_settings && typeof profileStore.app_settings.dictation_speed === 'number')
    ? profileStore.app_settings.dictation_speed
    : null;
  let candidate = fromStore;
  if (candidate === null) {
    try {
      const saved = localStorage.getItem('dictation_speed');
      if (saved !== null && saved !== undefined && String(saved).trim() !== '') {
        candidate = Number(saved);
      }
    } catch (_) {}
  }
  if (candidate !== null && Number.isFinite(candidate) && candidate > 0) {
    if (window.DictationCore && typeof window.DictationCore.normalizePlaybackRate === 'function') {
      currentDictationSpeed = window.DictationCore.normalizePlaybackRate(candidate);
    } else {
      currentDictationSpeed = candidate;
    }
  }
  const select = document.getElementById('select-dictation-speed');
  if (select) {
    select.value = String(currentDictationSpeed);
  }
}

function setDictationSpeed(speed, persist = true) {
  const num = Number(speed);
  const normalized = (window.DictationCore && typeof window.DictationCore.normalizePlaybackRate === 'function')
    ? window.DictationCore.normalizePlaybackRate(num)
    : ((Number.isFinite(num) && num > 0) ? num : 1.0);
  currentDictationSpeed = normalized;
  try {
    localStorage.setItem('dictation_speed', String(normalized));
  } catch (_) {}
  if (persist) {
    updateAppSettings({ dictation_speed: normalized });
  } else {
    ensureAppSettings().dictation_speed = normalized;
  }
  const select = document.getElementById('select-dictation-speed');
  if (select && select.value !== String(normalized)) {
    select.value = String(normalized);
  }
  if (dictationAudio) {
    applyDictationPlaybackSpeed(dictationAudio);
  }
}

function applyDictationPlaybackSpeed(audio) {
  if (!audio) return;
  const speed = currentDictationSpeed;
  audio.playbackRate = speed;
  audio.defaultPlaybackRate = speed;
  audio.preservesPitch = true;
  audio.webkitPreservesPitch = true;
  audio.mozPreservesPitch = true;
}

async function loadSampleDictations() {
  try {
    const res = await fetch('dictation-samples/samples.json');
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data)) {
        sampleDictations = data.map(d => ({ ...d, is_sample: true }));
      }
    }
  } catch (e) {
    console.warn("Failed to load sample dictations:", e);
  }
  populateDictationDropdown(currentLanguage);
  renderSampleDictationsList();
}

function findDictationById(id) {
  if (!id) return null;
  const rawId = (typeof id === 'string' && id.startsWith('sample:')) ? id.substring(7) : id;
  return sampleDictations.find(d => d.id === id || d.id === rawId) || storedDictations.find(d => d.id === id);
}

function getDictationAudioUrl(dict) {
  if (!dict) return '';
  if (dict.is_sample || dict.isSample) {
    const file = dict.file || `${dict.id}.mp3`;
    return `dictation-samples/${file}`;
  }
  return `/api/dictations/${encodeURIComponent(dict.id)}/audio`;
}

function renderSampleDictationsList() {
  const container = document.getElementById('sample-dictations-list');
  if (!container) return;
  if (!sampleDictations || sampleDictations.length === 0) {
    const noSamplesMsg = t('dictation.samples_empty');
    container.innerHTML = `<div style="font-size: 12px; color: var(--text-secondary); padding: 8px;">${escapeUiHtml(noSamplesMsg)}</div>`;
    return;
  }

  const practiceLabel = t('common.practice');
  const sampleBadge = t('dictation.sample_badge');

  container.innerHTML = sampleDictations.map(d => {
    const escTitle = (window.DictationCore && DictationCore.escapeHtml) ? DictationCore.escapeHtml(d.title) : d.title;
    const langLabel = d.language === 'english' ? t('common.language_english') : t('common.language_arabic');
    return `
      <div class="custom-item-row">
        <div>
          <span class="custom-item-title">${escTitle}</span>
          <span class="dictation-sample-badge">${escapeUiHtml(sampleBadge)}</span>
          <span class="custom-item-meta">(${escapeUiHtml(langLabel)})</span>
        </div>
        <div style="display: flex; gap: 6px;">
          <button class="btn btn-primary btn-sm btn-practice-sample-dictation" data-dictation-id="${d.id}">${escapeUiHtml(practiceLabel)}</button>
        </div>
      </div>
    `;
  }).join('');

  container.querySelectorAll('.btn-practice-sample-dictation').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-dictation-id');
      if (id) {
        closeSettingsModal();
        loadDictation(id);
      }
    });
  });
}

async function playDictationTrack(filePath, title) {
  stopDictationAudio();
  const playToken = ++dictationPlayToken;
  if (typeof AbortController !== 'undefined') {
    dictationAbortController = new AbortController();
  }
  const abortSignal = dictationAbortController ? dictationAbortController.signal : undefined;
  
  const bar = document.getElementById('dictation-player-bar');
  const labelTrack = document.getElementById('dictation-track-label');
  const labelTime = document.getElementById('dictation-time-label');
  
  if (bar) bar.style.display = 'flex';
  if (labelTrack) labelTrack.textContent = t('audio_player.playing_track', { title });
  if (labelTime) labelTime.textContent = '00:00 / 00:00';
  updateDictationPlayButton(false);

  let audioSrc = filePath;
  try {
    const fetchOpts = { headers: getBrowserApiHeaders() };
    if (abortSignal) fetchOpts.signal = abortSignal;
    const response = await fetch(filePath, fetchOpts);
    if (playToken !== dictationPlayToken) return;
    if (response.ok) {
      const blob = await response.blob();
      if (playToken !== dictationPlayToken) return;
      dictationBlobUrl = URL.createObjectURL(blob);
      audioSrc = dictationBlobUrl;
    }
  } catch (e) {
    if (e && e.name === 'AbortError') return;
    if (playToken !== dictationPlayToken) return;
    audioSrc = filePath;
  }

  if (playToken !== dictationPlayToken) return;
  dictationAudio = new Audio(audioSrc);
  dictationAudio.muted = !isSoundEnabled;
  applyDictationPlaybackSpeed(dictationAudio);

  dictationAudio.addEventListener('loadedmetadata', () => {
    if (labelTime && dictationAudio) {
      labelTime.textContent = `00:00 / ${formatAudioTime(dictationAudio.duration)}`;
    }
  });

  dictationAudio.addEventListener('timeupdate', () => {
    if (labelTime && dictationAudio) {
      labelTime.textContent = `${formatAudioTime(dictationAudio.currentTime)} / ${formatAudioTime(dictationAudio.duration)}`;
    }
  });

  dictationAudio.addEventListener('play', () => {
    applyDictationPlaybackSpeed(dictationAudio);
    updateDictationPlayButton(true);
  });

  dictationAudio.addEventListener('pause', () => {
    updateDictationPlayButton(false);
  });

  dictationAudio.addEventListener('ended', () => {
    updateDictationPlayButton(false);
    if (dictationAudio) {
      dictationAudio.currentTime = 0;
    }
  });

  dictationAudio.addEventListener('error', (e) => {
    console.warn('Dictation audio error:', e);
    updateDictationPlayButton(false);
    if (labelTrack) labelTrack.textContent = t('audio_player.error_track', { title });
  });

  try {
    const p = dictationAudio.play();
    if (p !== undefined) {
      p.then(() => {
        updateDictationPlayButton(true);
      }).catch(err => {
        console.warn("Autoplay deferred:", err);
        updateDictationPlayButton(false);
      });
    }
  } catch (_) {
    updateDictationPlayButton(false);
  }
}

function toggleDictationAudio() {
  if (!dictationAudio) {
    const dict = findDictationById(currentDictationId) || (sampleDictations[0] || storedDictations[0]);
    if (dict) {
      playDictationTrack(getDictationAudioUrl(dict), dict.title);
    }
    return;
  }
  if (dictationAudio.paused) {
    applyDictationPlaybackSpeed(dictationAudio);
    dictationAudio.play().catch(e => console.warn(e));
  } else {
    dictationAudio.pause();
  }
}

function replayDictationAudio() {
  if (!dictationAudio) {
    const dict = findDictationById(currentDictationId) || (sampleDictations[0] || storedDictations[0]);
    if (dict) {
      playDictationTrack(getDictationAudioUrl(dict), dict.title);
    }
    return;
  }
  dictationAudio.currentTime = 0;
  applyDictationPlaybackSpeed(dictationAudio);
  dictationAudio.play().catch(e => console.warn(e));
}

function stopDictationAudio() {
  dictationPlayToken++;
  if (dictationAbortController) {
    try {
      dictationAbortController.abort();
    } catch (_) {}
    dictationAbortController = null;
  }
  if (dictationAudio) {
    try {
      dictationAudio.pause();
      dictationAudio.currentTime = 0;
    } catch (_) {}
    dictationAudio = null;
  }
  if (dictationBlobUrl) {
    try {
      URL.revokeObjectURL(dictationBlobUrl);
    } catch (_) {}
    dictationBlobUrl = null;
  }
  const bar = document.getElementById('dictation-player-bar');
  if (bar) bar.style.display = 'none';
  const eq = document.getElementById('audio-equalizer');
  if (eq) eq.classList.remove('playing');
  if ('speechSynthesis' in window) {
    try { window.speechSynthesis.cancel(); } catch (_) {}
  }
}

function loadDictation(id) {
  setActiveNavTab('nav-tab-dictation');
  const dict = findDictationById(id);
  if (!dict) return;

  currentDictationId = id;
  const title = t('dictation.title_prefix', { title: dict.title });

  startExercise({
    type: 'dictation',
    dictationId: id,
    title,
    text: dict.text
  });

  playDictationTrack(getDictationAudioUrl(dict), dict.title);
}

function speakText(text) {
  if (!isSoundEnabled) return;
  if ('speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = currentLanguage === 'arabic' ? 'ar-SA' : 'en-US';
      utterance.rate = 0.9;
      window.speechSynthesis.speak(utterance);
    } catch (_) {}
  }
}

function selectLesson(type) {
  closeAllDropdowns();
  const map = {
    'home_row': 1,
    'top_row': 2,
    'bottom_row': 3,
    'shift_keys': 4,
    'numbers': 5
  };
  loadLesson(map[type] || 1);
}



/* ==========================================================================
   Font & UI Settings
   ========================================================================== */

const ARABIC_FONTS = [
  { value: 'Cairo', labelKey: 'fonts.cairo', defaultLabel: 'Cairo (كايرو)' },
  { value: 'Amiri', labelKey: 'fonts.amiri', defaultLabel: 'Amiri (أميري)' },
  { value: 'Almarai', labelKey: 'fonts.almarai', defaultLabel: 'Almarai (المراعي)' },
  { value: 'Tajawal', labelKey: 'fonts.tajawal', defaultLabel: 'Tajawal (تجوال)' }
];

const ENGLISH_FONTS = [
  { value: 'Segoe UI Variable', labelKey: 'fonts.segoe_ui_variable', defaultLabel: 'Segoe UI Variable' },
  { value: 'Segoe UI', labelKey: 'fonts.segoe_ui', defaultLabel: 'Segoe UI' },
  { value: 'Consolas', labelKey: 'fonts.consolas', defaultLabel: 'Consolas' }
];

function getExerciseFontsForLanguage(lang) {
  return (lang === 'english') ? ENGLISH_FONTS : ARABIC_FONTS;
}

function getSavedExerciseFont(lang) {
  const isEn = (lang === 'english');
  const storageKey = isEn ? 'font_en' : 'font_ar';
  const defaultFont = isEn ? 'Segoe UI Variable' : 'Cairo';
  const validFonts = (isEn ? ENGLISH_FONTS : ARABIC_FONTS).map(f => f.value);
  const fromStore = (typeof profileStore !== 'undefined' && profileStore && profileStore.app_settings && profileStore.app_settings[storageKey]) || null;
  if (fromStore && validFonts.includes(fromStore)) {
    return fromStore;
  }
  try {
    if (typeof localStorage !== 'undefined') {
      const saved = localStorage.getItem(storageKey);
      if (saved && validFonts.includes(saved)) {
        return saved;
      }
    }
  } catch (_) {}
  return defaultFont;
}

function saveExerciseFont(lang, fontName, persistToBackend = true) {
  const isEn = (lang === 'english');
  const storageKey = isEn ? 'font_en' : 'font_ar';
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(storageKey, fontName);
    }
  } catch (_) {}
  if (persistToBackend) {
    updateAppSettings({ [storageKey]: fontName });
  } else {
    ensureAppSettings()[storageKey] = fontName;
  }
}

function applyExerciseFont(fontName) {
  const stream = document.getElementById('text-display');
  if (stream) {
    stream.style.fontFamily = `'${fontName}', sans-serif`;
  }
}

function updateExerciseFontPicker() {
  const fonts = getExerciseFontsForLanguage(currentLanguage);
  const activeFont = getSavedExerciseFont(currentLanguage);

  const mainSelect = document.getElementById('font-family-select');
  const prefSelect = document.getElementById('select-exercise-font');

  [mainSelect, prefSelect].forEach(sel => {
    if (!sel) return;
    sel.innerHTML = '';
    fonts.forEach(f => {
      const opt = document.createElement('option');
      opt.value = f.value;
      opt.textContent = (typeof t === 'function' && t(f.labelKey)) ? t(f.labelKey) : f.defaultLabel;
      if (f.value === activeFont) {
        opt.selected = true;
      }
      sel.appendChild(opt);
    });
    sel.value = activeFont;
  });

  applyExerciseFont(activeFont);
}

function changeFont(fontName, persist = true) {
  if (persist) {
    saveExerciseFont(currentLanguage, fontName, true);
  }
  const mainSelect = document.getElementById('font-family-select');
  const prefSelect = document.getElementById('select-exercise-font');
  if (mainSelect && mainSelect.value !== fontName) mainSelect.value = fontName;
  if (prefSelect && prefSelect.value !== fontName) prefSelect.value = fontName;
  applyExerciseFont(fontName);
  if (persist) {
    persistUserPreferences({ font_family: fontName });
  }
}

function adjustFontSize(delta) {
  currentFontSize = Math.min(42, Math.max(16, currentFontSize + delta));
  const stream = document.getElementById('text-display');
  if (stream) stream.style.fontSize = `${currentFontSize}px`;
  persistUserPreferences({ font_size: currentFontSize });
}

function toggleSound() {
  isSoundEnabled = !isSoundEnabled;
  if (!isSoundEnabled) {
    currentSoundType = 'mute';
  } else {
    currentSoundType = (currentSoundType === 'mute') ? 'mechanical' : currentSoundType;
  }
  try {
    localStorage.setItem('key_sound', currentSoundType);
  } catch (e) {}
  updateAppSettings({ sound_theme: currentSoundType });
  syncSoundUi();
  if (isSoundEnabled) {
    playSound('click');
  }
}

/* ==========================================================================
   Keyboard Input Event Listener
   ========================================================================== */

let appKeyEventCollector = null;

function getAppKeyEventCollector() {
  if (!appKeyEventCollector && window.TypingCore && typeof window.TypingCore.createKeyEventCollector === 'function') {
    appKeyEventCollector = window.TypingCore.createKeyEventCollector();
  }
  return appKeyEventCollector;
}

function isWordsWarActive() {
  const gameCont = document.getElementById('game-container');
  return Boolean(gameCont && gameCont.style.display !== 'none');
}

function isEditableElement(target) {
  if (!target || !target.tagName) return false;
  const tag = target.tagName.toUpperCase();
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (target.isContentEditable) return true;
  return false;
}

function isModalVisible(id) {
  const el = document.getElementById(id);
  return Boolean(el && (el.classList.contains('active') || el.style.display !== 'none'));
}

function isAnyModalBlockingTyping() {
  const modalIds = [
    'modal-intro-guide',
    'modal-app-dialog',
    'modal-support',
    'modal-summary',
    'modal-profile-selector',
    'modal-add-user',
    'modal-analytics',
    'modal-settings',
    'modal-certificate'
  ];
  return modalIds.some(isModalVisible);
}

/** Syncs the #capslock-indicator badge with modifier state when practicing English. */
function updateCapsLockIndicator(e) {
  if (!e || typeof e.getModifierState !== 'function') return;
  const capsEl = document.getElementById('capslock-indicator');
  if (!capsEl) return;
  const capsOn = Boolean(e.getModifierState('CapsLock'));
  capsEl.style.display = (currentLanguage === 'english' && capsOn) ? 'inline-flex' : 'none';
}

function setupKeyboardListener() {
  const collector = getAppKeyEventCollector();

  window.addEventListener('keydown', (e) => {
    if (e.isComposing || e.keyCode === 229) return;
    updateCapsLockIndicator(e);
    // Check if Intro Guide modal is open: block EVERY key from reaching the exercise
    if (isModalVisible('modal-intro-guide')) {
      e.preventDefault();
      if (e.key === ' ' || e.key === 'Spacebar' || e.key === 'Enter' || e.key === 'Escape') {
        closeIntroGuideModal();
      } else if (typeof e.stopPropagation === 'function') {
        e.stopPropagation();
      }
      return;
    }

    // 0. If in-app dialog is open, intercept Escape, Enter, and Tab focus trapping
    const modalAppDialog = document.getElementById('modal-app-dialog');
    if (modalAppDialog && (modalAppDialog.classList.contains('active') || modalAppDialog.style.display !== 'none')) {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeAppDialog(false);
        return;
      }
      if (e.key === 'Enter') {
        e.preventDefault();
        const btnCancel = document.getElementById('btn-dialog-cancel');
        closeAppDialog(document.activeElement !== btnCancel);
        return;
      }
      if (e.key === 'Tab') {
        const btnConfirm = document.getElementById('btn-dialog-confirm');
        const btnCancel = document.getElementById('btn-dialog-cancel');
        const isCancelVisible = btnCancel && btnCancel.style.display !== 'none';
        if (isCancelVisible) {
          e.preventDefault();
          if (document.activeElement === btnConfirm) {
            btnCancel.focus();
          } else {
            btnConfirm.focus();
          }
        } else if (btnConfirm) {
          e.preventDefault();
          btnConfirm.focus();
        }
        return;
      }
      return;
    }

    // 0b. If Support Modal (FEAT-45) is open, intercept Escape, Tab focus trapping, and block keystrokes
    const modalSupport = document.getElementById('modal-support');
    if (modalSupport && (modalSupport.classList.contains('active') || modalSupport.style.display !== 'none')) {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeSupportModal();
        return;
      }
      if (e.key === 'Tab') {
        const focusable = [
          document.getElementById('btn-close-support-modal'),
          document.getElementById('btn-kofi-link'),
          document.getElementById('btn-close-support-footer')
        ].filter(el => el && el.offsetParent !== null);
        if (focusable.length > 0) {
          const idx = focusable.indexOf(document.activeElement);
          if (e.shiftKey) {
            if (idx <= 0) {
              e.preventDefault();
              focusable[focusable.length - 1].focus();
            }
          } else {
            if (idx === -1 || idx >= focusable.length - 1) {
              e.preventDefault();
              focusable[0].focus();
            }
          }
        }
        return;
      }
      e.stopPropagation();
      return;
    }

    // 1. If Words War game mode is active, do not intercept typing so game-word-input functions normally
    if (isWordsWarActive()) {
      if (e.key === 'Escape') {
        exitGameMode();
      }
      return;
    }

    const modalSummary = document.getElementById('modal-summary');
    const modalAdd = document.getElementById('modal-add-user');
    const modalAnalytics = document.getElementById('modal-analytics');
    const modalSettings = document.getElementById('modal-settings');
    const modalCert = document.getElementById('modal-certificate');

    // Allow Escape from inside inputs/controls to close ONLY the topmost open modal
    if (e.key === 'Escape') {
      const escOrder = [
        ['modal-add-user', closeAddUserModal],
        ['modal-certificate', closeCertificateModal],
        ['modal-analytics', closeAnalyticsModal],
        ['modal-settings', closeSettingsModal],
        ['modal-summary', closeSummaryModal]
      ];
      for (const [id, closeFn] of escOrder) {
        if (isModalVisible(id)) {
          e.preventDefault();
          closeFn();
          return;
        }
      }
    }

    // Allow Enter inside #modal-add-user inputs to submit trainee creation
    if (e.key === 'Enter' && isModalVisible('modal-add-user') && modalAdd && modalAdd.contains(e.target)) {
      if (e.target.tagName === 'INPUT') {
        e.preventDefault();
        submitAddNewUser();
        return;
      }
    }

    // 2. If focus is inside an editable element, do nothing and never call preventDefault
    if (isEditableElement(e.target)) {
      return;
    }

    // 3. If summary modal is open, intercept Enter and Space
    if (modalSummary && modalSummary.style.display !== 'none') {
      if (e.key === 'Enter') {
        e.preventDefault();
        if (lastExercisePassed) {
          goToNextLesson();
        } else {
          repeatCurrentLesson();
        }
        return;
      } else if (e.key === ' ' || e.code === 'Space') {
        e.preventDefault();
        repeatCurrentLesson();
        return;
      }
    }

    // 4. If profile selector or any other modal is open, allow modal nav and block exercise typing
    if (isModalVisible('modal-profile-selector')) {
      if (e.key === 'Enter') {
        e.preventDefault();
        confirmProfileSelection();
      } else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
        e.preventDefault();
        selectProfileByIndex(selectedProfileIndex + 1);
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
        e.preventDefault();
        selectProfileByIndex(selectedProfileIndex - 1);
      }
      return;
    }
    if ((modalAdd && modalAdd.style.display !== 'none') ||
        (modalAnalytics && modalAnalytics.style.display !== 'none') ||
        (modalSettings && modalSettings.style.display !== 'none') ||
        (modalCert && modalCert.style.display !== 'none')) {
      return;
    }

    // 5. If any dropdown menu is open, handle navigation & selection
    const openDropdown = document.querySelector('.nav-dropdown.show');
    if (openDropdown) {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeAllDropdowns();
        return;
      }
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        const visibleItems = Array.from(openDropdown.querySelectorAll('.nav-dropdown-item:not(.action-item)')).filter(it => it.style.display !== 'none');
        if (visibleItems.length > 0) {
          e.preventDefault();
          let focusedIdx = visibleItems.findIndex(it => it.classList.contains('focused'));
          if (focusedIdx !== -1) visibleItems[focusedIdx].classList.remove('focused');
          if (e.key === 'ArrowDown') {
            focusedIdx = (focusedIdx + 1) % visibleItems.length;
          } else {
            focusedIdx = (focusedIdx - 1 + visibleItems.length) % visibleItems.length;
          }
          visibleItems[focusedIdx].classList.add('focused');
          visibleItems[focusedIdx].scrollIntoView({ block: 'nearest' });
          return;
        }
      }
      if (e.key === 'Enter') {
        const focused = openDropdown.querySelector('.nav-dropdown-item.focused');
        if (focused) {
          e.preventDefault();
          focused.click();
          return;
        }
      }
    }

    // 6. Ignore control combinations
    if (e.ctrlKey || e.altKey || e.metaKey) return;

    // If resume card is visible and typing has not started yet, Enter confirms next lesson!
    const resumeCard = document.getElementById('resume-card');
    if (resumeCard && resumeCard.style.display !== 'none' && cursor === 0 && !startTime) {
      if (e.key === 'Enter') {
        const btnNext = document.getElementById('btn-resume-next');
        if (btnNext) {
          e.preventDefault();
          btnNext.click();
          return;
        }
      }
    }

    // 7. If current exercise is already completed (inactive screen after closing summary modal),
    // allow Enter (next lesson) and Space (repeat lesson) directly!
    if (isExerciseCompleted) {
      if (document.activeElement && (document.activeElement.tagName === 'BUTTON' || (typeof document.activeElement.closest === 'function' && document.activeElement.closest('button')))) {
        return; // Yield to focused button for accessible native keyboard activation
      }
      if (e.key === 'Enter') {
        e.preventDefault();
        if (lastExercisePassed) {
          goToNextLesson();
        } else {
          repeatCurrentLesson();
        }
        return;
      } else if (e.key === ' ' || e.code === 'Space') {
        e.preventDefault();
        repeatCurrentLesson();
        return;
      }
      return;
    }

    if (e.key === 'Backspace') {
      e.preventDefault();
      if (collector) collector.reset();
      handleKeystroke(null, true);
      return;
    }

    if (!collector) return;

    const resolved = resolveExerciseKey(e);
    const keyToFeed = (resolved && resolved !== 'Unidentified') ? resolved : (e.key || '');
    const capsLockOn = Boolean(typeof e.getModifierState === 'function' && e.getModifierState('CapsLock'));
    const synthetic = {
      key: keyToFeed,
      code: e.code || '',
      shiftKey: Boolean(e.shiftKey),
      capsLock: capsLockOn,
      ctrlKey: Boolean(e.ctrlKey),
      altKey: Boolean(e.altKey),
      metaKey: Boolean(e.metaKey)
    };

    const res = collector.keydown(synthetic);
    if (res.preventDefault) {
      e.preventDefault();
    }
    for (const stroke of res.strokes) {
      const k = resolveExerciseKey(stroke);
      handleKeystroke(k, false);
    }
  });

  window.addEventListener('keypress', (e) => {
    if (e.isComposing || e.keyCode === 229) return;
    if (isWordsWarActive() || isEditableElement(e.target) || isAnyModalBlockingTyping()) {
      return;
    }
    if (!collector) return;
    const res = collector.keypress(e);
    if (res.preventDefault) {
      e.preventDefault();
    }
    for (const stroke of res.strokes) {
      const k = resolveExerciseKey(stroke);
      handleKeystroke(k, false);
    }
  });

  window.addEventListener('keyup', (e) => {
    if (e.isComposing || e.keyCode === 229) return;
    updateCapsLockIndicator(e);
    if (isWordsWarActive() || isEditableElement(e.target) || isAnyModalBlockingTyping()) {
      return;
    }
    if (!collector) return;
    const res = collector.keyup(e);
    if (res.preventDefault) {
      e.preventDefault();
    }
    for (const stroke of res.strokes) {
      const k = resolveExerciseKey(stroke);
      handleKeystroke(k, false);
    }
  });
}

function resolveExerciseKey(e) {
  if (!e) return '';
  syncCurrentChars();
  if (window.TypingCore && typeof window.TypingCore.resolveInputKeyForExercise === 'function') {
    return window.TypingCore.resolveInputKeyForExercise(e, currentChars, cursor, currentLanguage);
  }
  return e.key || '';
}

function setupGlobalClickHandlers() {
  window.addEventListener('pointerdown', () => {
    initAudio();
  }, { passive: true });

  window.addEventListener('click', (e) => {
    if (!e.target.closest('.dropdown-wrapper')) {
      closeAllDropdowns();
    }
  });
}

/* ==========================================================================
   Words War Game Mode (حرب الكلمات) - FEAT-44 Adaptive Engine
   ========================================================================== */

let activeGameTier = 'beginner';
let isCurriculumWordsOnly = false;
let gameInterval = null;
let gameWords = [];
let gameScore = 0;
let gameWave = 1;
let gameLives = 5;
let gameCombo = 0;
let gameMaxCombo = 0;
let gameWaveWordsCleared = 0;
let lastWordSpawn = 0;
let gameWordPool = [];
let cachedCanvasWidth = 800;
let cachedCanvasHeight = 550;
let lastSpawnLane = -1;

function showGameLobby() {
  stopDictationAudio();
  const workspace = document.getElementById('main-workspace');
  if (workspace) workspace.style.display = 'none';

  const statsBar = document.querySelector('.stats-bar');
  if (statsBar) statsBar.style.display = 'none';

  const gameCont = document.getElementById('game-container');
  if (gameCont) gameCont.style.display = 'flex';

  const lobby = document.getElementById('game-lobby');
  if (lobby) lobby.style.display = 'flex';

  const canvas = document.getElementById('game-canvas-area');
  if (canvas) canvas.style.display = 'none';

  const inputBar = document.querySelector('.game-input-bar');
  if (inputBar) inputBar.style.display = 'none';

  const summary = document.getElementById('game-summary-card');
  if (summary) summary.style.display = 'none';

  updateTierCardSelection(activeGameTier);
  updateGameHud();
}

function getGameTierLabel(tierName) {
  if (tierName === 'pro') return t('game.tier_pro') || 'محترف';
  if (tierName === 'intermediate') return t('game.tier_intermediate') || 'متوسط';
  return t('game.tier_beginner') || 'مبتدئ';
}

function updateTierCardSelection(tierName) {
  activeGameTier = tierName || 'beginner';
  document.querySelectorAll('.tier-card').forEach(card => {
    if (card.getAttribute('data-tier') === activeGameTier) {
      card.classList.add('active');
    } else {
      card.classList.remove('active');
    }
  });

  const tierBadge = document.getElementById('game-tier-badge');
  if (tierBadge) {
    const icon = activeGameTier === 'beginner' ? '🌱 ' : (activeGameTier === 'intermediate' ? '⚡ ' : '🏆 ');
    tierBadge.textContent = icon + getGameTierLabel(activeGameTier);
  }
}

function startWordsWar() {
  closeAllDropdowns();
  setActiveNavTab('nav-tab-game');
  showGameLobby();
}

function startGameMode() {
  showGameLobby();
}

function startWordsWarSimulation(tierName) {
  if (tierName) activeGameTier = tierName;
  const chkCurriculum = document.getElementById('chk-game-curriculum');
  isCurriculumWordsOnly = Boolean(chkCurriculum && chkCurriculum.checked);

  // Initialize word pool
  const isEn = (currentLanguage === 'english');
  const langKey = isEn ? 'english' : 'arabic';
  const currLessons = (curriculumCache && curriculumCache[langKey] && curriculumCache[langKey].lessons) || {};

  const activeProf = (typeof getActiveProfile === 'function') ? getActiveProfile() : null;
  gameWordPool = (window.TypingCore && typeof window.TypingCore.resolveAdaptiveGameWordPool === 'function')
    ? window.TypingCore.resolveAdaptiveGameWordPool({
        history: (activeProf && Array.isArray(activeProf.history)) ? activeProf.history : [],
        curriculumLessons: currLessons,
        lang: langKey,
        tierName: activeGameTier,
        useOnlyLearned: isCurriculumWordsOnly
      })
    : [];

  const tierCfg = (window.TypingCore && window.TypingCore.GAME_TIERS && window.TypingCore.GAME_TIERS[activeGameTier])
    ? window.TypingCore.GAME_TIERS[activeGameTier]
    : { initialLives: (activeGameTier === 'beginner' ? 5 : 3), waveThreshold: 5, baseSpeed: 3.5, baseCadence: 2400 };

  gameScore = 0;
  gameWave = 1;
  gameLives = tierCfg.initialLives;
  gameCombo = 0;
  gameMaxCombo = 0;
  gameWaveWordsCleared = 0;
  gameWords = [];
  lastWordSpawn = Date.now();
  lastSpawnLane = -1;

  // View transition
  const lobby = document.getElementById('game-lobby');
  if (lobby) lobby.style.display = 'none';

  const summary = document.getElementById('game-summary-card');
  if (summary) summary.style.display = 'none';

  const canvas = document.getElementById('game-canvas-area');
  if (canvas) {
    canvas.innerHTML = '';
    canvas.style.display = 'block';
    cachedCanvasWidth = canvas.clientWidth || 800;
    cachedCanvasHeight = canvas.clientHeight || 550;
  }

  const inputBar = document.querySelector('.game-input-bar');
  if (inputBar) inputBar.style.display = 'flex';

  const input = document.getElementById('game-word-input');
  if (input) {
    input.value = '';
    input.placeholder = t('game.input_placeholder');
    input.style.direction = isEn ? 'ltr' : 'rtl';
    setTimeout(() => input.focus(), 100);
    input.onkeydown = handleGameInput;
  }

  updateGameHud();

  if (gameInterval) clearInterval(gameInterval);
  gameInterval = setInterval(gameLoop, 50);

  setTimeout(() => {
    if (canvas && isWordsWarActive()) spawnGameWord(canvas);
  }, 200);
}

function updateGameHud() {
  const elScore = document.getElementById('game-score');
  if (elScore) elScore.textContent = gameScore;

  const elWave = document.getElementById('game-wave');
  if (elWave) elWave.textContent = gameWave;

  const elCombo = document.getElementById('game-combo-badge');
  if (elCombo) {
    elCombo.textContent = gameCombo >= 5 ? `x2 🔥 (${gameCombo})` : `x1 (${gameCombo})`;
    if (gameCombo >= 5) elCombo.classList.add('active');
    else elCombo.classList.remove('active');
  }

  const elTier = document.getElementById('game-tier-badge');
  if (elTier) {
    const icon = activeGameTier === 'beginner' ? '🌱 ' : (activeGameTier === 'intermediate' ? '⚡ ' : '🏆 ');
    elTier.textContent = icon + getGameTierLabel(activeGameTier);
  }

  const elLives = document.getElementById('game-lives');
  if (elLives) {
    let hearts = '';
    for (let i = 0; i < gameLives; i++) hearts += '❤️';
    elLives.textContent = hearts || (t('game.out_of_lives') || '💀 انتهت المحاولات');
  }
}

function exitGameMode() {
  if (gameInterval) {
    clearInterval(gameInterval);
    gameInterval = null;
  }
  const gameCont = document.getElementById('game-container');
  if (gameCont) gameCont.style.display = 'none';

  const summary = document.getElementById('game-summary-card');
  if (summary) summary.style.display = 'none';

  const statsBar = document.querySelector('.stats-bar');
  if (statsBar) statsBar.style.display = 'flex';

  const workspace = document.getElementById('main-workspace');
  if (workspace) workspace.style.display = 'flex';

  setActiveNavTab('nav-tab-lessons');
  updateVisualGuide();
}

function handleGameInput(e) {
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault();
    const inputEl = e.target || this || document.getElementById('game-word-input');
    const typed = (inputEl && typeof inputEl.value === 'string' ? inputEl.value : '').trim();
    if (inputEl) inputEl.value = '';
    if (!typed) return;

    const isEn = (currentLanguage === 'english');
    let matchIdx = -1;
    if (window.TypingCore && typeof window.TypingCore.evaluateGameWordMatch === 'function') {
      matchIdx = window.TypingCore.evaluateGameWordMatch(typed, gameWords, isEn);
    } else {
      matchIdx = gameWords.findIndex(w => isEn ? w.text.toLowerCase() === typed.toLowerCase() : w.text === typed);
    }

    if (matchIdx !== -1) {
      const matched = gameWords[matchIdx];
      if (matched.el && matched.el.parentNode) {
        matched.el.parentNode.removeChild(matched.el);
      }
      gameWords.splice(matchIdx, 1);

      gameCombo++;
      if (gameCombo > gameMaxCombo) gameMaxCombo = gameCombo;
      const comboMultiplier = gameCombo >= 5 ? 2 : 1;

      gameScore += 10 * gameWave * comboMultiplier;
      gameWaveWordsCleared++;
      updateGameHud();
      playSound('success');

      const waveParams = (window.TypingCore && typeof window.TypingCore.calculateGameWaveParams === 'function')
        ? window.TypingCore.calculateGameWaveParams(activeGameTier, gameWave)
        : { waveWordsThreshold: 5 };

      if (gameWaveWordsCleared >= waveParams.waveWordsThreshold) {
        gameWave++;
        gameWaveWordsCleared = 0;
        updateGameHud();
        playSound('level');

        if (gameWave > 10) {
          endWordsWarGame(true); // Victory!
        }
      }
    } else {
      gameCombo = 0;
      updateGameHud();
      playSound('error');
    }
  }
}

function gameLoop() {
  const now = Date.now();
  const canvas = document.getElementById('game-canvas-area');
  if (!canvas || canvas.style.display === 'none') return;

  const waveParams = (window.TypingCore && typeof window.TypingCore.calculateGameWaveParams === 'function')
    ? window.TypingCore.calculateGameWaveParams(activeGameTier, gameWave)
    : { speed: 3.5, cadence: 2200 };

  // Spawn new word
  if (now - lastWordSpawn > waveParams.cadence) {
    lastWordSpawn = now;
    spawnGameWord(canvas);
  }

  // Update words positions using hardware-accelerated transforms
  for (let i = gameWords.length - 1; i >= 0; i--) {
    const w = gameWords[i];
    w.top += waveParams.speed;
    if (w.el) {
      w.el.style.transform = `translate3d(${w.left}px, ${w.top}px, 0)`;
    }

    // Reached bottom
    if (w.top >= (cachedCanvasHeight - 50)) {
      if (w.el && w.el.parentNode) {
        w.el.parentNode.removeChild(w.el);
      }
      gameWords.splice(i, 1);
      gameLives--;
      gameCombo = 0;
      updateGameHud();
      playSound('error');

      if (gameLives <= 0) {
        endWordsWarGame(false);
        return;
      }
    }
  }
}

function spawnGameWord(canvas) {
  if (!gameWordPool || gameWordPool.length === 0) return;
  const wordText = gameWordPool[Math.floor(Math.random() * gameWordPool.length)];

  const el = document.createElement('div');
  el.className = 'falling-word-card';
  el.textContent = wordText;

  // 4-lane collision-avoidance distribution
  const width = cachedCanvasWidth || 800;
  const usableWidth = Math.max(width - 180, 200);
  const laneWidth = usableWidth / 4;
  let lane = Math.floor(Math.random() * 4);
  if (lane === lastSpawnLane) {
    lane = (lane + 1) % 4;
  }
  lastSpawnLane = lane;

  const left = Math.round(lane * laneWidth + 20);
  el.style.left = '0px';
  el.style.top = '0px';
  el.style.transform = `translate3d(${left}px, 0px, 0)`;

  canvas.appendChild(el);
  gameWords.push({ text: wordText, el, left, top: 0 });
}

function endWordsWarGame(isVictory = false) {
  if (gameInterval) clearInterval(gameInterval);
  gameInterval = null;

  const inputBar = document.querySelector('.game-input-bar');
  if (inputBar) inputBar.style.display = 'none';

  const activeProfile = (typeof getActiveProfile === 'function')
    ? getActiveProfile()
    : ((typeof profileStore !== 'undefined' && profileStore && Array.isArray(profileStore.profiles))
      ? profileStore.profiles.find(p => p.name === profileStore.active_user) || null
      : null);
  const activeUser = (activeProfile && activeProfile.name) || (typeof profileStore !== 'undefined' && profileStore && profileStore.active_user) || 'default';
  const userKey = activeUser + '_' + activeGameTier;
  let highScore = gameScore;
  if (activeProfile && activeProfile.words_war_high_scores && typeof activeProfile.words_war_high_scores[activeGameTier] === 'number') {
    highScore = Math.max(highScore, activeProfile.words_war_high_scores[activeGameTier]);
  }
  try {
    const saved = localStorage.getItem('words_war_highscore_' + userKey);
    if (saved !== null && saved !== '') {
      const parsed = Number(saved);
      if (Number.isFinite(parsed)) {
        highScore = Math.max(highScore, parsed);
      }
    }
    localStorage.setItem('words_war_highscore_' + userKey, String(highScore));
  } catch (err) {}
  if (activeProfile) {
    if (!activeProfile.words_war_high_scores || typeof activeProfile.words_war_high_scores !== 'object') {
      activeProfile.words_war_high_scores = {};
    }
    activeProfile.words_war_high_scores[activeGameTier] = highScore;
    if (typeof sendIpc === 'function') {
      sendIpc({
        action: "UpdateWordsWarHighScore",
        payload: {
          username: activeProfile.name,
          tier: activeGameTier,
          score: highScore
        }
      });
    }
  }

  const titleEl = document.getElementById('game-summary-title');
  if (titleEl) {
    titleEl.textContent = isVictory
      ? (t('game.victory_title') || '🎉 انتصار رائع!')
      : (t('game.summary_title') || 'انتهت اللعبة!');
  }

  const scoreEl = document.getElementById('game-summary-score');
  if (scoreEl) scoreEl.textContent = gameScore;

  const waveEl = document.getElementById('game-summary-wave');
  if (waveEl) waveEl.textContent = gameWave;

  const comboEl = document.getElementById('game-summary-combo');
  if (comboEl) comboEl.textContent = gameMaxCombo;

  const tierEl = document.getElementById('game-summary-tier');
  if (tierEl) tierEl.textContent = getGameTierLabel(activeGameTier);

  const highEl = document.getElementById('game-summary-highscore');
  if (highEl) highEl.textContent = String(highScore);

  const summary = document.getElementById('game-summary-card');
  if (summary) summary.style.display = 'flex';

  playSound(isVictory ? 'level' : 'error');
}

/* ==========================================================================
   Application Lifecycle Initialization
   ========================================================================== */

window.addEventListener('DOMContentLoaded', () => {
  initTheme();
  initProfileStore();
  initSoundPreference();
  initDictationSpeed();
  preloadSoundSamples();
  initI18n();
  loadSampleDictations();
  refreshDictationsList();
  migrateLegacyDictations().then(() => {
    refreshDictationsList();
  });
  const profile = getActiveProfile();
  if (profile) {
    applyActiveUserPreferences(profile);
  }
  let initialLessonId = 0;
  if (profile && Array.isArray(profile.history) && profile.history.length > 0 && window.CertificateCore) {
    const catalog = buildCatalog(currentLanguage);
    const progressMap = window.CertificateCore.buildLessonProgressMap(profile.history, currentLanguage, catalog);
    const nextRec = window.CertificateCore.resolveNextRecommendedLesson(progressMap, currentLanguage, catalog);
    initialLessonId = (typeof nextRec === 'number') ? nextRec : 0;
  }
  checkAndShowProfileSelector();
  loadLesson(initialLessonId);
  updateActiveDropdownItem('dropdown-lessons', (typeof currentLessonId === 'number' && currentLessonId >= 0) ? currentLessonId : 1);
  setupKeyboardListener();
  if (typeof updateResumeCard === 'function') updateResumeCard();
  setupGlobalClickHandlers();
  setupEventListeners();
  updateExerciseFontPicker();
});

function setupTraineeMenuKeyboardNav() {
  const dropdown = document.getElementById('dropdown-users');
  const userPill = document.getElementById('user-profile-pill');
  if (!dropdown) return;

  dropdown.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      closeAllDropdowns();
      if (userPill) userPill.focus();
      return;
    }

    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      const items = Array.from(dropdown.querySelectorAll('.trainee-row-item, .action-item'));
      if (items.length === 0) return;
      e.preventDefault();

      const currentIndex = items.indexOf(document.activeElement);
      let nextIndex = 0;
      if (e.key === 'ArrowDown') {
        nextIndex = (currentIndex >= 0 && currentIndex < items.length - 1) ? currentIndex + 1 : 0;
      } else {
        nextIndex = (currentIndex > 0) ? currentIndex - 1 : items.length - 1;
      }
      items[nextIndex].focus();
      return;
    }

    if (e.key === 'Enter') {
      if (document.activeElement && dropdown.contains(document.activeElement)) {
        e.preventDefault();
        document.activeElement.click();
      }
    }
  });
}

function setupEventListeners() {
  const bindClick = (id, fn) => {
    const el = document.getElementById(id);
    if (el) el.addEventListener('click', fn);
  };
  const bindChange = (id, fn) => {
    const el = document.getElementById(id);
    if (el) el.addEventListener('change', fn);
  };

  // Trainee Pill & Dropdown Actions
  bindClick('user-profile-pill', (e) => {
    e.stopPropagation();
    toggleDropdown('dropdown-users');
  });
  bindClick('btn-user-action-add', () => { closeAllDropdowns(); openAddUserModal(); });
  bindClick('btn-user-action-manage', () => { closeAllDropdowns(); openSettingsModal('trainees'); });
  bindClick('btn-user-action-analytics', () => { closeAllDropdowns(); openAnalyticsModal(); });

  // Nav tabs & drills
  bindClick('nav-tab-lessons', (e) => { e.stopPropagation(); toggleDropdown('dropdown-lessons'); });
  bindClick('btn-weak-keys-drill', () => startWeakKeysDrill());
  bindClick('nav-tab-tests', (e) => { e.stopPropagation(); toggleDropdown('dropdown-tests'); });
  bindClick('nav-tab-articles', (e) => { e.stopPropagation(); toggleDropdown('dropdown-articles'); });
  bindClick('nav-tab-dictation', (e) => { e.stopPropagation(); toggleDropdown('dropdown-dictation'); });
  bindClick('nav-tab-game', () => startWordsWar());

  // Delegated listeners on persistent dropdown containers (survives dynamic repopulation & language switches)
  const dropdownLessons = document.getElementById('dropdown-lessons');
  if (dropdownLessons) {
    dropdownLessons.addEventListener('click', (e) => {
      if (e.target && e.target.closest('.dropdown-search-input')) {
        e.stopPropagation();
        return;
      }
      const weakBtn = e.target && e.target.closest('#btn-weak-keys-drill, [data-action="weak-keys"]');
      if (weakBtn) {
        startWeakKeysDrill();
        closeAllDropdowns();
        return;
      }
      const item = e.target && e.target.closest('.nav-dropdown-item[data-id]');
      if (item) {
        const id = parseInt(item.getAttribute('data-id'), 10);
        if (!isNaN(id)) {
          loadLesson(id);
          closeAllDropdowns();
        }
        return;
      }
    });

    dropdownLessons.addEventListener('input', (e) => {
      if (e.target && e.target.classList.contains('dropdown-search-input')) {
        filterDropdownItems('dropdown-lessons', e.target.value);
      }
    });
  }

  const dropdownTests = document.getElementById('dropdown-tests');
  if (dropdownTests) {
    dropdownTests.addEventListener('click', (e) => {
      const chip = e.target && e.target.closest('.chip-btn');
      if (chip) {
        const durAttr = chip.getAttribute('data-duration') || chip.id.replace('chip-time-', '');
        const dur = parseInt(durAttr, 10);
        if (!isNaN(dur)) {
          setTestDuration(dur);
        }
        return;
      }
      const item = e.target && e.target.closest('.nav-dropdown-item[data-id]');
      if (item) {
        const id = parseInt(item.getAttribute('data-id'), 10);
        if (!isNaN(id)) {
          loadTest(id);
          closeAllDropdowns();
        }
        return;
      }
    });
  }

  const dropdownDictation = document.getElementById('dropdown-dictation');
  if (dropdownDictation) {
    dropdownDictation.addEventListener('click', (e) => {
      const openSettingsBtn = e.target && e.target.closest('[data-action="open-dictation-settings"]');
      if (openSettingsBtn) {
        closeAllDropdowns();
        openSettingsModal('dictations');
        return;
      }
      const item = e.target && e.target.closest('.nav-dropdown-item[data-dictation-id]');
      if (item) {
        const id = item.getAttribute('data-dictation-id');
        if (id) {
          loadDictation(id);
          closeAllDropdowns();
        }
        return;
      }
    });
  }

  // Test duration timer chips (static markup)
  document.querySelectorAll('.timer-chips .chip-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const durAttr = btn.getAttribute('data-duration') || (btn.dataset && btn.dataset.duration) || btn.id.replace('chip-time-', '');
      const dur = parseInt(durAttr, 10);
      setTestDuration(isNaN(dur) ? 0 : dur);
    });
  });

  // Controls: Fonts, sounds, themes
  bindChange('font-family-select', (e) => changeFont(e.target.value));
  bindChange('select-exercise-font', (e) => changeFont(e.target.value));
  bindClick('btn-font-smaller', () => adjustFontSize(-2));
  bindClick('btn-font-larger', () => adjustFontSize(2));
  bindClick('btn-toggle-sound', () => toggleSound());
  bindClick('btn-toggle-lang', () => toggleLanguage());
  bindClick('btn-toggle-theme', () => toggleTheme());
  bindClick('btn-settings', () => openSettingsModal('trainees'));
  bindClick('btn-support-project', () => openSupportModal());
  bindClick('btn-close-support-modal', () => closeSupportModal());
  bindClick('btn-close-support-footer', () => closeSupportModal());

  const kofiLink = document.getElementById('btn-kofi-link');
  if (kofiLink) {
    kofiLink.href = 'https://ko-fi.com/salehosman';
    kofiLink.addEventListener('click', (e) => {
      e.preventDefault();
      if (typeof window !== 'undefined') {
        window.open('https://ko-fi.com/salehosman', '_blank', 'noopener,noreferrer');
      }
    });
  }

  const modalSupport = document.getElementById('modal-support');
  if (modalSupport) {
    modalSupport.addEventListener('click', (e) => {
      if (e.target === modalSupport) closeSupportModal();
    });
  }

  // Dictation Player
  bindClick('btn-dictation-replay', () => replayDictationAudio());
  bindClick('btn-dictation-toggle', () => toggleDictationAudio());

  // Words War Game Mode
  bindClick('btn-exit-game', () => exitGameMode());
  bindClick('btn-start-game-tier', () => startWordsWarSimulation());
  bindClick('btn-game-replay', () => startWordsWarSimulation());
  bindClick('btn-game-change-tier', () => showGameLobby());
  bindClick('btn-game-exit-summary', () => exitGameMode());

  document.querySelectorAll('.tier-card').forEach(card => {
    card.addEventListener('click', function() {
      const tier = this.getAttribute('data-tier');
      if (tier) updateTierCardSelection(tier);
    });
  });

  // Summary Modal Actions
  bindClick('btn-modal-repeat', () => repeatCurrentLesson());
  bindClick('btn-inline-repeat', () => repeatCurrentLesson());
  bindClick('btn-header-repeat', () => repeatCurrentLesson());
  bindClick('btn-modal-next', () => goToNextLesson());
  bindClick('btn-inline-next', () => goToNextLesson());
  bindClick('btn-header-next', () => goToNextLesson());
  bindClick('btn-modal-intensive', () => {
    closeSummaryModal();
    loadLesson(currentLessonId || 1, 'intensive');
  });
  bindClick('btn-inline-intensive', () => {
    loadLesson(currentLessonId || 1, 'intensive');
  });
  bindClick('btn-modal-weak-keys', () => startWeakKeysDrillFromSummary());
  bindClick('btn-modal-certificate', () => openCertificateModal());
  bindClick('btn-modal-close', () => closeSummaryModal());
  bindClick('btn-header-summary', () => reopenSummaryModal());
  bindClick('btn-inline-summary', () => reopenSummaryModal());

  // Add User Modal
  bindClick('btn-close-add-user', () => closeAddUserModal());
  bindClick('btn-cancel-add-user', () => closeAddUserModal());
  bindClick('btn-save-user', () => submitAddNewUser());

  // Introductory Guide Modal
  bindClick('btn-show-intro-guide', () => openIntroGuideModal());
  bindClick('btn-close-intro-guide', () => closeIntroGuideModal());
  bindClick('btn-start-intro-typing', () => closeIntroGuideModal());

  // Analytics Modal
  bindClick('btn-close-analytics', () => closeAnalyticsModal());
  bindClick('btn-analytics-close', () => closeAnalyticsModal());
  bindClick('btn-analytics-certificate', () => openAchievementsCertificateFromAnalytics());

  // Settings Modal Tabs & Actions
  bindClick('btn-close-settings', () => closeSettingsModal());
  bindClick('btn-close-settings-footer', () => closeSettingsModal());
  bindClick('btn-settings-add-user', () => openAddUserModal());

  document.querySelectorAll('.settings-tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const tab = btn.getAttribute('data-tab') || (btn.dataset && btn.dataset.tab) || btn.id.replace('btn-tab-', '');
      switchSettingsTab(tab);
    });
  });

  bindClick('btn-save-custom-article', () => saveCustomArticle());

  bindClick('btn-mode-upload', () => switchDictationMode('upload'));
  bindClick('btn-mode-record', () => switchDictationMode('record'));
  bindClick('btn-record-dictation-start', () => startMicrophoneRecording());
  bindClick('btn-record-dictation-stop', () => stopMicrophoneRecording());
  bindClick('btn-record-dictation-reset', () => resetMicrophoneRecording());
  bindClick('btn-save-custom-dictation', () => saveCustomDictation());

  bindChange('select-sound-type', (e) => changeSoundType(e.target.value));
  bindChange('toggle-pace-racer', (e) => togglePaceRacerVisibility(e.target.checked));
  bindChange('toggle-auto-next', (e) => toggleAutoNext(e.target.checked));
  bindChange('select-ui-language', (e) => setUiLanguage(e.target.value));

  // App In-Modal Dialog Actions
  bindClick('btn-dialog-confirm', () => closeAppDialog(true));
  bindClick('btn-dialog-cancel', () => closeAppDialog(false));

  // Dictation Speed
  bindChange('select-dictation-speed', (e) => setDictationSpeed(e.target.value));

  // Preferences: Show Sample Dictations
  bindChange('toggle-show-samples', (e) => setShowSampleDictationsEnabled(e.target.checked));

  // Certificate Modal Actions
  bindClick('btn-print-certificate', () => printCertificate());
  bindClick('btn-close-certificate', () => closeCertificateModal());

  // Trainee menu keyboard navigation
  setupTraineeMenuKeyboardNav();
}

if (typeof window !== 'undefined') {
  window.startExercise = startExercise;
  window.showAppDialog = showAppDialog;
  window.closeAppDialog = closeAppDialog;
  window.setDictationSpeed = setDictationSpeed;
  window.loadSampleDictations = loadSampleDictations;
  window.setUiLanguage = setUiLanguage;
  window.initI18n = initI18n;
  window.t = t;
  window.applyUiTranslations = applyUiTranslations;
  window.loadI18nDictionaries = loadI18nDictionaries;
  window.updateNavLabels = updateNavLabels;
  window.updateTrainingLangToggleTooltip = updateTrainingLangToggleTooltip;
  window.toggleLanguage = toggleLanguage;
  window.showSummaryModal = showSummaryModal;
  window.formatLevel = formatLevel;
  window.updateExerciseHeader = updateExerciseHeader;
  window.populateUsersDropdown = populateUsersDropdown;
  window.renderUserHeader = renderUserHeader;
  window.getActiveProfile = getActiveProfile;
  window.getExerciseFontsForLanguage = getExerciseFontsForLanguage;
  window.getSavedExerciseFont = getSavedExerciseFont;
  window.saveExerciseFont = saveExerciseFont;
  window.updateExerciseFontPicker = updateExerciseFontPicker;
  window.changeFont = changeFont;
  window.setupEventListeners = setupEventListeners;
  window.setupTraineeMenuKeyboardNav = setupTraineeMenuKeyboardNav;
  window.isWordsWarActive = isWordsWarActive;
  window.isEditableElement = isEditableElement;
  window.deleteCustomArticle = deleteCustomArticle;
  window.deleteCustomDictation = deleteCustomDictation;
  window.renderCustomArticlesList = renderCustomArticlesList;
  window.applyDictationPlaybackSpeed = applyDictationPlaybackSpeed;
  window.initDictationSpeed = initDictationSpeed;
  window.flushWeakKeysSync = flushWeakKeysSync;
  try {
    Object.defineProperty(window, 'currentDictationSpeed', {
      get: () => currentDictationSpeed,
      set: (v) => { currentDictationSpeed = v; },
      configurable: true
    });
    Object.defineProperty(window, 'currentUiLanguage', {
      get: () => currentUiLanguage,
      set: (v) => { currentUiLanguage = v; },
      configurable: true
    });
    Object.defineProperty(window, 'currentLanguage', {
      get: () => currentLanguage,
      set: (v) => { currentLanguage = v; },
      configurable: true
    });
    Object.defineProperty(window, 'profileStore', {
      get: () => profileStore,
      set: (v) => { profileStore = v; },
      configurable: true
    });
  } catch (_) {}
}
