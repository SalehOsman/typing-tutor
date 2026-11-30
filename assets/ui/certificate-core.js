/**
 * certificate-core.js - Pure business logic for truthful certificates and trainee achievements.
 * Reusable across Browser (window.CertificateCore) and Node.js (CommonJS) test runners.
 */
(function (root) {
'use strict';

const ARABIC_STAGE_ORDINALS = [
  'المرحلة الأولى',
  'المرحلة الثانية',
  'المرحلة الثالثة',
  'المرحلة الرابعة',
  'المرحلة الخامسة',
  'المرحلة السادسة',
  'المرحلة السابعة'
];

/**
 * Rule 1: A session passes when net_wpm >= targetWpm of the active profile AND unrounded accuracy >= 90 (or goal.accuracy when specified).
 * Default targetWpm is 30 everywhere.
 * @param {object} session
 * @param {number} [targetWpm=30]
 * @param {object} [goal=null] Optional curriculum goal e.g. { accuracy: 95, wpm: null | 'target' | number }
 * @returns {boolean}
 */
function isPassingSession(session, targetWpm, goal) {
  if (!session || typeof session !== 'object') return false;
  const netWpm = session.net_wpm;
  const accuracy = session.accuracy;
  if (typeof netWpm !== 'number' || Number.isNaN(netWpm)) return false;
  if (typeof accuracy !== 'number' || Number.isNaN(accuracy)) return false;

  const target = (typeof targetWpm === 'number' && !Number.isNaN(targetWpm) && targetWpm > 0)
    ? targetWpm
    : 30;

  if (goal && typeof goal === 'object' && typeof goal.accuracy === 'number') {
    if (goal.wpm === null || goal.wpm === undefined) {
      return accuracy >= goal.accuracy;
    }
    if (goal.wpm === 'target') {
      return netWpm >= target && accuracy >= goal.accuracy;
    }
    if (typeof goal.wpm === 'number') {
      return netWpm >= goal.wpm && accuracy >= goal.accuracy;
    }
  }

  return netWpm >= target && accuracy >= 90;
}

/**
 * Compares two ISO date strings chronologically.
 * Returns < 0 if a < b, > 0 if a > b, 0 if equal.
 */
function compareDateStrings(a, b) {
  if (!a && !b) return 0;
  if (!a) return 1;
  if (!b) return -1;
  const ta = Date.parse(a);
  const tb = Date.parse(b);
  if (!Number.isNaN(ta) && !Number.isNaN(tb) && ta !== tb) {
    return ta - tb;
  }
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}

function pickEarlierDate(existingDate, candidateDate) {
  if (!existingDate) return candidateDate || null;
  if (!candidateDate) return existingDate;
  return compareDateStrings(candidateDate, existingDate) < 0 ? candidateDate : existingDate;
}

function pickLaterDate(existingDate, candidateDate) {
  if (!existingDate) return candidateDate || null;
  if (!candidateDate) return existingDate;
  return compareDateStrings(candidateDate, existingDate) > 0 ? candidateDate : existingDate;
}

/**
 * Picks the single best passing session:
 * highest net_wpm; tie -> higher accuracy; tie -> earlier date_iso.
 */
function pickBestSession(existingBest, candidateBest) {
  if (!existingBest) return candidateBest;
  if (!candidateBest) return existingBest;
  if (candidateBest.net_wpm > existingBest.net_wpm) return candidateBest;
  if (candidateBest.net_wpm < existingBest.net_wpm) return existingBest;
  if (candidateBest.accuracy > existingBest.accuracy) return candidateBest;
  if (candidateBest.accuracy < existingBest.accuracy) return existingBest;
  return compareDateStrings(candidateBest.date_iso, existingBest.date_iso) < 0
    ? candidateBest
    : existingBest;
}

function isEnglishCatalog(catalog) {
  if (!catalog) return false;
  if (catalog.lang === 'english') return true;
  if (catalog.lang === 'arabic') return false;
  const sampleTitle = (catalog.stages && catalog.stages[0] && catalog.stages[0].title)
    || (catalog.tests && catalog.tests[0] && catalog.tests[0].title)
    || '';
  return !/[\u0600-\u06FF]/.test(sampleTitle);
}

/**
 * Checks whether a session record belongs to the requested training language.
 * Records with `language` set must match `effectiveLanguage`.
 * Legacy records without `language` count only when their `lesson_title` equals a title in that language's catalog.
 */
function recordMatchesLanguage(record, effectiveLanguage, catalogTitlesSet) {
  if (!record || typeof record !== 'object') return false;
  if (typeof record.language === 'string' && record.language.trim().length > 0) {
    return record.language.trim().toLowerCase() === effectiveLanguage;
  }
  if (typeof record.lesson_title === 'string' && record.lesson_title.trim().length > 0) {
    return catalogTitlesSet.has(record.lesson_title.trim());
  }
  return false;
}

function inferLessonUnit(lessonId, stageId, explicitUnit) {
  if (typeof explicitUnit === 'string' && explicitUnit.trim()) return explicitUnit.trim().toLowerCase();
  if (typeof stageId === 'string' && stageId.trim()) return stageId.trim().toLowerCase();
  if (typeof lessonId === 'number' && lessonId >= 19) return 'numpad';
  return '';
}

function createLessonAccumulator(id, unit, stageIndex) {
  return {
    id,
    unit,
    stageIndex,
    legacyBest: null,
    legacyFirstPass: null,
    exBest: new Map(),
    exFirstPass: new Map(),
    attemptBest: null,
    attempts: 0
  };
}

function recordLessonAttempt(acc, exSlot, candidateBest, recDate, passed) {
  const isLegacyRecord = (exSlot === undefined || exSlot === null);
  if (isLegacyRecord && acc.unit === 'numpad') {
    return false;
  }
  acc.attempts += 1;
  acc.attemptBest = pickBestSession(acc.attemptBest, candidateBest);

  if (!passed) {
    return true;
  }

  if (isLegacyRecord) {
    acc.legacyBest = pickBestSession(acc.legacyBest, candidateBest);
    if (recDate) {
      acc.legacyFirstPass = pickEarlierDate(acc.legacyFirstPass, recDate);
    }
  } else if (typeof exSlot === 'number' && exSlot >= 1 && exSlot <= 5) {
    acc.exBest.set(exSlot, pickBestSession(acc.exBest.get(exSlot) || null, candidateBest));
    if (recDate) {
      acc.exFirstPass.set(exSlot, pickEarlierDate(acc.exFirstPass.get(exSlot) || null, recDate));
    }
  }
  return true;
}

function finalizeLessonAccumulator(acc) {
  const isLegacyPassed = Boolean(acc.legacyBest);
  const isModularPassed = acc.exBest.size === 5;
  const passed = isLegacyPassed || isModularPassed;

  const passedExercises = isLegacyPassed
    ? [1, 2, 3, 4, 5]
    : Array.from(acc.exBest.keys()).sort((a, b) => a - b);

  let best = null;
  let firstPassDate = null;

  if (isModularPassed) {
    let sumWpm = 0;
    let sumAcc = 0;
    let latestBestDate = null;
    for (let slot = 1; slot <= 5; slot++) {
      const b = acc.exBest.get(slot);
      sumWpm += b.net_wpm;
      sumAcc += b.accuracy;
      latestBestDate = pickLaterDate(latestBestDate, b.date_iso);
      firstPassDate = pickLaterDate(firstPassDate, acc.exFirstPass.get(slot) || null);
    }
    best = {
      net_wpm: Math.round((sumWpm / 5) * 10) / 10,
      accuracy: Math.round((sumAcc / 5) * 10) / 10,
      date_iso: latestBestDate
    };
  } else if (isLegacyPassed) {
    best = acc.legacyBest;
    firstPassDate = acc.legacyFirstPass;
  } else {
    best = acc.attemptBest;
  }

  let nextExercise = 1;
  if (!passed) {
    for (let slot = 1; slot <= 5; slot++) {
      if (!acc.exBest.has(slot)) {
        nextExercise = slot;
        break;
      }
    }
  }

  return {
    id: acc.id,
    unit: acc.unit,
    stageIndex: acc.stageIndex,
    passed,
    status: passed ? 'passed' : (acc.attempts > 0 ? 'attempted' : 'unstarted'),
    passedExercises,
    passedCount: passedExercises.length,
    totalExercises: 5,
    nextExercise,
    attempts: acc.attempts,
    best,
    firstPassDate
  };
}

/**
 * Computes all earned lesson, stage, course, and test achievements from saved history only.
 * @param {Array<object>} history
 * @param {number} [targetWpm=30]
 * @param {{ stages: Array<{ title: string, lessons: Array<{ id: number, title: string }> }>, tests: Array<{ id: number, title: string }> }} catalog
 * @param {string} [language]
 */
function computeAchievements(history, targetWpm, catalog, language) {
  const safeHistory = Array.isArray(history) ? history : [];
  const safeStages = (catalog && Array.isArray(catalog.stages)) ? catalog.stages : [];
  const safeTests = (catalog && Array.isArray(catalog.tests)) ? catalog.tests : [];
  const effectiveTarget = (typeof targetWpm === 'number' && !Number.isNaN(targetWpm) && targetWpm > 0)
    ? targetWpm
    : 30;
  const effectiveLanguage = (typeof language === 'string' && language.trim().length > 0)
    ? language.trim().toLowerCase()
    : (isEnglishCatalog(catalog) ? 'english' : 'arabic');

  const lessonCatalogMap = new Map();
  const lessonAccMap = new Map();
  const catalogTitlesSet = new Set();
  safeStages.forEach((stage, stageIndex) => {
    const lessons = (stage && Array.isArray(stage.lessons)) ? stage.lessons : [];
    lessons.forEach(lesson => {
      if (lesson && typeof lesson.id === 'number' && lesson.id >= 0) {
        const title = (lesson.title || '').trim();
        if (title) catalogTitlesSet.add(title);
        const unit = inferLessonUnit(lesson.id, stage.id, lesson.unit);
        lessonCatalogMap.set(lesson.id, {
          id: lesson.id,
          title: lesson.title || '',
          unit,
          stageIndex,
          goal: lesson.goal || null
        });
        lessonAccMap.set(lesson.id, createLessonAccumulator(lesson.id, unit, stageIndex));
      }
    });
  });

  const testCatalogMap = new Map();
  safeTests.forEach(testItem => {
    if (testItem && typeof testItem.id === 'number' && testItem.id >= 0) {
      const title = (testItem.title || '').trim();
      if (title) catalogTitlesSet.add(title);
      testCatalogMap.set(testItem.id, {
        id: testItem.id,
        title: testItem.title || '',
        goal: testItem.goal || null
      });
    }
  });

  const passedTestsMap = new Map();
  let firstSessionDate = null;
  let lastSessionDate = null;

  for (const record of safeHistory) {
    if (!record || typeof record !== 'object') continue;

    // Only recognize records with a valid Lesson or Test exercise_type
    const ex = record.exercise_type;
    if (!ex || typeof ex !== 'object') continue;
    const exType = ex.type;
    const exNum = ex.number;
    if (typeof exNum !== 'number' || exNum < 0) continue;

    const isKnownLesson = (exType === 'Lesson' && lessonCatalogMap.has(exNum));
    const isKnownTest = (exType === 'Test' && testCatalogMap.has(exNum));
    if (!isKnownLesson && !isKnownTest) continue;

    if (!recordMatchesLanguage(record, effectiveLanguage, catalogTitlesSet)) {
      continue;
    }

    const recDate = (typeof record.date_iso === 'string' && record.date_iso.trim().length > 0)
      ? record.date_iso
      : null;

    if (recDate) {
      firstSessionDate = pickEarlierDate(firstSessionDate, recDate);
      lastSessionDate = pickLaterDate(lastSessionDate, recDate);
    }

    const catInfo = isKnownLesson ? lessonCatalogMap.get(exNum) : (isKnownTest ? testCatalogMap.get(exNum) : null);
    const catGoal = catInfo ? catInfo.goal : null;
    const passed = isPassingSession(record, effectiveTarget, catGoal);

    const candidateBest = {
      net_wpm: record.net_wpm,
      accuracy: record.accuracy,
      date_iso: recDate
    };

    if (isKnownLesson) {
      recordLessonAttempt(lessonAccMap.get(exNum), ex.exercise, candidateBest, recDate, passed);
    } else if (isKnownTest && passed) {
      const existing = passedTestsMap.get(exNum);
      if (!existing) {
        passedTestsMap.set(exNum, {
          id: exNum,
          best: candidateBest,
          firstPassDate: recDate
        });
      } else {
        existing.best = pickBestSession(existing.best, candidateBest);
        existing.firstPassDate = pickEarlierDate(existing.firstPassDate, recDate);
      }
    }
  }

  const passedLessonsMap = new Map();
  for (const [id, acc] of lessonAccMap.entries()) {
    const fin = finalizeLessonAccumulator(acc);
    if (fin.passed) {
      passedLessonsMap.set(id, {
        id: fin.id,
        stageIndex: fin.stageIndex,
        best: fin.best,
        firstPassDate: fin.firstPassDate
      });
    }
  }

  // Build lessons list in catalog order
  const lessons = [];
  safeStages.forEach(stage => {
    const stageLessons = (stage && Array.isArray(stage.lessons)) ? stage.lessons : [];
    stageLessons.forEach(l => {
      if (passedLessonsMap.has(l.id)) {
        lessons.push(passedLessonsMap.get(l.id));
      }
    });
  });

  // Build stages summary
  const stages = safeStages.map((stage, index) => {
    const stageLessons = (stage && Array.isArray(stage.lessons)) ? stage.lessons : [];
    const total = stageLessons.length;
    let passed = 0;
    let latestFirstPassDate = null;

    for (const l of stageLessons) {
      const p = passedLessonsMap.get(l.id);
      if (p) {
        passed += 1;
        latestFirstPassDate = pickLaterDate(latestFirstPassDate, p.firstPassDate);
      }
    }

    const completed = total > 0 && passed === total;
    return {
      index,
      total,
      passed,
      completed,
      completedDate: completed ? latestFirstPassDate : null
    };
  });

  // Build tests list in catalog order
  const tests = [];
  safeTests.forEach(t => {
    if (passedTestsMap.has(t.id)) {
      tests.push(passedTestsMap.get(t.id));
    }
  });

  const courseCompleted = stages.length > 0 && stages.every(s => s.completed);
  let courseCompletedDate = null;
  if (courseCompleted) {
    for (const s of stages) {
      courseCompletedDate = pickLaterDate(courseCompletedDate, s.completedDate);
    }
  }

  return {
    targetWpm: effectiveTarget,
    language: effectiveLanguage,
    lessons,
    stages,
    tests,
    courseCompleted,
    courseCompletedDate,
    firstSessionDate,
    lastSessionDate
  };
}

function stripLeadingPrefix(title, pattern) {
  if (typeof title !== 'string') return '';
  return title.replace(pattern, '').trim();
}

function stripLessonPrefix(title) {
  return stripLeadingPrefix(title, /^(?:الدرس|Lesson)\s+\d+\s*[:\-–—]\s*/i);
}

function stripTestPrefix(title) {
  return stripLeadingPrefix(title, /^(?:اختبار(?:\s+السرعة)?|Speed\s+Test|Test)\s+\d+\s*[:\-–—]\s*/i);
}

function splitStageTitle(rawStageTitle, stageIndex, isEn) {
  const raw = (rawStageTitle || '').trim();
  const colonIdx = raw.indexOf(':');
  if (colonIdx !== -1) {
    return {
      stageLabel: raw.slice(0, colonIdx).trim(),
      stageTopic: raw.slice(colonIdx + 1).trim(),
      fullTitle: raw
    };
  }
  const fallbackLabel = isEn
    ? `Stage ${stageIndex + 1}`
    : (ARABIC_STAGE_ORDINALS[stageIndex] || `المرحلة ${stageIndex + 1}`);
  return {
    stageLabel: fallbackLabel,
    stageTopic: raw,
    fullTitle: raw || fallbackLabel
  };
}

/**
 * Builds a truthful certificate model for a specific request, or returns null when not earned.
 * @param {object} achievements - Result of computeAchievements
 * @param {{ kind: 'lesson'|'stage'|'course'|'test'|'achievements', id?: number, index?: number, stageIndex?: number }} request
 * @param {object} catalog
 * @returns {object|null}
 */
function certificateFor(achievements, request, catalog, options) {
  if (!achievements || typeof achievements !== 'object') return null;
  if (!request || typeof request !== 'object') return null;
  if (!catalog || typeof catalog !== 'object') return null;

  const isEn = (options && (options.uiLanguage === 'en' || options.isEn !== undefined))
    ? (options.uiLanguage === 'en' || options.isEn === true)
    : (request && (request.uiLanguage === 'en' || request.isEn === true))
      ? true
      : isEnglishCatalog(catalog);
  const safeStages = Array.isArray(catalog.stages) ? catalog.stages : [];
  const safeTests = Array.isArray(catalog.tests) ? catalog.tests : [];
  const effectiveTarget = (typeof achievements.targetWpm === 'number' && !Number.isNaN(achievements.targetWpm) && achievements.targetWpm > 0)
    ? achievements.targetWpm
    : 30;
  const targetText = isEn ? `Target: ${effectiveTarget} WPM` : `الهدف: ${effectiveTarget} ك/د`;
  const kind = request.kind;

  if (kind === 'lesson') {
    const lessonId = request.id;
    if (typeof lessonId !== 'number') return null;
    const passedLesson = (achievements.lessons || []).find(l => l.id === lessonId);
    if (!passedLesson || !passedLesson.best) return null;

    const stageMeta = safeStages[passedLesson.stageIndex];
    if (!stageMeta || !Array.isArray(stageMeta.lessons)) return null;
    const lessonMeta = stageMeta.lessons.find(l => l.id === lessonId);
    if (!lessonMeta) return null;

    const cleanLesson = stripLessonPrefix(lessonMeta.title);
    const stageDisplay = (stageMeta.title || '').trim();

    const title = isEn
      ? `Certificate of Passing Lesson ${lessonId}: ${cleanLesson} — ${stageDisplay}`
      : `شهادة اجتياز الدرس ${lessonId}: ${cleanLesson} — ${stageDisplay}`;

    const best = {
      net_wpm: passedLesson.best.net_wpm,
      accuracy: passedLesson.best.accuracy,
      date_iso: passedLesson.best.date_iso
    };

    const row = {
      id: lessonId,
      title: lessonMeta.title,
      cleanTitle: cleanLesson,
      stageIndex: passedLesson.stageIndex,
      stageTitle: stageMeta.title,
      best,
      netWpm: best.net_wpm,
      accuracy: best.accuracy,
      date: best.date_iso,
      firstPassDate: passedLesson.firstPassDate
    };

    return {
      kind: 'lesson',
      id: lessonId,
      stageIndex: passedLesson.stageIndex,
      title,
      targetWpm: effectiveTarget,
      targetText,
      best,
      netWpm: best.net_wpm,
      accuracy: best.accuracy,
      date: best.date_iso,
      firstPassDate: passedLesson.firstPassDate,
      rows: [row]
    };
  }

  if (kind === 'stage') {
    const stageIdx = request.id !== undefined
      ? request.id
      : (request.stageIndex !== undefined ? request.stageIndex : request.index);
    if (typeof stageIdx !== 'number' || stageIdx < 0) return null;

    const stageAch = (achievements.stages || []).find(s => s.index === stageIdx);
    const stageMeta = safeStages[stageIdx];
    if (!stageAch || !stageAch.completed || !stageMeta) return null;

    const { stageLabel, stageTopic } = splitStageTitle(stageMeta.title, stageIdx, isEn);
    let title;
    if (isEn) {
      title = stageTopic && stageTopic !== stageLabel
        ? `Certificate of Completing ${stageLabel}: ${stageTopic}`
        : `Certificate of Completing ${stageLabel}`;
    } else {
      title = stageTopic && stageTopic !== stageLabel
        ? `شهادة إتمام ${stageLabel} كاملة: ${stageTopic}`
        : `شهادة إتمام ${stageLabel} كاملة`;
    }

    const stageLessons = Array.isArray(stageMeta.lessons) ? stageMeta.lessons : [];
    const rows = stageLessons.map(lMeta => {
      const passed = (achievements.lessons || []).find(l => l.id === lMeta.id);
      const best = passed && passed.best
        ? {
            net_wpm: passed.best.net_wpm,
            accuracy: passed.best.accuracy,
            date_iso: passed.best.date_iso
          }
        : { net_wpm: 0, accuracy: 0, date_iso: null };
      return {
        id: lMeta.id,
        title: lMeta.title,
        cleanTitle: stripLessonPrefix(lMeta.title),
        best,
        netWpm: best.net_wpm,
        accuracy: best.accuracy,
        date: best.date_iso,
        firstPassDate: passed ? passed.firstPassDate : null
      };
    });

    return {
      kind: 'stage',
      id: stageIdx,
      stageIndex: stageIdx,
      title,
      targetWpm: effectiveTarget,
      targetText,
      completedDate: stageAch.completedDate,
      date: stageAch.completedDate,
      rows
    };
  }

  if (kind === 'course') {
    if (!achievements.courseCompleted) return null;

    const title = isEn
      ? 'Touch Typing Course Completion Certificate'
      : 'شهادة إتمام دورة الطباعة باللمس';

    const rows = (achievements.stages || []).map(s => {
      const sMeta = safeStages[s.index] || {};
      return {
        id: s.index,
        index: s.index,
        stageIndex: s.index,
        title: sMeta.title || (isEn ? `Stage ${s.index + 1}` : `المرحلة ${s.index + 1}`),
        total: s.total,
        passed: s.passed,
        completed: s.completed,
        date: s.completedDate,
        completedDate: s.completedDate
      };
    });

    return {
      kind: 'course',
      title,
      targetWpm: effectiveTarget,
      targetText,
      completedDate: achievements.courseCompletedDate,
      courseCompletedDate: achievements.courseCompletedDate,
      date: achievements.courseCompletedDate,
      rows
    };
  }

  if (kind === 'test') {
    const testId = request.id;
    if (typeof testId !== 'number') return null;
    const passedTest = (achievements.tests || []).find(t => t.id === testId);
    if (!passedTest || !passedTest.best) return null;
    const testMeta = safeTests.find(t => t.id === testId);
    if (!testMeta) return null;

    const cleanTest = stripTestPrefix(testMeta.title);
    const title = isEn
      ? `Certificate of Passing Speed Test ${testId}: ${cleanTest}`
      : `شهادة اجتياز اختبار السرعة ${testId}: ${cleanTest}`;

    const best = {
      net_wpm: passedTest.best.net_wpm,
      accuracy: passedTest.best.accuracy,
      date_iso: passedTest.best.date_iso
    };

    const row = {
      id: testId,
      title: testMeta.title,
      cleanTitle: cleanTest,
      best,
      netWpm: best.net_wpm,
      accuracy: best.accuracy,
      date: best.date_iso,
      firstPassDate: passedTest.firstPassDate
    };

    return {
      kind: 'test',
      id: testId,
      title,
      targetWpm: effectiveTarget,
      targetText,
      best,
      netWpm: best.net_wpm,
      accuracy: best.accuracy,
      date: best.date_iso,
      firstPassDate: passedTest.firstPassDate,
      rows: [row]
    };
  }

  if (kind === 'achievements') {
    const passedLessons = achievements.lessons || [];
    const passedTests = achievements.tests || [];
    if (passedLessons.length === 0 && passedTests.length === 0) {
      return null;
    }

    const title = isEn
      ? 'Training Achievements Certificate'
      : 'شهادة الإنجازات التدريبية';

    const stages = (achievements.stages || []).map(s => {
      const sMeta = safeStages[s.index] || {};
      const stageLessonsMeta = Array.isArray(sMeta.lessons) ? sMeta.lessons : [];
      const stagePassedLessons = stageLessonsMeta
        .map(lMeta => {
          const pl = passedLessons.find(p => p.id === lMeta.id);
          if (!pl || !pl.best) return null;
          const best = {
            net_wpm: pl.best.net_wpm,
            accuracy: pl.best.accuracy,
            date_iso: pl.best.date_iso
          };
          return {
            id: lMeta.id,
            title: lMeta.title,
            cleanTitle: stripLessonPrefix(lMeta.title),
            best,
            netWpm: best.net_wpm,
            accuracy: best.accuracy,
            date: best.date_iso,
            firstPassDate: pl.firstPassDate
          };
        })
        .filter(Boolean);

      let bestSession = null;
      stagePassedLessons.forEach(l => {
        if (l && l.best) {
          bestSession = pickBestSession(bestSession, l.best);
        }
      });

      const statusText = s.completed
        ? (isEn ? `✔ Completed (${s.completedDate})` : `✔ مكتملة (${s.completedDate})`)
        : (isEn ? `Passed ${s.passed} of ${s.total} lessons` : `اجتاز ${s.passed} من ${s.total} دروس`);

      return {
        index: s.index,
        title: sMeta.title || (isEn ? `Stage ${s.index + 1}` : `المرحلة ${s.index + 1}`),
        total: s.total,
        passed: s.passed,
        completed: s.completed,
        completedDate: s.completedDate,
        statusText,
        best: bestSession,
        lessons: stagePassedLessons
      };
    });

    const tests = passedTests.map(pt => {
      const tMeta = safeTests.find(t => t.id === pt.id) || { title: `${pt.id}` };
      const best = pt.best
        ? {
            net_wpm: pt.best.net_wpm,
            accuracy: pt.best.accuracy,
            date_iso: pt.best.date_iso
          }
        : { net_wpm: 0, accuracy: 0, date_iso: null };
      return {
        id: pt.id,
        title: tMeta.title,
        cleanTitle: stripTestPrefix(tMeta.title),
        best,
        netWpm: best.net_wpm,
        accuracy: best.accuracy,
        date: best.date_iso,
        firstPassDate: pt.firstPassDate
      };
    });

    const rows = [
      ...stages.map(s => ({
        kind: 'stage',
        index: s.index,
        title: s.title,
        completed: s.completed,
        completedDate: s.completedDate,
        passed: s.passed,
        total: s.total,
        statusText: s.statusText,
        lessons: s.lessons
      })),
      ...tests.map(t => ({
        kind: 'test',
        id: t.id,
        title: t.title,
        best: t.best,
        firstPassDate: t.firstPassDate
      }))
    ];

    return {
      kind: 'achievements',
      title,
      targetWpm: effectiveTarget,
      targetText,
      stages,
      tests,
      firstSessionDate: achievements.firstSessionDate,
      lastSessionDate: achievements.lastSessionDate,
      courseCompleted: achievements.courseCompleted,
      courseCompletedDate: achievements.courseCompletedDate,
      rows
    };
  }

  return null;
}

/**
 * Resolves the highest earned certificate request and switcher options for a completed session.
 * Behaviour 3: Only when session passed and was a lesson or test.
 * Shows highest certificate (course > stage > lesson, or test) and lets trainee switch to narrower ones.
 * @param {object} achievements
 * @param {{ exerciseType: string, id: number, passed: boolean }} sessionContext
 * @returns {{ defaultRequest: object, options: Array<object> } | null}
 */
function resolveSummaryCertificateRequests(achievements, sessionContext) {
  if (!achievements || !sessionContext || !sessionContext.passed) return null;
  const exType = sessionContext.exerciseType;
  const id = sessionContext.id;
  if (typeof id !== 'number' || id < 0) return null;

  if (exType === 'test') {
    const passedTest = (achievements.tests || []).find(t => t.id === id);
    if (!passedTest) return null;
    const req = { kind: 'test', id };
    return {
      defaultRequest: req,
      options: [req]
    };
  }

  if (exType === 'lesson') {
    const passedLesson = (achievements.lessons || []).find(l => l.id === id);
    if (!passedLesson) return null;

    const options = [];
    if (achievements.courseCompleted) {
      options.push({ kind: 'course' });
    }
    const stageAch = (achievements.stages || []).find(s => s.index === passedLesson.stageIndex);
    if (stageAch && stageAch.completed) {
      options.push({ kind: 'stage', id: passedLesson.stageIndex });
    }
    options.push({ kind: 'lesson', id });

    return {
      defaultRequest: options[0],
      options
    };
  }

  return null;
}

/**
 * Single-pass O(N) progress aggregation for beginner curriculum lessons.
 * Accepts trainee session history, training language, and optional catalog.
 * Returns an Object map keyed by lesson ID (0..19):
 * { [id]: { id, status: 'passed' | 'attempted' | 'unstarted', attempts: number, best: { net_wpm, accuracy, date_iso } | null, firstPassDate: string | null } }
 *
 * @param {Array} history
 * @param {string} [language='arabic']
 * @param {object} [catalog=null]
 * @returns {object}
 */
function buildLessonProgressMap(history, language = 'arabic', catalog = null) {
  const safeHistory = Array.isArray(history) ? history : [];
  const effectiveLanguage = (language === 'english') ? 'english' : 'arabic';

  // Extract lesson IDs, units, and goals from catalog if present, else default to 0..19
  const lessonMetaMap = new Map();
  if (catalog && Array.isArray(catalog.stages)) {
    catalog.stages.forEach((stage, stageIndex) => {
      const stageLessons = (stage && Array.isArray(stage.lessons)) ? stage.lessons : [];
      stageLessons.forEach(l => {
        if (l && typeof l.id === 'number' && l.id >= 0) {
          lessonMetaMap.set(l.id, {
            id: l.id,
            unit: inferLessonUnit(l.id, stage.id, l.unit),
            stageIndex,
            goal: l.goal || { accuracy: 95, wpm: null }
          });
        }
      });
    });
  }

  if (lessonMetaMap.size === 0) {
    for (let i = 0; i < 20; i++) {
      lessonMetaMap.set(i, {
        id: i,
        unit: inferLessonUnit(i, '', ''),
        stageIndex: 0,
        goal: { accuracy: 95, wpm: null }
      });
    }
  }

  const accMap = new Map();
  for (const [id, meta] of lessonMetaMap.entries()) {
    accMap.set(id, createLessonAccumulator(id, meta.unit, meta.stageIndex));
  }

  for (const record of safeHistory) {
    if (!record || typeof record !== 'object') continue;
    const ex = record.exercise_type;
    if (!ex || typeof ex !== 'object' || ex.type !== 'Lesson') continue;
    const num = ex.number;
    if (typeof num !== 'number' || num < 0 || !lessonMetaMap.has(num)) continue;

    // Filter by training language (records without language fall back to lesson_title script)
    const recLang = (typeof record.language === 'string' && record.language.trim().length > 0)
      ? record.language.trim().toLowerCase()
      : (typeof record.lesson_title === 'string' && /[\u0600-\u06FF]/.test(record.lesson_title)
          ? 'arabic'
          : (typeof record.lesson_title === 'string' && /[A-Za-z]/.test(record.lesson_title) ? 'english' : null));
    if (recLang !== effectiveLanguage) {
      continue;
    }

    const recDate = (typeof record.date_iso === 'string' && record.date_iso.trim().length > 0)
      ? record.date_iso
      : null;

    const goal = lessonMetaMap.get(num).goal;
    const passed = isPassingSession(record, 30, goal);

    const currentCandidate = {
      net_wpm: typeof record.net_wpm === 'number' ? record.net_wpm : 0,
      accuracy: typeof record.accuracy === 'number' ? record.accuracy : 0,
      date_iso: recDate
    };

    recordLessonAttempt(accMap.get(num), ex.exercise, currentCandidate, recDate, passed);
  }

  const progressMap = {};
  for (const [id, acc] of accMap.entries()) {
    progressMap[id] = finalizeLessonAccumulator(acc);
  }

  return progressMap;
}

/**
 * Resolves the next recommended beginner lesson ID for the active language.
 * Scans lessons in numeric order (0..19). Returns the earliest uncompleted lesson ID.
 * Returns null if all beginner lessons have been passed.
 *
 * @param {object} progressMap
 * @param {string} [language='arabic']
 * @param {object} [catalog=null]
 * @returns {number|null}
 */
function resolveNextRecommendedLesson(progressMap, language = 'arabic', catalog = null) {
  if (!progressMap || typeof progressMap !== 'object') return 0;
  const ids = Object.keys(progressMap)
    .map(Number)
    .filter(n => !Number.isNaN(n) && n >= 0)
    .sort((a, b) => a - b);

  for (const id of ids) {
    if (progressMap[id] && progressMap[id].status !== 'passed') {
      return id;
    }
  }

  return null;
}

const CertificateCoreApi = {
  isPassingSession,
  computeAchievements,
  certificateFor,
  resolveSummaryCertificateRequests,
  buildLessonProgressMap,
  resolveNextRecommendedLesson
};

if (typeof module !== 'undefined' && module.exports) {
  module.exports = CertificateCoreApi;
}

if (typeof window !== 'undefined') {
  window.CertificateCore = CertificateCoreApi;
} else if (root) {
  root.CertificateCore = CertificateCoreApi;
}
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this));
