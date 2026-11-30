/**
 * typing-core.js - Pure business logic for keystroke matching, O(1) text rendering,
 * keystroke sounds, keyboard layout remapping, Windows Lam-Alef keypress collection,
 * and metrics calculations.
 * Reusable across Browser and Node.js test runners.
 */
(function (root) {
'use strict';

const LAM_ALEF_KEYS = ['لا', 'لآ', 'لإ', 'لأ'];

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
  'Backquote': ['ذ', 'ّ'],
  'Digit1': ['1', '!'], 'Digit2': ['2', '@'], 'Digit3': ['3', '#'], 'Digit4': ['4', '$'],
  'Digit5': ['5', '%'], 'Digit6': ['6', '^'], 'Digit7': ['7', '&'], 'Digit8': ['8', '*'],
  'Digit9': ['9', ')'], 'Digit0': ['0', '('], 'Minus': ['-', '_'], 'Equal': ['=', '+'],
  'KeyQ': ['ض', 'َ'], 'KeyW': ['ص', 'ً'], 'KeyE': ['ث', 'ُ'], 'KeyR': ['ق', 'ٌ'], 'KeyT': ['ف', 'لإ'],
  'KeyY': ['غ', 'إ'], 'KeyU': ['ع', '‘'], 'KeyI': ['ه', '÷'], 'KeyO': ['خ', '×'], 'KeyP': ['ح', '؛'],
  'BracketLeft': ['ج', '<'], 'BracketRight': ['د', '>'], 'Backslash': ['\\', '|'],
  'KeyA': ['ش', 'ِ'], 'KeyS': ['س', 'ٍ'], 'KeyD': ['ي', ']'], 'KeyF': ['ب', '['], 'KeyG': ['ل', 'لأ'],
  'KeyH': ['ا', 'أ'], 'KeyJ': ['ت', 'ـ'], 'KeyK': ['ن', '،'], 'KeyL': ['م', '/'], 'Semicolon': ['ك', ':'], 'Quote': ['ط', '"'],
  'KeyZ': ['ئ', '~'], 'KeyX': ['ء', 'ْ'], 'KeyC': ['ؤ', '}'], 'KeyV': ['ر', '{'], 'KeyB': ['لا', 'لآ'],
  'KeyN': ['ى', 'آ'], 'KeyM': ['ة', '\''], 'Comma': ['و', ','], 'Period': ['ز', '.'], 'Slash': ['ظ', '؟']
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

const CONTROL_AND_NAVIGATION_KEYS = new Set([
  'Shift', 'ShiftLeft', 'ShiftRight',
  'Control', 'ControlLeft', 'ControlRight',
  'Alt', 'AltLeft', 'AltRight', 'AltGraph',
  'Meta', 'MetaLeft', 'MetaRight', 'OS',
  'CapsLock', 'NumLock', 'ScrollLock',
  'Tab', 'Enter', 'Backspace', 'Escape', 'Delete', 'Insert',
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
  'Home', 'End', 'PageUp', 'PageDown',
  'ContextMenu', 'Pause', 'PrintScreen',
  'Dead', 'Process', 'Compose',
  'AudioVolumeUp', 'AudioVolumeDown', 'AudioVolumeMute',
  'MediaPlayPause', 'MediaStop', 'MediaTrackNext', 'MediaTrackPrevious'
]);

/**
 * Returns true if `key` is a non-printable control, modifier, navigation, or function key.
 * @param {string} key
 * @returns {boolean}
 */
function isControlOrModifierKey(key) {
  if (!key || typeof key !== 'string') return false;
  if (CONTROL_AND_NAVIGATION_KEYS.has(key)) return true;
  if (/^F([1-9]|1\d|2[0-4])$/.test(key)) return true;
  return false;
}

/**
 * Requirement 12: Returns true when a keydown has key "Unidentified"
 * (or any non-single-char value that is not a control key and not already a Lam-Alef ligature),
 * indicating that subsequent keypress events belonging to that keydown must be collected.
 * @param {object} event
 * @returns {boolean}
 */
function shouldCollectKeypressForKeydown(event) {
  if (!event || typeof event !== 'object') return false;
  if (event.ctrlKey || event.altKey || event.metaKey) return false;
  const key = typeof event.key === 'string' ? event.key : '';
  if (!key) return true;
  if (LAM_ALEF_KEYS.includes(key)) return false;
  if (Array.from(key).length === 1) return false;
  if (isControlOrModifierKey(key)) return false;
  return true;
}

/**
 * Requirement 12: Combines characters collected from keypress events belonging to an Unidentified keydown:
 * - If the collected string is one of لا / لآ / لإ / لأ -> returns [combined] as ONE ligature keystroke.
 * - Otherwise returns each collected char as its own keystroke.
 * @param {Array<string>} chars
 * @returns {Array<string>}
 */
function combineCollectedKeypressChars(chars) {
  if (!Array.isArray(chars) || chars.length === 0) return [];
  const cleanChars = chars.filter(ch => typeof ch === 'string' && ch.length > 0);
  if (cleanChars.length === 0) return [];
  const combined = cleanChars.join('');
  if (LAM_ALEF_KEYS.includes(combined)) {
    return [combined];
  }
  return cleanChars;
}

/**
 * Stateful key-event collector shared by `app.js` and `collectKeyEventsToKeystrokes`.
 * - Normal printable `keydown` emits once and suppresses its subsequent `keypress` (no double counting).
 * - `Unidentified` (or non-single-char non-control) `keydown` opens a collector that stays open
 *   until a 2-char Lam-Alef ligature completes, or `keyup` arrives, or the next `keydown` arrives (no short timer).
 * - Stray single-char `keypress` (when no collector is open and `keydown` was not handled) counts once.
 */
function createKeyEventCollector() {
  let pendingCollection = null;
  let suppressKeypressForCode = null;

  function flush() {
    if (!pendingCollection) return [];
    const col = pendingCollection;
    pendingCollection = null;
    const combined = combineCollectedKeypressChars(col.chars);
    return combined.map(k => ({
      key: k,
      code: col.code,
      shiftKey: Boolean(col.shiftKey)
    }));
  }

  function reset() {
    pendingCollection = null;
    suppressKeypressForCode = null;
  }

  function keydown(ev) {
    const flushed = flush();
    suppressKeypressForCode = null;

    if (!ev || typeof ev !== 'object' || ev.ctrlKey || ev.altKey || ev.metaKey) {
      return { strokes: flushed, preventDefault: false, collecting: false };
    }

    const key = typeof ev.key === 'string' ? ev.key : '';
    const code = typeof ev.code === 'string' ? ev.code : '';
    const shiftKey = Boolean(ev.shiftKey);

    if (shouldCollectKeypressForKeydown(ev)) {
      pendingCollection = {
        code,
        shiftKey,
        chars: []
      };
      return { strokes: flushed, preventDefault: false, collecting: true };
    }

    if (Array.from(key).length === 1 || LAM_ALEF_KEYS.includes(key) || key === 'Enter') {
      flushed.push({ key, code: code || (key === 'Enter' ? 'Enter' : ''), shiftKey });
      suppressKeypressForCode = code || (key === 'Enter' ? 'Enter' : '*');
      return { strokes: flushed, preventDefault: true, collecting: false };
    }

    return { strokes: flushed, preventDefault: false, collecting: false };
  }

  function keypress(ev) {
    if (!ev || typeof ev !== 'object' || ev.ctrlKey || ev.altKey || ev.metaKey) {
      return { strokes: [], preventDefault: false };
    }

    const rawKey = (typeof ev.key === 'string' && ev.key !== 'Unidentified') ? ev.key : '';
    const ch = rawKey || (typeof ev.charCode === 'number' && ev.charCode > 0 ? String.fromCodePoint(ev.charCode) : '');
    const code = typeof ev.code === 'string' ? ev.code : '';
    const shiftKey = Boolean(ev.shiftKey);

    if (pendingCollection) {
      if (pendingCollection.code && code && code !== pendingCollection.code) {
        const flushed = flush();
        if (ch && (Array.from(ch).length === 1 || LAM_ALEF_KEYS.includes(ch)) && !isControlOrModifierKey(ch)) {
          flushed.push({ key: ch, code, shiftKey });
          return { strokes: flushed, preventDefault: true };
        }
        return { strokes: flushed, preventDefault: false };
      }

      if (ch && Array.from(ch).length === 1) {
        pendingCollection.chars.push(ch);
        const candidate = pendingCollection.chars.join('');
        if (LAM_ALEF_KEYS.includes(candidate)) {
          const codeToSuppress = pendingCollection.code || code || '*';
          const strokes = flush();
          suppressKeypressForCode = codeToSuppress;
          return { strokes, preventDefault: true };
        }
        return { strokes: [], preventDefault: true };
      }
      return { strokes: [], preventDefault: false };
    }

    if (suppressKeypressForCode) {
      return { strokes: [], preventDefault: true };
    }

    // Stray single-char keypress (no collector open, keydown was not handled) -> count once
    if (ch && (Array.from(ch).length === 1 || LAM_ALEF_KEYS.includes(ch)) && !isControlOrModifierKey(ch)) {
      return {
        strokes: [{ key: ch, code, shiftKey }],
        preventDefault: true
      };
    }

    return { strokes: [], preventDefault: false };
  }

  function keyup(ev) {
    const code = (ev && typeof ev.code === 'string') ? ev.code : '';
    let strokes = [];
    if (pendingCollection && (!pendingCollection.code || !code || code === pendingCollection.code)) {
      strokes = flush();
    }
    if (suppressKeypressForCode && (suppressKeypressForCode === '*' || !code || suppressKeypressForCode === code)) {
      suppressKeypressForCode = null;
    }
    return { strokes, preventDefault: false };
  }

  return {
    keydown,
    keypress,
    keyup,
    flush,
    reset
  };
}

/**
 * Pure state-machine reducer converting a sequence of DOM keydown/keypress/keyup events
 * into effective typing keystrokes by driving `createKeyEventCollector()`.
 * @param {Array<object>} events
 * @returns {Array<{ key: string, code: string, shiftKey: boolean }>}
 */
function collectKeyEventsToKeystrokes(events) {
  if (!Array.isArray(events)) return [];
  const collector = createKeyEventCollector();
  const emitted = [];

  for (const ev of events) {
    if (!ev || typeof ev !== 'object') continue;
    if (ev.type === 'keydown') {
      emitted.push(...collector.keydown(ev).strokes);
    } else if (ev.type === 'keypress') {
      emitted.push(...collector.keypress(ev).strokes);
    } else if (ev.type === 'keyup') {
      emitted.push(...collector.keyup(ev).strokes);
    }
  }

  emitted.push(...collector.flush());
  return emitted;
}

/**
 * Pure keyboard-layout remapping helper: resolves a physical key event (`key`, `code`, `shiftKey`)
 * against the expected exercise character(s) at `cursor` so typing works seamlessly even when
 * the OS keyboard layout is set to the opposite language or different digit numeral style.
 * @param {object} e - KeyboardEvent-like object `{ key, code, shiftKey }`
 * @param {Array<string>} chars - Exercise characters array
 * @param {number} cursor - Current cursor index
 * @param {string} [currentLanguage] - 'arabic' | 'english'
 * @returns {string}
 */
function resolveInputKeyForExercise(e, chars, cursor, currentLanguage) {
  if (!e || typeof e !== 'object') return '';
  const rawKey = e.key || '';
  const code = e.code || '';
  if (rawKey === ' ' || code === 'Space') return ' ';
  if (rawKey === 'Enter' || code === 'Enter') return 'Enter';

  const safeChars = Array.isArray(chars) ? chars : [];
  const safeCursor = (typeof cursor === 'number' && cursor >= 0) ? cursor : 0;
  const expected = safeCursor < safeChars.length ? safeChars[safeCursor] : '';
  const nextExpected = (safeCursor + 1) < safeChars.length ? safeChars[safeCursor + 1] : '';
  const expectedPair = expected + nextExpected;

  if (rawKey === expected || (LAM_ALEF_KEYS.includes(rawKey) && rawKey === expectedPair)) {
    return rawKey;
  }

  const isArabicChar = (str) => /[\u0600-\u06FF]/.test(str);
  const isAsciiPrintable = (str) => str.length === 1 && str >= ' ' && str <= '~';

  // If the exercise is in English (or expects an ASCII char) but the OS keyboard layout is set to Arabic:
  // map the physical key code (e.code + e.shiftKey / e.capsLock) to the English QWERTY character.
  if ((currentLanguage === 'english' || isAsciiPrintable(expected)) && isArabicChar(rawKey)) {
    const enLabels = KEY_LABELS_ENGLISH[code];
    if (enLabels) {
      if (code.startsWith('Key')) {
        const useUpper = Boolean(e.shiftKey) !== Boolean(e.capsLock);
        return useUpper ? enLabels[0].toUpperCase() : enLabels[0].toLowerCase();
      }
      return e.shiftKey ? (enLabels[1] || enLabels[0]) : enLabels[0];
    }
  }

  // If the exercise is in Arabic (and expects an Arabic char or Arabic-layout punctuation)
  // while the OS keyboard layout is set to English: map physical key code to the Arabic keyboard character.
  const arLabelsForCode = KEY_LABELS_ARABIC[code];
  const expectedMatchesArLabel = Boolean(arLabelsForCode) && ((e.shiftKey ? (arLabelsForCode[1] || arLabelsForCode[0]) : arLabelsForCode[0]) === expected);
  if ((!currentLanguage || currentLanguage === 'arabic') && (isArabicChar(expected) || isArabicChar(expectedPair) || expectedMatchesArLabel) && isAsciiPrintable(rawKey)) {
    if (!e.shiftKey && code.startsWith('Digit')) {
      const EASTERN_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
      const WESTERN_DIGITS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];
      const digitIdx = WESTERN_DIGITS.indexOf(code.replace('Digit', ''));
      if (digitIdx !== -1 && expected === EASTERN_DIGITS[digitIdx]) {
        return EASTERN_DIGITS[digitIdx];
      }
    }
    if (arLabelsForCode) {
      return e.shiftKey ? (arLabelsForCode[1] || arLabelsForCode[0]) : arLabelsForCode[0];
    }
  }

  // Eastern Arabic numerals (٠-٩) vs Western digits (0-9) on physical Digit0..Digit9 keys
  if (!e.shiftKey && code.startsWith('Digit')) {
    const EASTERN_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
    const WESTERN_DIGITS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];
    const digitChar = code.replace('Digit', '');
    const digitIdx = WESTERN_DIGITS.indexOf(digitChar);
    if (digitIdx !== -1) {
      if (expected === WESTERN_DIGITS[digitIdx] || expected === EASTERN_DIGITS[digitIdx]) {
        return expected;
      }
    }
    const arLabels = KEY_LABELS_ARABIC[code];
    const enLabels = KEY_LABELS_ENGLISH[code];
    if (arLabels && arLabels[0] === expected) return expected;
    if (enLabels && enLabels[0] === expected) return expected;
  }

  return rawKey;
}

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

  // Enter key for line breaks
  if (key === 'Enter') {
    if (chars[cursor] === '\n') {
      return { status: 'correct', advance: 1 };
    }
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
 * so accuracy (correct / total) never exceeds 100%, and keeping accuracy unrounded.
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

  const accuracy = total > 0 ? (correct / total) * 100 : 100;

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
 * Returns sample-based keystroke sound profile configuration or null for 'mute'.
 * @param {string} type - 'mechanical' | 'typewriter' | 'soft' | 'mute'
 * @returns {{ type: string, sampleUrl: string, spaceSampleUrl: string, gain: number } | null}
 */
function getKeySoundProfile(type) {
  if (type === 'mute') return null;

  if (type === 'typewriter') {
    return {
      type: 'typewriter',
      sampleUrl: 'sounds/typewriter.wav',
      spaceSampleUrl: 'sounds/typewriter_space.wav',
      gain: 0.75
    };
  }

  if (type === 'soft') {
    return {
      type: 'soft',
      sampleUrl: 'sounds/soft.wav',
      spaceSampleUrl: 'sounds/soft.wav',
      gain: 0.65
    };
  }

  // 'mechanical' or unknown fallback
  return {
    type: 'mechanical',
    sampleUrl: 'sounds/mechanical.wav',
    spaceSampleUrl: 'sounds/mechanical_space.wav',
    gain: 0.80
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
 * Unified WPM & Accuracy calculation matching Rust `TypingMetrics::calculate`:
 * - Gross WPM = (totalKeystrokes / 5) / elapsedMinutes
 * - Net WPM   = max(0, Gross WPM - (errorKeystrokes / elapsedMinutes))  [1 full word penalty per error]
 * - Accuracy  = unrounded (correctKeystrokes / totalKeystrokes) * 100 (never rounded in stored session records or pass check)
 */
/**
 * Scroll plan that keeps the line holding the cursor as the SECOND visible line of the box.
 * spanTop: the cursor's top inside the scrollable content (px, padding excluded);
 * lineHeight: px per text line; maxScroll: scrollHeight - clientHeight.
 * Returns { lineIndex, lineTop, scrollTop }: line 0 stays at the top (scrollTop 0), every
 * later line sits one line below the top, and scrollTop never exceeds maxScroll.
 */
function computeSecondLineScroll(spanTop, lineHeight, maxScroll) {
  const lh = Number(lineHeight) > 0 ? Number(lineHeight) : 0;
  if (!lh) return { lineIndex: 0, lineTop: 0, scrollTop: 0 };
  const top = Number(spanTop) > 0 ? Number(spanTop) : 0;
  const max = Number(maxScroll) > 0 ? Number(maxScroll) : 0;
  const lineIndex = Math.max(0, Math.round(top / lh));
  const lineTop = lineIndex * lh;
  const scrollTop = Math.min(max, Math.max(0, lineTop - lh));
  return { lineIndex, lineTop, scrollTop };
}

function calculateTypingMetrics({ totalKeystrokes = 0, correctKeystrokes = 0, errorKeystrokes = 0, elapsedSecs = 0 }) {
  const elapsedMins = elapsedSecs > 0 ? elapsedSecs / 60 : 0;
  const rawGross = elapsedMins > 0 ? (totalKeystrokes / 5) / elapsedMins : 0;
  const penalty = elapsedMins > 0 ? errorKeystrokes / elapsedMins : 0;
  const rawNet = elapsedMins > 0 ? Math.max(0, rawGross - penalty) : 0;
  const grossWpm = rawGross;
  const netWpm = rawNet;
  const accuracy = totalKeystrokes > 0
    ? Math.min(100, Math.max(0, (correctKeystrokes / totalKeystrokes) * 100))
    : 100;

  return {
    grossWpm,
    netWpm,
    accuracy
  };
}

function formatWpm(wpm) {
  const num = Number(wpm);
  if (!Number.isFinite(num)) return 0;
  return Math.round(num);
}

function formatAccuracy(acc) {
  const num = Number(acc);
  if (!Number.isFinite(num)) return 0;
  return Math.round(num);
}

/**
 * Extracts trainee initials according to FEAT-22 / Requirement C specifications:
 * - Trims input string and splits on whitespace.
 * - Extracts first character (Unicode code point) of each of the first two words.
 * - Latin letters are upper-cased.
 * - One word -> returns its single first character.
 * - Empty, blank, non-string -> returns "?".
 *
 * Examples:
 * - "Saleh Osman" -> "SO"
 * - "سارة أحمد علي" -> "سأ"
 * - "  maria  " -> "M"
 * - "" -> "?"
 * @param {string} name
 * @returns {string}
 */
function getInitials(name) {
  if (typeof name !== 'string') return '?';
  const trimmed = name.trim();
  if (!trimmed) return '?';
  const words = trimmed.split(/\s+/).filter(Boolean);
  if (words.length === 0) return '?';

  function initialOf(w) {
    const chars = Array.from(w);
    if (chars.length === 0) return '';
    const ch = chars[0];
    return /[a-zA-Z]/.test(ch) ? ch.toUpperCase() : ch;
  }

  if (words.length === 1) {
    return initialOf(words[0]) || '?';
  }
  const i1 = initialOf(words[0]);
  const i2 = initialOf(words[1]);
  const res = i1 + i2;
  return res || '?';
}

/**
 * Pure exercise text normalizer:
 * - \r\n and \r -> \n
 * - trailing spaces before \n removed
 * - 2+ consecutive \n collapsed to 1
 * - leading and trailing whitespace of whole text trimmed
 * @param {string} text
 * @returns {string}
 */
function normalizeExerciseText(text) {
  if (text === null || text === undefined || typeof text !== 'string') {
    return '';
  }
  return text
    .replace(/[\uFEFF\u200B-\u200D]/g, '')
    .replace(/\u00A0/g, ' ')
    .replace(/[\u2013\u2014\u2212]/g, '-')
    .replace(/[\u2018\u2019\u02BC]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u2026/g, '...')
    .replace(/\r\n|\r/g, '\n')
    .replace(/[ \t]+(?=\n)/g, '')
    .replace(/\n{2,}/g, '\n')
    .trim();
}

/**
 * Pure repeat target resolver:
 * Decides reload target strictly from state properties, never from nav tab CSS classes.
 * @param {object} state
 * @returns {{ kind: string, id?: any, category?: string, index?: any, key?: string, isSample?: boolean }}
 */
function resolveRepeatTarget(state) {
  if (!state || typeof state !== 'object') {
    return { kind: 'lesson', id: 1 };
  }
  const type = state.currentExerciseType || state.exerciseType || state.kind || state.type || 'lesson';

  if (type === 'test') {
    const id = state.currentTestId !== undefined ? state.currentTestId : (state.currentLessonId !== undefined ? state.currentLessonId : (state.id !== undefined ? state.id : 1));
    return { kind: 'test', id };
  }

  if (type === 'article') {
    let cat = state.currentArticleCat || state.category || null;
    let idx = state.currentArticleIdx !== undefined ? state.currentArticleIdx : (state.index !== undefined ? state.index : null);
    const rawId = state.currentArticleId || state.articleId || null;
    if ((!cat || idx === null) && typeof rawId === 'string' && rawId.includes('/')) {
      const slashIdx = rawId.indexOf('/');
      cat = rawId.slice(0, slashIdx);
      idx = rawId.slice(slashIdx + 1);
    }
    const key = state.currentArticleKey || state.key || (cat && idx !== null ? `${cat}:${idx}` : null);
    return { kind: 'article', category: cat, index: idx, key };
  }

  if (type === 'custom-article') {
    const id = state.currentCustomArticleId || state.customArticleId || state.currentArticleId || state.id || null;
    return { kind: 'custom-article', id };
  }

  if (type === 'dictation' || type === 'sample-dictation') {
    const id = state.currentDictationId !== undefined ? state.currentDictationId : (state.dictationId !== undefined ? state.dictationId : (state.id !== undefined ? state.id : null));
    const isSample = Boolean(state.isSampleDictation || state.isSample || (typeof id === 'string' && id.startsWith('sample:')));
    return { kind: 'dictation', id, isSample };
  }

  if (type === 'weak-keys') {
    return { kind: 'weak-keys' };
  }

  const id = state.currentLessonId !== undefined ? state.currentLessonId : (state.lessonId !== undefined ? state.lessonId : (state.id !== undefined ? state.id : 1));
  return { kind: 'lesson', id };
}

/**
 * Composes stage texts for a lesson adhering to curriculum pedagogy:
 * - Lessons in 'intro' and 'home-row' units (lessons 0..5) MUST NOT require the Enter key.
 *   Their stages are joined with a space (' ') for uninterrupted continuous typing.
 * - Subsequent lessons where Enter is integrated use '\n' between stages.
 *
 * @param {object} lessonData - Lesson object with stages array
 * @param {number|string} [lessonNum] - Lesson order / number
 * @returns {string} - Composed exercise text
 */
function composeLessonText(lessonData, lessonNum, mode = 'standard') {
  if (!lessonData || !Array.isArray(lessonData.stages)) return '';
  const stageMap = {};
  const stageList = [];
  for (const s of lessonData.stages) {
    if (s && s.text && !s.generated) {
      const trimmed = String(s.text).trim();
      if (trimmed) {
        stageMap[s.type] = trimmed;
        stageList.push({ type: s.type, text: trimmed });
      }
    }
  }
  if (stageList.length === 0) return '';

  const order = (typeof lessonNum === 'number')
    ? lessonNum
    : (lessonData && typeof lessonData.order === 'number' ? lessonData.order : Number(lessonNum || 0));

  const unit = lessonData && lessonData.unit ? String(lessonData.unit).toLowerCase() : '';
  const isIntroOrHomeRow = (unit === 'intro' || unit === 'home-row' || order <= 5);
  const separator = isIntroOrHomeRow ? ' ' : '\n';

  const fullJoined = stageList.map(s => s.text).join(separator);

  // Intensive mode, Lesson 0 orientation, single stage, or already short full lessons (<= 350 chars)
  if (mode === 'intensive' || order === 0 || stageList.length <= 1 || fullJoined.length <= 350) {
    return isIntroOrHomeRow ? fullJoined.replace(/ {2,}/g, ' ').trim() : fullJoined.trim();
  }

  // Standard mode for multi-stage lessons: 350–600 characters, includes sentences where possible,
  // eliminates repeated 4-word runs across stages, and preserves newline breaks in sentence stages.
  const collectWordRunSet = (text, span = 4) => {
    const runs = new Set();
    const tokens = String(text || '').trim().split(/\s+/).filter(Boolean);
    for (let i = 0; i <= tokens.length - span; i++) {
      runs.add(tokens.slice(i, i + span).join(' '));
    }
    return runs;
  };

  const appendNonOverlappingWords = (sourceText, existingParts, maxTotalLen, minTargetLen = 0) => {
    const tokens = String(sourceText || '').trim().split(/\s+/).filter(Boolean);
    if (tokens.length === 0) return '';
    const introTailSet = new Set(String(existingParts[0] || '').trim().split(/\s+/).filter(Boolean).slice(-8));
    const existingRuns = collectWordRunSet(existingParts.join(' '), 4);

    const filtered = [];
    let skippingIntroTail = true;
    for (const w of tokens) {
      if (skippingIntroTail && introTailSet.has(w)) {
        continue;
      }
      skippingIntroTail = false;
      filtered.push(w);
    }
    const candidatePool = filtered.length > 0 ? filtered : tokens;
    const added = [];
    for (const w of candidatePool) {
      if (added.length >= 3) {
        const probeRun4 = [...added.slice(-3), w].join(' ');
        if (existingRuns.has(probeRun4)) continue;
      }
      const nextStr = added.length ? `${added.join(' ')} ${w}` : w;
      const nextLen = currentLength + separator.length + nextStr.length;
      if (nextLen > maxTotalLen && (minTargetLen === 0 || currentLength + separator.length + added.join(' ').length >= minTargetLen)) {
        break;
      }
      added.push(w);
    }
    return added.join(' ');
  };

  const introText = stageMap.introduce || stageList[0].text;
  const parts = [introText];
  let currentLength = introText.length;

  // 1. Add words from 'words' stage (or 'reinforce' if no words), avoiding duplicate runs
  const wordSource = stageMap.words || (stageMap.sentences ? null : stageMap.reinforce);
  if (wordSource) {
    const wordCap = stageMap.sentences ? 280 : 550;
    const chunk = appendNonOverlappingWords(wordSource, parts, wordCap, 0);
    if (chunk) {
      parts.push(chunk);
      currentLength += separator.length + chunk.length;
    }
  }

  // 2. Add sentences from 'sentences' stage while preserving line breaks
  if (stageMap.sentences) {
    const sentText = stageMap.sentences;
    const sentLines = sentText.split(/\n+/).map(s => s.trim()).filter(Boolean);
    const addedSentences = [];
    for (const line of sentLines) {
      const nextLen = currentLength + separator.length + line.length;
      if (nextLen > 580) {
        if (addedSentences.length === 0 || currentLength < 350) {
          // Trim only the overflowing line on word boundaries without stripping previous line breaks
          const lineWords = line.split(/\s+/).filter(Boolean);
          const trimmedLine = [];
          for (const w of lineWords) {
            const candidateLine = trimmedLine.length ? `${trimmedLine.join(' ')} ${w}` : w;
            if (currentLength + separator.length + candidateLine.length > 580 && trimmedLine.length > 0) {
              break;
            }
            trimmedLine.push(w);
          }
          if (trimmedLine.length > 0) {
            const partial = trimmedLine.join(' ');
            addedSentences.push(partial);
            currentLength += separator.length + partial.length;
          }
        }
        break;
      }
      addedSentences.push(line);
      currentLength = nextLen;
      if (currentLength >= 440) break;
    }
    if (addedSentences.length > 0) {
      parts.push(addedSentences.join(separator));
    }
  }

  // 3. Fallback: if still below 350 characters and reinforce stage exists, append non-overlapping words
  if (currentLength < 350 && stageMap.reinforce && !parts.includes(stageMap.reinforce)) {
    const chunk = appendNonOverlappingWords(stageMap.reinforce, parts, 580, 350);
    if (chunk) {
      parts.push(chunk);
      currentLength += separator.length + chunk.length;
    }
  }

  const result = parts.join(separator);
  return isIntroOrHomeRow ? result.replace(/ {2,}/g, ' ').trim() : result.trim();
}

function hasIntensiveDrill(lessonData, lessonNum) {
  const order = (typeof lessonNum === 'number')
    ? lessonNum
    : (lessonData && typeof lessonData.order === 'number' ? lessonData.order : Number(lessonNum || 0));
  if (order <= 0) return false;
  if (!lessonData || !Array.isArray(lessonData.stages)) return false;
  const stageTexts = lessonData.stages
    .filter(s => s && s.text && !s.generated)
    .map(s => String(s.text).trim())
    .filter(Boolean);
  if (stageTexts.length <= 1) return false;
  const fullJoined = stageTexts.join(' ');
  const standardText = composeLessonText(lessonData, lessonNum, 'standard');
  return fullJoined.length > standardText.length + 50;
}

/* ==========================================================================
   Words War Adaptive Game Engine (FEAT-44)
   ========================================================================== */

const CURATED_GAME_TIER_WORDS = {
  arabic: {
    beginner: [
      "يد", "دم", "فم", "أب", "أم", "أخ", "علم", "قلم", "نور", "أمل",
      "عدل", "صدق", "صبر", "فكر", "حلم", "زمن", "خير", "عزم", "نصر", "أمن",
      "بحر", "شمس", "قمر", "نجم", "فجر", "ورد", "ذهب", "عين", "قلب", "وطن"
    ],
    intermediate: [
      "كتاب", "حكمة", "وفاء", "سماء", "حياة", "إبداع", "نجاح", "تفوق", "نشاط", "حاسوب",
      "لوحة", "طريق", "نهضة", "أمان", "تعليم", "مدرسة", "فضاء", "إتقان", "عزيمة", "طموح",
      "رسالة", "سلام", "أمانة", "سفينة", "كوكب", "بناء", "تطور", "معرفة", "صناعة", "حضارة"
    ],
    pro: [
      "استمرار", "مسؤولية", "استراتيجية", "تكنولوجيا", "ديمقراطية", "استقرار", "شخصيات", "مستكشفون",
      "ابتكارات", "احترافية", "المعلومات", "البرمجيات", "إلكتروني", "مستودعات", "المستقبل", "مستقبل",
      "إمكانات", "استيعاب", "استنتاج", "المجتمعات", "التطورات", "المعاصرة", "الاتصالات"
    ]
  },
  english: {
    beginner: [
      "go", "to", "in", "on", "at", "it", "is", "he", "we", "up",
      "cat", "dog", "sun", "sky", "run", "key", "pen", "red", "car", "day",
      "top", "box", "air", "art", "map", "bus", "cup", "sea", "eye", "row"
    ],
    intermediate: [
      "code", "data", "byte", "file", "disk", "type", "fast", "gold", "tree", "star",
      "home", "game", "flow", "mind", "path", "work", "time", "word", "keys", "pace",
      "grow", "task", "core", "hero", "wave", "light", "speed", "train", "clean", "focus",
      "sound", "smart", "quick", "power", "music"
    ],
    pro: [
      "keyboard", "practice", "computer", "software", "terminal", "algorithm", "function", "variable",
      "learning", "accuracy", "language", "absolute", "developer", "hardware", "sequence", "discipline",
      "framework", "execution", "technology", "knowledge", "structure", "challenge", "progress", "mastery"
    ]
  }
};

const GAME_TIERS = {
  beginner: {
    name: 'beginner',
    minLen: 2,
    maxLen: 3,
    baseSpeed: 2.75, // ~10s across 550px at 20fps
    initialLives: 5,
    waveThreshold: 4,
    baseCadence: 3500
  },
  intermediate: {
    name: 'intermediate',
    minLen: 4,
    maxLen: 5,
    baseSpeed: 4.50, // ~6s across 550px at 20fps
    initialLives: 3,
    waveThreshold: 5,
    baseCadence: 2400
  },
  pro: {
    name: 'pro',
    minLen: 6,
    maxLen: 10,
    baseSpeed: 7.20, // ~3.8s across 550px at 20fps
    initialLives: 3,
    waveThreshold: 6,
    baseCadence: 1600
  }
};

function extractLessonWords(stages, lang) {
  if (!Array.isArray(stages)) return [];
  const words = new Set();
  const isEn = (lang === 'english' || lang === 'en');

  for (const stage of stages) {
    if (!stage) continue;
    const rawText = typeof stage === 'string'
      ? stage
      : (stage.text && !stage.generated ? String(stage.text) : '');
    if (!rawText) continue;

    const cleanedText = rawText
      .replace(/[\u064B-\u065F\u0670]/g, '')
      .replace(/ـ/g, '')
      .replace(/[،؛؟!.,:\"\'\-–—()[\]{}]/g, ' ');

    const tokens = cleanedText.split(/\s+/).filter(Boolean);
    for (const t of tokens) {
      const clean = isEn ? t.replace(/[^a-zA-Z]/g, '') : t.replace(/[^\u0621-\u064A]/g, '');
      if (clean.length >= 2) {
        words.add(isEn ? clean.toLowerCase() : clean);
      }
    }
  }
  return Array.from(words);
}

function resolveAdaptiveGameWordPool(options = {}) {
  const { history = [], curriculumLessons = {}, lang = 'arabic', tierName = 'beginner', useOnlyLearned = false } = options;
  const langKey = (lang === 'english' || lang === 'en') ? 'english' : 'arabic';
  const tierCfg = GAME_TIERS[tierName] || GAME_TIERS.beginner;
  const curatedFallback = (CURATED_GAME_TIER_WORDS[langKey] && CURATED_GAME_TIER_WORDS[langKey][tierCfg.name])
    ? [...CURATED_GAME_TIER_WORDS[langKey][tierCfg.name]]
    : [];

  if (!useOnlyLearned) {
    return curatedFallback;
  }

  const passedLessonIds = new Set();
  if (Array.isArray(history)) {
    for (const item of history) {
      if (item && item.accuracy >= 95) {
        if (item.exercise_type === 'lesson' && typeof item.lesson_id !== 'undefined') {
          passedLessonIds.add(Number(item.lesson_id));
        } else if (item.exercise_type && typeof item.exercise_type === 'object' && item.exercise_type.type === 'Lesson') {
          passedLessonIds.add(Number(item.exercise_type.number || 0));
        }
      }
    }
  }

  const stagesToExtract = [];
  if (curriculumLessons && typeof curriculumLessons === 'object') {
    for (const id of passedLessonIds) {
      const lesson = curriculumLessons[id] || curriculumLessons[String(id)];
      if (lesson && Array.isArray(lesson.stages)) {
        stagesToExtract.push(...lesson.stages);
      }
    }
  }

  const rawExtracted = extractLessonWords(stagesToExtract, langKey);
  const filtered = rawExtracted.filter(w => w.length >= tierCfg.minLen && w.length <= tierCfg.maxLen);

  if (filtered.length >= 15) {
    return filtered;
  }

  const merged = Array.from(new Set([...filtered, ...curatedFallback]));
  return merged.length >= 15 ? merged : curatedFallback;
}

function calculateGameWaveParams(tierName, wave) {
  const tier = GAME_TIERS[tierName] || GAME_TIERS.beginner;
  const w = Math.max(1, Number(wave || 1));
  const speedMultiplier = Math.min(1 + (w - 1) * 0.06, 1.80);
  const speed = Math.round(tier.baseSpeed * speedMultiplier * 100) / 100;
  const cadence = Math.max(tier.baseCadence - (w - 1) * 150, 900);
  return {
    speed,
    cadence,
    waveWordsThreshold: tier.waveThreshold
  };
}

function evaluateGameWordMatch(typed, activeWords, isEn = false) {
  if (typeof typed !== 'string' || !Array.isArray(activeWords)) return -1;
  const normalizedTyped = typed.trim();
  if (!normalizedTyped) return -1;

  for (let i = 0; i < activeWords.length; i++) {
    const item = activeWords[i];
    if (!item || typeof item.text !== 'string') continue;
    if (isEn) {
      if (item.text.toLowerCase() === normalizedTyped.toLowerCase()) {
        return i;
      }
    } else {
      if (item.text === normalizedTyped) {
        return i;
      }
    }
  }
  return -1;
}

/**
 * Computes aggregate trainee stats directly from session history so stats
 * persist accurately across restarts even when summary fields are omitted.
 * @param {object} profile
 * @returns {{ bestNetWpm: number, totalPracticeTimeSecs: number, avgNetWpm: number, avgAccuracy: number }}
 */
function computeProfileAggregateStats(profile) {
  if (!profile || typeof profile !== 'object') {
    return { bestNetWpm: 0, totalPracticeTimeSecs: 0, avgNetWpm: 0, avgAccuracy: 100 };
  }
  const history = Array.isArray(profile.history) ? profile.history : [];
  let maxWpm = (typeof profile.best_net_wpm === 'number' && Number.isFinite(profile.best_net_wpm) && profile.best_net_wpm > 0)
    ? profile.best_net_wpm
    : 0;
  let sumDuration = 0;
  let sumWpm = 0;
  let wpmCount = 0;
  let sumAcc = 0;
  let accCount = 0;

  for (const h of history) {
    if (!h || typeof h !== 'object') continue;
    if (typeof h.net_wpm === 'number' && Number.isFinite(h.net_wpm) && h.net_wpm >= 0) {
      if (h.net_wpm > maxWpm) maxWpm = h.net_wpm;
      sumWpm += h.net_wpm;
      wpmCount += 1;
    }
    if (typeof h.accuracy === 'number' && Number.isFinite(h.accuracy) && h.accuracy >= 0) {
      sumAcc += h.accuracy;
      accCount += 1;
    }
    const dur = (typeof h.duration_secs === 'number' && Number.isFinite(h.duration_secs) && h.duration_secs > 0)
      ? h.duration_secs
      : ((typeof h.duration_seconds === 'number' && Number.isFinite(h.duration_seconds) && h.duration_seconds > 0)
          ? h.duration_seconds
          : 0);
    sumDuration += dur;
  }

  const storedTime = (typeof profile.total_practice_time_secs === 'number' && Number.isFinite(profile.total_practice_time_secs) && profile.total_practice_time_secs > 0)
    ? profile.total_practice_time_secs
    : 0;
  const totalPracticeTimeSecs = Math.max(storedTime, sumDuration);
  const avgNetWpm = wpmCount > 0 ? (sumWpm / wpmCount) : 0;
  const avgAccuracy = accCount > 0
    ? (sumAcc / accCount)
    : (typeof profile.avg_accuracy === 'number' && Number.isFinite(profile.avg_accuracy) ? profile.avg_accuracy : 100);

  return {
    bestNetWpm: maxWpm,
    totalPracticeTimeSecs,
    avgNetWpm,
    avgAccuracy
  };
}

const TypingCoreApi = {
  LAM_ALEF_KEYS,
  KEY_LABELS_ENGLISH,
  KEY_LABELS_ARABIC,
  ARABIC_SYMBOLS_MAP,
  isControlOrModifierKey,
  shouldCollectKeypressForKeydown,
  combineCollectedKeypressChars,
  createKeyEventCollector,
  collectKeyEventsToKeystrokes,
  resolveInputKeyForExercise,
  matchKeystroke,
  applyKeystrokeStats,
  computeSpanUpdates,
  getKeySoundProfile,
  isCharForLanguage,
  filterWeakKeysByLanguage,
  buildWeakKeysDrill,
  calculateTypingMetrics,
  computeProfileAggregateStats,
  computeSecondLineScroll,
  formatWpm,
  formatAccuracy,
  getInitials,
  normalizeExerciseText,
  resolveRepeatTarget,
  composeLessonText,
  hasIntensiveDrill,
  CURATED_GAME_TIER_WORDS,
  GAME_TIERS,
  extractLessonWords,
  resolveAdaptiveGameWordPool,
  calculateGameWaveParams,
  evaluateGameWordMatch
};

if (typeof module !== 'undefined' && module.exports) {
  module.exports = TypingCoreApi;
}

if (typeof window !== 'undefined') {
  window.TypingCore = TypingCoreApi;
} else if (root) {
  root.TypingCore = TypingCoreApi;
}
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this));
