/**
 * curriculum-checker.js
 * Automated validation engine for Typing Tutor curriculum adhering to docs/curriculum-spec.md §7.
 */

(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.CurriculumChecker = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const ALL_ARABIC_LETTERS = new Set([
    'ا', 'ب', 'ت', 'ث', 'ج', 'ح', 'خ', 'د', 'ذ', 'ر', 'ز', 'س', 'ش', 'ص', 'ض',
    'ط', 'ظ', 'ع', 'غ', 'ف', 'ق', 'ك', 'ل', 'م', 'ن', 'ه', 'و', 'ي', 'ة', 'ى',
    'ء', 'أ', 'إ', 'آ', 'ؤ', 'ئ'
  ]);

  const ALL_ENGLISH_LETTERS = new Set('abcdefghijklmnopqrstuvwxyz'.split(''));

  const DIGITS = new Set('0123456789'.split(''));

  const STAGE_BOUNDS = {
    introduce: { min: 60, max: 150 },
    reinforce: { min: 150, max: 300 },
    words: { min: 150, max: 300 },
    sentences: { min: 150, max: 350 }
  };

  const EXPECTED_UNITS_ORDER = [
    'intro',
    'home-row',
    'top-row',
    'bottom-row',
    'shift-symbols',
    'numbers',
    'review'
  ];

  const EXPECTED_UNITS_V2 = [
    'intro',
    'home-row',
    'top-row',
    'bottom-row',
    'shift-symbols',
    'numbers',
    'numpad'
  ];

  const STAGE_BOUNDS_V2 = {
    introduce: { min: 70, max: 105 },
    reinforce: { min: 80, max: 140 },
    words: { min: 80, max: 140 },
    sentences: { min: 80, max: 140 },
    review: { min: 80, max: 140 }
  };

  function addAllowedKey(set, k) {
    set.add(k);
    if (k === 'لا') { set.add('ل'); set.add('ا'); }
    if (k === 'لأ') { set.add('ل'); set.add('أ'); }
    if (k === 'لإ') { set.add('ل'); set.add('إ'); }
    if (k === 'لآ') { set.add('ل'); set.add('آ'); }
  }

  /**
   * Rule 1: Every character in every stage text is in the allowed characters for that lesson.
   * Allowed characters = lesson's new_keys + all earlier lessons' new_keys + space + \n.
   * For Lesson 00 (intro), anchor trial keys are allowed:
   * Arabic: ب, ت, space, \n
   * English: f, j, space, \n
   */
  function checkRule1(lessons, lang, includeReview = false) {
    const accumulatedKeys = new Set([' ', '\n']);
    const isArabic = lang === 'arabic';

    // Special allowance for lesson 00 trial anchor keys
    const introAnchorKeys = isArabic ? ['ب', 'ت'] : ['f', 'j'];

    for (let i = 0; i < lessons.length; i++) {
      const lesson = lessons[i];
      if (lesson.order === 0) {
        introAnchorKeys.forEach(k => accumulatedKeys.add(k));
      } else {
        (lesson.new_keys || []).forEach(k => {
          accumulatedKeys.add(k);
          if (k === 'لا') { accumulatedKeys.add('ل'); accumulatedKeys.add('ا'); }
          if (k === 'لأ') { accumulatedKeys.add('ل'); accumulatedKeys.add('أ'); }
          if (k === 'لإ') { accumulatedKeys.add('ل'); accumulatedKeys.add('إ'); }
          if (k === 'لآ') { accumulatedKeys.add('ل'); accumulatedKeys.add('آ'); }
        });
      }

      for (const stage of (lesson.stages || [])) {
        if (!stage.text || (!includeReview && stage.type === 'review')) continue;
        const text = stage.text;
        for (let c = 0; c < text.length; c++) {
          const char = text[c];
          if (!accumulatedKeys.has(char)) {
            return {
              ok: false,
              rule: 1,
              code: 'ERR_UNALLOWED_CHAR',
              lessonId: lesson.id,
              stageType: stage.type,
              char: char,
              message: `Character "${char}" (U+${char.charCodeAt(0).toString(16)}) in ${lesson.id} (${stage.type}) is not in allowed keys`
            };
          }
        }
      }
    }
    return { ok: true };
  }

  /**
   * Rule 2: Every key in new_keys has an entry in the physical finger map.
   */
  function checkRule2(lessons, fingerMap) {
    for (const lesson of lessons) {
      for (const key of (lesson.new_keys || [])) {
        if (!fingerMap || !fingerMap[key]) {
          return {
            ok: false,
            rule: 2,
            code: 'ERR_UNMAPPED_KEY',
            lessonId: lesson.id,
            key: key,
            message: `Key "${key}" in ${lesson.id} has no entry in finger map`
          };
        }
      }
    }
    return { ok: true };
  }

  /**
   * Rule 3: No character is repeated in new_keys across lessons.
   */
  function checkRule3(lessons) {
    const seen = new Map();
    for (const lesson of lessons) {
      for (const key of (lesson.new_keys || [])) {
        if (seen.has(key)) {
          return {
            ok: false,
            rule: 3,
            code: 'ERR_DUPLICATE_KEY',
            lessonId: lesson.id,
            previousLessonId: seen.get(key),
            key: key,
            message: `Key "${key}" in ${lesson.id} was already introduced in ${seen.get(key)}`
          };
        }
        seen.set(key, lesson.id);
      }
    }
    return { ok: true };
  }

  /**
   * Rule 4: By the end of the beginner level, the entire alphabet and digits 0-9 have been taught.
   */
  function checkRule4(lessons, lang) {
    const taught = new Set();
    let digitsTaught = false;

    for (const lesson of lessons) {
      for (const key of (lesson.new_keys || [])) {
        taught.add(key);
        if (key === 'لا') { taught.add('ل'); taught.add('ا'); }
        if (key === 'لأ') { taught.add('ل'); taught.add('أ'); }
        if (key === 'لإ') { taught.add('ل'); taught.add('إ'); }
        if (key === 'لآ') { taught.add('ل'); taught.add('آ'); }
      }
      if (lesson.unit === 'numbers') {
        const hasAllDigits = Array.from(DIGITS).every(d => (lesson.new_keys || []).includes(d));
        if (hasAllDigits) digitsTaught = true;
      }
    }

    const expectedLetters = lang === 'arabic' ? ALL_ARABIC_LETTERS : ALL_ENGLISH_LETTERS;
    const missing = [];
    for (const letter of expectedLetters) {
      if (!taught.has(letter)) {
        missing.push(letter);
      }
    }

    if (missing.length > 0) {
      return {
        ok: false,
        rule: 4,
        code: 'ERR_INCOMPLETE_ALPHABET',
        missing: missing,
        message: `Missing alphabet letters: ${missing.join(' ')}`
      };
    }

    if (!digitsTaught) {
      return {
        ok: false,
        rule: 4,
        code: 'ERR_MISSING_DIGITS',
        message: 'Digits 0-9 were not all introduced in numbers unit'
      };
    }

    return { ok: true };
  }

  /**
   * Rule 5: Stage lengths are within the exact bounds in spec §3.2.
   * introduce: 60-150, reinforce: 150-300, words: 150-300, sentences: 150-350.
   */
  function checkRule5(lessons) {
    for (const lesson of lessons) {
      for (const stage of (lesson.stages || [])) {
        if (stage.type === 'review') continue;
        const bounds = STAGE_BOUNDS[stage.type];
        if (!bounds) continue;
        const len = (stage.text || '').length;
        if (len < bounds.min || len > bounds.max) {
          return {
            ok: false,
            rule: 5,
            code: 'ERR_STAGE_LENGTH',
            lessonId: lesson.id,
            stageType: stage.type,
            length: len,
            min: bounds.min,
            max: bounds.max,
            message: `Stage ${stage.type} in ${lesson.id} length ${len} out of bounds [${bounds.min}, ${bounds.max}]`
          };
        }
      }
    }
    return { ok: true };
  }

  /**
   * Rule 6: Every i18n key referenced in lessons exists in both ar.json and en.json.
   */
  function checkRule6(lessons, arDict, enDict) {
    for (const lesson of lessons) {
      const i18n = lesson.i18n || {};
      const keysToCheck = [];
      if (i18n.title) keysToCheck.push(i18n.title);
      if (i18n.summary) keysToCheck.push(i18n.summary);
      if (i18n.tip) keysToCheck.push(i18n.tip);
      if (i18n.key_tips) {
        Object.values(i18n.key_tips).forEach(k => keysToCheck.push(k));
      }

      for (const key of keysToCheck) {
        if (!arDict || typeof arDict[key] !== 'string' || arDict[key].trim().length === 0) {
          return {
            ok: false,
            rule: 6,
            code: 'ERR_MISSING_I18N',
            lessonId: lesson.id,
            key: key,
            dict: 'ar',
            message: `Key "${key}" referenced in ${lesson.id} missing or empty in ar.json`
          };
        }
        if (!enDict || typeof enDict[key] !== 'string' || enDict[key].trim().length === 0) {
          return {
            ok: false,
            rule: 6,
            code: 'ERR_MISSING_I18N',
            lessonId: lesson.id,
            key: key,
            dict: 'en',
            message: `Key "${key}" referenced in ${lesson.id} missing or empty in en.json`
          };
        }
      }
    }
    return { ok: true };
  }

  /**
   * Rule 7: Level test text length is 300-600 characters and contains only beginner-taught keys.
   */
  function checkRule7(testObj, lessons, lang) {
    if (!testObj || typeof testObj.text !== 'string') {
      return {
        ok: false,
        rule: 7,
        code: 'ERR_INVALID_TEST',
        message: 'Level test missing or has no text string'
      };
    }

    const len = testObj.text.length;
    if (len < 300 || len > 600) {
      return {
        ok: false,
        rule: 7,
        code: 'ERR_INVALID_TEST',
        length: len,
        message: `Level test text length ${len} out of bounds [300, 600]`
      };
    }

    const taught = new Set([' ', '\n']);
    for (const lesson of lessons) {
      for (const k of (lesson.new_keys || [])) {
        taught.add(k);
        if (k === 'لا') { taught.add('ل'); taught.add('ا'); }
        if (k === 'لأ') { taught.add('ل'); taught.add('أ'); }
        if (k === 'لإ') { taught.add('ل'); taught.add('إ'); }
        if (k === 'لآ') { taught.add('ل'); taught.add('آ'); }
      }
    }

    for (let i = 0; i < testObj.text.length; i++) {
      const ch = testObj.text[i];
      if (!taught.has(ch)) {
        return {
          ok: false,
          rule: 7,
          code: 'ERR_UNALLOWED_CHAR',
          char: ch,
          message: `Level test contains unlearned char "${ch}" (U+${ch.charCodeAt(0).toString(16)})`
        };
      }
    }

    return { ok: true };
  }

  /**
   * Rule 8: Index structural parity:
   * - Both indexes contain identical levels ('beginner').
   * - Both contain identical 7 units in the same order ('intro', 'home-row', 'top-row', 'bottom-row', 'shift-symbols', 'numbers', 'review').
   * - Both contain a level test ID.
   * - Lesson counts per unit may differ.
   */
  function checkRule8(arIndex, enIndex) {
    if (!arIndex || !enIndex) {
      return { ok: false, rule: 8, code: 'ERR_INDEX_MISMATCH', message: 'Index object missing' };
    }
    if (!Array.isArray(arIndex.levels) || !Array.isArray(enIndex.levels)) {
      return { ok: false, rule: 8, code: 'ERR_INDEX_MISMATCH', message: 'levels array missing' };
    }
    if (arIndex.levels.length !== enIndex.levels.length) {
      return { ok: false, rule: 8, code: 'ERR_INDEX_MISMATCH', message: 'levels count mismatch' };
    }

    for (let l = 0; l < arIndex.levels.length; l++) {
      const arLvl = arIndex.levels[l];
      const enLvl = enIndex.levels[l];
      if (arLvl.id !== enLvl.id) {
        return { ok: false, rule: 8, code: 'ERR_INDEX_MISMATCH', message: `Level ID mismatch: ${arLvl.id} vs ${enLvl.id}` };
      }
      if (!arLvl.test || !enLvl.test) {
        return { ok: false, rule: 8, code: 'ERR_INDEX_MISMATCH', message: 'Missing level test in index' };
      }

      const arUnitIds = (arLvl.units || []).map(u => u.id);
      const enUnitIds = (enLvl.units || []).map(u => u.id);

      if (JSON.stringify(arUnitIds) !== JSON.stringify(EXPECTED_UNITS_ORDER)) {
        return {
          ok: false,
          rule: 8,
          code: 'ERR_INDEX_MISMATCH',
          message: `Arabic units do not match expected 7 units order: got ${JSON.stringify(arUnitIds)}`
        };
      }
      if (JSON.stringify(enUnitIds) !== JSON.stringify(EXPECTED_UNITS_ORDER)) {
        return {
          ok: false,
          rule: 8,
          code: 'ERR_INDEX_MISMATCH',
          message: `English units do not match expected 7 units order: got ${JSON.stringify(enUnitIds)}`
        };
      }
    }

    return { ok: true };
  }

  /**
   * Rule 9: Pure isolated new_keys lead-in for beginner lessons.
   * For lessons with order >= 1 and order <= maxOrder (default 18),
   * the introduce stage text must start with at least 70 characters
   * consisting strictly of the lesson's new_keys and spaces, before
   * introducing any previously learned keys or words.
   */
  function checkRule9(lessons, lang, maxOrder = 18) {
    const accumulatedPriorKeys = new Set([' ', '\n']);
    const isArabic = lang === 'arabic';
    const introAnchorKeys = isArabic ? ['ب', 'ت'] : ['f', 'j'];

    for (const lesson of lessons) {
      if (lesson.order === 0) {
        introAnchorKeys.forEach(k => accumulatedPriorKeys.add(k));
        const introStage = (lesson.stages || []).find(s => s.type === 'introduce');
        if (introStage && introStage.text) {
          const text = introStage.text;
          const allowedAnchor = new Set([' ', '\n', ...introAnchorKeys]);
          let pureLength = 0;
          for (let c = 0; c < text.length; c++) {
            if (allowedAnchor.has(text[c])) {
              pureLength++;
            } else {
              break;
            }
          }
          if (pureLength < 70) {
            return {
              ok: false,
              rule: 9,
              code: 'ERR_SHORT_LEAD_IN',
              lessonId: lesson.id,
              pureLength,
              minRequired: 70,
              message: `Lead-in in ${lesson.id} is only ${pureLength} characters (< 70 required)`
            };
          }
        }
        continue;
      }

      if (lesson.order >= 1 && lesson.order <= maxOrder) {
        const newKeys = lesson.new_keys || [];
        if (newKeys.length > 0) {
          const introStage = (lesson.stages || []).find(s => s.type === 'introduce');
          if (!introStage || !introStage.text) {
            return {
              ok: false,
              rule: 9,
              code: 'ERR_MISSING_INTRODUCE_STAGE',
              lessonId: lesson.id,
              message: `Lesson ${lesson.id} missing introduce stage text`
            };
          }

          const text = introStage.text;
          const allowedNew = new Set([' ', '\n']);
          newKeys.forEach(k => {
            allowedNew.add(k);
            if (k === 'لا') { allowedNew.add('ل'); allowedNew.add('ا'); }
            if (k === 'لأ') { allowedNew.add('ل'); allowedNew.add('أ'); }
            if (k === 'لإ') { allowedNew.add('ل'); allowedNew.add('إ'); }
            if (k === 'لآ') { allowedNew.add('ل'); allowedNew.add('آ'); }
          });

          let firstForeignIdx = -1;
          for (let c = 0; c < text.length; c++) {
            if (!allowedNew.has(text[c])) {
              firstForeignIdx = c;
              break;
            }
          }

          const pureLength = firstForeignIdx === -1 ? text.length : firstForeignIdx;
          if (pureLength < 70) {
            const foreignChar = firstForeignIdx !== -1 ? text[firstForeignIdx] : null;
            if (foreignChar && !accumulatedPriorKeys.has(foreignChar)) {
              return {
                ok: false,
                rule: 9,
                code: 'ERR_IMPURE_LEAD_IN',
                lessonId: lesson.id,
                char: foreignChar,
                index: firstForeignIdx,
                message: `Lead-in in ${lesson.id} contains foreign key "${foreignChar}" at index ${firstForeignIdx}`
              };
            }
            return {
              ok: false,
              rule: 9,
              code: 'ERR_SHORT_LEAD_IN',
              lessonId: lesson.id,
              pureLength: pureLength,
              minRequired: 70,
              message: `Lead-in in ${lesson.id} is only ${pureLength} characters (< 70 required) before introducing other keys`
            };
          }
        }
      }

      // Add to accumulated prior keys
      (lesson.new_keys || []).forEach(k => {
        accumulatedPriorKeys.add(k);
        if (k === 'لا') { accumulatedPriorKeys.add('ل'); accumulatedPriorKeys.add('ا'); }
        if (k === 'لأ') { accumulatedPriorKeys.add('ل'); accumulatedPriorKeys.add('أ'); }
        if (k === 'لإ') { accumulatedPriorKeys.add('ل'); accumulatedPriorKeys.add('إ'); }
        if (k === 'لآ') { accumulatedPriorKeys.add('ل'); accumulatedPriorKeys.add('آ'); }
      });
    }

    return { ok: true };
  }

  /**
   * Rule 10: No two stages of one lesson have identical text, and no stage
   * is a prefix or subset copy of another stage in that lesson.
   */
  function collectRule10Violations(lessons, includeReview = false) {
    const violations = [];
    for (const lesson of lessons) {
      const stages = (lesson.stages || []).filter(
        s => s && (includeReview || s.type !== 'review') && typeof s.text === 'string'
      );
      for (let i = 0; i < stages.length; i++) {
        const textA = stages[i].text.trim();
        if (!textA) continue;
        for (let j = i + 1; j < stages.length; j++) {
          const textB = stages[j].text.trim();
          if (!textB) continue;
          if (textA === textB) {
            violations.push({
              rule: 10,
              code: 'ERR_DUPLICATE_STAGE',
              lessonId: lesson.id,
              stageA: stages[i].type,
              stageB: stages[j].type,
              message: `Stages "${stages[i].type}" and "${stages[j].type}" in ${lesson.id} have identical text`
            });
          } else if (textA.includes(textB)) {
            violations.push({
              rule: 10,
              code: 'ERR_SUBSET_STAGE',
              lessonId: lesson.id,
              stageA: stages[i].type,
              stageB: stages[j].type,
              message: `Stage "${stages[j].type}" in ${lesson.id} is a subset/prefix copy of stage "${stages[i].type}"`
            });
          } else if (textB.includes(textA)) {
            violations.push({
              rule: 10,
              code: 'ERR_SUBSET_STAGE',
              lessonId: lesson.id,
              stageA: stages[j].type,
              stageB: stages[i].type,
              message: `Stage "${stages[i].type}" in ${lesson.id} is a subset/prefix copy of stage "${stages[j].type}"`
            });
          }
        }
      }
    }
    return violations;
  }

  function checkRule10(lessons, includeReview = false) {
    const violations = collectRule10Violations(lessons, includeReview);
    if (violations.length > 0) {
      return { ok: false, ...violations[0] };
    }
    return { ok: true };
  }

  /**
   * Rule 11: No run of 4 consecutive words appears twice inside one stage.
   */
  function collectRule11Violations(lessons, includeReview = false) {
    const violations = [];
    for (const lesson of lessons) {
      for (const stage of (lesson.stages || [])) {
        if ((!includeReview && stage.type === 'review') || !stage.text) continue;
        const words = String(stage.text).trim().split(/\s+/).filter(Boolean);
        if (words.length < 5) continue;
        const seenRuns = new Map();
        for (let i = 0; i <= words.length - 4; i++) {
          const run4 = words.slice(i, i + 4).join(' ');
          if (seenRuns.has(run4)) {
            violations.push({
              rule: 11,
              code: 'ERR_REPEATED_WORD_RUN',
              lessonId: lesson.id,
              stageType: stage.type,
              run: run4,
              firstIndex: seenRuns.get(run4),
              secondIndex: i,
              message: `Run of 4 consecutive words "${run4}" appears twice in ${lesson.id} (${stage.type})`
            });
            break;
          }
          seenRuns.set(run4, i);
        }
      }
    }
    return violations;
  }

  function checkRule11(lessons, includeReview = false) {
    const violations = collectRule11Violations(lessons, includeReview);
    if (violations.length > 0) {
      return { ok: false, ...violations[0] };
    }
    return { ok: true };
  }

  /**
   * Rule 12: Cross-lesson stage uniqueness & shared 6-word run prevention.
   */
  function collectRule12Violations(lessons, includeReview = false) {
    const violations = [];
    for (let idx = 0; idx < lessons.length; idx++) {
      const lesson = lessons[idx];
      if (idx > 0) {
        const prevLesson = lessons[idx - 1];
        for (const currStage of (lesson.stages || [])) {
          if ((!includeReview && currStage.type === 'review') || !currStage.text) continue;
          const prevStage = (prevLesson.stages || []).find(s => s && s.type === currStage.type);
          if (prevStage && prevStage.text && currStage.text.trim() === prevStage.text.trim()) {
            violations.push({
              rule: 12,
              code: 'ERR_PREVIOUS_LESSON_STAGE_DUPLICATE',
              lessonId: lesson.id,
              previousLessonId: prevLesson.id,
              stageType: currStage.type,
              message: `Stage "${currStage.type}" in ${lesson.id} is identical to the same stage in previous ${prevLesson.id}`
            });
          }
        }
      }

      if (includeReview || lesson.order !== 19) {
        for (const currStage of (lesson.stages || [])) {
          if (currStage.type !== 'reinforce' && currStage.type !== 'words' && (!includeReview || currStage.type !== 'review')) {
            continue;
          }
          if (!currStage.text) continue;
          const wordsCurr = String(currStage.text).trim().split(/\s+/).filter(Boolean);
          if (wordsCurr.length < 6) continue;

          for (let pIdx = 0; pIdx < idx; pIdx++) {
            const earlierLesson = lessons[pIdx];
            const earlierStage = (earlierLesson.stages || []).find(s => s && s.type === currStage.type);
            if (!earlierStage || !earlierStage.text) continue;
            const wordsEarlier = String(earlierStage.text).trim().split(/\s+/).filter(Boolean);
            if (wordsEarlier.length < 6) continue;

            const earlier6Runs = new Set();
            for (let e = 0; e <= wordsEarlier.length - 6; e++) {
              earlier6Runs.add(wordsEarlier.slice(e, e + 6).join(' '));
            }

            let found = false;
            for (let c = 0; c <= wordsCurr.length - 6; c++) {
              const run6 = wordsCurr.slice(c, c + 6).join(' ');
              if (earlier6Runs.has(run6)) {
                violations.push({
                  rule: 12,
                  code: 'ERR_CROSS_LESSON_WORD_RUN',
                  lessonId: lesson.id,
                  earlierLessonId: earlierLesson.id,
                  stageType: currStage.type,
                  run: run6,
                  message: `Run of 6 consecutive words "${run6}" in ${lesson.id} (${currStage.type}) was already in earlier ${earlierLesson.id}`
                });
                found = true;
                break;
              }
            }
            if (found) break;
          }
        }
      }
    }
    return violations;
  }

  function checkRule12(lessons, includeReview = false) {
    const violations = collectRule12Violations(lessons, includeReview);
    if (violations.length > 0) {
      return { ok: false, ...violations[0] };
    }
    return { ok: true };
  }

  function collectRule13Violations(lessons, includeReview = false) {
    const violations = [];
    for (const lesson of lessons) {
      const stages = (lesson.stages || []).filter(
        s => s && (includeReview || s.type !== 'review') && typeof s.text === 'string' && s.text.trim().length > 0
      );
      for (let i = 0; i < stages.length; i++) {
        const wordsA = String(stages[i].text).trim().split(/\s+/).filter(Boolean);
        if (wordsA.length < 5) continue;
        const runs5 = new Set();
        for (let k = 0; k <= wordsA.length - 5; k++) {
          runs5.add(wordsA.slice(k, k + 5).join(' '));
        }
        for (let j = i + 1; j < stages.length; j++) {
          const wordsB = String(stages[j].text).trim().split(/\s+/).filter(Boolean);
          if (wordsB.length < 5) continue;
          for (let k = 0; k <= wordsB.length - 5; k++) {
            const run5 = wordsB.slice(k, k + 5).join(' ');
            if (runs5.has(run5)) {
              violations.push({
                rule: 13,
                code: 'ERR_INTRA_LESSON_STAGE_WORD_RUN',
                lessonId: lesson.id,
                stageA: stages[i].type,
                stageB: stages[j].type,
                run: run5
              });
              break;
            }
          }
        }
      }
    }
    return violations;
  }

  function checkRule13(lessons, includeReview = false) {
    const violations = collectRule13Violations(lessons, includeReview);
    if (violations.length > 0) {
      const v = violations[0];
      return {
        ok: false,
        rule: 13,
        code: v.code,
        lessonId: v.lessonId,
        stageA: v.stageA,
        stageB: v.stageB,
        run: v.run,
        message: `Run of 5 consecutive words "${v.run}" is shared between "${v.stageA}" and "${v.stageB}" in ${v.lessonId}`
      };
    }
    return { ok: true };
  }

  function checkNumpadLessonV2(lesson, allowedNumpadChars) {
    if (!lesson || lesson.unit !== 'numpad') {
      return { ok: false, code: 'ERR_INVALID_NUMPAD_UNIT', message: `Expected unit "numpad" on ${lesson && lesson.id}` };
    }
    const allowed = new Set([' ', '\n', ...(allowedNumpadChars || [])]);
    const stages = lesson.stages || [];
    if (stages.length !== 5) {
      return { ok: false, code: 'ERR_STAGE_COUNT', lessonId: lesson.id, message: `Expected 5 stages on ${lesson.id}, found ${stages.length}` };
    }
    for (const stage of stages) {
      if (!stage || stage.generated || typeof stage.text !== 'string') {
        return { ok: false, code: 'ERR_MISSING_STAGE_TEXT', lessonId: lesson.id, message: `Stage missing text in ${lesson.id}` };
      }
      const bounds = STAGE_BOUNDS_V2[stage.type];
      if (!bounds || stage.text.length < bounds.min || stage.text.length > bounds.max) {
        return { ok: false, code: 'ERR_STAGE_LENGTH', lessonId: lesson.id, stageType: stage.type, length: stage.text.length, message: `Stage ${stage.type} in ${lesson.id} length ${stage.text.length} out of V2 bounds` };
      }
      for (let i = 0; i < stage.text.length; i++) {
        if (!allowed.has(stage.text[i])) {
          return {
            ok: false,
            code: 'ERR_UNALLOWED_NUMPAD_CHAR',
            lessonId: lesson.id,
            stageType: stage.type,
            char: stage.text[i],
            message: `Unallowed Numpad char "${stage.text[i]}" in ${lesson.id} (${stage.type})`
          };
        }
      }
    }
    return { ok: true };
  }

  function validateCurriculumV2({ lessons, index, testObj, lang, arDict, enDict, qwertyMap, numpadMap }) {
    if (!index || !Array.isArray(index.units)) {
      return { ok: false, rule: 8, code: 'ERR_INDEX_MISMATCH', message: `V2 index for ${lang} missing top-level units array` };
    }
    if (index.levels !== undefined) {
      return { ok: false, rule: 8, code: 'ERR_LEGACY_LEVELS', message: `V2 index for ${lang} must not declare levels wrapper` };
    }
    const unitIds = index.units.map(u => u.id);
    if (JSON.stringify(unitIds) !== JSON.stringify(EXPECTED_UNITS_V2)) {
      return { ok: false, rule: 8, code: 'ERR_INDEX_MISMATCH', message: `V2 units ${JSON.stringify(unitIds)} mismatch expected ${JSON.stringify(EXPECTED_UNITS_V2)}` };
    }
    if (!Array.isArray(lessons) || lessons.length !== 22) {
      return { ok: false, rule: 8, code: 'ERR_LESSON_COUNT', message: `Expected 22 lessons for ${lang}, found ${lessons ? lessons.length : 0}` };
    }

    const coreLessons = lessons.filter(l => l.unit !== 'numpad');
    const numpadLessons = lessons.filter(l => l.unit === 'numpad');

    // Zone-scoped Rule 1..4 on core 0..18 (including authored review stage)
    for (const r of [
      checkRule1(coreLessons, lang, true),
      checkRule2(coreLessons, qwertyMap),
      checkRule3(coreLessons),
      checkRule4(coreLessons, lang)
    ]) {
      if (!r.ok) return r;
    }

    // Strict cumulative V2 Numpad checks on 19..21
    const seenNumpad = new Set();
    const accNumpad = [];
    for (const nLesson of numpadLessons) {
      for (const k of (nLesson.new_keys || [])) {
        if (!numpadMap || !numpadMap[k]) {
          return { ok: false, rule: 2, code: 'ERR_UNMAPPED_KEY', lessonId: nLesson.id, key: k, message: `Key "${k}" in ${nLesson.id} missing from numpadMap` };
        }
        if (seenNumpad.has(k)) {
          return { ok: false, rule: 3, code: 'ERR_DUPLICATE_KEY', lessonId: nLesson.id, key: k, message: `Duplicate numpad key "${k}" in ${nLesson.id}` };
        }
        seenNumpad.add(k);
        accNumpad.push(k);
      }
      const nRes = checkNumpadLessonV2(nLesson, accNumpad);
      if (!nRes.ok) return nRes;
    }

    // 5-stage length & non-generated check across all 22 lessons
    const expectedTypes = ['introduce', 'reinforce', 'words', 'sentences', 'review'];
    for (const lesson of lessons) {
      const stages = lesson.stages || [];
      if (stages.length !== 5) {
        return { ok: false, rule: 5, code: 'ERR_STAGE_COUNT', lessonId: lesson.id, message: `Lesson ${lesson.id} must have 5 authored stages, got ${stages.length}` };
      }
      for (let i = 0; i < 5; i++) {
        const s = stages[i];
        if (!s || s.generated || s.type !== expectedTypes[i] || typeof s.text !== 'string') {
          return { ok: false, rule: 5, code: 'ERR_STAGE_SCHEMA', lessonId: lesson.id, message: `Stage ${i} of ${lesson.id} invalid` };
        }
        const bounds = STAGE_BOUNDS_V2[s.type];
        if (s.text.length < bounds.min || s.text.length > bounds.max) {
          return { ok: false, rule: 5, code: 'ERR_STAGE_LENGTH', lessonId: lesson.id, stageType: s.type, length: s.text.length, message: `Stage ${s.type} in ${lesson.id} length ${s.text.length} out of V2 bounds [${bounds.min}, ${bounds.max}]` };
        }
      }
    }

    // Lead-in check across all 22 lessons (>= 60 pure anchor/new_keys chars)
    const accLeadPrior = new Set([' ', '\n']);
    const anchorKeys = lang === 'arabic' ? ['ب', 'ت'] : ['f', 'j'];
    for (const lesson of lessons) {
      const stage0 = (lesson.stages || [])[0];
      const text = stage0 && stage0.text ? stage0.text : '';
      if (lesson.order === 0) {
        anchorKeys.forEach(k => addAllowedKey(accLeadPrior, k));
        let pure = 0;
        for (let c = 0; c < text.length; c++) {
          if (accLeadPrior.has(text[c])) pure++;
          else break;
        }
        if (pure < 70) {
          return { ok: false, rule: 9, code: 'ERR_SHORT_LEAD_IN', lessonId: lesson.id, pureLength: pure, minRequired: 70, message: `Lesson 0 pure lead-in ${pure} < 70` };
        }
        continue;
      }
      const newKeys = lesson.new_keys || [];
      if (newKeys.length > 0) {
        const allowedNew = new Set([' ', '\n']);
        newKeys.forEach(k => addAllowedKey(allowedNew, k));
        let pure = 0;
        for (let c = 0; c < text.length; c++) {
          if (allowedNew.has(text[c])) pure++;
          else break;
        }
        if (pure < 60) {
          return { ok: false, rule: 9, code: 'ERR_SHORT_LEAD_IN', lessonId: lesson.id, pureLength: pure, minRequired: 60, message: `Lead-in in ${lesson.id} is only ${pure} (< 60)` };
        }
        newKeys.forEach(k => addAllowedKey(accLeadPrior, k));
      }
    }

    for (const r of [
      checkRule6(lessons, arDict, enDict),
      checkRule7(testObj, coreLessons, lang),
      checkRule10(lessons, true),
      checkRule11(lessons, true),
      checkRule12(lessons, true),
      checkRule13(lessons, true)
    ]) {
      if (!r.ok) return r;
    }

    return { ok: true };
  }

  return {
    ALL_ARABIC_LETTERS,
    ALL_ENGLISH_LETTERS,
    DIGITS,
    STAGE_BOUNDS,
    STAGE_BOUNDS_V2,
    EXPECTED_UNITS_ORDER,
    EXPECTED_UNITS_V2,
    checkRule1,
    checkRule2,
    checkRule3,
    checkRule4,
    checkRule5,
    checkRule6,
    checkRule7,
    checkRule8,
    checkRule9,
    checkRule10,
    checkRule11,
    checkRule12,
    checkRule13,
    collectRule10Violations,
    collectRule11Violations,
    collectRule12Violations,
    collectRule13Violations,
    checkNumpadLessonV2,
    validateCurriculumV2
  };
}));
