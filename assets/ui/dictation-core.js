/**
 * dictation-core.js - Pure business logic for audio dictations & UI escaping
 * Reusable across Browser and Node.js test runners
 */
(function (root) {
'use strict';

const MAX_AUDIO_BYTES = 20 * 1024 * 1024; // 20 MB

const ARABIC_UNICODE_REGEX = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/;

function escapeHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function detectLanguageFromText(text) {
  if (!text || typeof text !== 'string') return 'english';
  return ARABIC_UNICODE_REGEX.test(text) ? 'arabic' : 'english';
}

function validateDictationInput({ title, text, language, sizeBytes }) {
  const trimmedTitle = (title || '').trim();
  if (trimmedTitle.length < 2) {
    return {
      valid: false,
      code: 'ERR_TITLE_TOO_SHORT'
    };
  }

  const trimmedText = (text || '').trim();
  if (trimmedText.length < 10) {
    return {
      valid: false,
      code: 'ERR_TEXT_TOO_SHORT'
    };
  }

  const normLang = (language || '').trim().toLowerCase();
  if (normLang !== 'arabic' && normLang !== 'english') {
    return {
      valid: false,
      code: 'ERR_INVALID_LANGUAGE'
    };
  }

  if (sizeBytes !== undefined && sizeBytes > MAX_AUDIO_BYTES) {
    return {
      valid: false,
      code: 'ERR_AUDIO_TOO_LARGE'
    };
  }

  return { valid: true };
}

function filterDictationsByLanguage(dictationsList, currentLanguage) {
  if (!Array.isArray(dictationsList)) return [];
  const targetLang = (currentLanguage || 'arabic').toLowerCase();
  return dictationsList.filter(d => (d.language || '').toLowerCase() === targetLang);
}

const ALLOWED_PLAYBACK_RATES = [1, 0.9, 0.8, 0.75];

function normalizePlaybackRate(x) {
  if (typeof x !== 'number' || Number.isNaN(x) || x <= 0) {
    return 1;
  }
  if (x < 0.75) {
    return 0.75;
  }
  if (x > 1) {
    return 1;
  }
  let closest = ALLOWED_PLAYBACK_RATES[0];
  let minDiff = Math.abs(x - closest);
  for (let i = 1; i < ALLOWED_PLAYBACK_RATES.length; i++) {
    const rate = ALLOWED_PLAYBACK_RATES[i];
    const diff = Math.abs(x - rate);
    if (diff < minDiff) {
      minDiff = diff;
      closest = rate;
    }
  }
  return closest;
}

function mergeDictationLists(samples, userList, trainingLanguage, showSamples = true) {
  const normLang = (trainingLanguage || 'arabic').trim().toLowerCase();
  const result = [];

  if (Boolean(showSamples) && Array.isArray(samples)) {
    for (const s of samples) {
      if (s && typeof s === 'object' && (s.language || '').trim().toLowerCase() === normLang) {
        result.push({
          ...s,
          isSample: true
        });
      }
    }
  }

  if (Array.isArray(userList)) {
    const matchingUsers = userList.filter(u =>
      u && typeof u === 'object' && (u.language || '').trim().toLowerCase() === normLang
    );
    // Sort newest first by created_at (ISO date string comparison)
    matchingUsers.sort((a, b) => {
      const dateA = a.created_at ? new Date(a.created_at).getTime() : 0;
      const dateB = b.created_at ? new Date(b.created_at).getTime() : 0;
      return dateB - dateA;
    });

    for (const u of matchingUsers) {
      result.push({
        ...u,
        isSample: false
      });
    }
  }

  return result;
}

function getPendingMigrations(customDictations) {
  if (!Array.isArray(customDictations)) return [];
  return customDictations.map(item => {
    const lang = item.language || detectLanguageFromText(item.text || '');
    return {
      id: item.id,
      legacy_id: item.id,
      title: item.title || '',
      text: item.text || '',
      language: lang,
      audioDataUrl: item.audioDataUrl || ''
    };
  });
}

function removeMigratedDictation(list, id) {
  if (!Array.isArray(list)) return [];
  return list.filter(item => item.id !== id && item.legacy_id !== id);
}

function decodeDataUrlToUint8Array(dataUrl) {
  if (!dataUrl || typeof dataUrl !== 'string') {
    return new Uint8Array(0);
  }
  const commaIdx = dataUrl.indexOf(',');
  const base64 = commaIdx !== -1 ? dataUrl.slice(commaIdx + 1) : dataUrl;

  if (typeof Buffer !== 'undefined') {
    try {
      return new Uint8Array(Buffer.from(base64, 'base64'));
    } catch (_) {
      return new Uint8Array(0);
    }
  }

  try {
    const binaryString = atob(base64);
    const len = binaryString.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
      bytes[i] = binaryString.charCodeAt(i);
    }
    return bytes;
  } catch (_) {
    return new Uint8Array(0);
  }
}

function encodeDictationPayload(metadata, audioBytes) {
  const metaStr = JSON.stringify(metadata);
  const metaBytes = new TextEncoder().encode(metaStr);
  const metaLen = metaBytes.length;

  const totalLen = 4 + metaLen + audioBytes.length;
  const payload = new Uint8Array(totalLen);
  const view = new DataView(payload.buffer, payload.byteOffset, payload.byteLength);

  // 4-byte big-endian metadata length
  view.setUint32(0, metaLen, false);
  payload.set(metaBytes, 4);
  payload.set(audioBytes, 4 + metaLen);

  return payload;
}

function getTranslator(customT) {
  if (typeof customT === 'function') return customT;
  if (typeof globalThis !== 'undefined' && typeof globalThis.t === 'function') return globalThis.t;
  if (typeof window !== 'undefined' && typeof window.t === 'function') return window.t;
  return (k) => k;
}

function renderDictationDropdownItemHtml(item, idx, isEn) {
  const prefix = isEn ? `Track ${idx + 1}` : `مقطع ${idx + 1}`;
  return `<div class="nav-dropdown-item" data-dictation-id="${escapeHtml(item.id)}"><span>${prefix}: ${escapeHtml(item.title)}</span></div>`;
}

function renderCustomDictationRowHtml(d, customT) {
  const t = getTranslator(customT);
  const langLabel = d.language === 'english'
    ? (t('common.language_english') || 'English')
    : (t('common.language_arabic') || 'العربية');
  const sizeKb = ((d.size_bytes || 0) / 1024).toFixed(1);
  const practiceLabel = t('common.practice') || 'تدرب الآن';
  const deleteLabel = t('common.delete') || 'حذف';
  return `
    <div class="custom-item-row">
      <div>
        <span class="custom-item-title">${escapeHtml(d.title)}</span>
        <span class="custom-item-meta">(${langLabel} - ${sizeKb} KB)</span>
      </div>
      <div style="display: flex; gap: 6px;">
        <button class="btn btn-primary btn-sm btn-practice-dictation" data-dictation-id="${escapeHtml(d.id)}">${escapeHtml(practiceLabel)}</button>
        <button class="btn btn-secondary btn-sm btn-delete-dictation" data-dictation-id="${escapeHtml(d.id)}">${escapeHtml(deleteLabel)}</button>
      </div>
    </div>
  `;
}

function renderCustomArticleRowHtml(a, customT) {
  const t = getTranslator(customT);
  const deleteLabel = t('common.delete') || 'حذف';
  return `
    <div class="custom-item-row">
      <div>
        <span class="custom-item-title">${escapeHtml(a.title)}</span>
        <span class="custom-item-meta">(${escapeHtml(a.category)})</span>
      </div>
      <button class="btn btn-secondary btn-sm btn-delete-custom-article" data-article-id="${escapeHtml(a.id)}">${escapeHtml(deleteLabel)}</button>
    </div>
  `;
}

function renderTraineeCardHtml(p, isActive, totalTrainees, customT, customFormatLevel) {
  const t = getTranslator(customT);
  const history = Array.isArray(p.history) ? p.history : [];
  const totalSessions = history.length;
  const aggBest = (typeof globalThis !== 'undefined' && globalThis.TypingCore && typeof globalThis.TypingCore.computeProfileAggregateStats === 'function')
    ? globalThis.TypingCore.computeProfileAggregateStats(p).bestNetWpm
    : history.reduce((max, h) => (h && typeof h.net_wpm === 'number' && Number.isFinite(h.net_wpm) && h.net_wpm > max ? h.net_wpm : max), (p.best_net_wpm || 0));
  const bestWpmNum = Math.round(aggBest || 0);
  const wpmUnit = t('stats.wpm_unit') || 'ك/د';
  const bestWpmStr = totalSessions > 0 ? `${bestWpmNum} ${wpmUnit}` : (t('users.stats_none') || '—');
  const switchLabel = t('trainees.switch_btn') || 'اختيار المتدرب';
  const switchBtn = !isActive
    ? `<button class="btn btn-secondary btn-sm btn-switch-trainee" data-trainee-name="${escapeHtml(p.name)}">${escapeHtml(switchLabel)}</button>`
    : '';
  const cannotDelTitle = t('trainees.cannot_delete_only') || 'لا يمكن حذف المتدرب الوحيد في النظام';
  const delDisabled = totalTrainees <= 1 ? `disabled title="${escapeHtml(cannotDelTitle)}"` : '';

  const formatLvl = typeof customFormatLevel === 'function'
    ? customFormatLevel
    : (typeof globalThis !== 'undefined' && typeof globalThis.formatLevel === 'function' ? globalThis.formatLevel : (x => x || 'مبتدئ'));

  const isDefault = p.is_default === true || (p.is_default !== false && (p.name === 'المتدرب' || p.name === 'Trainee'));
  const displayName = isDefault ? (t('users.default_name') || p.name) : (p.name || '');

  const initials = (typeof globalThis !== 'undefined' && globalThis.TypingCore && typeof globalThis.TypingCore.getInitials === 'function')
    ? globalThis.TypingCore.getInitials(displayName)
    : (displayName ? Array.from(displayName)[0] : '?');

  const levelStr = formatLvl(p.level || 'مبتدئ');
  const targetLabel = t('users.target_wpm_label') ? t('users.target_wpm_label').replace(/[:\(].*$/, '').trim() : 'الهدف';
  const activePillLabel = t('trainees.active_pill') || 'المتدرب الحالي';
  const sessionsLabel = t('trainees.sessions_label') || 'الجلسات:';
  const bestSpeedLabel = t('trainees.best_speed_label') || 'أعلى سرعة:';
  const deleteBtnLabel = t('trainees.delete_btn') || 'حذف المتدرب';

  return `
    <div class="trainee-card ${isActive ? 'active-trainee-card' : ''}">
      <div class="trainee-card-head">
        <div class="trainee-avatar-title">
          <div class="trainee-avatar-circle">${escapeHtml(initials)}</div>
          <div>
            <div class="trainee-name-bold" title="${escapeHtml(displayName)}">${escapeHtml(displayName)}</div>
            <div style="font-size: 11px; color: var(--text-secondary);">${escapeHtml(levelStr)} • ${escapeHtml(targetLabel)}: ${p.target_wpm || 30} ${escapeHtml(wpmUnit)}</div>
          </div>
        </div>
        ${isActive ? `<span class="trainee-active-pill">${escapeHtml(activePillLabel)}</span>` : ''}
      </div>
      <div class="trainee-stats-row">
        <span>${escapeHtml(sessionsLabel)} <strong>${totalSessions}</strong></span>
        <span>${escapeHtml(bestSpeedLabel)} <strong>${escapeHtml(bestWpmStr)}</strong></span>
      </div>
      <div class="trainee-actions-bar">
        ${switchBtn}
        <button class="btn-delete-trainee" ${delDisabled} data-trainee-name="${escapeHtml(p.name)}">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width: 12px; height: 12px;"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
          <span>${escapeHtml(deleteBtnLabel)}</span>
        </button>
      </div>
    </div>
  `;
}

const DictationCoreApi = {
  MAX_AUDIO_BYTES,
  escapeHtml,
  detectLanguageFromText,
  validateDictationInput,
  filterDictationsByLanguage,
  getPendingMigrations,
  removeMigratedDictation,
  decodeDataUrlToUint8Array,
  encodeDictationPayload,
  renderDictationDropdownItemHtml,
  renderCustomDictationRowHtml,
  renderCustomArticleRowHtml,
  renderTraineeCardHtml,
  normalizePlaybackRate,
  mergeDictationLists
};

if (typeof module !== 'undefined' && module.exports) {
  module.exports = DictationCoreApi;
}

if (typeof window !== 'undefined') {
  window.DictationCore = DictationCoreApi;
} else if (root) {
  root.DictationCore = DictationCoreApi;
}
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this));
