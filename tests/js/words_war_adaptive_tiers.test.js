/**
 * tests/js/words_war_adaptive_tiers.test.js
 * Test suite for FEAT-44: Words War Adaptive Multi-Tier Engine, Dynamic Acceleration & Curriculum Vocabulary Integration
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');

const TypingCore = require('../../assets/ui/typing-core.js');

test('test_curated_game_tier_words_integrity', () => {
  assert.ok(TypingCore.CURATED_GAME_TIER_WORDS, 'CURATED_GAME_TIER_WORDS must be defined on TypingCore');
  assert.ok(TypingCore.GAME_TIERS, 'GAME_TIERS must be defined on TypingCore');

  for (const lang of ['arabic', 'english']) {
    for (const tier of ['beginner', 'intermediate', 'pro']) {
      const words = TypingCore.CURATED_GAME_TIER_WORDS[lang][tier];
      assert.ok(Array.isArray(words) && words.length >= 15, `${lang} ${tier} must have >= 15 words`);
      const cfg = TypingCore.GAME_TIERS[tier];
      for (const w of words) {
        assert.ok(
          w.length >= cfg.minLen && w.length <= cfg.maxLen,
          `Word "${w}" length (${w.length}) in ${lang} ${tier} must be in [${cfg.minLen}, ${cfg.maxLen}]`
        );
      }
    }
  }
});

test('test_calculate_game_wave_params_math', () => {
  const p1 = TypingCore.calculateGameWaveParams('beginner', 1);
  assert.deepStrictEqual(p1, { speed: 2.75, cadence: 3500, waveWordsThreshold: 4 });

  const p20 = TypingCore.calculateGameWaveParams('beginner', 20);
  assert.strictEqual(p20.speed, Math.round(2.75 * 1.80 * 100) / 100);
  assert.ok(p20.cadence >= 900);

  const inter1 = TypingCore.calculateGameWaveParams('intermediate', 1);
  assert.deepStrictEqual(inter1, { speed: 4.50, cadence: 2400, waveWordsThreshold: 5 });

  const pro1 = TypingCore.calculateGameWaveParams('pro', 1);
  assert.deepStrictEqual(pro1, { speed: 7.20, cadence: 1600, waveWordsThreshold: 6 });
});

test('test_extract_lesson_words_cleans_tashkeel_and_punctuation', () => {
  const stages = [
    { text: "بِتْ، تَبَّ؛ خَطٌّ! سَلاَمٌ كَتَبَـتْ" },
    { text: "نَوْمٌ وَفَجْرٌ." }
  ];
  const extracted = TypingCore.extractLessonWords(stages, 'arabic');
  assert.ok(extracted.includes('بت'));
  assert.ok(extracted.includes('تب'));
  assert.ok(extracted.includes('سلام'));
  assert.ok(extracted.includes('نوم'));
  assert.ok(extracted.includes('وفجر'));
  // Ensure no Tashkeel marks survive
  assert.ok(!extracted.some(w => /[\u064B-\u065F\u0670]/.test(w)));
  // Ensure no Tatweel survives
  assert.ok(!extracted.some(w => w.includes('ـ')));
});

test('test_resolve_adaptive_game_word_pool_lesson_0_fallback', () => {
  const pool = TypingCore.resolveAdaptiveGameWordPool({
    history: [{ exercise_type: 'lesson', lesson_id: 0, accuracy: 98 }],
    curriculumLessons: { 0: { stages: [{ text: "ب ب ت ت بت تب" }] } },
    lang: 'arabic',
    tierName: 'pro',
    useOnlyLearned: true
  });
  assert.ok(pool.length >= 15, 'Must gracefully pad to >= 15 words for Lesson 0 Pro tier');
  assert.ok(pool.every(w => w.length >= 6 && w.length <= 10));
});

test('test_resolve_adaptive_game_word_pool_curated_when_toggle_off', () => {
  const pool = TypingCore.resolveAdaptiveGameWordPool({
    history: [],
    curriculumLessons: {},
    lang: 'english',
    tierName: 'beginner',
    useOnlyLearned: false
  });
  assert.ok(pool.length >= 15);
  assert.ok(pool.every(w => w.length >= 2 && w.length <= 3));
});

test('test_evaluate_game_word_match', () => {
  const active = [{ text: 'سلام' }, { text: 'قلم' }];
  assert.strictEqual(TypingCore.evaluateGameWordMatch('سلام', active, false), 0);
  assert.strictEqual(TypingCore.evaluateGameWordMatch('قلم', active, false), 1);
  assert.strictEqual(TypingCore.evaluateGameWordMatch('كتاب', active, false), -1);

  const activeEn = [{ text: 'Code' }, { text: 'Data' }];
  assert.strictEqual(TypingCore.evaluateGameWordMatch('code', activeEn, true), 0);
  assert.strictEqual(TypingCore.evaluateGameWordMatch('DATA', activeEn, true), 1);
});

test('test_index_html_contains_game_lobby_and_summary_card', () => {
  const htmlPath = path.resolve(__dirname, '../../assets/ui/index.html');
  const html = fs.readFileSync(htmlPath, 'utf8');

  assert.ok(html.includes('id="game-lobby"'), 'index.html must contain #game-lobby');
  assert.ok(html.includes('id="tier-card-beginner"'), 'index.html must contain #tier-card-beginner');
  assert.ok(html.includes('id="tier-card-intermediate"'), 'index.html must contain #tier-card-intermediate');
  assert.ok(html.includes('id="tier-card-pro"'), 'index.html must contain #tier-card-pro');
  assert.ok(html.includes('id="chk-game-curriculum"'), 'index.html must contain #chk-game-curriculum');
  assert.ok(html.includes('id="btn-start-game-tier"'), 'index.html must contain #btn-start-game-tier');
  assert.ok(html.includes('id="game-summary-card"'), 'index.html must contain #game-summary-card');
  assert.ok(html.includes('id="game-summary-score"'), 'index.html must contain #game-summary-score');
  assert.ok(html.includes('id="game-summary-highscore"'), 'index.html must contain #game-summary-highscore');
  assert.ok(html.includes('id="btn-game-replay"'), 'index.html must contain #btn-game-replay');
  assert.ok(html.includes('id="btn-game-change-tier"'), 'index.html must contain #btn-game-change-tier');
  assert.ok(html.includes('id="btn-game-exit-summary"'), 'index.html must contain #btn-game-exit-summary in game-summary-actions');
  assert.ok(html.includes('id="game-tier-badge"'), 'index.html HUD must contain #game-tier-badge');
  assert.ok(html.includes('id="game-combo-badge"'), 'index.html HUD must contain #game-combo-badge');
});

test('words war lifecycle simulation and variable safety', () => {
  const coreCode = fs.readFileSync('assets/ui/typing-core.js', 'utf8');
  const appCode = fs.readFileSync('assets/ui/app.js', 'utf8');

  // Verify that bare undeclared "profile" is not used in startWordsWarSimulation
  const startIdx = appCode.indexOf('function startWordsWarSimulation');
  const endIdx = appCode.indexOf('function updateGameHud', startIdx);
  const fnSlice = appCode.slice(startIdx, endIdx);

  assert.strictEqual(
    fnSlice.includes('history: (profile &&'),
    false,
    'startWordsWarSimulation must not reference undeclared profile directly'
  );

  // Verify that bare undeclared "activeUsername" is not used in endWordsWarGame
  const endFnIdx = appCode.indexOf('function endWordsWarGame');
  const endFnEndIdx = appCode.indexOf('function exitGameMode', endFnIdx);
  const endFnSlice = appCode.slice(endFnIdx, endFnEndIdx);

  assert.strictEqual(
    endFnSlice.includes('activeUsername'),
    false,
    'endWordsWarGame must not reference undeclared activeUsername directly'
  );

  // Sandbox runtime execution test
  const vm = require('node:vm');
  const sandbox = {
    TypingCore: null,
    window: {
      addEventListener() {}
    },
    document: {
      getElementById(id) {
        return {
          style: {},
          classList: { add() {}, remove() {}, contains() { return false; } },
          appendChild() {},
          removeChild() {},
          checked: true,
          value: '',
          focus() {},
          innerHTML: '',
          clientWidth: 800,
          clientHeight: 550,
          textContent: ''
        };
      },
      querySelector() {
        return { style: {} };
      },
      querySelectorAll() {
        return [];
      },
      createElement() {
        return {
          style: {},
          classList: { add() {}, remove() {} },
          appendChild() {},
          setAttribute() {}
        };
      }
    },
    currentLanguage: 'arabic',
    curriculumCache: { arabic: { lessons: {} }, english: { lessons: {} } },
    getActiveProfile: () => ({ name: 'المتدرب', history: [] }),
    profileStore: { active_user: 'المتدرب' },
    t: (k) => k,
    getGameTierLabel: () => 'مبتدئ',
    playKeySound: () => {},
    playSound: () => {},
    addEventListener() {},
    setTimeout: (fn) => fn(),
    setInterval: () => 123,
    clearInterval: () => {}
  };
  sandbox.window = sandbox;

  vm.createContext(sandbox);
  vm.runInContext(coreCode, sandbox);

  const wwStart = appCode.indexOf('function isWordsWarActive()');
  const wwEnd = appCode.indexOf('function setupEventListeners');
  const wwCode = appCode.slice(wwStart, wwEnd);
  vm.runInContext(wwCode, sandbox);

  assert.doesNotThrow(() => {
    sandbox.startWordsWarSimulation('beginner');
  }, 'startWordsWarSimulation must run without reference errors');

  assert.doesNotThrow(() => {
    sandbox.endWordsWarGame(false);
  }, 'endWordsWarGame must run without reference errors');
});
