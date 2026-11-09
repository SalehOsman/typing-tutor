# Implementation Plan: FEAT-44 Words War Adaptive Multi-Tier Engine, Dynamic Acceleration & Curriculum Vocabulary Integration

## Context & Objectives
User request:
*"بخصوص لعبة حرب الكلمات اريد ان يكون لها مستويات تناسب المبتدء والمتوسط والمحترف وان تبدء دائما بسرعه بطيئه تزيد مع نجاح المتدرب او الانتقال الى مستويات اعلى مع اجتياز مستوى معين. ما مقترحجاتك؟"*
User approval: *"موافق على جميع مقترحاتك بما فيهم الاقتراح الاضافى"*

We upgrade the existing Words War game into an adaptive, tiered touch-typing arcade experience:
1. **Three Difficulty Tiers**:
   - **Beginner (مبتدئ)**: 2–3 char words, initial speed ~10s fall, 5 lives (❤️❤️❤️❤️❤️), 3500ms cadence, 4 words per wave.
   - **Intermediate (متوسط)**: 4–5 char words, initial speed ~6s fall, 3 lives (❤️❤️❤️), 2400ms cadence, 5 words per wave.
   - **Pro (محترف)**: 6–8 char words, initial speed ~3.8s fall, 3 lives (❤️❤️❤️), 1600ms cadence, 6 words per wave.
2. **Dynamic Acceleration & Waves**:
   - Wave 1 starts calm.
   - Speed increases $+6\%$ per wave up to $1.8\times$ max speed ceiling.
   - Combo Streak: 5 consecutive error-free words award `x2` points.
3. **Curriculum-Learned Vocabulary Extraction**:
   - Checkbox toggle: *"استخدام كلمات من دروسي المكتملة فقط"* (`Use words from completed lessons only`).
   - Extracts clean words from passed lessons ($\ge 95\%$) in `curriculumCache[lang].lessons`.
   - Strips Tashkeel, tatweel, and punctuation.
   - Minimum pool threshold ($\ge 15$ words): If a trainee has only completed Lesson 0 or 1, gracefully pads with the tier's curated baseline dictionary to guarantee zero empty-pool crashes.
4. **Lobby & Summary UI**:
   - Three distinct views: Lobby (`#game-lobby`), Battle (`#game-canvas-area` + `.game-input-bar`), and In-Game Summary (`#game-summary-card`).
   - High score persistence in `localStorage`.

---

## Technical Specifications

### 1. Pure Game Engine in `assets/ui/typing-core.js`

#### Static Dictionaries: `TypingCore.CURATED_GAME_TIER_WORDS`
```javascript
const CURATED_GAME_TIER_WORDS = {
  arabic: {
    beginner: [
      "يد", "دم", "فم", "أب", "أم", "أخ", "علم", "قلم", "نور", "أمل",
      "عدل", "صدق", "صبر", "فكر", "حلم", "زمن", "خير", "عزم", "نصر", "أمن",
      "بحر", "شمس", "قمر", "نجم", "فجر", "ورد", "ذهب", "عين", "قلب", "وطن"
    ],
    intermediate: [
      "كتاب", "حكمة", "وفاء", "سماء", "حياة", "إبداع", "نجاح", "تفوق", "نشاط", "حاسوب",
      "لوحة", "طريق", "نهضة", "أمان", "تعليم", "مدرسة", "مستقبل", "إتقان", "عزيمة", "طموح",
      "رسالة", "سلام", "أمانة", "سفينة", "كوكب", "بناء", "تطور", "معرفة", "صناعة", "حضارة"
    ],
    pro: [
      "استمرار", "مسؤولية", "استراتيجية", "تكنولوجيا", "ديمقراطية", "استقرار", "شخصيات", "مستكشفون",
      "ابتكارات", "احترافية", "المعلومات", "البرمجيات", "إلكتروني", "مستودعات", "المستقبل", "إمكانات",
      "استيعاب", "استنتاج", "المجتمعات", "التطورات", "المعاصرة", "الاتصالات"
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
      "grow", "task", "core", "hero", "wave", "light", "speed", "train", "clean", "focus"
    ],
    pro: [
      "keyboard", "practice", "computer", "software", "terminal", "algorithm", "function", "variable",
      "learning", "accuracy", "language", "absolute", "developer", "hardware", "sequence", "discipline",
      "framework", "execution", "technology", "knowledge"
    ]
  }
};
```

#### Tier Configurations: `TypingCore.GAME_TIERS`
```javascript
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
```

#### Pure Functions on `TypingCore`:
1. `TypingCore.extractLessonWords(stages, lang)`:
   - Takes array of stages or strings.
   - Cleans diacritics (`/[\u064B-\u065F\u0670]/g`), tatweel (`ـ`), punctuation (`،؛؟!."`), and non-letters.
   - Returns deduplicated array of clean words of length $\ge 2$.
2. `TypingCore.resolveAdaptiveGameWordPool({ history, curriculumLessons, lang, tierName, useOnlyLearned })`:
   - Normalizes `lang` to `'arabic'` or `'english'`.
   - If `!useOnlyLearned`: returns a copy of `CURATED_GAME_TIER_WORDS[langKey][tier]`.
   - If `useOnlyLearned`:
     - Extracts passed lesson IDs from `history` where `accuracy >= 95`.
     - Extracts clean words from those lessons matching `minLen` and `maxLen` of `tier`.
     - If unique words $< 15$: pads with `CURATED_GAME_TIER_WORDS[langKey][tier]`.
     - Returns word pool array.
3. `TypingCore.calculateGameWaveParams(tierName, wave)`:
   - Returns:
     ```javascript
     {
       speed: Math.round(tier.baseSpeed * Math.min(1 + (wave - 1) * 0.06, 1.80) * 100) / 100,
       cadence: Math.max(tier.baseCadence - (wave - 1) * 150, 900),
       waveWordsThreshold: tier.waveThreshold
     }
     ```
4. `TypingCore.evaluateGameWordMatch(typed, activeWords, isEn)`:
   - Input: `typed` string, `activeWords` array of `{ text, el, x, y }`, `isEn` boolean.
   - Returns matching index (`0..N-1`) or `-1`.

---

### 2. UI Markup in `assets/ui/index.html`
Inside `#game-container`:
```html
<div id="game-lobby" class="game-lobby-view">
  <div class="lobby-header">
    <h3 data-i18n="game.lobby_title">اختر مستوى التحدي في حرب الكلمات</h3>
    <p class="lobby-subtitle" data-i18n="game.lobby_subtitle">تسقط الكلمات تدريجياً، اطبع الكلمة قبل وصولها للقاع لتدميرها!</p>
  </div>
  <div class="tier-selector-grid">
    <div class="tier-card active" data-tier="beginner" id="tier-card-beginner">
      <div class="tier-icon">🌱</div>
      <div class="tier-title" data-i18n="game.tier_beginner">مبتدئ</div>
      <div class="tier-desc" data-i18n="game.tier_beginner_desc">كلمات قصيرة (2-3 أحرف)، سرعة هادئة و5 قلوب.</div>
      <div class="tier-badge">5 ❤️</div>
    </div>
    <div class="tier-card" data-tier="intermediate" id="tier-card-intermediate">
      <div class="tier-icon">⚡</div>
      <div class="tier-title" data-i18n="game.tier_intermediate">متوسط</div>
      <div class="tier-desc" data-i18n="game.tier_intermediate_desc">كلمات متزنة (4-5 أحرف)، سرعة متصاعدة و3 قلوب.</div>
      <div class="tier-badge">3 ❤️</div>
    </div>
    <div class="tier-card" data-tier="pro" id="tier-card-pro">
      <div class="tier-icon">🏆</div>
      <div class="tier-title" data-i18n="game.tier_pro">محترف</div>
      <div class="tier-desc" data-i18n="game.tier_pro_desc">كلمات طويلة (6-8 أحرف)، تحدي سرعة عالٍ و3 قلوب.</div>
      <div class="tier-badge">3 ❤️</div>
    </div>
  </div>
  <div class="lobby-options">
    <label class="curriculum-toggle">
      <input type="checkbox" id="chk-game-curriculum">
      <span class="toggle-slider"></span>
      <span class="toggle-label" data-i18n="game.use_curriculum">استخدام كلمات من دروسي المكتملة فقط</span>
    </label>
  </div>
  <div class="lobby-actions">
    <button id="btn-start-game-tier" class="btn btn-primary btn-lg" data-i18n="game.btn_start">🚀 بدء المعركة</button>
  </div>
</div>

<div id="game-summary-card" class="game-summary-overlay" style="display: none;">
  <div class="game-summary-modal">
    <h3 id="game-summary-title">انتهت اللعبة!</h3>
    <div class="game-summary-grid">
      <div class="game-stat-box"><span class="game-stat-label" data-i18n="game.stat_score">النقاط</span><span id="game-summary-score" class="game-stat-val">0</span></div>
      <div class="game-stat-box"><span class="game-stat-label" data-i18n="game.stat_wave">الموجة</span><span id="game-summary-wave" class="game-stat-val">1</span></div>
      <div class="game-stat-box"><span class="game-stat-label" data-i18n="game.stat_combo">أعلى كومبو</span><span id="game-summary-combo" class="game-stat-val">0</span></div>
      <div class="game-stat-box"><span class="game-stat-label" data-i18n="game.stat_tier">المستوى</span><span id="game-summary-tier" class="game-stat-val">مبتدئ</span></div>
      <div class="game-stat-box"><span class="game-stat-label" data-i18n="game.stat_highscore">الرقم القياسي</span><span id="game-summary-highscore" class="game-stat-val">0</span></div>
    </div>
    <div class="game-summary-actions">
      <button id="btn-game-replay" class="btn btn-primary" data-i18n="game.btn_replay">🔄 إعادة المحاولة</button>
      <button id="btn-game-change-tier" class="btn btn-outline" data-i18n="game.btn_change_tier">🎯 تغيير المستوى</button>
    </div>
  </div>
</div>
```

In the HUD (`.game-hud`):
- Add `<div class="hud-item"><span data-i18n="game.tier_label">المستوى:</span> <span id="game-tier-badge" class="badge-tier">🌱 مبتدئ</span></div>`
- Add `<div class="hud-item"><span data-i18n="game.combo_label">كومبو:</span> <span id="game-combo-badge" class="badge-combo">x1</span></div>`

---

### 3. CSS Styles in `assets/ui/style.css`
Add styling for:
- `.game-lobby-view`: Flex column centered, backdrop styling, max-width 780px.
- `.tier-selector-grid`: 3-column responsive grid with hover effects, active border accent, shadow, and icon transitions.
- `.curriculum-toggle`: Modern styled toggle switch with smooth transition.
- `.game-summary-overlay`: Absolute centered overlay with backdrop blur, smooth fade-in, statistics grid with gold/green accents.
- Hardware-accelerated falling card positioning: `.falling-word-card { position: absolute; will-change: transform; transition: none; }`.

---

### 4. Orchestration & Event Wiring in `assets/ui/app.js`
- State variables:
  ```javascript
  let activeGameTier = 'beginner';
  let isCurriculumWordsOnly = false;
  let gameCombo = 0;
  let gameMaxCombo = 0;
  let gameWaveWordsCleared = 0;
  let cachedCanvasWidth = 800;
  let cachedCanvasHeight = 550;
  ```
- Sub-view switcher:
  - `showGameLobby()`: Shows `#game-lobby`, hides canvas, input bar, and summary card.
  - `startWordsWarSimulation()`: Hides `#game-lobby` and summary card, resets score/wave/combo, sets up word pool via `TypingCore.resolveAdaptiveGameWordPool`, shows canvas and input bar, focuses input.
  - `endWordsWarGame(isVictory)`: Shows `#game-summary-card`, populates stats and highscore, plays success/error audio, saves high score in `localStorage`.
- Performance & Physics:
  - Cache canvas dimensions upon starting battle.
  - Use `el.style.transform = `translate3d(${w.left}px, ${w.top}px, 0)`` instead of `top`/`left` style properties to prevent layout reflows.
  - Multi-lane distribution (4 virtual vertical lanes) to prevent horizontal overlap.
  - Advance wave when `gameWaveWordsCleared >= waveParams.waveWordsThreshold`.
  - When matching: increment `gameCombo++`. If `gameCombo >= 5`, apply `x2` combo multiplier to points and play level sound. On mismatch or word hitting floor: reset `gameCombo = 0`.

---

### 5. Localization in `assets/ui/i18n/ar.json` & `assets/ui/i18n/en.json`
Add bilingual strings:
- `game.lobby_title`, `game.lobby_subtitle`
- `game.tier_beginner`, `game.tier_intermediate`, `game.tier_pro`
- `game.tier_beginner_desc`, `game.tier_intermediate_desc`, `game.tier_pro_desc`
- `game.tier_label`, `game.combo_label`
- `game.use_curriculum`, `game.btn_start`
- `game.summary_title`, `game.victory_title`
- `game.stat_score`, `game.stat_wave`, `game.stat_combo`, `game.stat_tier`, `game.stat_highscore`
- `game.btn_replay`, `game.btn_change_tier`

---

## Executable Verification Plan

### 1. Dedicated TDD Suite: `tests/js/words_war_adaptive_tiers.test.js`
Include concrete assertions:
```javascript
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const TypingCore = require('../../assets/ui/typing-core.js');

test('test_curated_game_tier_words_integrity', () => {
  for (const lang of ['arabic', 'english']) {
    for (const tier of ['beginner', 'intermediate', 'pro']) {
      const words = TypingCore.CURATED_GAME_TIER_WORDS[lang][tier];
      assert.ok(Array.isArray(words) && words.length >= 15, `${lang} ${tier} must have >= 15 words`);
      const cfg = TypingCore.GAME_TIERS[tier];
      for (const w of words) {
        assert.ok(w.length >= cfg.minLen && w.length <= cfg.maxLen, `${w} length must be in [${cfg.minLen}, ${cfg.maxLen}]`);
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
});

test('test_extract_lesson_words_cleans_tashkeel_and_punctuation', () => {
  const stages = [{ text: "بِتْ، تَبَّ؛ خَطٌّ! سَلاَمٌ" }];
  const extracted = TypingCore.extractLessonWords(stages, 'arabic');
  assert.ok(extracted.includes('بت'));
  assert.ok(extracted.includes('تب'));
  assert.ok(extracted.includes('سلام'));
  assert.ok(!extracted.some(w => /[\u064B-\u065F\u0670]/.test(w)));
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

test('test_evaluate_game_word_match', () => {
  const active = [{ text: 'سلام' }, { text: 'قلم' }];
  assert.strictEqual(TypingCore.evaluateGameWordMatch('سلام', active, false), 0);
  assert.strictEqual(TypingCore.evaluateGameWordMatch('قلم', active, false), 1);
  assert.strictEqual(TypingCore.evaluateGameWordMatch('كتاب', active, false), -1);

  const activeEn = [{ text: 'Code' }];
  assert.strictEqual(TypingCore.evaluateGameWordMatch('code', activeEn, true), 0);
});
```

### 2. Full Regression & Security
- `node --test tests/js/*.test.js` (All ~270 JS tests pass).
- `cargo test --all-targets` (All 30 Rust suites pass).
- `npx --yes ecc-agentshield scan --path .` (Grade A 100/100).
- Standalone release binary compilation.
