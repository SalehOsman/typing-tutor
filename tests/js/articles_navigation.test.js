const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { loadIndexHtmlScriptsInSingleContext } = require('./helpers/dom_vm_harness.js');

const REPO_ROOT = path.resolve(__dirname, '../..');

test('test_repeat_and_next_for_builtin_articles_preserve_and_advance_article', () => {
  const { sandbox, context } = loadIndexHtmlScriptsInSingleContext({ autoDismissStartupModals: true });

  vm.runInContext("loadArticle('science', 0);", context);
  assert.equal(vm.runInContext('currentExerciseType', context), 'article');
  assert.equal(vm.runInContext('currentArticleId', context), 'science/0');

  // Repeat must stay on science/0, NOT reset to history/1
  vm.runInContext('repeatCurrentLesson();', context);
  assert.equal(vm.runInContext('currentArticleId', context), 'science/0');

  // Next must advance to science/1, NOT reset to history/1
  vm.runInContext('goToNextLesson();', context);
  assert.equal(vm.runInContext('currentArticleId', context), 'science/1');
});

test('test_repeat_and_next_for_custom_articles_and_session_category_recording', () => {
  const { sandbox, context } = loadIndexHtmlScriptsInSingleContext({ autoDismissStartupModals: true });

  sandbox.localStorage.setItem('custom_articles', JSON.stringify([
    { id: 'cust_1', title: 'First Custom', category: 'تقنية', text: 'نص تجريبي أول لطباعة المقالات المخصصة.' },
    { id: 'cust_2', title: 'Second Custom', category: 'علوم', text: 'نص تجريبي ثانٍ لطباعة المقالات المخصصة.' }
  ]));

  vm.runInContext("loadCustomArticle('cust_1');", context);
  assert.equal(vm.runInContext('currentExerciseType', context), 'custom-article');
  assert.equal(vm.runInContext('currentArticleId', context), 'cust_1');

  // Repeat must keep cust_1
  vm.runInContext('repeatCurrentLesson();', context);
  assert.equal(vm.runInContext('currentArticleId', context), 'cust_1');

  // Next must advance to cust_2
  vm.runInContext('goToNextLesson();', context);
  assert.equal(vm.runInContext('currentArticleId', context), 'cust_2');

  // Save session result on built-in science/1 must record category 'science', real filename, and title
  vm.runInContext("loadArticle('science', 1); saveSessionResult(30, 40, 42, 98);", context);
  const history = vm.runInContext('getActiveProfile().history', context);
  const lastRecord = history[history.length - 1];
  assert.equal(lastRecord.exercise_type.type, 'Article');
  assert.equal(lastRecord.exercise_type.category, 'science');
  assert.equal(lastRecord.exercise_type.filename, 'ar_science_02.txt');
  assert.ok(lastRecord.exercise_type.title && lastRecord.exercise_type.title.length > 0);
});

test('test_builtin_articles_json_is_original_diacritic_free_and_fully_typable', () => {
  const { context } = loadIndexHtmlScriptsInSingleContext({ autoDismissStartupModals: true });
  const articlesPath = path.join(REPO_ROOT, 'assets', 'articles', 'all_articles.json');
  const raw = fs.readFileSync(articlesPath, 'utf8');
  const articles = JSON.parse(raw);

  assert.equal(Array.isArray(articles), true);
  assert.equal(articles.length, 80);

  const normalize = vm.runInContext('window.TypingCore.normalizeExerciseText', context);
  const matchKeystroke = vm.runInContext('window.TypingCore.matchKeystroke', context);
  const arabicMap = vm.runInContext('ARABIC_MAPPINGS', context);
  const englishMap = vm.runInContext('ENGLISH_MAPPINGS', context);

  const counts = new Map();
  const seenFilenames = new Set();

  for (const art of articles) {
    assert.ok(art.title && art.title.trim().length > 0, `Missing title in ${art.filename}`);
    assert.ok(art.filename && !seenFilenames.has(art.filename), `Bad/duplicate filename: ${art.filename}`);
    seenFilenames.add(art.filename);
    assert.ok(art.content && art.content.trim().length >= 160, `Article too short in ${art.filename}`);
    assert.ok(Array.isArray(art.lines) && art.lines.length > 0, `Missing lines in ${art.filename}`);
    assert.equal(art.lines.join('\n'), art.content, `lines mismatch in ${art.filename}`);
    assert.equal(art.content.includes('\r'), false, `CRLF found in ${art.filename}`);

    // Zero untaught Arabic diacritics anywhere in content or title
    assert.equal(/[\u064B-\u065F\u0670]/.test(art.content), false, `Diacritics in content: ${art.filename}`);
    assert.equal(/[\u064B-\u065F\u0670]/.test(art.title), false, `Diacritics in title: ${art.filename}`);
    // Zero typographic smart punctuation / non-breaking spaces / legacy names
    assert.equal(/[\u2013\u2014\u2018\u2019\u201C\u201D\u2026\u00AB\u00BB\u00A0]/.test(art.content), false, `Smart punctuation in ${art.filename}`);
    assert.equal(/HISTOR10|حبيبة|صلاح الدين الأيوبي/.test(art.content + art.filename), false, `Legacy text in ${art.filename}`);

    const normalized = normalize(art.content);
    const chars = Array.from(normalized);
    const map = art.language === 'arabic' ? arabicMap : englishMap;

    for (let i = 0; i < chars.length; i++) {
      const ch = chars[i];
      const key = ch === '\n' ? 'Enter' : ch;
      const res = matchKeystroke(chars, i, key);
      assert.equal(res.status, 'correct', `Untypable char U+${ch.codePointAt(0).toString(16)} (${ch}) at ${art.filename}[${i}]`);
      assert.ok(map[ch], `Unmapped virtual key U+${ch.codePointAt(0).toString(16)} (${ch}) in ${art.language} for ${art.filename}`);
    }

    const bucket = `${art.language}:${art.category}`;
    counts.set(bucket, (counts.get(bucket) || 0) + 1);
  }

  for (const lang of ['arabic', 'english']) {
    for (const cat of ['history', 'literat', 'science', 'sports']) {
      assert.equal(counts.get(`${lang}:${cat}`), 10, `Expected 10 articles in ${lang}:${cat}`);
    }
  }
});

test('test_app_js_does_not_duplicate_inline_article_blobs', () => {
  const appJs = fs.readFileSync(path.join(REPO_ROOT, 'assets', 'ui', 'app.js'), 'utf8');
  assert.equal(/\bconst\s+ARABIC_ARTICLES\b/.test(appJs), false, 'app.js must not hardcode ARABIC_ARTICLES');
  assert.equal(/\bconst\s+ENGLISH_ARTICLES\b/.test(appJs), false, 'app.js must not hardcode ENGLISH_ARTICLES');
  assert.equal(appJs.includes('صلاح الدين الأيوبي'), false, 'app.js must not contain legacy inline article text');
});

test('test_async_fetch_populates_articles_dropdown_and_renders_history_titles', async () => {
  const { sandbox, context } = loadIndexHtmlScriptsInSingleContext({
    autoDismissStartupModals: true,
    preloadArticles: false
  });

  await vm.runInContext('loadBuiltinArticles()', context);

  assert.ok(
    sandbox.__fetchCalls.some((c) => typeof c.url === 'string' && c.url.includes('articles/all_articles.json')),
    'Must fetch articles/all_articles.json when preloaded data is absent'
  );

  // Arabic dropdown must list 40 articles matching Arabic corpus
  vm.runInContext("currentLanguage = 'arabic'; populateArticlesDropdown('arabic');", context);
  const arDropdown = sandbox.document.getElementById('dropdown-articles');
  const arItems = arDropdown.querySelectorAll('.btn-load-article');
  assert.equal(arItems.length, 40);

  // English dropdown must list 40 articles matching English corpus
  vm.runInContext("currentLanguage = 'english'; populateArticlesDropdown('english');", context);
  const enDropdown = sandbox.document.getElementById('dropdown-articles');
  const enItems = enDropdown.querySelectorAll('.btn-load-article');
  assert.equal(enItems.length, 40);

  // Record a session from loaded English history[2] and ensure history renders even without lesson_title
  vm.runInContext("loadArticle('history', 2); saveSessionResult(25, 48, 50, 99);", context);
  const history = vm.runInContext('getActiveProfile().history', context);
  const last = history[history.length - 1];
  assert.equal(last.exercise_type.type, 'Article');
  assert.equal(last.exercise_type.category, 'history');
  assert.equal(last.exercise_type.filename, 'en_history_03.txt');
  assert.ok(last.exercise_type.title && !last.exercise_type.title.includes('general_title'));

  // Simulate persisted session record without lesson_title to verify history display fallback uses exercise_type.title
  vm.runInContext(`
    const p = getActiveProfile();
    delete p.history[p.history.length - 1].lesson_title;
    renderSessionsTable(p);
  `, context);
  const tbodyHtml = sandbox.document.getElementById('tbody-user-sessions').innerHTML;
  assert.ok(tbodyHtml.includes(last.exercise_type.title), 'History table must display Article title from exercise_type');
});
