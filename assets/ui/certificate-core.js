/**
 * certificate-core.js - Pure business logic for truthful certificates and trainee achievements.
 * Reusable across Browser (window.CertificateCore) and Node.js (CommonJS) test runners.
 */

const ARABIC_STAGE_ORDINALS = [
  'المرحلة الأولى',
  'المرحلة الثانية',
  'المرحلة الثالثة',
  'المرحلة الرابعة',
  'المرحلة الخامسة',
  'المرحلة السادسة'
];

/**
 * Rule 1: A session passes when net_wpm >= targetWpm of the active profile AND accuracy >= 90.
 * @param {object} session
 * @param {number} targetWpm
 * @returns {boolean}
 */
function isPassingSession(session, targetWpm) {
  if (!session || typeof session !== 'object') return false;
  const netWpm = session.net_wpm;
  const accuracy = session.accuracy;
  if (typeof netWpm !== 'number' || Number.isNaN(netWpm)) return false;
  if (typeof accuracy !== 'number' || Number.isNaN(accuracy)) return false;
  const target = (typeof targetWpm === 'number' && !Number.isNaN(targetWpm) && targetWpm > 0)
    ? targetWpm
    : 40;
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
 * Computes all earned lesson, stage, course, and test achievements from saved history only.
 * @param {Array<object>} history
 * @param {number} targetWpm
 * @param {{ stages: Array<{ title: string, lessons: Array<{ id: number, title: string }> }>, tests: Array<{ id: number, title: string }> }} catalog
 */
function computeAchievements(history, targetWpm, catalog) {
  const safeHistory = Array.isArray(history) ? history : [];
  const safeStages = (catalog && Array.isArray(catalog.stages)) ? catalog.stages : [];
  const safeTests = (catalog && Array.isArray(catalog.tests)) ? catalog.tests : [];

  const lessonCatalogMap = new Map();
  safeStages.forEach((stage, stageIndex) => {
    const lessons = (stage && Array.isArray(stage.lessons)) ? stage.lessons : [];
    lessons.forEach(lesson => {
      if (lesson && typeof lesson.id === 'number' && lesson.id > 0) {
        lessonCatalogMap.set(lesson.id, {
          id: lesson.id,
          title: lesson.title || '',
          stageIndex
        });
      }
    });
  });

  const testCatalogMap = new Map();
  safeTests.forEach(testItem => {
    if (testItem && typeof testItem.id === 'number' && testItem.id > 0) {
      testCatalogMap.set(testItem.id, {
        id: testItem.id,
        title: testItem.title || ''
      });
    }
  });

  const passedLessonsMap = new Map();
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
    if (typeof exNum !== 'number' || exNum <= 0) continue;

    const isKnownLesson = (exType === 'Lesson' && lessonCatalogMap.has(exNum));
    const isKnownTest = (exType === 'Test' && testCatalogMap.has(exNum));
    if (!isKnownLesson && !isKnownTest) continue;

    const recDate = (typeof record.date_iso === 'string' && record.date_iso.trim().length > 0)
      ? record.date_iso
      : null;

    if (recDate) {
      firstSessionDate = pickEarlierDate(firstSessionDate, recDate);
      lastSessionDate = pickLaterDate(lastSessionDate, recDate);
    }

    if (!isPassingSession(record, targetWpm)) continue;

    if (isKnownLesson) {
      const catInfo = lessonCatalogMap.get(exNum);
      const existing = passedLessonsMap.get(exNum);
      if (!existing) {
        passedLessonsMap.set(exNum, {
          id: exNum,
          stageIndex: catInfo.stageIndex,
          bestNetWpm: record.net_wpm,
          bestAccuracy: record.accuracy,
          firstPassDate: recDate
        });
      } else {
        existing.bestNetWpm = Math.max(existing.bestNetWpm, record.net_wpm);
        existing.bestAccuracy = Math.max(existing.bestAccuracy, record.accuracy);
        existing.firstPassDate = pickEarlierDate(existing.firstPassDate, recDate);
      }
    } else if (isKnownTest) {
      const existing = passedTestsMap.get(exNum);
      if (!existing) {
        passedTestsMap.set(exNum, {
          id: exNum,
          bestNetWpm: record.net_wpm,
          bestAccuracy: record.accuracy,
          firstPassDate: recDate
        });
      } else {
        existing.bestNetWpm = Math.max(existing.bestNetWpm, record.net_wpm);
        existing.bestAccuracy = Math.max(existing.bestAccuracy, record.accuracy);
        existing.firstPassDate = pickEarlierDate(existing.firstPassDate, recDate);
      }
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
    lessons,
    stages,
    tests,
    courseCompleted,
    courseCompletedDate,
    firstSessionDate,
    lastSessionDate
  };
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
function certificateFor(achievements, request, catalog) {
  if (!achievements || typeof achievements !== 'object') return null;
  if (!request || typeof request !== 'object') return null;
  if (!catalog || typeof catalog !== 'object') return null;

  const isEn = isEnglishCatalog(catalog);
  const safeStages = Array.isArray(catalog.stages) ? catalog.stages : [];
  const safeTests = Array.isArray(catalog.tests) ? catalog.tests : [];
  const kind = request.kind;

  if (kind === 'lesson') {
    const lessonId = request.id;
    if (typeof lessonId !== 'number') return null;
    const passedLesson = (achievements.lessons || []).find(l => l.id === lessonId);
    if (!passedLesson) return null;

    const stageMeta = safeStages[passedLesson.stageIndex];
    if (!stageMeta || !Array.isArray(stageMeta.lessons)) return null;
    const lessonMeta = stageMeta.lessons.find(l => l.id === lessonId);
    if (!lessonMeta) return null;

    const cleanLesson = stripLessonPrefix(lessonMeta.title);
    const stageDisplay = (stageMeta.title || '').trim();

    const title = isEn
      ? `Certificate of Passing Lesson ${lessonId}: ${cleanLesson} — ${stageDisplay}`
      : `شهادة اجتياز الدرس ${lessonId}: ${cleanLesson} — ${stageDisplay}`;

    const row = {
      id: lessonId,
      title: lessonMeta.title,
      cleanTitle: cleanLesson,
      stageIndex: passedLesson.stageIndex,
      stageTitle: stageMeta.title,
      netWpm: passedLesson.bestNetWpm,
      bestNetWpm: passedLesson.bestNetWpm,
      accuracy: passedLesson.bestAccuracy,
      bestAccuracy: passedLesson.bestAccuracy,
      date: passedLesson.firstPassDate,
      firstPassDate: passedLesson.firstPassDate
    };

    return {
      kind: 'lesson',
      id: lessonId,
      stageIndex: passedLesson.stageIndex,
      title,
      netWpm: passedLesson.bestNetWpm,
      bestNetWpm: passedLesson.bestNetWpm,
      accuracy: passedLesson.bestAccuracy,
      bestAccuracy: passedLesson.bestAccuracy,
      date: passedLesson.firstPassDate,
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
      return {
        id: lMeta.id,
        title: lMeta.title,
        cleanTitle: stripLessonPrefix(lMeta.title),
        netWpm: passed ? passed.bestNetWpm : 0,
        bestNetWpm: passed ? passed.bestNetWpm : 0,
        accuracy: passed ? passed.bestAccuracy : 0,
        bestAccuracy: passed ? passed.bestAccuracy : 0,
        date: passed ? passed.firstPassDate : null,
        firstPassDate: passed ? passed.firstPassDate : null
      };
    });

    return {
      kind: 'stage',
      id: stageIdx,
      stageIndex: stageIdx,
      title,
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
    if (!passedTest) return null;
    const testMeta = safeTests.find(t => t.id === testId);
    if (!testMeta) return null;

    const cleanTest = stripTestPrefix(testMeta.title);
    const title = isEn
      ? `Certificate of Passing Speed Test ${testId}: ${cleanTest}`
      : `شهادة اجتياز اختبار السرعة ${testId}: ${cleanTest}`;

    const row = {
      id: testId,
      title: testMeta.title,
      cleanTitle: cleanTest,
      netWpm: passedTest.bestNetWpm,
      bestNetWpm: passedTest.bestNetWpm,
      accuracy: passedTest.bestAccuracy,
      bestAccuracy: passedTest.bestAccuracy,
      date: passedTest.firstPassDate,
      firstPassDate: passedTest.firstPassDate
    };

    return {
      kind: 'test',
      id: testId,
      title,
      netWpm: passedTest.bestNetWpm,
      bestNetWpm: passedTest.bestNetWpm,
      accuracy: passedTest.bestAccuracy,
      bestAccuracy: passedTest.bestAccuracy,
      date: passedTest.firstPassDate,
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
          if (!pl) return null;
          return {
            id: lMeta.id,
            title: lMeta.title,
            cleanTitle: stripLessonPrefix(lMeta.title),
            netWpm: pl.bestNetWpm,
            bestNetWpm: pl.bestNetWpm,
            accuracy: pl.bestAccuracy,
            bestAccuracy: pl.bestAccuracy,
            date: pl.firstPassDate,
            firstPassDate: pl.firstPassDate
          };
        })
        .filter(Boolean);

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
        lessons: stagePassedLessons
      };
    });

    const tests = passedTests.map(pt => {
      const tMeta = safeTests.find(t => t.id === pt.id) || { title: `${pt.id}` };
      return {
        id: pt.id,
        title: tMeta.title,
        cleanTitle: stripTestPrefix(tMeta.title),
        netWpm: pt.bestNetWpm,
        bestNetWpm: pt.bestNetWpm,
        accuracy: pt.bestAccuracy,
        bestAccuracy: pt.bestAccuracy,
        date: pt.firstPassDate,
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
        bestNetWpm: t.bestNetWpm,
        bestAccuracy: t.bestAccuracy,
        firstPassDate: t.firstPassDate
      }))
    ];

    return {
      kind: 'achievements',
      title,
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
  if (typeof id !== 'number' || id <= 0) return null;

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

const CertificateCoreApi = {
  isPassingSession,
  computeAchievements,
  certificateFor,
  resolveSummaryCertificateRequests
};

if (typeof module !== 'undefined' && module.exports) {
  module.exports = CertificateCoreApi;
}

if (typeof window !== 'undefined') {
  window.CertificateCore = CertificateCoreApi;
}
