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

function renderDictationDropdownItemHtml(item, idx, isEn) {
  const prefix = isEn ? `Track ${idx + 1}` : `مقطع ${idx + 1}`;
  return `<div class="nav-dropdown-item" data-dictation-id="${escapeHtml(item.id)}"><span>${prefix}: ${escapeHtml(item.title)}</span></div>`;
}

function renderCustomDictationRowHtml(d) {
  const langLabel = d.language === 'english' ? 'English' : 'عربي';
  const sizeKb = ((d.size_bytes || 0) / 1024).toFixed(1);
  return `
    <div class="custom-item-row">
      <div>
        <span class="custom-item-title">${escapeHtml(d.title)}</span>
        <span class="custom-item-meta">(${langLabel} - ${sizeKb} KB)</span>
      </div>
      <div style="display: flex; gap: 6px;">
        <button class="btn btn-primary btn-sm btn-practice-dictation" data-dictation-id="${escapeHtml(d.id)}">تدرب الآن</button>
        <button class="btn btn-secondary btn-sm btn-delete-dictation" data-dictation-id="${escapeHtml(d.id)}">حذف</button>
      </div>
    </div>
  `;
}

function renderCustomArticleRowHtml(a) {
  return `
    <div class="custom-item-row">
      <div>
        <span class="custom-item-title">${escapeHtml(a.title)}</span>
        <span class="custom-item-meta">(${escapeHtml(a.category)})</span>
      </div>
      <button class="btn btn-secondary btn-sm btn-delete-custom-article" data-article-id="${escapeHtml(a.id)}">حذف</button>
    </div>
  `;
}

function renderTraineeCardHtml(p, isActive, totalTrainees) {
  const totalSessions = (p.history || []).length;
  const bestWpm = Math.round(p.best_net_wpm || 0);
  const switchBtn = !isActive
    ? `<button class="btn btn-secondary btn-sm btn-switch-trainee" data-trainee-name="${escapeHtml(p.name)}">تبديل للمتدرب</button>`
    : '';
  const delDisabled = totalTrainees <= 1 ? 'disabled title="لا يمكن حذف المتدرب الوحيد في النظام"' : '';

  return `
    <div class="trainee-card ${isActive ? 'active-trainee-card' : ''}">
      <div class="trainee-card-head">
        <div class="trainee-avatar-title">
          <div class="trainee-avatar-circle">👤</div>
          <div>
            <div class="trainee-name-bold">${escapeHtml(p.name)}</div>
            <div style="font-size: 11px; color: var(--text-secondary);">${escapeHtml(p.level || 'مبتدئ')} • الهدف: ${p.target_wpm || 40} ك/د</div>
          </div>
        </div>
        ${isActive ? '<span class="trainee-active-pill">المتدرب النشط</span>' : ''}
      </div>
      <div class="trainee-stats-row">
        <span>الجلسات: <strong>${totalSessions}</strong></span>
        <span>أفضل سرعة: <strong>${bestWpm} ك/د</strong></span>
      </div>
      <div class="trainee-actions-bar">
        ${switchBtn}
        <button class="btn-delete-trainee" ${delDisabled} data-trainee-name="${escapeHtml(p.name)}">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width: 12px; height: 12px;"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
          <span>حذف المتدرب</span>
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
  renderTraineeCardHtml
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
