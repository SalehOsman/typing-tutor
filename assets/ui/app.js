// Typing Tutor (مدرب الطباعة) - Modern Frontend Application Engine
// 100% UTF-8 Arabic - Zero Mojibake - Full Windows 11 Fluent Support

let currentText = "كمنت شسيب كمنت شسيب تنمك بيسش تنمك بيسش كمنتا شسيبلا طالب طالب طلب طلبكم بلاط طبل طب طلب الطبيب";
let currentTextOriginal = currentText;
let currentTextVersion = 1;
let currentChars = Array.from(currentText);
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
let currentExerciseType = 'lesson';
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
  const isEn = (currentLanguage === 'english');
  const prefix = isEn ? '⚠️ Could not save profile data: ' : '⚠️ تعذر حفظ بيانات المتدرب: ';
  banner.textContent = prefix + (message || (isEn ? 'Disk write failed.' : 'فشل الحفظ على القرص.'));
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
      history: []
    }
  ]
};

let browserHeartbeatTimer = null;
let browserPagehideBound = false;

function initProfileStore() {
  initBrowserLaunchToken();
  if (window.__INITIAL_PROFILE_STORE__) {
    profileStore = window.__INITIAL_PROFILE_STORE__;
  } else if (typeof fetch !== 'undefined') {
    // Universal Browser Mode (Chrome, Firefox, Brave, Opera, etc.): fetch profile from local server
    fetch('/api/profile', { headers: getBrowserApiHeaders() })
      .then(res => (res && res.ok ? res.json() : null))
      .then(data => {
        if (data && Array.isArray(data.profiles)) {
          profileStore = data;
          renderUserHeader();
          renderTraineesManagementList();
        }
      })
      .catch(() => {});

    if (!browserHeartbeatTimer && !(window.ipc && window.ipc.postMessage)) {
      browserHeartbeatTimer = setInterval(() => {
        fetch('/api/heartbeat', { method: 'POST', headers: getBrowserApiHeaders() }).catch(() => {});
      }, 5000);
    }

    if (!browserPagehideBound && !(window.ipc && window.ipc.postMessage) && typeof window !== 'undefined') {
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
}

function sendIpc(reqObj) {
  try {
    if (window.ipc && window.ipc.postMessage) {
      window.ipc.postMessage(JSON.stringify(reqObj));
      setTimeout(checkBackendSaveStatus, 80);
    } else if (typeof fetch !== 'undefined') {
      fetch('/api/ipc', {
        method: 'POST',
        headers: getBrowserApiHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify(reqObj)
      })
        .then(async res => {
          if (!res || !res.ok) {
            const errData = res ? await res.json().catch(() => ({})) : {};
            showSaveErrorBanner(errData.error || (res ? `HTTP ${res.status}` : 'Network error'));
            return;
          }
          const data = await res.json().catch(() => ({}));
          if (data && data.status === 'Error') {
            showSaveErrorBanner(data.error || 'Save error');
          }
        })
        .catch(err => {
          showSaveErrorBanner(err && err.message ? err.message : 'Network error');
        });
    }
  } catch (e) {
    console.error("IPC send error:", e);
    showSaveErrorBanner(e && e.message ? e.message : 'IPC error');
  }
}

function getActiveProfile() {
  if (!profileStore || !profileStore.profiles) {
    return { name: "المتدرب", level: "مبتدئ", target_wpm: 30, history: [] };
  }
  const found = profileStore.profiles.find(p => p.name === profileStore.active_user);
  return found || profileStore.profiles[0] || { name: "المتدرب", level: "مبتدئ", target_wpm: 30, history: [] };
}

function renderUserHeader() {
  const profile = getActiveProfile();
  const nameEl = document.getElementById('user-display-name');
  const levelEl = document.getElementById('user-display-level');
  if (nameEl) nameEl.textContent = profile.name;
  if (levelEl) levelEl.textContent = profile.level;
  populateUsersDropdown();
}

function populateUsersDropdown() {
  const container = document.getElementById('users-list-container');
  if (!container || !profileStore.profiles) return;

  container.innerHTML = '';
  profileStore.profiles.forEach(p => {
    const isAct = p.name === profileStore.active_user;
    const item = document.createElement('div');
    item.className = `nav-dropdown-item user-item ${isAct ? 'active-user' : ''}`;
    item.onclick = (e) => {
      e.stopPropagation();
      switchActiveUser(p.name);
    };

    const left = document.createElement('div');
    left.className = 'user-item-meta';
    const strongEl = document.createElement('strong');
    strongEl.textContent = p.name;
    const subEl = document.createElement('span');
    subEl.className = 'user-sub';
    subEl.textContent = ` ${p.level} • ${p.best_net_wpm || 0} ك/د`;
    left.appendChild(strongEl);
    left.appendChild(subEl);

    const right = document.createElement('div');
    right.className = 'user-item-actions';
    if (isAct) {
      right.innerHTML = `<span class="active-badge">نشط ✓</span>`;
    } else if (profileStore.profiles.length > 1) {
      const delBtn = document.createElement('button');
      delBtn.className = 'btn-delete-user';
      delBtn.title = 'حذف المتدرب';
      delBtn.innerHTML = '&times;';
      delBtn.onclick = (e) => {
        e.stopPropagation();
        deleteUser(p.name);
      };
      right.appendChild(delBtn);
    }

    item.appendChild(left);
    item.appendChild(right);
    container.appendChild(item);
  });
}

function switchActiveUser(name) {
  if (name === profileStore.active_user) return;
  profileStore.active_user = name;
  renderUserHeader();
  renderTraineesManagementList();
  closeAllDropdowns();
  sendIpc({ action: "SwitchUser", payload: { name } });
}

function deleteUser(name) {
  confirmDeleteTrainee(name);
}

function confirmDeleteTrainee(name) {
  if (profileStore.profiles.length <= 1) {
    alert("لا يمكن حذف المتدرب الأخير في النظام. يجب أن يبقى متدرب واحد على الأقل.");
    return;
  }
  if (!confirm(`هل أنت متأكد من حذف المتدرب "${name}" وكافة سجلاته وإحصائياته نهائياً؟`)) return;
  profileStore.profiles = profileStore.profiles.filter(p => p.name !== name);
  if (profileStore.active_user === name) {
    profileStore.active_user = profileStore.profiles[0].name;
  }
  renderUserHeader();
  renderTraineesManagementList();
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
      return DictationCore.renderTraineeCardHtml(p, isActive, profiles.length);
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
      errorMsg.textContent = 'يرجى كتابة اسم المتدرب أولاً.';
      errorMsg.style.display = 'block';
    }
    return;
  }

  if (profileStore.profiles.some(p => p.name.toLowerCase() === name.toLowerCase())) {
    if (errorMsg) {
      errorMsg.textContent = 'اسم المتدرب مسجل مسبقاً، يرجى اختيار اسم آخر.';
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
    history: []
  };

  profileStore.profiles.push(newProfile);
  profileStore.active_user = name;
  renderUserHeader();
  renderTraineesManagementList();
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
}

/* ==========================================================================
   Daily Analytics Dashboard & Pure Vector SVG Chart
   ========================================================================== */

function openAnalyticsModal() {
  closeAllDropdowns();
  const profile = getActiveProfile();

  document.getElementById('analytics-student-name').textContent = profile.name;
  document.getElementById('analytics-target-badge').textContent = `الهدف: ${profile.target_wpm || 30} ك/د`;

  // Aggregate stats
  const bestWpm = Math.round(profile.best_net_wpm || 0);
  const totalMins = Math.round((profile.total_practice_time_secs || 0) / 60);

  let avgWpm = 0;
  let avgAcc = 100;
  if (profile.history && profile.history.length > 0) {
    const sumWpm = profile.history.reduce((acc, h) => acc + (h.net_wpm || 0), 0);
    const sumAcc = profile.history.reduce((acc, h) => acc + (h.accuracy || 100), 0);
    avgWpm = Math.round(sumWpm / profile.history.length);
    avgAcc = Math.round(sumAcc / profile.history.length);
  }

  document.getElementById('stat-best-wpm').textContent = `${bestWpm} ك/د`;
  document.getElementById('stat-avg-wpm').textContent = `${avgWpm} ك/د`;
  document.getElementById('stat-avg-accuracy').textContent = `${avgAcc}%`;
  document.getElementById('stat-total-time').textContent = `${totalMins} دقيقة`;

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

  const isEn = (currentLanguage === 'english');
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
    wrapper.innerHTML = `
      <div class="chart-empty-state">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>
        <p>لا توجد جلسات مسجلة حتى الآن لهذا المتدرب.<br>أكمل أول درس لترى منحنى تقدمك البياني هنا!</p>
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
    dotsSvg += `
      <circle cx="${x}" cy="${yNet}" r="4" fill="#0078d4" stroke="#ffffff" stroke-width="2">
        <title>جلسة ${i + 1}: ${Math.round(d.net_wpm)} ك/د (دقة: ${Math.round(d.accuracy)}%)</title>
      </circle>
      <text x="${x}" y="${yNet - 8}" font-size="10" text-anchor="middle" fill="var(--text-main)" font-weight="600">${Math.round(d.net_wpm)}</text>
    `;
  });

  // Target line
  const targetWpm = profile.target_wpm || 30;
  const targetY = padT + (height - padT - padB) * (1 - targetWpm / maxVal);

  const svgHtml = `
    <svg viewBox="0 0 ${width} ${height}" class="analytics-svg" preserveAspectRatio="none">
      <!-- Grid lines -->
      <line x1="${padL}" y1="${padT}" x2="${width - padR}" y2="${padT}" stroke="var(--card-border)" stroke-dasharray="3 3"></line>
      <line x1="${padL}" y1="${(padT + height - padB) / 2}" x2="${width - padR}" y2="${(padT + height - padB) / 2}" stroke="var(--card-border)" stroke-dasharray="3 3"></line>
      <line x1="${padL}" y1="${height - padB}" x2="${width - padR}" y2="${height - padB}" stroke="var(--card-border)"></line>

      <!-- Target line -->
      <line x1="${padL}" y1="${targetY}" x2="${width - padR}" y2="${targetY}" stroke="#ffaa00" stroke-width="1.5" stroke-dasharray="4 4"></line>
      <text x="${width - padR - 5}" y="${targetY - 5}" font-size="10" text-anchor="end" fill="#ffaa00" font-weight="700">هدف السرعة: ${targetWpm}</text>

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

function renderSessionsTable(profile) {
  const table = document.getElementById('analytics-history-table');
  const tbody = table ? (table.querySelector('tbody') || document.getElementById('tbody-user-sessions')) : document.getElementById('tbody-user-sessions');
  if (!tbody) return;

  const history = profile.history || [];
  if (history.length === 0) {
    tbody.innerHTML = `<tr><td colspan="5" style="text-align:center; color:var(--text-secondary);">لا توجد تدريبات مسجلة حتى الآن</td></tr>`;
    return;
  }

  tbody.innerHTML = history.slice(-10).reverse().map(h => {
    const mins = Math.floor((h.duration_secs || 0) / 60);
    const secs = Math.round((h.duration_secs || 0) % 60);
    const timeStr = `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    const rawDate = h.date_iso || h.timestamp;
    const dateStr = rawDate ? rawDate.split('T')[0] : 'اليوم';
    let displayTitle = h.lesson_title;
    if (!displayTitle) {
      if (h.exercise_type && typeof h.exercise_type === 'object') {
        const typeName = h.exercise_type.type;
        const num = h.exercise_type.number;
        if (num && num > 0) {
          displayTitle = typeName === 'Test' ? `اختبار ${num}` : `الدرس ${num}`;
        }
      }
    }
    if (!displayTitle) {
      displayTitle = 'تمرين عام';
    }
    const escDate = (window.DictationCore && DictationCore.escapeHtml) ? DictationCore.escapeHtml(dateStr) : dateStr;
    const escTitle = (window.DictationCore && DictationCore.escapeHtml) ? DictationCore.escapeHtml(displayTitle) : displayTitle;
    return `
      <tr>
        <td>${escDate}</td>
        <td>${escTitle}</td>
        <td style="font-weight:700; color:#0078d4;">${Math.round(h.net_wpm || 0)} ك/د</td>
        <td style="color:${(h.accuracy || 100) >= 95 ? '#107c41' : '#d83b01'}; font-weight:600;">${Math.round(h.accuracy || 100)}%</td>
        <td>${timeStr}</td>
      </tr>
    `;
  }).join('');
}

/* ==========================================================================
   Bilingual Dictionaries & Keyboard Dynamic Layout
   ========================================================================== */

const KEY_LABELS_ENGLISH = {
  'Backquote': ['`', '~'],
  'Digit1': ['1', '!'], 'Digit2': ['2', '@'], 'Digit3': ['3', '#'], 'Digit4': ['4', '$'],
  'Digit5': ['5', '%'], 'Digit6': ['6', '^'], 'Digit7': ['7', '&'], 'Digit8': ['8', '*'],
  'Digit9': ['9', '('], 'Digit0': ['0', ')'], 'Minus': ['-', '_'], 'Equal': ['=', '+'],
  'KeyQ': ['Q', ''], 'KeyW': ['W', ''], 'KeyE': ['E', ''], 'KeyR': ['R', ''], 'KeyT': ['T', ''],
  'KeyY': ['Y', ''], 'KeyU': ['U', ''], 'KeyI': ['I', ''], 'KeyO': ['O', ''], 'KeyP': ['P', ''],
  'BracketLeft': ['[', '{'], 'BracketRight': [']', '}'], 'Backslash': ['\\', '|'],
  'KeyA': ['A', ''], 'KeyS': ['S', ''], 'KeyD': ['D', ''], 'KeyF': ['F', ''], 'KeyG': ['G', ''],
  'KeyH': ['H', ''], 'KeyJ': ['J', ''], 'KeyK': ['K', ''], 'KeyL': ['L', ''], 'Semicolon': [';', ':'], 'Quote': ['\'', '"'],
  'KeyZ': ['Z', ''], 'KeyX': ['X', ''], 'KeyC': ['C', ''], 'KeyV': ['V', ''], 'KeyB': ['B', ''],
  'KeyN': ['N', ''], 'KeyM': ['M', ''], 'Comma': [',', '<'], 'Period': ['.', '>'], 'Slash': ['/', '?']
};

const KEY_LABELS_ARABIC = {
  'Backquote': ['ذ', '~'],
  'Digit1': ['١', '!'], 'Digit2': ['٢', '@'], 'Digit3': ['٣', '#'], 'Digit4': ['٤', '$'],
  'Digit5': ['٥', '%'], 'Digit6': ['٦', '^'], 'Digit7': ['٧', '&'], 'Digit8': ['٨', '*'],
  'Digit9': ['٩', ')'], 'Digit0': ['٠', '('], 'Minus': ['-', '_'], 'Equal': ['=', '+'],
  'KeyQ': ['ض', 'َ'], 'KeyW': ['ص', 'ً'], 'KeyE': ['ث', 'ُ'], 'KeyR': ['ق', 'ٌ'], 'KeyT': ['ف', 'لإ'],
  'KeyY': ['غ', 'إ'], 'KeyU': ['ع', '‘'], 'KeyI': ['ه', '÷'], 'KeyO': ['خ', '×'], 'KeyP': ['ح', '؛'],
  'BracketLeft': ['ج', '<'], 'BracketRight': ['د', '>'], 'Backslash': ['\\', '|'],
  'KeyA': ['ش', 'ِ'], 'KeyS': ['س', 'ٍ'], 'KeyD': ['ي', ']'], 'KeyF': ['ب', '['], 'KeyG': ['ل', 'لأ'],
  'KeyH': ['ا', 'أ'], 'KeyJ': ['ت', 'ـ'], 'KeyK': ['ن', '،'], 'KeyL': ['م', '/'], 'Semicolon': ['ك', ':'], 'Quote': ['ط', '"'],
  'KeyZ': ['ئ', '~'], 'KeyX': ['ء', 'ْ'], 'KeyC': ['ؤ', '}'], 'KeyV': ['ر', '{'], 'KeyB': ['لا', 'لآ'],
  'KeyN': ['ى', 'آ'], 'KeyM': ['ة', '\''], 'Comma': ['و', ','], 'Period': ['ز', '.'], 'Slash': ['ظ', '؟']
};

const ARABIC_LESSONS = {
  1: "كمنت شسيب كمنت شسيب تنمك بيسش تنمك بيسش كمنتا شسيبلا طالب طالب طلب طلبكم بلاط طبل طب طلب الطبيب",
  2: "شسيب كمنت شسيب كمنت تنمك بيسش لا يبتعد الطالب عن دربه بل يدرس كل يوم بنشاط واجتهاد",
  3: "صفحة قفعل خصلد صفحة قفعل دليل النجاح يبدأ بخطوة واثقة نحو مستقبل مشرق ومتميز",
  4: "قراءة نافعة وبناء قراءة نافعة القراءة تغذي العقل وترتقي بالفكر وتبني الحضارات العظيمة",
  5: "١٢٣٤ ٥٦٧٨ ٩٠ الأرقام جزء أساسي وتساعد في إنجاز الأعمال بدقة وسرعة فائقة",
  6: "الوقت كالسيف إن لم تقطعه قطعك والنجاح ثمرة الصبر والمثابرة اليومية في كل مجال",
  7: "الطباعة باللمس تمنح الأصابع سرعة فائقة ودقة عالية بدون الحاجة للنظر إلى المفاتيح",
  8: "خير الكلام ما قل ودل ومن سار على الدرب وصل وقطرة الماء تثقب الحجر بالدوام",
  9: "الذكاء الاصطناعي وثورة البرمجيات تعيد تشكيل مستقبل العمل والتعليم حول العالم",
  10: "بلادي وإن جارت علي عزيزة وقومي وإن ضنوا علي كرام والعلم يبني بيوتا لا عماد لها",
  11: "إن القراءة مفتاح المعرفة وبها ترتقي الشعوب وتخلد سير العلماء والأدباء عبر القرون",
  12: "التفوق الحقيقي يأتي من المثابرة والانضباط الدائم والتركيز الكامل على تحقيق الأهداف",
  13: "{ } [ ] ( ) < > = + - * / { user: [1, 2, 3], total: (x + y) * 2 } [a, b] = (10 > 5)",
  14: "@ # $ % & ~ _ | \\ : ; \" ' ? email@test.com #tag $100 &rate ~home _name |pipe \"quote\"?"
};

const ENGLISH_LESSONS = {
  1: "asdf jkl; asdf jkl; fall glad lads flask salad fall half jak ask all falls",
  2: "qwer tyui op qwer tyui op tree quit power water quote report wire type route",
  3: "zxcv bnm zxcv bnm zoom verb zero calm noble next zone brave cabin voice",
  4: "The Quick Brown Fox Jumps Over The Lazy Dog. Practice Makes Perfect Every Day!",
  5: "12345 67890 In 2026, 45 developers built 100% reliable software with 99.9% uptime.",
  6: "Time is what we want most, but what we use worst. Knowledge comes by eyes always open.",
  7: "Touch typing is the ability to type without looking at the keyboard with speed and accuracy.",
  8: "Action speaks louder than words. A journey of a thousand miles begins with a single step.",
  9: "Rust provides memory safety without garbage collection, enabling fast and concurrent systems.",
  10: "The universe is a vast expanse of stars, galaxies, and mysteries waiting to be explored.",
  11: "Consistent daily deliberate practice is the key to mastering any new craft and skill.",
  12: "Simplicity is prerequisite for reliability. Design with clarity, precision, and purpose.",
  13: "{ } [ ] ( ) < > = + - * / const fn = (a, b) => { return [a + b] * (10 / 2) > 0; };",
  14: "@ # $ % & ~ _ | \\ : ; \" ' ? let user_id = \"admin\"; status = (count % 2 === 0) ? 'OK' : 'ERR';"
};

const ARABIC_TESTS = {
  1: "كل كلنا كلكم كما كان كلام تكلم اتكلم كلا كل كما تماما شمل اشمل تمشينا لكننا سال سلت سمت نسيا نسيم المس السم مات شتان لبيك لسان لسانكم السنتكم ملك الملك المال لام نسم شم شما شممتما شممتم شمت الشام الشيم شم شكل شكلان شكلي اشكالكم طالب طالب طلب طلبكم بلاط طبل طب طبل طب طلب الطبيب الطالب الطبل الطالب الطبيب اشكالكم شكا شلل بلل كلل ملل سنم نسم تلاتليا تليتما تلتم كل اكل المال الكل الطالب البطل الطالب البطل بط البط بطتان طن اطنان طنان شط شط شط طش طش سط لام نسم تماما اشمل تكلمنا كتمتما تماما تكلمنا كتمتما تماما كان كمش سمك سكب سمسم شمس سمن بنيت البيت ابتسم سالم تسلمت اللبن شكيا لنا لما نما سالم شمسنا لنا كلنا ايامنا اكلنا اناملنا شيبا شبابا يشيبا سنا اسماكا سمكات سط يط طي بط طب بط كطبيب طماطم طلب طلبكم بلاط بلاطكم طبيبان مك سش مك سش بيت بيتمكما بيتنا بيتكم بنت بنات بتنكما البنت البنات بنتنا بستان باب بابان كانا امكاننا لكننا كمالياتنا اتيتما تماما شمسكما سينما سلمنا يتيما اسبانيا لبيتكما لبيتنا املنا ملينا اتنمك انتم لبيشس تبيت نبيت التب الني المس سمكتكما اسماك بات باتا لسان لسانكم السنتكم شكل شكلان شكلي اشكالي اشكالكم كتم كتما كتمتم اكتم اكتمن اكتمي الكتم لبيتكما لبيتنا املنا ميلنا ليتكما طبيب طالب طلب بلاط المس شتان لبيك نسيا تماما اشمل تمشينا لكننا سال سلت سمت نسيا نسيم المس السم مات شتان لبيك لسان لسانكم السنتكم ملك الملك المال لام نسم شم شما شممتما شممتم شمت الشام الشيم شم شكل شكلان شكلي اشكالكم الطالب البطل بط البط بطتان طن اطنان طنان شط شط شط طش طش سط لام نسم تماما اشمل تكلمنا كتمتما تماما تكلمنا كتمتما تماما كان كمش سمك سكب سمسم شمس سمن بنيت البيت ابتسم سالم تسلمت اللبن شكيا لنا لما نما سالم شمسنا لنا كلنا ايامنا اكلنا اناملنا شيبا شبابا يشيبا سنا اسماكا سمكات سط يط طي بط طب بط كطبيب طماطم طلب طلبكم بلاط بلاطكم طبيبان مك سش مك سش بيت بيتمكما بيتنا بيتكم بنت بنات بتنكما البنت البنات بنتنا بستان باب بابان كانا امكاننا لكننا كمالياتنا اتيتما تماما شمسكما سينما سلمنا يتيما اسبانيا لبيتكما لبيتنا املنا ملينا انتم تبيت نبيت التب الني المس سمكتكما اسماك بات باتا لسان لسانكم السنتكم شكل شكلان شكلي اشكالي اشكالكم كتم كتما كتمتم اكتم اكتمن اكتمي الكتم لبيتكما لبيتنا املنا ميلنا ليتكما طبيب طالب طلب بلاط المس شتان لبيك نسيا تماما اشمل تمشينا لكننا سال سلت سمت نسيا نسيم المس السم مات",
  2: "طالب اشكالكم لام نسم تاما الشيم شكل شكيا كتمت شسيب للأ ط ك م ن ت ا يكتب كمال للناس تسكن يسكن سكب كلنا الشاب طالب كاتب كمنتا شسيبل تنمك بيسش بنيت تشبك سميت كسيت سلم السكان شالت سالت مسكت السمك كابل الكتاب نكش تاب كابل جاع جاعت عاجي علمه علمي بشعة بيان سيان نبات عابه ملك امان مكان كمان كشك سما الكتاب السيل نكش تاب جشع عقل عف اعتقل عام غابة عبيبة عابت اتقلاه علق جاع غفلت الغياب الغيظ غاب غلب غالب غفل غسان غنت مغنى الف قال قبل اقبلت بصق باصق شفت قبل اقبلا فاق فاقت حلاق بق بقل باق الباقي قال قالت الفات اقبل الصفقة القمم سينا المنيا منال سليمان سينيما الشباب ملك الشمال لمتك يا نبيل سالم لبس الكتاب سالم ماسك الكتاب يكتب كمال للناس تسكن منال بيتكم السبت يوم مشمس كل من المشمش يا منير تشرب سناء الماء شكيب من سيناء نبيل لم ينم مساء اليوم أنت وأنا لسنا من السماء لست آمل أن أكن ملكا أنت تأتينا كل شتاء سلمتم يا شباب كتب سليمان كتابا للشباب لم يشمل الكتاب كل ما كتبت التمس كامل أن يتكلم باسم سكان سينا كتب الملك كاتب يكتب في كل فن ومجال ويسعى لنشر العلم والمعرفة بين الناس في كل مكان وزمان لأن الكتابة وسيلة التفاهم الأولى وأداة حفظ التراث الفكري والإنساني عبر العصور والقرون وإن الطالب المجتهد يثابر في دراسته ويستثمر وقته الثمين في تحصيل العلوم النافعة واكتساب المهارات العملية التي تفتح أمامه أبواب المستقبل الواعد وتجعله قادرا على خدمة وطنه ومجتمعه بكل كفاءة وإخلاص وتفان وإن الطباعة باللمس تمكن الإنسان من تحويل أفكاره ومشاعره إلى نصوص مكتوبة بسرعة ودقة بالغة مما يوفر الوقت والجهد ويرفع مستوى الإنتاجية في مختلف ميادين العمل الحديثة حيث أصبحت التقنية الرقمية جزءا لا يتجزأ من حياتنا اليومية وسبيلا لتحقيق التقدم والازدهار والرفعة في سائر شؤون الحياة",
  3: "ليس هناك وسيلة أجدى في بناء فهم متبادل بين الأب والمعلم حول التلميذ من الاجتماعات الشخصية ففي هذه الاجتماعات يمكننا التعاون بشكل أحسن وتبادل المعلومات والاقتراحات في حرية وصراحة ومعرفة مراحل نمو التلميذ وحاجاته الانفعالية فالآباء يعرفون أبناءهم من حيث حاجاتهم المادية كنوع الأكل والقراءة وسماع الراديو ومعاملة الناس واللعب والنوم ولكنهم يعرفون بذلك جانبا واحدا من حياتهم وبزيارتهم للمدرسة واجتماعهم بالمعلمين يعرفون الجانب الآخر حين يلعبون كعضو في مجتمع أو حين يعملون معه أو يتشاجرون أو يفكرون وعلى الجملة حين يعيشون في المجتمع والآباء يعيشون مع أبنائهم في أوقات الشدة والرخاء والضعف والحاجة وتحقيق الأماني والمعلم لا يراهم في هذه الحالات المعيشية المتغيرة التي تؤثر تأثيرا كبيرا في تشكيل عواطف التلميذ واتجاهاته نحو العالم الخارجي واجتماعات الآباء والمعلمين اجتماعات شخصية ودراسة المعلم عن كثب يسد النقص عند الطرفين في معرفة كافة النواحي لتكوين صورة واضحة للتلميذ ولذلك يجب أن ينشأ في كل مدرسة نظام متكامل للتوجيه والإرشاد ويهدف هذا النظام بالفصل إلى دراسة التلميذ دراسة فردية من جميع نواحي حياته في سلوكه الاجتماعي وشخصيته ومستواه الدراسي بوجه عام ومستوى تحصيله في كل مادة على حدة فتعرف نواحي قوته وضعفه ونواحي النقص والكمال فيه وعلى ضوء ذلك ترسم الخطة لتقويته أو شحذ همته وتشجيعه ومما لا شك فيه أن المعرفة الإنسانية تتجدد باستمرار وتتطلب منا مواكبة سريعة لكل جديد والتدريب المستمر على استخدام الأدوات الرقمية الحديثة التي تسهل اكتساب المعارف وتطوير القدرات الذهنية والفكرية فالإنسان الذي يتعلم مهارة جديدة كل يوم يكتسب ثقة أكبر بنفسه ويصبح أكثر قدرة على مواجهة تحديات العصر والتفوق في مجاله المهني والأكاديمي بإتقان وإبداع لا نظير له",
  4: "تمثيلية اسبوعية رياضية عامة عظمى أظنكم لاحظت تحظي هجوم مطلوب طلبوا الجز هز ولع ولف فول طكوع طواف هزم أوسط اهلكوا كتابة سبعة هزمكن حملوا هول كهول مخترعة حدة كلى مرة رابعة عابرة مخترعة عروسة عربة الكبرى الصغرى اربعاء نؤكد يرى إن بناء المجتمعات المتقدمة يقوم على ركيزتين أساسيتين هما التعليم الراسخ والعمل الجاد المخلص فالأمم لا تنهض بالأماني المجردة وإنما تنهض بسواعد أبنائها المخلصين الذين يبذلون الغالي والنفيس في سبيل رفعة أوطانهم وإعلاء شأنها بين الأمم وقد أثبت التاريخ عبر شواهده الكثيرة أن الاستثمار في رأس المال البشري هو أعظم استثمار يمكن أن تحققه أي دولة تسعى إلى الريادة والمستقبل المشرق وإن التعليم لا يقتصر على تلقين المعارف وحفظ النظريات بل يتعداه إلى صقل المهارات وتنمية التفكير النقدي وتوسيع آفاق الخيال والإبداع لدى الأجيال الصاعدة وتعتبر مهارة الطباعة السريعة والدقيقة إحدى أهم المهارات الأساسية في عصرنا الحاضر إذ تمكن الكاتب والموظف والباحث من توثيق أفكاره وتحليل بياناته وصياغة أبحاثه بسرعة فائقة دون تشتت ذهني أو إرهاق جسدي مما يمنحه ميزة تنافسية كبرى في سوق العمل العالمي الذي يتسم بالسرعة والمنافسة الشديدة ولذا فإن التدريب اليومي المنظم والتكرار الهادف هو السبيل الأوحد لاكتساب السرعة المطلوبة والوصول إلى الإتقان الكامل حيث تصبح الأصابع كأنها تعزف على لوحة المفاتيح بتناسق تام وانسجام مطلق مع ما يدور في العقل من أفكار ورؤى خلاقة تبني الحاضر وتستشرف المستقبل بكل ثقة واقتدار وعزيمة لا تلين",
  5: "الآَمِنِينَ الآلَاتِ الآلَةُ هَزَمَكُنَّ الزَّمَانُ زَمَلَ لَزِمَ الزَّمِيلُ هَزَمَ هَزَمَهُ هَزَمَهُمْ زَفَّ جُرْمٌ مِزَاجٌ جَزَّ الآَمِنِينَ الآسْيَوِيُّونَ الآلَاتِ الآلَةِ نُؤَكِّدُ سُؤَالٌ مُؤَشِّرٌ المُؤَدِّي سُؤَالٌ بُؤْسٌ لُؤْلُؤٌ امْرُؤٌ أَبُؤُ الأَدِيبُ الأُمُّ الأَبُ الأَكْلُ الأَرْقَامُ الأَوَّلُ الآَنِسَاتُ إِنَّ اللُّغَةَ العَرَبِيَّةَ بَحْرٌ زَاخِرٌ بِالدُّرَرِ وَالأَلْفَاظِ البَدِيعَةِ، وَقَدْ حَبَاهَا اللهُ جَلَّ جَلَالُهُ جَمَالاً وَفَصَاحَةً لَا تُضَاهَى فِي أَيِّ لِسَانٍ آخَرَ. وَإِنَّ ضَبْطَ الكَلِمَاتِ بِالحَرَكَاتِ الإِعْرَابِيَّةِ كَالفَتْحَةِ وَالضَّمَّةِ وَالكَسْرَةِ وَالسُّكُونِ، مَعَ الشَّدَّةِ وَالتَّنْوِينِ، هُوَ الَّذِي يَمْنَحُ النُّصُوصَ حَيَاةً وَدِقَّةً وَيَمْنَعُ اللَّبْسَ فِي المَعَانِي وَالدَّلَالَاتِ. قَالَ الحَكِيمُ لِتِلْمِيذِهِ: يَا بُنَيَّ، اعْلَمْ أَنَّ الصَّبْرَ مِفْتَاحُ الفَرَجِ، وَأَنَّ العِلْمَ لَا يُنَالُ بِرَاحَةِ الجَسَدِ، بَلْ بِالسَّهَرِ وَالمُثَابَرَةِ وَالإِخْلَاصِ. فَمَنْ جَدَّ وَجَدَ، وَمَنْ زَرَعَ حَصَدَ، وَمَنْ سَارَ عَلَى الدَّرْبِ القَوِيمِ وَصَلَ إِلَى مُبْتَغَاهُ العَالِي. فَكُنْ ذَا هِمَّةٍ قَوِيَّةٍ وَعَزِيمَةٍ صَادِقَةٍ، وَتَعَلَّمْ أَنْ تَكُونَ كَاتِبًا حَاذِقًا، يُتْقِنُ رَسْمَ الحُرُوفِ، وَيَزِنُ الكَلِمَاتِ بِمِيزَانِ الحِكْمَةِ وَالبَيَانِ الرَّصِينِ. وَتَذَكَّرْ دَائِمًا أَنَّ الكَلِمَةَ الطَّيِّبَةَ صَدَقَةٌ، وَأَنَّ القَلَمَ أَمَانَةٌ فِي عُنُقِ حَامِلِهِ، فَلَا تَكْتُبْ بِهِ إِلَّا مَا يَسُرُّكَ أَنْ تَرَاهُ فِي صَحِيفَتِكَ يَوْمَ الحِسَابِ، وَاجْعَلْ غَايَتَكَ نَفْعَ النَّاسِ وَإِرْشَادَهُمْ إِلَى الخَيْرِ وَالحَقِّ وَالفَضِيلَةِ، فَبِذَلِكَ تَبْقَى آثَارُكَ الحَسَنَةُ خَالِدَةً عَبْرَ الأَزْمَانِ وَالدُّهُورِ.",
  6: "900 901 920 930 940 950 960 970 1 / 2 / 1995 - 2 / 3 / 1980 - 3 / 5 / 1970 400 جنيه 10 جنيه 30 ريال 5 ريال 700 دولار 8 دولارات 500 جنيه مصري و 600 ريال سعودي و300 دولار أمريكي 25 - 8 = 17 بلغ إجمالي الصادرات الوطنية لعام 2025 ما مقداره 450,000,000 دولار أمريكي محققا زيادة سنوية بلغت 12.5% مقارنة بعام 2024 حيث بلغت الإيرادات العامة 390,000,000 دولار موزعة على القطاعات التالية: القطاع الصناعي بنسبة 35% والقطاع الزراعي بنسبة 28% وقطاع التكنولوجيا والخدمات بنسبة 37% كما سجلت حركة التجارة الخارجية نموا ملحوظا حيث تم استيراد 1,200 طن من المواد الخام بقيمة 85,000,000 ريال سعودي وتصدير 3,450 حاوية بضائع مصنعة بتكلفة إجمالية قدرها 145,000,000 درهم إماراتي وفي قطاع الطاقة المتجددة بلغت قدرة المحطات الكهروضوئية 2,500 ميجاواط بتكلفة استثمارية تعادل (1,800 * 2) = 3,600 مليون دولار وبلغت نسبة الكفاءة الإنتاجية للمشروع 98.7% وتوضح التقارير المالية أن هامش الربح التشغيلي استقر عند 24.3% بعد خصم المصروفات الإدارية البالغة 15,400,000 دينار كويتي والضرائب المقدرة بـ 8.2% وفي مجال البرمجة وقواعد البيانات تم معالجة 10,000,000 سجل في زمن استجابة قياسي بلغ [0.045] ثانية مع معدل نجاح للعمليات يساوي 99.99% واستهلاك ذاكرة يعادل {RAM: 16GB, CPU: 8 Cores} مما يؤكد الكفاءة التشغيلية العالية للبنية التحتية الرقمية واستعدادها الكامل للمرحلة القادمة من التحول الذكي لعام 2026 وما بعده"
};

const ENGLISH_TESTS = {
  1: "ask all salad fall flash falls flask salad falls ask all flask alas dad glad fall salad all dad glad ask fall salad Touch typing is the ability to type without looking at the keyboard. It relies on muscle memory rather than sight. When you place your fingers on the home row keys, each finger is assigned a specific set of keys. The left hand rests naturally on A, S, D, and F, while the right hand rests on J, K, L, and semicolon. Both thumbs rest gently above the space bar. Developing good typing ergonomics begins with sitting upright with your feet flat on the floor, your wrists straight, and your elbows bent at a ninety degree angle. Do not rest your wrists heavily on the desk while typing; allow your hands to float lightly above the keys like a pianist playing the piano. Consistent practice on the home row builds the neural pathways that allow your fingers to strike the correct keys automatically. Start slowly with absolute precision, because speed is a natural byproduct of accuracy. When you make a mistake, do not panic or rush; pause, correct the error calmly, and resume your steady typing rhythm. Over time, words will begin to flow directly from your mind onto the screen without conscious thought of individual keystrokes. This effortless flow state transforms typing from a tedious chore into an enjoyable and empowering skill that boosts your productivity across every digital endeavor.",
  2: "the quick brown fox jumps over the lazy dog and runs through the quiet green valley with bright sunshine across the peaceful meadow. Learning to type with all ten fingers unlocks unprecedented speed and cognitive clarity. In our modern digital age, written communication is the primary bridge connecting human thoughts, scientific ideas, and collaborative achievements across the globe. From drafting emails and composing extensive research papers to developing complex software systems and writing creative stories, fast and accurate typing saves countless hours over a professional career. Consider the history of communication: from ancient stone carvings and handwritten manuscripts to the revolutionary invention of the printing press by Johannes Gutenberg in the fifteenth century, human beings have continually sought more efficient methods to record and distribute knowledge. The modern QWERTY keyboard layout, first designed for mechanical typewriters in the late nineteenth century to prevent metal type bars from jamming, has endured into the era of supercomputers and mobile devices. By mastering the full alphabet across the upper, home, and lower rows, your fingers become nimble instruments capable of keeping pace with the rapid stream of your thoughts.",
  3: "typing fast requires practice and accuracy keep your fingers on the home row keys without looking down at the keyboard. High performance software engineering relies on reliable abstractions, modular architecture, and rigorous automated testing. In modern computing, developers design scalable applications that handle millions of simultaneous network requests with sub millisecond latency. Writing clean code requires discipline, attention to detail, and a deep understanding of computer architecture, operating system kernels, and memory management models. When software systems are designed with clear separation of concerns and robust error handling, they can endure unpredictable operational conditions and self heal gracefully. Continual integration pipelines, static code analysis, and unit testing suites serve as safety nets that catch regressions before they reach production users. Just as an author crafts each sentence with literary care, an engineer crafts every algorithm and data structure with intentional purpose. The journey toward technical mastery is a continuous marathon of deliberate problem solving, lifelong learning, and relentless pursuit of excellence.",
  4: "professional software development combines elegant architecture strict testing and continuous integration workflows. Throughout human history, the most impactful breakthroughs have emerged from the intersection of curiosity, perseverance, and structured experimentation. Consider how the pioneers of computer science, from Ada Lovelace and Charles Babbage to Alan Turing and Grace Hopper, conceptualized the fundamental principles of universal computation long before modern silicon microchips existed. Their visionary work laid the intellectual groundwork for the information revolution that reshapes our daily lives today. Success in any complex domain is rarely the product of sudden inspiration; rather, it is forged through persistent daily practice, embracing constructive feedback, and systematically learning from failure. When faced with intricate challenges, breaking down large problems into bite sized, manageable components enables steady progress without overwhelming cognitive load. Stay patient, stay curious, and keep striving forward with unwavering dedication.",
  5: "numbers and symbols practice: 12345 67890 (25 + 75 = 100) [100% accurate] $500 #top-speed @learning-rate & persistence. Financial reporting for fiscal year 2025 demonstrated strong performance: total revenue reached $480,000,000 with a net operating profit margin of 22.4% compared to $410,000,000 in 2024. Capital expenditures included $35,500,000 invested into cloud infrastructure, high performance GPU clusters, and automated continuous delivery pipelines. In technical data engineering, JSON payloads conform to strict schema definitions: {\"status\": 200, \"latency_ms\": 14.2, \"records_processed\": 1050000, \"cache_hit_ratio\": 99.8%}. Mathematical optimization models evaluate objective functions where f(x, y) = (x * 2.5) + (y / 4.0) subject to constraints: [0 <= x <= 1000] and {y != 0}. Date formatting standards require ISO-8601 compliance: 2026-11-06T18:30:00Z. Currency conversions: 1,000 USD = 3,750 SAR = 3,670 AED = 308 KWD = 49,500 EGP. Maintaining high typing accuracy on numeric and symbolic rows requires precise finger extension without moving your hand position away from the central home row.",
  6: "final assessment speed test: excellence is never an accident; it is always the result of high intention, sincere effort, and intelligent execution. It represents the wise choice of many alternatives, choice, not chance, determines your destiny. As you complete this comprehensive speed examination, reflect on the progress you have achieved through dedicated training. Touch typing is more than a mechanical reflex; it is a direct neural interface between human intellect and the digital universe. When your typing speed exceeds sixty, seventy, or eighty words per minute with ninety-eight percent accuracy, the physical barrier between thinking and writing completely dissolves. You can capture fleeting creative thoughts, participate effortlessly in collaborative discussions, and produce polished documents with effortless confidence. Maintain your discipline, practice deliberately, and remember that true mastery is not an ultimate destination, but a lifelong standard of excellence that elevates everything you create."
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
  'ّ': { code: 'Backquote', hand: 'left', finger: 'pinky', shift: true }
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

Object.assign(ARABIC_MAPPINGS, COMMON_SYMBOLS_MAP);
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
  const map = lang === 'english' ? KEY_LABELS_ENGLISH : KEY_LABELS_ARABIC;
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
}

function updateNavLabels(lang) {
  const isEn = (lang === 'english');
  const tabLessons = document.querySelector('#nav-tab-lessons span');
  if (tabLessons) tabLessons.textContent = isEn ? 'Lessons' : 'الدروس';

  const tabTests = document.querySelector('#nav-tab-tests span');
  if (tabTests) tabTests.textContent = isEn ? 'Tests' : 'الاختبارات';

  const tabArticles = document.querySelector('#nav-tab-articles span');
  if (tabArticles) tabArticles.textContent = isEn ? 'Articles' : 'المقالات';

  const tabDictation = document.querySelector('#nav-tab-dictation span');
  if (tabDictation) tabDictation.textContent = isEn ? 'Audio Dictation' : 'الإملاء الصوتي';

  const tabGame = document.querySelector('#nav-tab-game span');
  if (tabGame) tabGame.textContent = isEn ? 'Words War' : 'حرب الكلمات';

  const exInst = document.getElementById('exercise-instruction');
  if (exInst) {
    exInst.textContent = isEn
      ? 'Start typing directly on your keyboard to launch the timer and measure your accuracy'
      : 'ابدأ بالكتابة مباشرة على لوحة المفاتيح لتشغيل المؤقت وحساب سرعتك ودقتك';
  }

  const lblHeaderRepeat = document.getElementById('lbl-header-repeat');
  if (lblHeaderRepeat) lblHeaderRepeat.textContent = isEn ? 'Repeat' : 'إعادة';

  const lblHeaderSummary = document.getElementById('lbl-header-summary');
  if (lblHeaderSummary) lblHeaderSummary.textContent = isEn ? 'Result' : 'النتيجة';

  const lblHeaderNext = document.getElementById('lbl-header-next');
  if (lblHeaderNext) lblHeaderNext.textContent = isEn ? 'Next' : 'التالي';

  const lblCompletedMsg = document.getElementById('lbl-completed-bar-msg');
  if (lblCompletedMsg) {
    lblCompletedMsg.textContent = isEn
      ? 'Exercise completed! Choose your next step:'
      : 'انتهى التمرين بنجاح! يمكنك اختيار خطوتك التالية:';
  }

  const lblInlineRepeat = document.getElementById('lbl-inline-repeat');
  if (lblInlineRepeat) lblInlineRepeat.textContent = isEn ? 'Repeat Lesson (Space)' : 'إعادة التمرين (المسافة)';

  const lblInlineSummary = document.getElementById('lbl-inline-summary');
  if (lblInlineSummary) lblInlineSummary.textContent = isEn ? 'View Result & Certificate' : 'عرض النتيجة والشهادة';

  const lblInlineNext = document.getElementById('lbl-inline-next');
  if (lblInlineNext) lblInlineNext.textContent = isEn ? 'Next Lesson (Enter)' : 'التمرين التالي (Enter)';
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
  const isEn = (lang === 'english');
  return isEn ? [
    {
      title: "Stage 1: Home Row Fundamentals",
      lessons: [
        { id: 1, title: "Lesson 1: Home Row (Basic Keys)" },
        { id: 2, title: "Lesson 2: Home Row Extension" }
      ]
    },
    {
      title: "Stage 2: Top & Bottom Rows Expansion",
      lessons: [
        { id: 3, title: "Lesson 3: Top Row (Upper Characters)" },
        { id: 4, title: "Lesson 4: Bottom Row (Lower Characters)" },
        { id: 5, title: "Lesson 5: All Rows Combined" },
        { id: 6, title: "Lesson 6: Shift Keys & Capital Letters" },
        { id: 7, title: "Lesson 7: Punctuation & Symbols" }
      ]
    },
    {
      title: "Stage 3: Numbers & Vocabulary Fluency",
      lessons: [
        { id: 8, title: "Lesson 8: Number Row Practice" },
        { id: 9, title: "Lesson 9: Short Words Fluency" },
        { id: 10, title: "Lesson 10: Sentence Building" }
      ]
    },
    {
      title: "Stage 4: Advanced Speed & Developer Symbols",
      lessons: [
        { id: 11, title: "Lesson 11: Speed Drills" },
        { id: 12, title: "Lesson 12: Comprehensive Review" },
        { id: 13, title: "Lesson 13: Brackets & Code Symbols" },
        { id: 14, title: "Lesson 14: Math Operators & Advanced Symbols" }
      ]
    }
  ] : [
    {
      title: "المرحلة الأولى: صف الارتكاز (الأساسيات)",
      lessons: [
        { id: 1, title: "الدرس 1: صف الارتكاز (أصابع اليدين)" },
        { id: 2, title: "الدرس 2: صف الارتكاز مضافاً لحرفي الألف واللام" }
      ]
    },
    {
      title: "المرحلة الثانية: الصفان العلوي والسفلي (توسيع النطاق)",
      lessons: [
        { id: 3, title: "الدرس 3: الصف العلوي (السبابة والوسطى)" },
        { id: 4, title: "الدرس 4: الصف السفلي (السبابة والوسطى)" },
        { id: 5, title: "الدرس 5: الصفان العلوي والسفلي معاً" },
        { id: 6, title: "الدرس 6: الصف العلوي (الخنصران)" },
        { id: 7, title: "الدرس 7: الصف السفلي كاملاً وجميع الصفوف" }
      ]
    },
    {
      title: "المرحلة الثالثة: الحركات والترقيم والأرقام",
      lessons: [
        { id: 8, title: "الدرس 8: الحركات والتنوين" },
        { id: 9, title: "الدرس 9: علامات الترقيم" },
        { id: 10, title: "الدرس 10: تدريب الأرقام والرموز" }
      ]
    },
    {
      title: "المرحلة الرابعة: الطلاقة الشاملة ورموز البرمجة",
      lessons: [
        { id: 11, title: "الدرس 11: تدريب شامل" },
        { id: 12, title: "الدرس 12: تدريب السرعة العالية" },
        { id: 13, title: "الدرس 13: الأقواس ورموز البرمجة" },
        { id: 14, title: "الدرس 14: العمليات الرياضية والترقيم" }
      ]
    }
  ];
}

function getCurriculumTests(lang) {
  const isEn = (lang === 'english');
  return isEn ? [
    { id: 1, title: "Test 1: Home Row Speed & Foundations" },
    { id: 2, title: "Test 2: Full Alphabet Fluency & Prose" },
    { id: 3, title: "Test 3: Rhythm, Accuracy & Expression" },
    { id: 4, title: "Test 4: Professional Typing & Analysis" },
    { id: 5, title: "Test 5: Diacritics, Punctuation & Quotes" },
    { id: 6, title: "Test 6: Numbers, Data & Final Assessment" }
  ] : [
    { id: 1, title: "اختبار 1: الارتكاز والأساسيات" },
    { id: 2, title: "اختبار 2: الحروف المشتركة وبناء الجمل" },
    { id: 3, title: "اختبار 3: الكلمات المتقدمة وبلاغة التعبير" },
    { id: 4, title: "اختبار 4: الجمل الطويلة والتحليل الأدبي" },
    { id: 5, title: "اختبار 5: التشكيل الدقيق والرموز والهمزات" },
    { id: 6, title: "اختبار 6: الأرقام والبيانات والحسابات التجارية" }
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
  const isEn = (lang === 'english');
  const stages = getCurriculumStages(lang);

  let html = `
    <div class="dropdown-search-box">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="dropdown-search-icon"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
      <input type="text" class="dropdown-search-input" placeholder="${isEn ? 'Search lessons...' : 'بحث في الدروس...'}" oninput="filterDropdownItems('dropdown-lessons', this.value)" onclick="event.stopPropagation()">
    </div>
  `;

  stages.forEach(stg => {
    html += `<div class="stage-header">${stg.title}</div>`;
    stg.lessons.forEach(l => {
      const numFormatted = l.id < 10 ? `0${l.id}` : `${l.id}`;
      const isActive = currentLessonId === l.id;
      html += `
        <div class="nav-dropdown-item ${isActive ? 'active' : ''}" data-id="${l.id}" onclick="loadLesson(${l.id})">
          <div style="display:flex; align-items:center; overflow:hidden; text-overflow:ellipsis;">
            <span class="lesson-badge">${numFormatted}</span>
            <span>${l.title}</span>
          </div>
          <svg class="item-check-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"></polyline></svg>
        </div>
      `;
    });
  });

  html += `<div class="dropdown-divider"></div>`;
  html += `
    <div class="nav-dropdown-item action-item" id="btn-weak-keys-drill" onclick="startWeakKeysDrill()">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width: 14px; height: 14px;"><circle cx="12" cy="12" r="10"></circle><circle cx="12" cy="12" r="6"></circle><circle cx="12" cy="12" r="2"></circle></svg>
      <span>${isEn ? '🎯 Smart Weak-Keys Drill...' : '🎯 تمرين نقاط الضعف الذكي...'}</span>
    </div>
  `;

  dropdown.innerHTML = html;
}

function populateTestsDropdown(lang) {
  const dropdown = document.getElementById('dropdown-tests');
  if (!dropdown) return;
  const isEn = (lang === 'english');

  let timerHtml = `
    <div class="timer-selector-bar">
      <span class="timer-label">${isEn ? '⏱️ Test Duration:' : '⏱️ مدة الاختبار الموقوت:'}</span>
      <div class="timer-chips">
        <button class="chip-btn ${testTimeLimitSeconds === 0 ? 'active' : ''}" id="chip-time-0" onclick="setTestDuration(0)">${isEn ? 'Open' : 'مفتوح'}</button>
        <button class="chip-btn ${testTimeLimitSeconds === 60 ? 'active' : ''}" id="chip-time-60" onclick="setTestDuration(60)">${isEn ? '1 Min' : '1 دقيقة'}</button>
        <button class="chip-btn ${testTimeLimitSeconds === 120 ? 'active' : ''}" id="chip-time-120" onclick="setTestDuration(120)">${isEn ? '2 Min' : '2 دقيقة'}</button>
        <button class="chip-btn ${testTimeLimitSeconds === 180 ? 'active' : ''}" id="chip-time-180" onclick="setTestDuration(180)">${isEn ? '3 Min' : '3 دقائق'}</button>
        <button class="chip-btn ${testTimeLimitSeconds === 300 ? 'active' : ''}" id="chip-time-300" onclick="setTestDuration(300)">${isEn ? '5 Min' : '5 دقائق'}</button>
      </div>
    </div>
    <div class="dropdown-divider"></div>
  `;

  const tests = getCurriculumTests(lang);

  dropdown.innerHTML = timerHtml + tests.map(t => {
    const numFormatted = t.id < 10 ? `0${t.id}` : `${t.id}`;
    const isActive = (currentLessonId === t.id && document.getElementById('nav-tab-tests')?.classList.contains('active'));
    return `
      <div class="nav-dropdown-item ${isActive ? 'active' : ''}" data-id="${t.id}" onclick="loadTest(${t.id})">
        <div style="display:flex; align-items:center;">
          <span class="lesson-badge">${numFormatted}</span>
          <span>${t.title}</span>
        </div>
        <svg class="item-check-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"></polyline></svg>
      </div>
    `;
  }).join('');
}

function populateArticlesDropdown(lang) {
  const dropdown = document.getElementById('dropdown-articles');
  if (!dropdown) return;
  const isEn = (lang === 'english');
  const articlesMap = isEn ? ENGLISH_ARTICLES : ARABIC_ARTICLES;

  let html = '';
  for (const [catKey, catItems] of Object.entries(articlesMap)) {
    for (const [idx, item] of Object.entries(catItems)) {
      const escCat = (window.DictationCore && DictationCore.escapeHtml) ? DictationCore.escapeHtml(item.category) : item.category;
      const escTitle = (window.DictationCore && DictationCore.escapeHtml) ? DictationCore.escapeHtml(item.title) : item.title;
      const escKey = (window.DictationCore && DictationCore.escapeHtml) ? DictationCore.escapeHtml(catKey) : catKey;
      html += `<div class="nav-dropdown-item btn-load-article" data-cat-key="${escKey}" data-cat-idx="${idx}"><span>${escCat}: ${escTitle}</span></div>`;
    }
  }

  // Append custom user articles
  const customArticles = getCustomArticles();
  if (customArticles.length > 0) {
    html += `<div class="dropdown-divider"></div><div class="user-dropdown-header">${isEn ? 'Custom Articles' : 'المقالات المخصصة'}</div>`;
    customArticles.forEach(item => {
      const escTitle = (window.DictationCore && DictationCore.escapeHtml) ? DictationCore.escapeHtml(item.title) : item.title;
      const escId = (window.DictationCore && DictationCore.escapeHtml) ? DictationCore.escapeHtml(item.id) : item.id;
      html += `<div class="nav-dropdown-item btn-load-custom-article" data-article-id="${escId}"><span>✨ [${isEn ? 'Custom' : 'مخصص'}] ${escTitle}</span></div>`;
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

function populateDictationDropdown(lang) {
  const dropdown = document.getElementById('dropdown-dictation');
  if (!dropdown) return;
  const isEn = (lang === 'english');
  const filtered = window.DictationCore
    ? DictationCore.filterDictationsByLanguage(storedDictations, lang)
    : storedDictations.filter(d => (d.language || '').toLowerCase() === lang);

  if (filtered.length === 0) {
    const emptyMsg = isEn ? 'No audio dictations added yet.' : 'لا توجد مقاطع إملاء صوتي مضافة حالياً.';
    const btnText = isEn ? '+ Add Audio Dictation' : '+ إضافة إملاء صوتي';
    dropdown.innerHTML = `
      <div style="padding: 12px; font-size: 13px; color: var(--text-secondary); text-align: center;">
        <p style="margin: 0 0 8px 0;">${emptyMsg}</p>
        <button class="btn btn-primary btn-sm" onclick="openSettingsModal('dictations')">${btnText}</button>
      </div>
    `;
    return;
  }

  let html = '';
  filtered.forEach((item, idx) => {
    if (window.DictationCore && DictationCore.renderDictationDropdownItemHtml) {
      html += DictationCore.renderDictationDropdownItemHtml(item, idx, isEn);
    } else {
      const prefix = isEn ? `Track ${idx + 1}` : `مقطع ${idx + 1}`;
      const titleEsc = (window.DictationCore && DictationCore.escapeHtml) ? DictationCore.escapeHtml(item.title) : item.title;
      html += `<div class="nav-dropdown-item" data-dictation-id="${item.id}"><span>${prefix}: ${titleEsc}</span></div>`;
    }
  });

  dropdown.innerHTML = html;

  dropdown.querySelectorAll('.nav-dropdown-item[data-dictation-id]').forEach(el => {
    el.addEventListener('click', () => {
      const id = el.getAttribute('data-dictation-id');
      if (id) loadDictation(id);
    });
  });
}

function toggleLanguage() {
  currentLanguage = (currentLanguage === "arabic") ? "english" : "arabic";
  updateKeyboardForLanguage(currentLanguage);
  updateNavLabels(currentLanguage);
  populateLessonsDropdown(currentLanguage);
  populateTestsDropdown(currentLanguage);
  populateArticlesDropdown(currentLanguage);
  populateDictationDropdown(currentLanguage);

  const btn = document.getElementById('btn-toggle-lang');
  if (btn) {
    btn.title = (currentLanguage === "arabic") ? "التبديل إلى الإنجليزية" : "Switch to Arabic";
  }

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
      loadLesson(currentLessonId || 1);
    }
  } else {
    loadLesson(currentLessonId || 1);
  }
}

/* ==========================================================================
   Day/Night Theme Toggle
   ========================================================================== */

function initTheme() {
  const saved = localStorage.getItem('app-theme') || 'light';
  document.documentElement.setAttribute('data-theme', saved);
  updateThemeIcon(saved);
}

function toggleTheme() {
  const current = document.documentElement.getAttribute('data-theme') || 'light';
  const next = current === 'dark' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', next);
  localStorage.setItem('app-theme', next);
  updateThemeIcon(next);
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

function loadLesson(num) {
  stopDictationAudio();
  exitGameMode();
  closeAllDropdowns();
  setActiveNavTab('nav-tab-lessons');
  currentExerciseType = 'lesson';
  currentLessonId = num;
  const isAr = currentLanguage === "arabic";
  const stages = getCurriculumStages(currentLanguage);
  let catalogTitle = null;
  for (const stg of stages) {
    const found = (stg.lessons || []).find(l => l.id === num);
    if (found && found.title) {
      catalogTitle = found.title;
      break;
    }
  }
  const titleEl = document.getElementById('exercise-title');
  if (titleEl) {
    titleEl.textContent = catalogTitle || (isAr
      ? `الدرس ${num}: تمرين تفاعلي مكثف`
      : `Lesson ${num}: Interactive Speed Drill`);
  }

  const pool = isAr ? ARABIC_LESSONS : ENGLISH_LESSONS;
  currentText = pool[num] || pool[1];
  currentTextOriginal = currentText;
  currentTextVersion++;
  resetExerciseState();
  renderExerciseText();
  updateVisualGuide();
  updateActiveDropdownItem('dropdown-lessons', num);
}

let isExerciseCompleted = false;

function setExerciseCompletedUi(completed) {
  isExerciseCompleted = Boolean(completed);
  const completedBar = document.getElementById('exercise-completed-bar');
  if (completedBar) {
    completedBar.style.display = isExerciseCompleted ? 'flex' : 'none';
  }
  const btnHeaderSummary = document.getElementById('btn-header-summary');
  if (btnHeaderSummary) {
    btnHeaderSummary.style.display = isExerciseCompleted ? 'inline-flex' : 'none';
  }
}

function resetExerciseState() {
  cursor = 0;
  totalKeystrokes = 0;
  correctKeystrokes = 0;
  errorKeystrokes = 0;
  pendingError = false;
  startTime = null;
  setExerciseCompletedUi(false);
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

  // Ensure active char is scrolled into view smoothly
  const currentSpan = container.children[cursor];
  if (currentSpan) {
    currentSpan.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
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

  const currentSpan = container.children[cursor];
  if (currentSpan) {
    currentSpan.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
  }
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
    info = map[targetChar] || map[targetChar.toLowerCase()] || { code: 'Space', hand: 'right', finger: 'thumb' };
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
  const fingerName = FINGER_NAMES_ARABIC[info.finger] || info.finger;
  const labelText = `${fingerName} (${displayChar === ' ' ? 'مسافة' : displayChar})`;

  if (info.hand === 'left') {
    if (badgeLeft) badgeLeft.textContent = labelText;
  } else {
    if (badgeRight) badgeRight.textContent = labelText;
  }
}

/* ==========================================================================
   Typing Input Engine & Real-Time Metrics
   ========================================================================== */

function handleKeystroke(charEntered, isBackspace = false) {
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
    timerInterval = setInterval(updateStatsDisplay, 1000);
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

    recordUserMistake(currentChars[cursor]);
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
  if (!char || char === ' ') return;
  const user = (profileStore && profileStore.active_user) || 'default';
  const storageKey = 'user_mistakes_' + user;
  let mistakes = {};
  try {
    const raw = localStorage.getItem(storageKey);
    if (raw) mistakes = JSON.parse(raw);
  } catch (e) {}
  mistakes[char] = (mistakes[char] || 0) + 1;
  try {
    localStorage.setItem(storageKey, JSON.stringify(mistakes));
  } catch (e) {}
}

function setTestDuration(secs) {
  testTimeLimitSeconds = secs;
  const chips = [0, 60, 120, 180, 300];
  chips.forEach(s => {
    const el = document.getElementById('chip-time-' + s);
    if (el) el.classList.toggle('active', s === secs);
  });
  resetExerciseState();
}

function updatePaceRacer(liveNetWpm, elapsedSecs) {
  const profile = getActiveProfile();
  const targetWpm = (profile && profile.target_wpm) || 30;
  const targetEl = document.getElementById('pace-target-text');
  if (targetEl) targetEl.textContent = `الهدف: ${targetWpm} ك/د`;

  const badge = document.getElementById('pace-delta-badge');
  const userMarker = document.getElementById('pace-user-marker');
  const ghostMarker = document.getElementById('pace-ghost-marker');
  const trackFill = document.getElementById('pace-track-fill');
  const userLabel = document.getElementById('pace-user-marker-val');

  if (!badge || !userMarker) return;

  if (!startTime || elapsedSecs < 3) {
    badge.className = 'pace-badge pace-badge-neutral';
    badge.textContent = 'جاري القياس...';
    if (userLabel) userLabel.textContent = '0 ك/د';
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
  if (userLabel) userLabel.textContent = `${Math.round(liveNetWpm)} ك/د`;

  const delta = Math.round(liveNetWpm - targetWpm);
  if (delta >= 0) {
    badge.className = 'pace-badge pace-badge-ahead';
    badge.textContent = `متقدم بـ +${delta} ك/د 🚀`;
  } else {
    badge.className = 'pace-badge pace-badge-behind';
    badge.textContent = `متأخر بـ ${delta} ك/د ⏱️`;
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
  const displayAccuracy = Math.round(accuracy);

  // Rating
  let rating = 'مستعد';
  if (cursor > 0) {
    if (accuracy >= 98 && netWpm >= 45) rating = 'ممتاز جداً 🌟';
    else if (accuracy >= 95 && netWpm >= 30) rating = 'جيد جداً ✨';
    else if (accuracy >= 90) rating = 'جيد 👍';
    else rating = 'يحتاج تمرين 🔄';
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
  if (elNet) elNet.textContent = `${netWpm} ك/د`;
  if (elGross) elGross.textContent = `${grossWpm} ك/د`;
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

  setExerciseCompletedUi(true);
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
  const lessonId = (isLesson || isTest) ? (currentLessonId || null) : null;
  const titleEl = document.getElementById('exercise-title');
  const lessonTitle = titleEl ? titleEl.textContent.trim() : (isTest ? 'اختبار' : 'تمرين');
  const nowIso = new Date().toISOString();
  const sessionLang = currentLanguage || 'arabic';

  const exerciseType = isTest
    ? { type: 'Test', number: lessonId || 0 }
    : { type: 'Lesson', number: lessonId || 0 };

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

  // Update store in backend via IPC strictly with { action, payload } schema
  sendIpc({
    action: "SaveSessionResult",
    payload: {
      lesson_id: lessonId,
      lesson_title: lessonTitle,
      language: sessionLang,
      date_iso: nowIso,
      wpm: grossWpm,
      net_wpm: netWpm,
      accuracy: accuracy,
      errors: errorKeystrokes,
      duration_seconds: durationSecs,
      is_test: isTest
    }
  });

  renderUserHeader();
}

/* ==========================================================================
   Summary Modal & Keyboard Shortcuts (Enter -> Next, Space -> Repeat)
   ========================================================================== */

function showSummaryModal(elapsedSecs, netWpm, grossWpm, accuracy) {
  const mins = Math.floor(elapsedSecs / 60);
  const secs = Math.floor(elapsedSecs % 60);
  const timeStr = `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  const displayAccuracy = Math.round(accuracy);

  document.getElementById('summary-time').textContent = timeStr;
  document.getElementById('summary-acc').textContent = `${displayAccuracy}%`;
  document.getElementById('summary-net-wpm').textContent = `${netWpm} ك/د`;
  document.getElementById('summary-gross-wpm').textContent = `${grossWpm} ك/د`;
  document.getElementById('summary-correct').textContent = correctKeystrokes;
  document.getElementById('summary-errors').textContent = errorKeystrokes;
  document.getElementById('summary-total').textContent = totalKeystrokes;

  let rating = 'ممتاز 🌟';
  let tip = 'أداء رائع ومتميز! استمر على هذا المستوى لترسيخ عادات الطباعة الصحيحة.';
  if (accuracy < 90) {
    rating = 'يحتاج تركيز 🎯';
    tip = 'التركيز على تقليل الأخطاء أهم من السرعة. حاول ألا تنظر إلى لوحة المفاتيح أثناء التمرين.';
  } else if (netWpm < 25) {
    rating = 'جيد ومبشر 👍';
    tip = 'بداية جيدة جداً! كرر التمرين لزيادة سرعة انسياب أصابعك على المفاتيح.';
  }

  document.getElementById('summary-rating').textContent = rating;
  document.getElementById('summary-tip').textContent = tip;

  const btnCert = document.getElementById('btn-modal-certificate');
  const profile = getActiveProfile();
  const targetWpm = (profile && profile.target_wpm) || 30;
  const isLessonOrTest = (currentExerciseType === 'lesson' || currentExerciseType === 'test') && currentLessonId > 0;
  const passed = (window.CertificateCore && window.CertificateCore.isPassingSession)
    ? window.CertificateCore.isPassingSession({ net_wpm: netWpm, accuracy: accuracy }, targetWpm)
    : (netWpm >= targetWpm && accuracy >= 90);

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
      spanEl.textContent = (currentLanguage === 'english')
        ? '🏆 Issue Achievement Certificate'
        : '🏆 إصدار شهادة الإنجاز';
    }
    if (summaryCertificateContext && summaryCertificateContext.defaultRequest) {
      btnCert.style.display = 'inline-flex';
    } else {
      btnCert.style.display = 'none';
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
  const storageKey = 'user_mistakes_' + user;
  let mistakes = {};
  try {
    const raw = localStorage.getItem(storageKey);
    if (raw) mistakes = JSON.parse(raw);
  } catch (e) {}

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
      alert(
        isEn
          ? "No mistakes recorded yet in English for this trainee! Practice some English lessons first and the system will automatically analyze your weak keys."
          : "لا توجد أخطاء مسجلة بعد في اللغة العربية لهذا المتدرب! تدرب على بعض الدروس العربية أولاً وسيقوم النظام بتحليل نقاط ضعفك تلقائياً."
      );
    }
    return false;
  }

  currentExerciseType = 'weak-keys';
  const titleEl = document.getElementById('exercise-title');
  if (titleEl) {
    titleEl.textContent = drill.title;
  }

  currentText = drill.drillText;
  currentTextOriginal = drill.drillText;
  currentTextVersion++;
  resetExerciseState();
  renderExerciseText();
  updateVisualGuide();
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

function getSwitcherLabel(req, isEn) {
  if (!req) return '';
  if (req.kind === 'course') return isEn ? 'Course Certificate' : 'شهادة إتمام الدورة';
  if (req.kind === 'stage') return isEn ? `Stage ${req.id + 1} Certificate` : `شهادة المرحلة ${req.id + 1}`;
  if (req.kind === 'lesson') return isEn ? `Lesson ${req.id} Certificate` : `شهادة الدرس ${req.id}`;
  if (req.kind === 'test') return isEn ? `Speed Test ${req.id} Certificate` : `شهادة الاختبار ${req.id}`;
  return isEn ? 'Achievements Certificate' : 'شهادة الإنجازات';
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
  const isEn = (currentLanguage === 'english');
  const catalog = buildCatalog(currentLanguage);
  const achievements = window.CertificateCore.computeAchievements(
    (profile && profile.history) || [],
    targetWpm,
    catalog,
    currentLanguage || 'arabic'
  );

  const cert = window.CertificateCore.certificateFor(achievements, effectiveRequest, catalog);
  if (!cert) return;

  const paperEl = document.getElementById('certificate-printable-area');
  if (paperEl) {
    paperEl.dir = isEn ? 'ltr' : 'rtl';
  }

  const titleEl = document.getElementById('cert-main-title');
  if (titleEl) titleEl.textContent = cert.title;

  const subtitleEl = document.getElementById('cert-subtitle');
  const targetLabel = cert.targetText || (isEn ? `Target: ${targetWpm} WPM` : `الهدف: ${targetWpm} ك/د`);
  if (subtitleEl) {
    if (cert.kind === 'course') {
      subtitleEl.textContent = isEn
        ? `Verified Completion of All 4 Touch Typing Stages (${targetLabel})`
        : `إتمام المراحل التدريبية الأربع (${targetLabel})`;
    } else if (cert.kind === 'stage') {
      subtitleEl.textContent = isEn
        ? `Verified Stage Completion Record (${targetLabel})`
        : `سجل إتمام المرحلة التدريبية بنجاح (${targetLabel})`;
    } else if (cert.kind === 'test') {
      subtitleEl.textContent = isEn
        ? `Verified Speed & Accuracy Test Record (${targetLabel})`
        : `سجل اجتياز اختبار السرعة والدقة (${targetLabel})`;
    } else if (cert.kind === 'achievements') {
      subtitleEl.textContent = isEn
        ? `Verified Trainee Progress & Achievements Summary (${targetLabel})`
        : `ملخص الإنجازات التدريبية الموثقة من سجل المتدرب (${targetLabel})`;
    } else {
      subtitleEl.textContent = isEn
        ? `Verified Lesson Pass Record (${targetLabel})`
        : `سجل اجتياز الدرس التدريبي (${targetLabel})`;
    }
  }

  const attestEl = document.getElementById('cert-attest');
  if (attestEl) {
    attestEl.textContent = isEn
      ? 'Typing Tutor certifies from recorded session data that:'
      : 'يشهد برنامج مدرب الطباعة بناءً على سجل الجلسات الفعلي بأن المتدرب:';
  }

  const nameEl = document.getElementById('cert-trainee-name');
  if (nameEl) nameEl.textContent = (profile && profile.name) || '';

  const praiseEl = document.getElementById('cert-praise');
  const metricsBand = document.getElementById('cert-metrics-band');
  const rowsContainer = document.getElementById('cert-rows-container');
  const wpmEl = document.getElementById('cert-net-wpm');
  const accEl = document.getElementById('cert-accuracy');
  const dateEl = document.getElementById('cert-date');

  const lblWpm = document.getElementById('lbl-cert-net-wpm');
  const lblAcc = document.getElementById('lbl-cert-accuracy');
  const lblDate = document.getElementById('lbl-cert-date');
  if (lblWpm) lblWpm.textContent = isEn ? 'Best Passing Speed' : 'السرعة الصافية المحققة';
  if (lblAcc) lblAcc.textContent = isEn ? 'Passing Accuracy' : 'نسبة الدقة المحققة';
  if (lblDate) lblDate.textContent = isEn ? 'Best Session Date' : 'تاريخ الجلسة الأفضل';

  const lblDept = document.getElementById('lbl-cert-dept');
  const lblSeal = document.getElementById('lbl-cert-seal');
  const lblSerial = document.getElementById('lbl-cert-serial');
  const lblPrintBtn = document.getElementById('lbl-btn-print-cert');
  const btnCloseCert = document.getElementById('btn-close-certificate');
  if (lblDept) lblDept.textContent = isEn ? 'Verified Session Record' : 'سجل الأداء الفعلي الموثق';
  if (lblSeal) lblSeal.textContent = isEn ? 'Verified' : 'موثق';
  if (lblSerial) lblSerial.textContent = isEn ? 'Certificate Serial' : 'رقم التوثيق';
  if (lblPrintBtn) lblPrintBtn.textContent = isEn ? 'Print Certificate or Save as PDF (Ctrl+P)' : 'طباعة الشهادة أو حفظ كـ PDF (Ctrl+P)';
  if (btnCloseCert) btnCloseCert.textContent = isEn ? 'Close (Esc)' : 'إغلاق (Esc)';

  const wpmUnit = isEn ? 'WPM' : 'ك/د';

  if (cert.kind === 'lesson' || cert.kind === 'test') {
    const r = cert.rows[0];
    const best = r.best || { net_wpm: r.netWpm || 0, accuracy: r.accuracy || 0, date_iso: r.date || r.firstPassDate };
    const bestDateDisp = formatCertDateDisplay(best.date_iso);
    const firstDateDisp = formatCertDateDisplay(r.firstPassDate);
    if (praiseEl) {
      const firstNote = firstDateDisp && firstDateDisp !== bestDateDisp
        ? (isEn ? ` (first passed on ${firstDateDisp})` : ` (تاريخ أول اجتياز: ${firstDateDisp})`)
        : '';
      if (cert.kind === 'lesson') {
        praiseEl.textContent = isEn
          ? `Passed ${r.title} (${r.stageTitle}) achieving ${Math.round(best.net_wpm)} ${wpmUnit} (${targetLabel}) and ${Math.round(best.accuracy * 10) / 10}% accuracy on ${bestDateDisp}${firstNote}.`
          : `اجتاز ${r.title} (${r.stageTitle}) بسرعة صافية ${Math.round(best.net_wpm)} ${wpmUnit} (${targetLabel}) ودقة ${Math.round(best.accuracy * 10) / 10}% بتاريخ ${bestDateDisp}${firstNote}.`;
      } else {
        praiseEl.textContent = isEn
          ? `Passed ${r.title} achieving ${Math.round(best.net_wpm)} ${wpmUnit} (${targetLabel}) and ${Math.round(best.accuracy * 10) / 10}% accuracy on ${bestDateDisp}${firstNote}.`
          : `اجتاز ${r.title} بسرعة صافية ${Math.round(best.net_wpm)} ${wpmUnit} (${targetLabel}) ودقة ${Math.round(best.accuracy * 10) / 10}% بتاريخ ${bestDateDisp}${firstNote}.`;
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
      praiseEl.textContent = isEn
        ? `Passed all ${cert.rows.length} lessons of this stage (${targetLabel}, minimum accuracy: 90%), completed on ${compDate}:`
        : `أتم جميع دروس هذه المرحلة (${cert.rows.length} دروس — ${targetLabel}، ودقة لا تقل عن 90%) بتاريخ ${compDate}:`;
    }
    if (metricsBand) metricsBand.style.display = 'none';
    if (wpmEl) wpmEl.textContent = '';
    if (accEl) accEl.textContent = '';
    if (dateEl) dateEl.textContent = compDate;

    if (rowsContainer) {
      const thLesson = isEn ? 'Lesson' : 'الدرس';
      const thWpm = isEn ? 'Best Session Speed' : 'سرعة الجلسة الأفضل';
      const thAcc = isEn ? 'Session Accuracy' : 'دقة الجلسة';
      const thDate = isEn ? 'Session Date (First Pass)' : 'تاريخ الجلسة (أول اجتياز)';
      const rowsHtml = cert.rows.map(r => {
        const best = r.best || { net_wpm: r.netWpm || 0, accuracy: r.accuracy || 0, date_iso: r.date || r.firstPassDate };
        const bestDate = formatCertDateDisplay(best.date_iso);
        const firstDate = formatCertDateDisplay(r.firstPassDate);
        const dateCell = (firstDate && firstDate !== bestDate) ? `${bestDate} (${firstDate})` : (bestDate || firstDate);
        return `
        <tr>
          <td>${escapeCertHtml(r.title)}</td>
          <td>${Math.round(best.net_wpm)} ${wpmUnit}</td>
          <td>${Math.round(best.accuracy * 10) / 10}%</td>
          <td>${escapeCertHtml(dateCell)}</td>
        </tr>
      `;
      }).join('');
      rowsContainer.innerHTML = `
        <table class="cert-table">
          <thead>
            <tr>
              <th>${thLesson}</th>
              <th>${thWpm}</th>
              <th>${thAcc}</th>
              <th>${thDate}</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      `;
    }
  } else if (cert.kind === 'course') {
    const compDate = formatCertDateDisplay(cert.completedDate);
    if (praiseEl) {
      praiseEl.textContent = isEn
        ? `Completed all four stages of the Touch Typing curriculum (${targetLabel}, minimum accuracy: 90%) on ${compDate}:`
        : `أتم بنجاح جميع المراحل الأربع لدورة الطباعة باللمس (${targetLabel}، ودقة لا تقل عن 90%) بتاريخ ${compDate}:`;
    }
    if (metricsBand) metricsBand.style.display = 'none';
    if (wpmEl) wpmEl.textContent = '';
    if (accEl) accEl.textContent = '';
    if (dateEl) dateEl.textContent = compDate;

    if (rowsContainer) {
      const thStage = isEn ? 'Stage' : 'المرحلة';
      const thLessons = isEn ? 'Lessons Passed' : 'الدروس المجتازة';
      const thDate = isEn ? 'Completion Date' : 'تاريخ الإتمام';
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
              <th>${thStage}</th>
              <th>${thLessons}</th>
              <th>${thDate}</th>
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
      praiseEl.textContent = isEn
        ? `Training Period: ${startDisp} → ${endDisp} | ${targetLabel} (Min Accuracy: 90%)`
        : `فترة التدريب: ${startDisp} ← ${endDisp} | ${targetLabel} (الحد الأدنى للدقة: 90%)`;
    }
    if (metricsBand) metricsBand.style.display = 'none';
    if (wpmEl) wpmEl.textContent = '';
    if (accEl) accEl.textContent = '';
    if (dateEl) dateEl.textContent = endDisp;

    if (rowsContainer) {
      const stagesHtml = (cert.stages || []).map(s => {
        const badgeText = s.completed
          ? (isEn ? `✔ Completed (${formatCertDateDisplay(s.completedDate)})` : `✔ مكتملة (${formatCertDateDisplay(s.completedDate)})`)
          : s.statusText;
        const lessonsListHtml = (s.lessons && s.lessons.length > 0)
          ? `<div class="cert-stage-lessons-list">` + s.lessons.map(l => {
              const best = l.best || { net_wpm: l.netWpm || 0, accuracy: l.accuracy || 0, date_iso: l.date || l.firstPassDate };
              const d = formatCertDateDisplay(best.date_iso || l.firstPassDate);
              return `<span class="cert-lesson-pill">${escapeCertHtml(l.title)}: ${Math.round(best.net_wpm)} ${wpmUnit} (${Math.round(best.accuracy * 10) / 10}%) — ${escapeCertHtml(d)}</span>`;
            }).join('') + `</div>`
          : '';
        return `
          <div class="cert-ach-stage-block ${s.completed ? 'is-completed' : 'is-unfinished'}">
            <div class="cert-ach-stage-header">
              <strong>${escapeCertHtml(s.title)}</strong>
              <span class="cert-ach-stage-status">${escapeCertHtml(badgeText)}</span>
            </div>
            ${lessonsListHtml}
          </div>
        `;
      }).join('');

      let testsHtml = '';
      if (cert.tests && cert.tests.length > 0) {
        const testsHeader = isEn ? 'Passed Speed Tests' : 'اختبارات السرعة المجتازة';
        const testPills = cert.tests.map(t => {
          const best = t.best || { net_wpm: t.netWpm || 0, accuracy: t.accuracy || 0, date_iso: t.date || t.firstPassDate };
          const d = formatCertDateDisplay(best.date_iso || t.firstPassDate);
          return `<span class="cert-lesson-pill">${escapeCertHtml(t.title)}: ${Math.round(best.net_wpm)} ${wpmUnit} (${Math.round(best.accuracy * 10) / 10}%) — ${escapeCertHtml(d)}</span>`;
        }).join('');
        testsHtml = `
          <div class="cert-ach-stage-block is-completed">
            <div class="cert-ach-stage-header">
              <strong>${testsHeader}</strong>
              <span class="cert-ach-stage-status">✔ ${cert.tests.length}</span>
            </div>
            <div class="cert-stage-lessons-list">${testPills}</div>
          </div>
        `;
      }

      rowsContainer.innerHTML = `<div class="cert-achievements-grid">${stagesHtml}${testsHtml}</div>`;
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
      feedback.textContent = 'يرجى إدخال عنوان مناسب للمقال.';
    }
    return;
  }
  if (!text || text.length < 15) {
    if (feedback) {
      feedback.className = 'form-feedback error';
      feedback.textContent = 'يرجى كتابة نص المقال (15 حرفاً على الأقل).';
    }
    return;
  }

  const articles = getCustomArticles();
  const newArt = {
    id: 'c_art_' + Date.now(),
    category: category,
    title: title,
    text: text,
    createdAt: new Date().toISOString()
  };
  articles.unshift(newArt);
  try {
    localStorage.setItem('custom_articles', JSON.stringify(articles));
  } catch (e) {
    if (feedback) {
      feedback.className = 'form-feedback error';
      feedback.textContent = 'تعذر الحفظ في الذاكرة المحلية.';
    }
    return;
  }

  if (titleEl) titleEl.value = '';
  if (textEl) textEl.value = '';
  if (feedback) {
    feedback.className = 'form-feedback success';
    feedback.textContent = 'تم حفظ المقال بنجاح وإضافته إلى قائمة المقالات!';
    setTimeout(() => { if (feedback) feedback.textContent = ''; }, 3000);
  }

  renderCustomArticlesList();
  populateArticlesDropdown(currentLanguage);
}

function deleteCustomArticle(id) {
  if (!confirm('هل أنت متأكد من حذف هذا المقال المخصص؟')) return;
  let articles = getCustomArticles();
  articles = articles.filter(a => a.id !== id);
  try {
    localStorage.setItem('custom_articles', JSON.stringify(articles));
  } catch (e) {}
  renderCustomArticlesList();
  populateArticlesDropdown(currentLanguage);
}

function renderCustomArticlesList() {
  const container = document.getElementById('custom-articles-list');
  if (!container) return;
  const articles = getCustomArticles();
  if (articles.length === 0) {
    container.innerHTML = '<div style="font-size: 12px; color: var(--text-secondary); padding: 8px;">لا توجد مقالات مخصصة مضافة حالياً.</div>';
    return;
  }

  if (window.DictationCore && DictationCore.renderCustomArticleRowHtml) {
    container.innerHTML = articles.map(a => DictationCore.renderCustomArticleRowHtml(a)).join('');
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
  stopDictationAudio();
  exitGameMode();
  closeAllDropdowns();
  setActiveNavTab('nav-tab-articles');
  currentExerciseType = 'custom-article';
  const titleEl = document.getElementById('exercise-title');
  if (titleEl) titleEl.textContent = `مقال مخصص: ${art.title}`;
  currentText = art.text;
  currentTextOriginal = art.text;
  resetExerciseState();
  renderExerciseText();
  updateVisualGuide();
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
  const escapedTitles = failedTitles.map(t => (window.DictationCore && DictationCore.escapeHtml) ? DictationCore.escapeHtml(t) : t).join('، ');
  banner.innerHTML = `
    <div>⚠️ <strong>تنبيه استيراد البيانات القديمة:</strong> تعذر استيراد بعض المقاطع القديمة (${escapedTitles}). يمكنك إعادة رفعها كملفات صوتية مدعومة.</div>
    <button class="btn btn-secondary btn-sm" style="padding: 2px 8px; font-size: 11px;" onclick="this.parentElement.remove()">إغلاق</button>
  `;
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
      errEl.textContent = 'المتصفح أو النظام لا يدعم التسجيل الصوتي. يمكنك استخدام ميزة رفع ملف صوتي بدلاً من ذلك.';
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
        errEl.textContent = 'تم رفض الإذن للوصول إلى الميكروفون. يرجى تفعيل إذن الميكروفون والمحاولة مجدداً.';
      } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
        errEl.textContent = 'لم يتم العثور على ميكروفون متصل بالنظام. يرجى توصيل ميكروفون أو رفع ملف صوتي.';
      } else if (name === 'NotSupportedError') {
        errEl.textContent = 'المتصفح أو النظام لا يدعم التسجيل الصوتي.';
      } else {
        errEl.textContent = 'تعذر الوصول إلى الميكروفون (' + (err.message || 'خطأ غير معروف') + '). يمكنك رفع ملف صوتي بدلاً من ذلك.';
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
        errEl.textContent = 'فشل تهيئة مسجل الصوت أو صيغة التسجيل غير مدعومة في هذا النظام.';
      }
      return;
    }

    mediaRecorder.onerror = (e) => {
      console.warn("MediaRecorder runtime error:", e);
      stopMicrophoneRecording();
      if (errEl) {
        errEl.style.display = 'block';
        errEl.textContent = 'حدث خطأ أثناء تسجيل الصوت. تم إيقاف التسجيل.';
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
      errEl.textContent = 'تعذر بدء التسجيل الصوتي.';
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
        feedback.textContent = 'يرجى تسجيل مقطع صوتي أولاً.';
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
        feedback.textContent = 'يرجى اختيار ملف صوتي (MP3 أو WAV أو OGG أو WebM).';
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
      let msg = 'بيانات الإدخال غير صالحة.';
      switch (validation.code) {
        case 'ERR_TITLE_TOO_SHORT':
          msg = 'يرجى إدخال عنوان للإملاء الصوتي (حرفان على الأقل) / Title must be at least 2 characters.';
          break;
        case 'ERR_TEXT_TOO_SHORT':
          msg = 'يرجى إدخال النص المطابق للمقطع الصوتي (10 أحرف على الأقل) / Text must be at least 10 characters.';
          break;
        case 'ERR_INVALID_LANGUAGE':
          msg = 'اللغة المحددة غير مدعومة (يجب اختيار العربية أو الإنجليزية) / Language must be arabic or english.';
          break;
        case 'ERR_AUDIO_TOO_LARGE':
          msg = 'حجم الملف الصوتي كبير جداً (الحد الأقصى 20 ميجابايت) / Audio exceeds maximum size of 20MB.';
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
          msg = 'حجم الملف الصوتي كبير جداً (تجاوز الحد الأقصى 20 ميجابايت).';
        } else if (response.status === 400) {
          msg = errJson.error || 'صيغة الصوت غير مدعومة أو بيانات الإملاء غير صالحة.';
        } else if (response.status === 500) {
          msg = errJson.error || 'تعذر حفظ الإملاء بسبب خطأ في الخادم أو أن المكتبة للقراءة فقط.';
        }
        feedback.textContent = msg || 'تعذر حفظ الإملاء الصوتي.';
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
      feedback.textContent = 'تم حفظ الإملاء الصوتي بنجاح على القرص!';
      setTimeout(() => { if (feedback) feedback.textContent = ''; }, 3000);
    }

    await refreshDictationsList();
  } catch (err) {
    console.error("Save dictation error:", err);
    if (feedback) {
      feedback.className = 'form-feedback error';
      feedback.textContent = 'حدث خطأ أثناء إرسال البيانات إلى الخادم.';
    }
  }
}

async function deleteCustomDictation(id) {
  if (!confirm('هل أنت متأكد من حذف هذا المقطع الصوتي؟')) return;
  try {
    const res = await fetch(`/api/dictations/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: getBrowserApiHeaders()
    });
    if (res.ok) {
      if (currentDictationId === id) {
        stopDictationAudio();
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
    container.innerHTML = '<div style="font-size: 12px; color: var(--text-secondary); padding: 8px;">لا توجد مقاطع إملاء صوتي محفوظة حالياً.</div>';
    return;
  }

  if (window.DictationCore && DictationCore.renderCustomDictationRowHtml) {
    container.innerHTML = storedDictations.map(d => DictationCore.renderCustomDictationRowHtml(d)).join('');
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
  try {
    const saved = localStorage.getItem('key_sound');
    if (saved && ['mechanical', 'typewriter', 'soft', 'mute'].includes(saved)) {
      currentSoundType = saved;
      isSoundEnabled = (saved !== 'mute');
    }
  } catch (e) {}
  syncSoundUi();
}

function changeSoundType(val) {
  currentSoundType = val;
  try {
    localStorage.setItem('key_sound', val);
  } catch (e) {}
  isSoundEnabled = (val !== 'mute');
  syncSoundUi();
  if (isSoundEnabled) {
    playSound('click');
  }
}

function togglePaceRacerVisibility(visible) {
  isPaceRacerVisible = visible;
  const bar = document.getElementById('pace-racer-bar');
  if (bar) bar.style.display = visible ? 'flex' : 'none';
}

function toggleAutoNext(enabled) {
  isAutoNextEnabled = enabled;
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
  if (currentExerciseType === 'dictation' || document.getElementById('nav-tab-dictation')?.classList.contains('active')) {
    const filtered = window.DictationCore
      ? DictationCore.filterDictationsByLanguage(storedDictations, currentLanguage)
      : storedDictations.filter(d => (d.language || '').toLowerCase() === currentLanguage);
    if (filtered.length > 0) {
      const currIdx = filtered.findIndex(d => d.id === currentDictationId);
      const nextIdx = currIdx !== -1 ? (currIdx + 1) % filtered.length : 0;
      loadDictation(filtered[nextIdx].id);
    }
    return;
  }
  if (currentExerciseType === 'article' || currentExerciseType === 'custom-article' || document.getElementById('nav-tab-articles')?.classList.contains('active')) {
    const articlesSource = (currentLanguage === 'english') ? ENGLISH_ARTICLES : ARABIC_ARTICLES;
    const catKeys = Object.keys(articlesSource);
    loadArticle(catKeys[0], Object.keys(articlesSource[catKeys[0]])[0]);
    return;
  }
  if (currentExerciseType === 'test' || document.getElementById('nav-tab-tests')?.classList.contains('active')) {
    let nextTest = (currentLessonId || 1) + 1;
    const maxTests = currentLanguage === 'arabic' ? Object.keys(ARABIC_TESTS).length : Object.keys(ENGLISH_TESTS).length;
    if (nextTest > maxTests) nextTest = 1;
    loadTest(nextTest);
    return;
  }
  let nextLesson = (currentLessonId || 1) + 1;
  const maxLessons = currentLanguage === 'arabic' ? Object.keys(ARABIC_LESSONS).length : Object.keys(ENGLISH_LESSONS).length;
  if (nextLesson > maxLessons) nextLesson = 1;
  loadLesson(nextLesson);
}

function nextLesson() {
  goToNextLesson();
}

function repeatCurrentLesson() {
  closeSummaryModal();
  if (currentExerciseType === 'dictation' || document.getElementById('nav-tab-dictation')?.classList.contains('active')) {
    loadDictation(currentDictationId);
    return;
  }
  if (currentExerciseType === 'article' || currentExerciseType === 'custom-article' || currentExerciseType === 'weak-keys' || document.getElementById('nav-tab-articles')?.classList.contains('active')) {
    currentText = currentTextOriginal || currentText;
    resetExerciseState();
    renderExerciseText();
    updateVisualGuide();
    return;
  }
  if (currentExerciseType === 'test' || document.getElementById('nav-tab-tests')?.classList.contains('active')) {
    loadTest(currentLessonId || 1);
    return;
  }
  loadLesson(currentLessonId || 1);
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
  stopDictationAudio();
  exitGameMode();
  closeAllDropdowns();
  setActiveNavTab('nav-tab-tests');
  currentExerciseType = 'test';
  currentLessonId = num;
  const isAr = currentLanguage === 'arabic';
  const tests = getCurriculumTests(currentLanguage);
  const foundTest = (tests || []).find(t => t.id === num);
  const titleEl = document.getElementById('exercise-title');
  if (titleEl) {
    titleEl.textContent = (foundTest && foundTest.title) || (isAr 
      ? `اختبار ${num}: تدريب قياس السرعة والدقة`
      : `Test ${num}: Speed & Accuracy Assessment`);
  }
  const pool = isAr ? ARABIC_TESTS : ENGLISH_TESTS;
  currentText = pool[num] || pool[1];
  currentTextOriginal = currentText;
  resetExerciseState();
  renderExerciseText();
  updateVisualGuide();
  updateActiveDropdownItem('dropdown-tests', num);
}

function loadArticle(cat, idx) {
  stopDictationAudio();
  exitGameMode();
  closeAllDropdowns();
  setActiveNavTab('nav-tab-articles');
  currentExerciseType = 'article';
  const isEn = (currentLanguage === 'english');
  const articlesSource = isEn ? ENGLISH_ARTICLES : ARABIC_ARTICLES;
  const catObj = articlesSource[cat] || articlesSource[Object.keys(articlesSource)[0]];
  const art = catObj[idx] || catObj[Object.keys(catObj)[0]] || { 
    title: isEn ? "General Article" : "مقال عام", 
    category: isEn ? "Culture" : "ثقافة", 
    text: isEn ? "Knowledge is the true foundation of human civilization and progress." : "العلم أساس التقدم والحضارة وبناء المجتمعات القوية." 
  };
  const titleEl = document.getElementById('exercise-title');
  if (titleEl) {
    titleEl.textContent = isEn ? `Article (${art.category}): ${art.title}` : `مقال (${art.category}): ${art.title}`;
  }
  currentText = art.text;
  resetExerciseState();
  renderExerciseText();
  updateVisualGuide();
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
    if (labelToggle) labelToggle.textContent = 'إيقاف مؤقت';
    if (eq) eq.classList.add('playing');
  } else {
    if (iconPlay) iconPlay.style.display = 'block';
    if (iconPause) iconPause.style.display = 'none';
    if (labelToggle) labelToggle.textContent = 'تشغيل';
    if (eq) eq.classList.remove('playing');
  }
}

let dictationAbortController = null;
let dictationPlayToken = 0;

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
  if (labelTrack) labelTrack.textContent = `جاري تشغيل: ${title}`;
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
    if (labelTrack) labelTrack.textContent = `تعذر تشغيل الصوت (${title})`;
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
    const dict = storedDictations.find(d => d.id === currentDictationId) || storedDictations[0];
    if (dict) {
      playDictationTrack(`/api/dictations/${encodeURIComponent(dict.id)}/audio`, dict.title);
    }
    return;
  }
  if (dictationAudio.paused) {
    dictationAudio.play().catch(e => console.warn(e));
  } else {
    dictationAudio.pause();
  }
}

function replayDictationAudio() {
  if (!dictationAudio) {
    const dict = storedDictations.find(d => d.id === currentDictationId) || storedDictations[0];
    if (dict) {
      playDictationTrack(`/api/dictations/${encodeURIComponent(dict.id)}/audio`, dict.title);
    }
    return;
  }
  dictationAudio.currentTime = 0;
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
  stopDictationAudio();
  exitGameMode();
  closeAllDropdowns();
  setActiveNavTab('nav-tab-dictation');
  currentExerciseType = 'dictation';

  const dict = storedDictations.find(d => d.id === id);
  if (!dict) return;

  currentDictationId = id;
  const isEn = (currentLanguage === 'english');
  const titleEl = document.getElementById('exercise-title');
  if (titleEl) {
    titleEl.textContent = isEn ? `Audio Dictation: ${dict.title}` : `إملاء صوتي: ${dict.title}`;
  }
  currentText = dict.text;
  currentTextOriginal = dict.text;
  resetExerciseState();
  renderExerciseText();
  updateVisualGuide();
  playDictationTrack(`/api/dictations/${encodeURIComponent(dict.id)}/audio`, dict.title);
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

function changeFont(fontName) {
  document.documentElement.style.setProperty('--font-main', `'${fontName}', sans-serif`);
  const stream = document.getElementById('text-display');
  if (stream) stream.style.fontFamily = `'${fontName}', sans-serif`;
}

function adjustFontSize(delta) {
  currentFontSize = Math.min(42, Math.max(16, currentFontSize + delta));
  const stream = document.getElementById('text-display');
  if (stream) stream.style.fontSize = `${currentFontSize}px`;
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
  syncSoundUi();
  if (isSoundEnabled) {
    playSound('click');
  }
}

/* ==========================================================================
   Keyboard Input Event Listener
   ========================================================================== */

let pendingKeypressCollector = null;
let lastHandledKeydownCode = null;

function flushPendingKeypressCollector() {
  if (!pendingKeypressCollector) return;
  const collector = pendingKeypressCollector;
  pendingKeypressCollector = null;
  if (collector.timer) {
    clearTimeout(collector.timer);
    collector.timer = null;
  }
  if (!collector.chars || collector.chars.length === 0) return;

  const strokes = (window.TypingCore && typeof window.TypingCore.combineCollectedKeypressChars === 'function')
    ? window.TypingCore.combineCollectedKeypressChars(collector.chars)
    : (() => {
        const joined = collector.chars.join('');
        return ['لا', 'لآ', 'لإ', 'لأ'].includes(joined) ? [joined] : collector.chars.slice();
      })();

  for (const stroke of strokes) {
    handleKeystroke(stroke, false);
  }
}

function setupKeyboardListener() {
  window.addEventListener('keydown', (e) => {
    flushPendingKeypressCollector();
    lastHandledKeydownCode = null;

    // 1. If summary modal is open, intercept Enter, Space, and Escape
    const modalSummary = document.getElementById('modal-summary');
    if (modalSummary && modalSummary.style.display !== 'none') {
      if (e.key === 'Enter') {
        e.preventDefault();
        goToNextLesson();
        return;
      } else if (e.key === ' ' || e.code === 'Space') {
        e.preventDefault();
        repeatCurrentLesson();
        return;
      } else if (e.key === 'Escape') {
        e.preventDefault();
        closeSummaryModal();
        return;
      }
    }

    // 2. If any other modal is open, allow normal modal typing / Escape
    const modalAdd = document.getElementById('modal-add-user');
    const modalAnalytics = document.getElementById('modal-analytics');
    const modalSettings = document.getElementById('modal-settings');
    const modalCert = document.getElementById('modal-certificate');
    if ((modalAdd && modalAdd.style.display !== 'none') || 
        (modalAnalytics && modalAnalytics.style.display !== 'none') ||
        (modalSettings && modalSettings.style.display !== 'none') ||
        (modalCert && modalCert.style.display !== 'none')) {
      if (e.key === 'Escape') {
        closeAddUserModal();
        closeAnalyticsModal();
        closeSettingsModal();
        closeCertificateModal();
      }
      return;
    }

    // 3. If Words War game mode is active, do not intercept typing so game-word-input functions normally
    const gameCont = document.getElementById('game-container');
    if (gameCont && gameCont.style.display !== 'none') {
      if (e.key === 'Escape') {
        exitGameMode();
      }
      return;
    }

    // 4. If any dropdown menu is open, handle navigation & selection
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

    // 5. Ignore control combinations
    if (e.ctrlKey || e.altKey || e.metaKey) return;

    // 6. If current exercise is already completed (inactive screen after closing summary modal),
    // allow Enter (next lesson) and Space (repeat lesson) directly!
    if (isExerciseCompleted) {
      if (e.key === 'Enter') {
        e.preventDefault();
        goToNextLesson();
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
      handleKeystroke(null, true);
      return;
    }

    // 7. Windows Arabic 101 Lam-Alef key (KeyB) emits keydown key="Unidentified" followed by two keypress events ("ل" then "ا"/"آ"/"إ"/"أ").
    // Do NOT call preventDefault on keydown here so the browser/WebView2 dispatches the subsequent keypress events.
    const shouldCollect = (window.TypingCore && typeof window.TypingCore.shouldCollectKeypressForKeydown === 'function')
      ? window.TypingCore.shouldCollectKeypressForKeydown(e)
      : (e.key === 'Unidentified');

    if (shouldCollect) {
      pendingKeypressCollector = {
        code: e.code || '',
        chars: [],
        timer: setTimeout(flushPendingKeypressCollector, 25)
      };
      return;
    }

    const resolvedKey = resolveInputKeyForExercise(e);

    // Typing character: accept single code points or Lam-Alef ligatures
    const isLamAlef = (window.TypingCore && window.TypingCore.LAM_ALEF_KEYS)
      ? window.TypingCore.LAM_ALEF_KEYS.includes(resolvedKey)
      : ['لا', 'لآ', 'لإ', 'لأ'].includes(resolvedKey);

    if (Array.from(resolvedKey).length === 1 || isLamAlef) {
      lastHandledKeydownCode = e.code || '__handled__';
      e.preventDefault();
      handleKeystroke(resolvedKey, false);
    }
  });

  window.addEventListener('keypress', (e) => {
    if (!pendingKeypressCollector) {
      if (lastHandledKeydownCode) {
        e.preventDefault();
      }
      return;
    }
    if (pendingKeypressCollector.code && e.code && e.code !== pendingKeypressCollector.code) {
      flushPendingKeypressCollector();
      return;
    }
    const ch = (typeof e.key === 'string' && e.key.length > 0 && e.key !== 'Unidentified')
      ? e.key
      : (typeof e.charCode === 'number' && e.charCode > 0 ? String.fromCodePoint(e.charCode) : '');
    if (ch) {
      e.preventDefault();
      pendingKeypressCollector.chars.push(ch);
      const combined = (window.TypingCore && typeof window.TypingCore.combineCollectedKeypressChars === 'function')
        ? window.TypingCore.combineCollectedKeypressChars(pendingKeypressCollector.chars)
        : [];
      const lamAlefList = (window.TypingCore && window.TypingCore.LAM_ALEF_KEYS)
        ? window.TypingCore.LAM_ALEF_KEYS
        : ['لا', 'لآ', 'لإ', 'لأ'];
      if (combined.length === 1 && lamAlefList.includes(combined[0])) {
        flushPendingKeypressCollector();
      }
    }
  });

  window.addEventListener('keyup', (e) => {
    lastHandledKeydownCode = null;
    if (pendingKeypressCollector) {
      if (!pendingKeypressCollector.code || !e.code || e.code === pendingKeypressCollector.code) {
        flushPendingKeypressCollector();
      }
    }
  });
}

function resolveInputKeyForExercise(e) {
  if (!e) return '';
  syncCurrentChars();
  const expected = (currentChars && cursor < currentChars.length) ? currentChars[cursor] : '';
  const nextExpected = (currentChars && cursor + 1 < currentChars.length) ? currentChars[cursor + 1] : '';

  if (window.TypingCore && typeof window.TypingCore.resolveInputKeyForExercise === 'function') {
    return window.TypingCore.resolveInputKeyForExercise({
      key: e.key || '',
      code: e.code || '',
      shiftKey: !!e.shiftKey,
      currentLanguage,
      expected,
      nextExpected,
      keyLabelsArabic: KEY_LABELS_ARABIC,
      keyLabelsEnglish: KEY_LABELS_ENGLISH
    });
  }

  const rawKey = e.key || '';
  const code = e.code || '';
  if (rawKey === ' ' || code === 'Space') return ' ';

  const expectedPair = expected + nextExpected;

  const lamAlefList = (window.TypingCore && window.TypingCore.LAM_ALEF_KEYS)
    ? window.TypingCore.LAM_ALEF_KEYS
    : ['لا', 'لآ', 'لإ', 'لأ'];

  if (rawKey === expected || (lamAlefList.includes(rawKey) && rawKey === expectedPair)) {
    return rawKey;
  }

  const isArabicChar = (str) => /[\u0600-\u06FF]/.test(str);
  const isAsciiPrintable = (str) => str.length === 1 && str >= ' ' && str <= '~';

  // If the exercise is in English (or expects an ASCII char) but the OS keyboard layout is set to Arabic:
  // map the physical key code (e.code + e.shiftKey) to the English QWERTY character.
  if ((currentLanguage === 'english' || isAsciiPrintable(expected)) && isArabicChar(rawKey)) {
    const enLabels = KEY_LABELS_ENGLISH[code];
    if (enLabels) {
      if (code.startsWith('Key')) {
        return e.shiftKey ? enLabels[0].toUpperCase() : enLabels[0].toLowerCase();
      }
      return e.shiftKey ? (enLabels[1] || enLabels[0]) : enLabels[0];
    }
  }

  // If the exercise is in Arabic (and expects an Arabic char) but the OS keyboard layout is set to English:
  // map the physical key code (e.code + e.shiftKey) to the Arabic keyboard character.
  if (currentLanguage === 'arabic' && isArabicChar(expected) && isAsciiPrintable(rawKey)) {
    const arLabels = KEY_LABELS_ARABIC[code];
    if (arLabels) {
      return e.shiftKey ? (arLabels[1] || arLabels[0]) : arLabels[0];
    }
  }

  // Eastern Arabic numerals (٠-٩) vs Western digits (0-9) on physical Digit0..Digit9 keys
  if (!e.shiftKey && code.startsWith('Digit')) {
    const arLabels = KEY_LABELS_ARABIC[code];
    const enLabels = KEY_LABELS_ENGLISH[code];
    if (arLabels && arLabels[0] === expected) return expected;
    if (enLabels && enLabels[0] === expected) return expected;
  }

  return rawKey;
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
   Words War Game Mode (حرب الكلمات)
   ========================================================================== */

let gameInterval = null;
let gameWords = [];
let gameScore = 0;
let gameWave = 1;
let gameLives = 3;
let lastWordSpawn = 0;

const ARABIC_GAME_WORDS = [
  "قلم", "كتاب", "علم", "نور", "عمل", "صبر", "طموح", "هدف", "حكمة", "وفاء",
  "صدق", "عدل", "سلام", "وطن", "سماء", "بحر", "شمس", "قمر", "نجم", "فجر",
  "حياة", "أمل", "قوة", "فكر", "إبداع", "نجاح", "تفوق", "نشاط", "حاسوب", "لوحة",
  "صوت", "طريق", "حلم", "زمن", "خير", "عزم", "رؤية", "نهضة", "نصر", "أمان"
];

const ENGLISH_GAME_WORDS = [
  "code", "data", "byte", "file", "disk", "type", "fast", "gold", "tree", "star",
  "home", "game", "flow", "mind", "path", "read", "work", "time", "hand", "line",
  "word", "keys", "pace", "grow", "task", "core", "test", "view", "play", "hero",
  "plan", "safe", "true", "bold", "wave", "peak", "beam", "form", "unit", "sync"
];

function startGameMode() {
  stopDictationAudio();
  const workspace = document.getElementById('main-workspace');
  if (workspace) workspace.style.display = 'none';

  const statsBar = document.querySelector('.stats-bar');
  if (statsBar) statsBar.style.display = 'none';

  const gameCont = document.getElementById('game-container');
  if (gameCont) {
    gameCont.style.display = 'flex';
  }

  gameScore = 0;
  gameWave = 1;
  gameLives = 3;
  gameWords = [];
  lastWordSpawn = Date.now();

  document.getElementById('game-score').textContent = '0';
  document.getElementById('game-wave').textContent = '1';
  document.getElementById('game-lives').textContent = '❤️❤️❤️';

  const input = document.getElementById('game-word-input');
  if (input) {
    input.value = '';
    const isEn = (currentLanguage === 'english');
    input.placeholder = isEn 
      ? 'Type the falling word here and press Space or Enter...' 
      : 'اكتب الكلمة الساقطة هنا ثم اضغط Space أو Enter...';
    input.style.direction = isEn ? 'ltr' : 'rtl';
    setTimeout(() => input.focus(), 150);
    input.onkeydown = handleGameInput;
  }

  const canvas = document.getElementById('game-canvas-area');
  if (canvas) canvas.innerHTML = '';

  if (gameInterval) clearInterval(gameInterval);
  gameInterval = setInterval(gameLoop, 50);

  setTimeout(() => {
    const c = document.getElementById('game-canvas-area');
    if (c) spawnGameWord(c, c.clientWidth);
  }, 150);
}

function startWordsWar() {
  closeAllDropdowns();
  setActiveNavTab('nav-tab-game');
  startGameMode();
}

function exitGameMode() {
  if (gameInterval) {
    clearInterval(gameInterval);
    gameInterval = null;
  }
  const gameCont = document.getElementById('game-container');
  if (gameCont) gameCont.style.display = 'none';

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
    const typed = this.value.trim();
    this.value = '';
    if (!typed) return;

    // Check if matches any active falling word (case-insensitive for English, exact for Arabic)
    const isEn = (currentLanguage === 'english');
    const matchIdx = gameWords.findIndex(w => {
      if (isEn) {
        return w.text.toLowerCase() === typed.toLowerCase();
      }
      return w.text === typed;
    });

    if (matchIdx !== -1) {
      const matched = gameWords[matchIdx];
      if (matched.el && matched.el.parentNode) {
        matched.el.parentNode.removeChild(matched.el);
      }
      gameWords.splice(matchIdx, 1);
      gameScore += 10 * gameWave;
      document.getElementById('game-score').textContent = gameScore;
      playSound('success');

      // Wave progression every 50 points
      if (gameScore >= gameWave * 50) {
        gameWave++;
        document.getElementById('game-wave').textContent = gameWave;
        playSound('level');
      }
    } else {
      playSound('error');
    }
  }
}

function gameLoop() {
  const now = Date.now();
  const canvas = document.getElementById('game-canvas-area');
  if (!canvas) return;

  const canvasHeight = canvas.clientHeight;
  // If the battleground has not yet finished its layout pass, do not proceed with collisions
  if (!canvasHeight || canvasHeight < 100) return;

  const canvasWidth = canvas.clientWidth || 800;

  // Spawn new word according to wave cadence
  const spawnCadence = Math.max(2200 - (gameWave * 120), 900);
  if (now - lastWordSpawn > spawnCadence) {
    lastWordSpawn = now;
    spawnGameWord(canvas, canvasWidth);
  }

  // Update words positions
  const speed = 1.0 + (gameWave * 0.25);
  for (let i = gameWords.length - 1; i >= 0; i--) {
    const w = gameWords[i];
    w.top += speed;
    if (w.el) {
      w.el.style.top = `${w.top}px`;
    }

    // Reached bottom - only evaluate if word actually crosses the bottom of the visible canvas
    if (w.top >= (canvasHeight - 50)) {
      if (w.el && w.el.parentNode) {
        w.el.parentNode.removeChild(w.el);
      }
      gameWords.splice(i, 1);
      gameLives--;
      playSound('error');
      updateGameLives();

      if (gameLives <= 0) {
        endGame();
        return;
      }
    }
  }
}

function spawnGameWord(canvas, canvasWidth) {
  const isEn = (currentLanguage === 'english');
  const dictionary = isEn ? ENGLISH_GAME_WORDS : ARABIC_GAME_WORDS;
  const wordText = dictionary[Math.floor(Math.random() * dictionary.length)];
  const el = document.createElement('div');
  el.className = 'falling-word-card';
  el.textContent = wordText;

  const width = canvasWidth || canvas.clientWidth || 800;
  const maxLeft = Math.max(width - 160, 20);
  const left = Math.floor(Math.random() * maxLeft) + 10;
  el.style.left = `${left}px`;
  el.style.top = `0px`;

  canvas.appendChild(el);
  gameWords.push({ text: wordText, el, top: 0 });
}

function updateGameLives() {
  let hearts = '';
  for (let i = 0; i < gameLives; i++) hearts += '❤️';
  document.getElementById('game-lives').textContent = hearts || ((currentLanguage === 'english') ? '💀 Out of Lives' : '💀 انتهت المحاولات');
}

function endGame() {
  if (gameInterval) clearInterval(gameInterval);
  gameInterval = null;
  const isEn = (currentLanguage === 'english');
  const msg = isEn
    ? `Game Over! Your total score: ${gameScore}`
    : `انتهت اللعبة! مجموع نقاطك: ${gameScore}`;
  setTimeout(() => {
    alert(msg);
    exitGameMode();
  }, 100);
}

/* ==========================================================================
   Application Lifecycle Initialization
   ========================================================================== */

window.addEventListener('DOMContentLoaded', () => {
  initTheme();
  initProfileStore();
  initSoundPreference();
  preloadSoundSamples();
  updateNavLabels('arabic');
  populateLessonsDropdown('arabic');
  populateTestsDropdown('arabic');
  populateArticlesDropdown('arabic');
  populateDictationDropdown('arabic');
  refreshDictationsList();
  migrateLegacyDictations().then(() => {
    refreshDictationsList();
  });
  updateActiveDropdownItem('dropdown-lessons', currentLessonId || 1);
  renderExerciseText();
  updateVisualGuide();
  setupKeyboardListener();
  setupGlobalClickHandlers();
  setupExerciseActionButtons();
});

function setupExerciseActionButtons() {
  const bindClick = (id, fn) => {
    const el = document.getElementById(id);
    if (el) el.addEventListener('click', fn);
  };
  bindClick('btn-header-repeat', repeatCurrentLesson);
  bindClick('btn-inline-repeat', repeatCurrentLesson);
  bindClick('btn-header-next', goToNextLesson);
  bindClick('btn-inline-next', goToNextLesson);
  bindClick('btn-header-summary', reopenSummaryModal);
  bindClick('btn-inline-summary', reopenSummaryModal);
  bindClick('btn-analytics-certificate', openAchievementsCertificateFromAnalytics);
}
