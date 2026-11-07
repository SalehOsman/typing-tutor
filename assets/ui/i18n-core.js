/**
 * i18n-core.js - Pure i18n core for bilingual UI translation and language detection
 * Reusable across Browser and Node.js test runners
 */
(function (root) {
'use strict';

/**
 * Creates a translator function `t(key, params?)` given primary and fallback dictionaries.
 * - Returns `primaryDict[key]`, else `fallbackDict[key]`, else `key` itself.
 * - Replaces `{placeholder}` tokens from `params`. Missing params remain as `{placeholder}`.
 *
 * @param {Record<string, string>} [primaryDict]
 * @param {Record<string, string>} [fallbackDict]
 * @returns {(key: string, params?: Record<string, any>) => string}
 */
function createTranslator(primaryDict, fallbackDict) {
  const primary = (primaryDict && typeof primaryDict === 'object') ? primaryDict : {};
  const fallback = (fallbackDict && typeof fallbackDict === 'object') ? fallbackDict : {};

  return function t(key, params) {
    if (typeof key !== 'string') return '';
    let text;
    if (Object.prototype.hasOwnProperty.call(primary, key)) {
      text = primary[key];
    } else if (Object.prototype.hasOwnProperty.call(fallback, key)) {
      text = fallback[key];
    } else {
      text = key;
    }

    if (params && typeof params === 'object') {
      text = String(text).replace(/\{([a-zA-Z0-9_]+)\}/g, function (match, paramName) {
        if (Object.prototype.hasOwnProperty.call(params, paramName)) {
          const val = params[paramName];
          if (val !== undefined && val !== null) {
            return String(val);
          }
        }
        return match;
      });
    }

    return String(text);
  };
}

/**
 * Detects default UI language from navigator.languages list.
 * Returns 'ar' if the first entry starts with "ar" (case-insensitive), else 'en'.
 *
 * @param {string[]} [navigatorLanguages]
 * @returns {'ar' | 'en'}
 */
function detectDefaultLanguage(navigatorLanguages) {
  if (Array.isArray(navigatorLanguages) && navigatorLanguages.length > 0) {
    const first = navigatorLanguages[0];
    if (typeof first === 'string') {
      const trimmed = first.trim().toLowerCase();
      if (trimmed.startsWith('ar')) {
        return 'ar';
      }
    }
  }
  return 'en';
}

const I18nCoreApi = {
  createTranslator,
  detectDefaultLanguage
};

if (typeof module !== 'undefined' && module.exports) {
  module.exports = I18nCoreApi;
}

if (typeof window !== 'undefined') {
  window.I18nCore = I18nCoreApi;
} else if (root) {
  root.I18nCore = I18nCoreApi;
}
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this));
