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

  /**
   * Expands ligatures (لا, لأ, لإ, لآ) to their constituent letters.
   */
  function expandLigatures(text) {
    if (!text) return '';
    return text
      .replace(/لآ/g, 'لآ')
      .replace(/لإ/g, 'لإ')
      .replace(/لأ/g, 'لأ')
      .replace(/لا/g, 'لا');
  }

  /**
   * Rule 1: Every character in every stage text is in the allowed characters for that lesson.
   * Allowed characters = lesson's new_keys + all earlier lessons' new_keys + space + \n.
   * For Lesson 00 (intro), anchor trial keys are allowed:
   * Arabic: ب, ت, space, \n
   * English: f, j, space, \n
   */
  function checkRule1(lessons, lang) {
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
        if (!stage.text || stage.type === 'review') continue;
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
  function checkRule10(lessons) {
    for (const lesson of lessons) {
      const stages = (lesson.stages || []).filter(s => s && s.type !== 'review' && typeof s.text === 'string');
      for (let i = 0; i < stages.length; i++) {
        const textA = stages[i].text.trim();
        if (!textA) continue;
        for (let j = i + 1; j < stages.length; j++) {
          const textB = stages[j].text.trim();
          if (!textB) continue;
          if (textA === textB) {
            return {
              ok: false,
              rule: 10,
              code: 'ERR_DUPLICATE_STAGE',
              lessonId: lesson.id,
              stageA: stages[i].type,
              stageB: stages[j].type,
              message: `Stages "${stages[i].type}" and "${stages[j].type}" in ${lesson.id} have identical text`
            };
          }
          if (textA.includes(textB)) {
            return {
              ok: false,
              rule: 10,
              code: 'ERR_SUBSET_STAGE',
              lessonId: lesson.id,
              stageA: stages[i].type,
              stageB: stages[j].type,
              message: `Stage "${stages[j].type}" in ${lesson.id} is a subset/prefix copy of stage "${stages[i].type}"`
            };
          }
          if (textB.includes(textA)) {
            return {
              ok: false,
              rule: 10,
              code: 'ERR_SUBSET_STAGE',
              lessonId: lesson.id,
              stageA: stages[j].type,
              stageB: stages[i].type,
              message: `Stage "${stages[i].type}" in ${lesson.id} is a subset/prefix copy of stage "${stages[j].type}"`
            };
          }
        }
      }
    }
    return { ok: true };
  }

  function collectRule10Violations(lessons) {
    const violations = [];
    for (const lesson of lessons) {
      const stages = (lesson.stages || []).filter(s => s && s.type !== 'review' && typeof s.text === 'string');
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
              stageB: stages[j].type
            });
          } else if (textA.includes(textB)) {
            violations.push({
              rule: 10,
              code: 'ERR_SUBSET_STAGE',
              lessonId: lesson.id,
              stageA: stages[i].type,
              stageB: stages[j].type
            });
          } else if (textB.includes(textA)) {
            violations.push({
              rule: 10,
              code: 'ERR_SUBSET_STAGE',
              lessonId: lesson.id,
              stageA: stages[j].type,
              stageB: stages[i].type
            });
          }
        }
      }
    }
    return violations;
  }

  /**
   * Rule 11: No run of 4 consecutive words appears twice inside one stage.
   * Applies to EVERY stage (introduce, reinforce, words, sentences).
   */
  function checkRule11(lessons) {
    for (const lesson of lessons) {
      for (const stage of (lesson.stages || [])) {
        if (stage.type === 'review' || !stage.text) continue;
        const words = String(stage.text).trim().split(/\s+/).filter(Boolean);
        if (words.length < 5) continue;
        for (let i = 0; i <= words.length - 4; i++) {
          const run4 = words.slice(i, i + 4).join(' ');
          for (let j = i + 1; j <= words.length - 4; j++) {
            if (words.slice(j, j + 4).join(' ') === run4) {
              return {
                ok: false,
                rule: 11,
                code: 'ERR_REPEATED_WORD_RUN',
                lessonId: lesson.id,
                stageType: stage.type,
                run: run4,
                firstIndex: i,
                secondIndex: j,
                message: `Run of 4 consecutive words "${run4}" appears twice in ${lesson.id} (${stage.type})`
              };
            }
          }
        }
      }
    }
    return { ok: true };
  }

  function collectRule11Violations(lessons) {
    const violations = [];
    for (const lesson of lessons) {
      for (const stage of (lesson.stages || [])) {
        if (stage.type === 'review' || !stage.text) continue;
        const words = String(stage.text).trim().split(/\s+/).filter(Boolean);
        if (words.length < 5) continue;
        const seenRuns = new Set();
        for (let i = 0; i <= words.length - 4; i++) {
          const run4 = words.slice(i, i + 4).join(' ');
          if (seenRuns.has(run4)) {
            violations.push({
              rule: 11,
              code: 'ERR_REPEATED_WORD_RUN',
              lessonId: lesson.id,
              stageType: stage.type,
              run: run4
            });
            break; // Record once per stage
          }
          seenRuns.add(run4);
        }
      }
    }
    return violations;
  }

  /**
   * Rule 12:
   * (a) No stage text equals the same stage of the previous lesson in curriculum order.
   * (b) For lessons 0..18 (lesson 19 exempt), no run of 6 or more consecutive words
   * in reinforce or words appears in the same stage of any earlier lesson.
   */
  function checkRule12(lessons) {
    for (let idx = 0; idx < lessons.length; idx++) {
      const lesson = lessons[idx];
      // Check (a): exact duplicate of same stage in previous lesson
      if (idx > 0) {
        const prevLesson = lessons[idx - 1];
        for (const currStage of (lesson.stages || [])) {
          if (currStage.type === 'review' || !currStage.text) continue;
          const prevStage = (prevLesson.stages || []).find(s => s && s.type === currStage.type);
          if (prevStage && prevStage.text && currStage.text.trim() === prevStage.text.trim()) {
            return {
              ok: false,
              rule: 12,
              code: 'ERR_PREVIOUS_LESSON_STAGE_DUPLICATE',
              lessonId: lesson.id,
              previousLessonId: prevLesson.id,
              stageType: currStage.type,
              message: `Stage "${currStage.type}" in ${lesson.id} is identical to the same stage in previous ${prevLesson.id}`
            };
          }
        }
      }

      // Check (b): 6-word runs in reinforce or words shared with any earlier lesson (lesson 19 exempt)
      if (lesson.order !== 19) {
        for (const currStage of (lesson.stages || [])) {
          if (currStage.type !== 'reinforce' && currStage.type !== 'words') continue;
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

            for (let c = 0; c <= wordsCurr.length - 6; c++) {
              const run6 = wordsCurr.slice(c, c + 6).join(' ');
              if (earlier6Runs.has(run6)) {
                return {
                  ok: false,
                  rule: 12,
                  code: 'ERR_CROSS_LESSON_WORD_RUN',
                  lessonId: lesson.id,
                  earlierLessonId: earlierLesson.id,
                  stageType: currStage.type,
                  run: run6,
                  message: `Run of 6 consecutive words "${run6}" in ${lesson.id} (${currStage.type}) was already in earlier ${earlierLesson.id}`
                };
              }
            }
          }
        }
      }
    }
    return { ok: true };
  }

  function collectRule12Violations(lessons) {
    const violations = [];
    for (let idx = 0; idx < lessons.length; idx++) {
      const lesson = lessons[idx];
      if (idx > 0) {
        const prevLesson = lessons[idx - 1];
        for (const currStage of (lesson.stages || [])) {
          if (currStage.type === 'review' || !currStage.text) continue;
          const prevStage = (prevLesson.stages || []).find(s => s && s.type === currStage.type);
          if (prevStage && prevStage.text && currStage.text.trim() === prevStage.text.trim()) {
            violations.push({
              rule: 12,
              code: 'ERR_PREVIOUS_LESSON_STAGE_DUPLICATE',
              lessonId: lesson.id,
              previousLessonId: prevLesson.id,
              stageType: currStage.type
            });
          }
        }
      }

      if (lesson.order !== 19) {
        for (const currStage of (lesson.stages || [])) {
          if (currStage.type !== 'reinforce' && currStage.type !== 'words') continue;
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
                  run: run6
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

  /**
   * Rule 13: No run of 5 or more consecutive words may appear in two distinct
   * stages of the same lesson (e.g. introduce vs reinforce vs words vs sentences).
   */
  function collectRule13Violations(lessons) {
    const violations = [];
    for (const lesson of lessons) {
      const stages = (lesson.stages || []).filter(
        s => s && s.type !== 'review' && typeof s.text === 'string' && s.text.trim().length > 0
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

  function checkRule13(lessons) {
    const violations = collectRule13Violations(lessons);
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

  return {
    ALL_ARABIC_LETTERS,
    ALL_ENGLISH_LETTERS,
    DIGITS,
    STAGE_BOUNDS,
    EXPECTED_UNITS_ORDER,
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
    collectRule13Violations
  };
}));
