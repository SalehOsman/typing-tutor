/**
 * typing-core.js - Pure business logic for keystroke matching, O(1) text rendering,
 * keystroke sounds, and metrics calculations.
 * Reusable across Browser and Node.js test runners.
 */

const LAM_ALEF_KEYS = ['لا', 'لآ', 'لإ', 'لأ'];

/**
 * Matches a typed key against the exercise character sequence at current cursor position.
 * @param {Array<string>} chars - Array of code points of the exercise text (Array.from(text))
 * @param {number} cursor - Index into chars
 * @param {string} key - e.key value from KeyboardEvent
 * @returns {{ status: 'correct' | 'error' | 'ignored', advance: number }}
 */
function matchKeystroke(chars, cursor, key) {
  if (
    !Array.isArray(chars) ||
    typeof cursor !== 'number' ||
    cursor < 0 ||
    cursor >= chars.length ||
    !key ||
    typeof key !== 'string'
  ) {
    return { status: 'ignored', advance: 0 };
  }

  // Multi-character Lam-Alef ligatures
  if (LAM_ALEF_KEYS.includes(key)) {
    if (cursor + 1 < chars.length) {
      const pair = chars[cursor] + chars[cursor + 1];
      if (pair === key) {
        return { status: 'correct', advance: 2 };
      }
      return { status: 'error', advance: 0 };
    }
    // Only 1 character left, cannot match 2-character ligature
    return { status: 'error', advance: 0 };
  }

  // Single code point key
  if (Array.from(key).length === 1) {
    if (key === chars[cursor]) {
      return { status: 'correct', advance: 1 };
    }
    return { status: 'error', advance: 0 };
  }

  // All other multi-character key names (Shift, Enter, Dead, Process, etc.)
  return { status: 'ignored', advance: 0 };
}

/**
 * Pure calculation of keystroke statistics, ensuring Lam-Alef adds 2 to correct and total
 * so accuracy (correct / total) never exceeds 100%.
 * @param {{ totalKeystrokes: number, correctKeystrokes: number, errorKeystrokes: number }} stats
 * @param {{ status: 'correct' | 'error' | 'ignored', advance: number }} result
 */
function applyKeystrokeStats(stats, result) {
  const current = stats || { totalKeystrokes: 0, correctKeystrokes: 0, errorKeystrokes: 0 };
  let total = current.totalKeystrokes || 0;
  let correct = current.correctKeystrokes || 0;
  let error = current.errorKeystrokes || 0;

  if (result.status === 'correct') {
    const adv = result.advance || 1;
    total += adv;
    correct += adv;
  } else if (result.status === 'error') {
    total += 1;
    error += 1;
  }

  const accuracy = total > 0 ? Math.round((correct / total) * 1000) / 10 : 100;

  return {
    totalKeystrokes: total,
    correctKeystrokes: correct,
    errorKeystrokes: error,
    accuracy: Math.min(100, Math.max(0, accuracy))
  };
}

/**
 * Pure decision function computing which span indices change state on a keystroke or state transition.
 * Touches at most 4 indices (O(1)) regardless of total text length.
 * @param {object|number} oldCursorOrOptions
 * @param {number} [newCursor]
 * @param {boolean} [oldPendingError]
 * @param {boolean} [newPendingError]
 * @returns {Array<{ index: number, state: 'correct' | 'current' | 'error' | 'pending' }>}
 */
function computeSpanUpdates(oldCursorOrOptions, newCursor, oldPendingError, newPendingError) {
  let oldCur = oldCursorOrOptions;
  let newCur = newCursor;
  let oldErr = oldPendingError;
  let newErr = newPendingError;

  if (typeof oldCursorOrOptions === 'object' && oldCursorOrOptions !== null) {
    oldCur = oldCursorOrOptions.oldCursor;
    newCur = oldCursorOrOptions.newCursor;
    oldErr = oldCursorOrOptions.oldPendingError;
    newErr = oldCursorOrOptions.newPendingError;
  }

  const updates = [];

  if (oldErr && !newErr) {
    // Error cleared (via backspace or typing correct key)
    if (newCur === oldCur) {
      updates.push({ index: oldCur, state: 'current' });
    } else {
      for (let i = oldCur; i < newCur; i++) {
        updates.push({ index: i, state: 'correct' });
      }
      updates.push({ index: newCur, state: 'current' });
    }
  } else if (!oldErr && newErr) {
    // Error occurred on current char
    updates.push({ index: oldCur, state: 'error' });
  } else if (!oldErr && !newErr) {
    // Normal correct advance
    if (newCur > oldCur) {
      for (let i = oldCur; i < newCur; i++) {
        updates.push({ index: i, state: 'correct' });
      }
      updates.push({ index: newCur, state: 'current' });
    }
  } else if (oldErr && newErr) {
    // Repeated error
    if (oldCur !== newCur) {
      updates.push({ index: oldCur, state: 'correct' });
      updates.push({ index: newCur, state: 'error' });
    }
  }

  return updates;
}

/**
 * Generates indices for newly appended spans when timed tests extend the text buffer.
 * All new spans start as 'pending'.
 * @param {number} oldLength
 * @param {number} newLength
 * @returns {Array<{ index: number, state: 'pending' }>}
 */
function createAppendedSpanIndices(oldLength, newLength) {
  const indices = [];
  for (let i = oldLength; i < newLength; i++) {
    indices.push({ index: i, state: 'pending' });
  }
  return indices;
}

/**
 * Returns synthesized keystroke sound profile configuration or null for 'mute'.
 * @param {string} type - 'mechanical' | 'typewriter' | 'soft' | 'mute'
 * @returns {{ type: string, waveform: OscillatorType, frequency: number, gain: number, duration: number, envelope: object } | null}
 */
function getKeySoundProfile(type) {
  if (type === 'mute') return null;

  if (type === 'typewriter') {
    return {
      type: 'typewriter',
      sampleUrl: 'sounds/typewriter.wav',
      spaceSampleUrl: 'sounds/typewriter_space.wav',
      waveform: 'square',
      frequency: 1200,
      gain: 0.75,
      duration: 0.05,
      envelope: { attack: 0.001, decay: 0.05, sustain: 0.8, release: 0.005 }
    };
  }

  if (type === 'soft') {
    return {
      type: 'soft',
      sampleUrl: 'sounds/soft.wav',
      spaceSampleUrl: 'sounds/soft.wav',
      waveform: 'sine',
      frequency: 520,
      gain: 0.65,
      duration: 0.06,
      envelope: { attack: 0.002, decay: 0.06, sustain: 0.85, release: 0.005 }
    };
  }

  // 'mechanical' or unknown fallback
  return {
    type: 'mechanical',
    sampleUrl: 'sounds/mechanical.wav',
    spaceSampleUrl: 'sounds/mechanical_space.wav',
    waveform: 'triangle',
    frequency: 800,
    gain: 0.80,
    duration: 0.055,
    envelope: { attack: 0.001, decay: 0.055, sustain: 0.85, release: 0.005 }
  };
}

/**
 * Checks whether a recorded mistake character belongs to the specified language.
 * Prevents mixing Arabic and English characters in Weak Keys Adaptive Drills.
 * @param {string} ch
 * @param {string} lang - 'arabic' | 'english'
 * @returns {boolean}
 */
function isCharForLanguage(ch, lang) {
  if (!ch || typeof ch !== 'string') return false;
  const trimmed = ch.trim();
  if (!trimmed) return false;

  if (lang === 'english') {
    return /^[\x21-\x7E]+$/.test(trimmed) && !/[\u0600-\u06FF]/.test(trimmed);
  }
  // Default: 'arabic'
  return /[\u0600-\u06FF]/.test(trimmed) && !/[a-zA-Z]/.test(trimmed);
}

/**
 * Filters and sorts recorded mistakes strictly for the active language.
 * @param {Record<string, number>} mistakes
 * @param {string} lang - 'arabic' | 'english'
 * @returns {Array<string>}
 */
function filterWeakKeysByLanguage(mistakes, lang) {
  if (!mistakes || typeof mistakes !== 'object') return [];
  const targetLang = lang === 'english' ? 'english' : 'arabic';
  return Object.entries(mistakes)
    .filter(([ch, count]) => typeof count === 'number' && count > 0 && isCharForLanguage(ch, targetLang))
    .sort((a, b) => b[1] - a[1])
    .map(entry => entry[0]);
}

/**
 * Builds a pure, single-language Weak Keys Adaptive Drill from a trainee's mistakes map.
 * Returns null if the trainee has no recorded mistakes in the requested language.
 * @param {Record<string, number>} mistakes
 * @param {string} lang - 'arabic' | 'english'
 * @returns {{ weakKeys: Array<string>, drillChars: Array<string>, drillText: string, title: string } | null}
 */
function buildWeakKeysDrill(mistakes, lang) {
  const isEn = (lang === 'english');
  const sortedChars = filterWeakKeysByLanguage(mistakes, isEn ? 'english' : 'arabic');
  if (sortedChars.length === 0) return null;

  const weakKeys = sortedChars.slice(0, 5);
  const fallbackPool = isEn
    ? ['e', 'r', 't', 'a', 's', 'd', 'f', 'j']
    : ['ب', 'ي', 'س', 'ش', 'ت', 'ن', 'م', 'ك'];

  const drillChars = [...weakKeys.slice(0, 4)];
  for (const fb of fallbackPool) {
    if (drillChars.length >= 4) break;
    if (!drillChars.includes(fb)) {
      drillChars.push(fb);
    }
  }

  const [c1, c2, c3, c4] = drillChars;
  const drillText =
    `${c1}${c2}${c3} ${c1}${c3}${c2} ${c2}${c1}${c3} ${c3}${c2}${c1} ${c4}${c1}${c2} ` +
    `${c1}${c1} ${c2}${c2} ${c3}${c3} ${c4}${c4} ${c1}${c2} ${c2}${c3} ${c3}${c4} ` +
    `${c3}${c1}${c4} ${c2}${c4}${c1} ${c4}${c3}${c2} ${c1}${c4}${c2} ${c3}${c1}${c2}`;

  const title = isEn
    ? `Weak Keys Adaptive Drill: Focus on (${weakKeys.join(', ')})`
    : `تمرين نقاط الضعف الذكي: التركيز على الحروف (${weakKeys.join('، ')})`;

  return {
    weakKeys,
    drillChars,
    drillText,
    title
  };
}

/**
 * Unified WPM & Accuracy calculation matching Rust `TypingMetrics::calculate` (GAP-06):
 * - Gross WPM = (totalKeystrokes / 5) / elapsedMinutes
 * - Net WPM   = max(0, Gross WPM - (errorKeystrokes / elapsedMinutes))  [1 full word penalty per error]
 * - Accuracy  = (correctKeystrokes / totalKeystrokes) * 100
 */
function calculateTypingMetrics({ totalKeystrokes = 0, correctKeystrokes = 0, errorKeystrokes = 0, elapsedSecs = 0 }) {
  const elapsedMins = elapsedSecs > 0 ? elapsedSecs / 60 : 0;
  const rawGross = elapsedMins > 0 ? (totalKeystrokes / 5) / elapsedMins : 0;
  const penalty = elapsedMins > 0 ? errorKeystrokes / elapsedMins : 0;
  const rawNet = elapsedMins > 0 ? Math.max(0, rawGross - penalty) : 0;
  const grossWpm = Math.round(rawGross);
  const netWpm = Math.round(rawNet);
  const accuracy = totalKeystrokes > 0
    ? Math.min(100, Math.max(0, Math.round((correctKeystrokes / totalKeystrokes) * 100)))
    : 100;

  return {
    grossWpm,
    netWpm,
    accuracy
  };
}

const TypingCoreApi = {
  LAM_ALEF_KEYS,
  matchKeystroke,
  applyKeystrokeStats,
  computeSpanUpdates,
  createAppendedSpanIndices,
  getKeySoundProfile,
  isCharForLanguage,
  filterWeakKeysByLanguage,
  buildWeakKeysDrill,
  calculateTypingMetrics
};

if (typeof module !== 'undefined' && module.exports) {
  module.exports = TypingCoreApi;
}

if (typeof window !== 'undefined') {
  window.TypingCore = TypingCoreApi;
}
