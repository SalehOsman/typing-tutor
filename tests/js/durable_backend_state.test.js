const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { loadIndexHtmlScriptsInSingleContext } = require('./helpers/dom_vm_harness.js');

test('test_ephemeral_browser_port_hydrates_all_durable_state_from_backend_without_localstorage', async () => {
  const backendStore = {
    active_user: 'Nora',
    custom_articles: [
      {
        id: 'c_art_backend_1',
        category: 'science',
        title: 'Backend Persisted Article',
        text: 'This custom article lives in profiles.json across browser restarts.',
        createdAt: '2026-11-30T09:00:00Z'
      }
    ],
    app_settings: {
      theme: 'dark',
      ui_language: 'en',
      font_ar: 'Amiri',
      font_en: 'Consolas',
      sound_theme: 'soft',
      pace_racer_visible: false,
      auto_next: false,
      show_sample_dictations: false,
      dictation_speed: 0.75
    },
    profiles: [
      {
        name: 'Nora',
        language: 'arabic',
        level: 'مبتدئ',
        target_wpm: 40,
        completed_lessons: [],
        history: [],
        weak_keys: { 'ش': 6, 'س': 4 },
        words_war_high_scores: { beginner: 780 },
        is_default: false
      }
    ]
  };

  // Simulate browser mode on a fresh ephemeral port: no __INITIAL_PROFILE_STORE__, empty localStorage
  const { sandbox, context } = loadIndexHtmlScriptsInSingleContext({
    location: {
      hash: '#t=0123456789abcdef0123456789abcdef',
      pathname: '/index.html',
      search: '',
      protocol: 'http:',
      hostname: '127.0.0.1',
      href: 'http://127.0.0.1:54321/index.html'
    },
    fetch: async (url) => {
      if (url === '/api/profile') {
        return { ok: true, status: 200, json: async () => JSON.parse(JSON.stringify(backendStore)) };
      }
      if (url === '/api/ipc') {
        return { ok: true, status: 200, json: async () => ({ status: 'Ok', data: {} }) };
      }
      return { ok: true, status: 200, json: async () => ([]), arrayBuffer: async () => new ArrayBuffer(0) };
    }
  });

  // Let async /api/profile hydration settle
  await new Promise(r => setTimeout(r, 25));

  assert.equal(sandbox.document.documentElement.getAttribute('data-theme'), 'dark');
  assert.equal(vm.runInContext('currentUiLanguage', context), 'en');
  assert.equal(vm.runInContext('isPaceRacerVisible', context), false);
  assert.equal(sandbox.document.getElementById('pace-racer-bar').style.display, 'none');
  assert.equal(vm.runInContext('isAutoNextEnabled', context), false);
  assert.equal(vm.runInContext('currentDictationSpeed', context), 0.75);
  assert.equal(vm.runInContext('isShowSampleDictationsEnabled()', context), false);
  assert.equal(sandbox.getSavedExerciseFont('arabic'), 'Amiri');
  assert.equal(sandbox.getSavedExerciseFont('english'), 'Consolas');

  const articles = vm.runInContext('getCustomArticles()', context);
  assert.equal(articles.length, 1);
  assert.equal(articles[0].id, 'c_art_backend_1');

  vm.runInContext('startWeakKeysDrill(true);', context);
  assert.equal(vm.runInContext('currentExerciseType', context), 'weak-keys');
  assert.ok(vm.runInContext('currentText', context).includes('ش'));

  // High score of 780 must be preserved when finishing a lower-scoring Words War run
  vm.runInContext('activeGameTier = "beginner"; gameScore = 120; endWordsWarGame(false);', context);
  assert.equal(sandbox.document.getElementById('game-summary-highscore').textContent, '780');
});

test('test_mutations_persist_to_backend_ipc_for_articles_mistakes_highscores_and_settings', async () => {
  const { sandbox, context } = loadIndexHtmlScriptsInSingleContext({
    autoDismissStartupModals: true
  });

  sandbox.__ipcMessages.length = 0;

  vm.runInContext('toggleTheme();', context);
  vm.runInContext("setUiLanguage('en');", context);
  vm.runInContext('togglePaceRacerVisibility(false);', context);
  vm.runInContext('toggleAutoNext(false);', context);
  vm.runInContext("setDictationSpeed('0.8');", context);
  vm.runInContext('setShowSampleDictationsEnabled(false);', context);

  sandbox.document.getElementById('input-custom-article-title').value = 'My Durable Article';
  sandbox.document.getElementById('select-custom-article-category').value = 'science';
  sandbox.document.getElementById('textarea-custom-article-text').value = 'This text is long enough for custom article validation.';
  vm.runInContext('saveCustomArticle();', context);

  vm.runInContext("recordUserMistake('ب'); flushWeakKeysSync();", context);
  vm.runInContext('activeGameTier = "beginner"; gameScore = 310; endWordsWarGame(true);', context);

  await new Promise(r => setTimeout(r, 25));

  const actions = sandbox.__ipcMessages.map(m => m.action);
  assert.ok(actions.includes('UpdateAppSettings'), `Expected UpdateAppSettings in ${JSON.stringify(actions)}`);
  assert.ok(actions.includes('SaveCustomArticle'), `Expected SaveCustomArticle in ${JSON.stringify(actions)}`);
  assert.ok(actions.includes('UpdateWeakKeys'), `Expected UpdateWeakKeys in ${JSON.stringify(actions)}`);
  assert.ok(actions.includes('UpdateWordsWarHighScore'), `Expected UpdateWordsWarHighScore in ${JSON.stringify(actions)}`);
});

test('test_legacy_localstorage_migration_pushes_missing_items_to_backend', async () => {
  const { sandbox } = loadIndexHtmlScriptsInSingleContext({
    autoDismissStartupModals: true,
    initialProfileStore: {
      active_user: 'المتدرب',
      custom_articles: [],
      app_settings: {},
      profiles: [
        { name: 'المتدرب', language: 'arabic', level: 'مبتدئ', target_wpm: 30, history: [], is_default: true }
      ]
    },
    localStorage: {
      'app-theme': 'dark',
      'dictation_speed': '0.75',
      'custom_articles': JSON.stringify([
        { id: 'leg_1', category: 'general', title: 'Legacy Art', text: 'Legacy custom article text here.', createdAt: '2026-11-01T00:00:00Z' }
      ]),
      'user_mistakes_المتدرب': JSON.stringify({ 'ت': 5 }),
      'words_war_highscore_المتدرب_beginner': '450'
    }
  });

  await new Promise(r => setTimeout(r, 25));

  const actions = sandbox.__ipcMessages.map(m => m.action);
  assert.ok(actions.includes('MigrateCustomArticles'), 'Legacy localStorage custom_articles must migrate to backend');
  assert.ok(actions.includes('UpdateWeakKeys'), 'Legacy localStorage weak keys must migrate to backend');
  assert.ok(actions.includes('UpdateWordsWarHighScore'), 'Legacy localStorage high score must migrate to backend');
  assert.ok(actions.includes('UpdateAppSettings'), 'Legacy localStorage settings must migrate to backend');
});
