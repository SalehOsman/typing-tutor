/**
 * dictation-core.js - Pure business logic for audio dictations
 * Reusable across Browser and Node.js test runners
 */

const MAX_AUDIO_BYTES = 20 * 1024 * 1024; // 20 MB

const ARABIC_UNICODE_REGEX = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/;

function detectLanguageFromText(text) {
  if (!text || typeof text !== 'string') return 'english';
  return ARABIC_UNICODE_REGEX.test(text) ? 'arabic' : 'english';
}

function validateDictationInput({ title, text, language, sizeBytes }) {
  const trimmedTitle = (title || '').trim();
  if (trimmedTitle.length < 2) {
    return {
      valid: false,
      error: 'يرجى إدخال عنوان للإملاء الصوتي (حرفان على الأقل) / Title must be at least 2 characters.'
    };
  }

  const trimmedText = (text || '').trim();
  if (trimmedText.length < 10) {
    return {
      valid: false,
      error: 'يرجى إدخال النص المطابق للمقطع الصوتي (10 أحرف على الأقل) / Text must be at least 10 characters.'
    };
  }

  const normLang = (language || '').trim().toLowerCase();
  if (normLang !== 'arabic' && normLang !== 'english') {
    return {
      valid: false,
      error: 'اللغة المحددة غير مدعومة (يجب اختيار العربية أو الإنجليزية) / Language must be arabic or english.'
    };
  }

  if (sizeBytes !== undefined && sizeBytes > MAX_AUDIO_BYTES) {
    return {
      valid: false,
      error: 'حجم الملف الصوتي كبير جداً (الحد الأقصى 20 ميجابايت) / Audio exceeds maximum size of 20MB.'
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
    return new Uint8Array(Buffer.from(base64, 'base64'));
  }

  const binaryString = atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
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

const DictationCoreApi = {
  MAX_AUDIO_BYTES,
  detectLanguageFromText,
  validateDictationInput,
  filterDictationsByLanguage,
  getPendingMigrations,
  removeMigratedDictation,
  decodeDataUrlToUint8Array,
  encodeDictationPayload
};

if (typeof module !== 'undefined' && module.exports) {
  module.exports = DictationCoreApi;
}

if (typeof window !== 'undefined') {
  window.DictationCore = DictationCoreApi;
}
