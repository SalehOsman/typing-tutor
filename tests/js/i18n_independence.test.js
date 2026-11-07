const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const uiDir = path.resolve(__dirname, '../../assets/ui');
const arJson = JSON.parse(fs.readFileSync(path.join(uiDir, 'i18n', 'ar.json'), 'utf8'));
const enJson = JSON.parse(fs.readFileSync(path.join(uiDir, 'i18n', 'en.json'), 'utf8'));
const styleCss = fs.readFileSync(path.join(uiDir, 'style.css'), 'utf8');
const indexHtml = fs.readFileSync(path.join(uiDir, 'index.html'), 'utf8');

function createTestSandbox() {
  const elementsById = new Map();
  const windowListeners = new Map();
  const localStore = new Map();

  function makeElement(tagName = 'div', id = '') {
    const classes = new Set();
    const attrs = new Map();
    const listeners = new Map();
    const children = [];
    const el = {
      tagName: String(tagName).toUpperCase(),
      id,
      className: '',
      textContent: '',
      value: '',
      dir: 'rtl',
      title: '',
      style: { display: 'none', cssText: '', width: '0%', left: '0%' },
      children,
      classList: {
        add: (...names) => names.forEach(n => classes.add(n)),
        remove: (...names) => names.forEach(n => classes.delete(n)),
        toggle: (n, force) => {
          const next = force !== undefined ? Boolean(force) : !classes.has(n);
          if (next) classes.add(n);
          else classes.delete(n);
          return next;
        },
        contains: (n) => classes.has(n)
      },
      setAttribute: (k, v) => {
        attrs.set(k, String(v));
        if (k === 'id') {
          el.id = String(v);
          elementsById.set(String(v), el);
        }
      },
      getAttribute: (k) => (attrs.has(k) ? attrs.get(k) : null),
      appendChild: (child) => {
        if (child && child.__isFragment && child.children) {
          for (const c of child.children) {
            children.push(c);
            if (c.id) elementsById.set(c.id, c);
          }
          child.children.length = 0;
          return child;
        }
        if (child) {
          children.push(child);
          if (child.id) elementsById.set(child.id, child);
        }
        return child;
      },
      removeChild: (child) => {
        const idx = children.indexOf(child);
        if (idx !== -1) children.splice(idx, 1);
        return child;
      },
      addEventListener: (type, fn) => {
        if (!listeners.has(type)) listeners.set(type, []);
        listeners.get(type).push(fn);
      },
      scrollIntoView: () => {},
      focus: () => {},
      querySelector: (sel) => {
        if (sel === 'span') {
          let span = children.find(c => c.tagName === 'SPAN');
          if (!span) {
            span = makeElement('span');
            children.push(span);
          }
          return span;
        }
        return null;
      },
      querySelectorAll: () => []
    };
    Object.defineProperty(el, 'innerHTML', {
      get() { return this._innerHTML || ''; },
      set(val) {
        this._innerHTML = String(val || '');
        children.length = 0;
        if (this._innerHTML) {
          const itemRegex = /<([a-zA-Z0-9_-]+)([^>]*)>([\s\S]*?)<\/\1>|<([a-zA-Z0-9_-]+)([^>]*)\/>/g;
          let m;
          while ((m = itemRegex.exec(this._innerHTML)) !== null) {
            const tag = m[1] || m[4];
            const childEl = makeElement(tag);
            childEl.innerHTML = m[3] || '';
            const idMatch = (m[2] || m[5] || '').match(/id=["']([^"']+)["']/);
            if (idMatch) {
              childEl.id = idMatch[1];
              elementsById.set(childEl.id, childEl);
            }
            children.push(childEl);
          }
        }
      }
    });
    return el;
  }

  const knownIds = [
    'text-display', 'exercise-title', 'exercise-instruction',
    'val-time', 'val-acc', 'val-net-wpm', 'val-gross-wpm', 'val-correct', 'val-errors', 'val-rating',
    'summary-time', 'summary-acc', 'summary-net-wpm', 'summary-gross-wpm',
    'summary-correct', 'summary-errors', 'summary-total', 'summary-rating', 'summary-tip',
    'btn-modal-certificate', 'modal-summary', 'modal-add-user', 'modal-analytics',
    'modal-settings', 'modal-certificate', 'game-container', 'main-workspace',
    'dropdown-lessons', 'dropdown-tests', 'dropdown-articles', 'dropdown-dictation',
    'users-list-container', 'user-display-name', 'user-display-level',
    'pace-target-text', 'pace-delta-badge', 'pace-user-marker', 'pace-ghost-marker',
    'pace-track-fill', 'pace-user-marker-val', 'btn-analytics-certificate',
    'lbl-analytics-certificate', 'select-ui-language', 'btn-toggle-lang',
    'lbl-header-repeat', 'lbl-header-summary', 'lbl-header-next',
    'lbl-completed-bar-msg', 'lbl-inline-repeat', 'lbl-inline-summary', 'lbl-inline-next',
    'nav-tab-lessons', 'nav-tab-tests', 'nav-tab-articles', 'nav-tab-dictation', 'nav-tab-game',
    'stat-best-wpm', 'stat-avg-wpm', 'stat-avg-accuracy', 'stat-total-time',
    'analytics-student-name', 'analytics-target-badge', 'tbody-user-sessions',
    'left-hand-card', 'right-hand-card', 'badge-left-finger', 'badge-right-finger',
    'hand-l-pinky', 'hand-l-ring', 'hand-l-middle', 'hand-l-index', 'hand-l-thumb',
    'hand-r-thumb', 'hand-r-index', 'hand-r-middle', 'hand-r-ring', 'hand-r-pinky'
  ];

  for (const id of knownIds) {
    const el = makeElement('div', id);
    if (id.startsWith('nav-tab-')) {
      const span = makeElement('span');
      el.appendChild(span);
    }
    elementsById.set(id, el);
  }

  const docElement = {
    lang: 'ar',
    dir: 'rtl',
    style: { setProperty: () => {} },
    setAttribute: (k, v) => {
      if (k === 'lang') docElement.lang = String(v);
      if (k === 'dir') docElement.dir = String(v);
    },
    getAttribute: (k) => {
      if (k === 'lang') return docElement.lang;
      if (k === 'dir') return docElement.dir;
      return null;
    }
  };

  const doc = {
    title: '',
    body: makeElement('body', 'body'),
    documentElement: docElement,
    createElement: (tag) => makeElement(tag),
    createDocumentFragment: () => ({
      __isFragment: true,
      children: [],
      appendChild(c) {
        this.children.push(c);
        return c;
      }
    }),
    getElementById: (id) => elementsById.get(id) || null,
    querySelector: (sel) => {
      const match = sel.match(/^#([a-zA-Z0-9_-]+)/);
      if (match) {
        const parent = elementsById.get(match[1]);
        if (parent && sel.includes('span')) {
          return parent.querySelector('span');
        }
        return parent;
      }
      return null;
    },
    querySelectorAll: (sel) => {
      const allEls = [];
      function collect(el) {
        allEls.push(el);
        if (el.children) {
          for (const c of el.children) collect(c);
        }
      }
      for (const el of elementsById.values()) {
        collect(el);
      }
      if (sel === '[data-i18n]') {
        return allEls.filter(el => el.getAttribute && el.getAttribute('data-i18n'));
      }
      if (sel === '[data-i18n-title]') {
        return allEls.filter(el => el.getAttribute && el.getAttribute('data-i18n-title'));
      }
      if (sel === '[data-i18n-placeholder]') {
        return allEls.filter(el => el.getAttribute && el.getAttribute('data-i18n-placeholder'));
      }
      if (sel === '[data-i18n-aria-label]') {
        return allEls.filter(el => el.getAttribute && el.getAttribute('data-i18n-aria-label'));
      }
      if (sel === '.key.active, .key.shift-active' || sel === '.finger-col.active, .finger-col.shift-active') {
        return [];
      }
      return [];
    }
  };

  const sandbox = {
    console,
    document: doc,
    navigator: { languages: ['ar-SA', 'ar', 'en-US'] },
    localStorage: {
      getItem: (k) => (localStore.has(k) ? localStore.get(k) : null),
      setItem: (k, v) => localStore.set(k, String(v)),
      removeItem: (k) => localStore.delete(k)
    },
    sessionStorage: {
      getItem: () => null,
      setItem: () => {}
    },
    fetch: async (url) => {
      const urlStr = String(url);
      if (urlStr.includes('ar.json')) {
        return { ok: true, status: 200, json: async () => arJson };
      }
      if (urlStr.includes('en.json')) {
        return { ok: true, status: 200, json: async () => enJson };
      }
      return { ok: true, status: 200, json: async () => ({}), arrayBuffer: async () => new ArrayBuffer(0) };
    },
    addEventListener: (type, fn) => {
      if (!windowListeners.has(type)) windowListeners.set(type, []);
      windowListeners.get(type).push(fn);
    },
    dispatchWindowEvent: (type, evt) => {
      const fns = windowListeners.get(type) || [];
      fns.forEach(fn => fn(evt || {}));
    },
    I18nDictionaries: {
      ar: arJson,
      en: enJson
    },
    setTimeout: (fn) => setTimeout(fn, 0),
    clearTimeout: () => {},
    setInterval: () => 1,
    clearInterval: () => {}
  };

  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;

  const vmContext = vm.createContext(sandbox);

  // Load scripts in order
  const scripts = [
    'typing-core.js',
    'certificate-core.js',
    'dictation-core.js',
    'i18n-core.js',
    'app.js'
  ];

  for (const s of scripts) {
    const code = fs.readFileSync(path.join(uiDir, s), 'utf8');
    vm.runInContext(code, vmContext, { filename: s });
  }

  return { sandbox, vmContext, elementsById, docElement, localStore };
}

test('test_i18n_independence_initialization_defaults_to_arabic', () => {
  const { sandbox, docElement } = createTestSandbox();
  sandbox.setUiLanguage('ar', false);

  assert.equal(docElement.lang, 'ar');
  assert.equal(docElement.dir, 'rtl');
  assert.equal(sandbox.t('stats.wpm_unit'), 'ك/د');
  assert.equal(sandbox.t('nav.lessons'), 'الدروس');
});

test('test_i18n_independence_switching_to_english_updates_dom_and_persists', () => {
  const { sandbox, docElement, localStore, elementsById } = createTestSandbox();

  sandbox.setUiLanguage('en', true);

  assert.equal(docElement.lang, 'en');
  assert.equal(docElement.dir, 'ltr');
  assert.equal(localStore.get('ui_language'), 'en');
  assert.equal(sandbox.t('stats.wpm_unit'), 'WPM');
  assert.equal(sandbox.t('nav.lessons'), 'Lessons');

  const sel = elementsById.get('select-ui-language');
  assert.equal(sel.value, 'en');
});

test('test_i18n_independence_toggle_training_language_preserves_ui_language', () => {
  const { sandbox, elementsById } = createTestSandbox();

  // Set UI language to English
  sandbox.setUiLanguage('en', true);

  // Training starts in Arabic
  assert.equal(sandbox.currentLanguage, 'arabic');
  assert.equal(sandbox.t('nav.lessons'), 'Lessons');

  // Toggle training language to English
  sandbox.toggleLanguage();
  assert.equal(sandbox.currentLanguage, 'english');

  // UI elements must REMAIN in English!
  const tabLessons = elementsById.get('nav-tab-lessons').querySelector('span');
  assert.equal(tabLessons.textContent, 'Lessons');
  assert.equal(sandbox.t('nav.tests'), 'Tests');

  // Toggle training language back to Arabic
  sandbox.toggleLanguage();
  assert.equal(sandbox.currentLanguage, 'arabic');

  // UI elements must STILL remain in English!
  assert.equal(tabLessons.textContent, 'Lessons');

  // Now switch UI language to Arabic
  sandbox.setUiLanguage('ar', true);
  assert.equal(tabLessons.textContent, 'الدروس');

  // Toggle training language to English while UI is Arabic
  sandbox.toggleLanguage();
  assert.equal(sandbox.currentLanguage, 'english');
  // UI tab must REMAIN in Arabic!
  assert.equal(tabLessons.textContent, 'الدروس');
});

test('test_i18n_independence_training_lang_toggle_tooltip_adapts_to_both_languages', () => {
  const { sandbox, elementsById } = createTestSandbox();
  const toggleBtn = elementsById.get('btn-toggle-lang');

  // UI: Arabic, Training: Arabic -> Tooltip: Switch to English (in Arabic)
  sandbox.setUiLanguage('ar', false);
  sandbox.updateTrainingLangToggleTooltip();
  assert.equal(toggleBtn.title, 'تبديل لغة التدريب إلى الإنجليزية');

  // UI: Arabic, Training: English -> Tooltip: Switch to Arabic (in Arabic)
  sandbox.toggleLanguage();
  assert.equal(toggleBtn.title, 'تبديل لغة التدريب إلى العربية');

  // UI: English, Training: English -> Tooltip: Switch to Arabic (in English)
  sandbox.setUiLanguage('en', false);
  assert.equal(toggleBtn.title, 'Switch training language to Arabic');

  // UI: English, Training: Arabic -> Tooltip: Switch to English (in English)
  sandbox.toggleLanguage();
  assert.equal(toggleBtn.title, 'Switch training language to English');
});

test('test_requirement_e_display_rounding_integrity_and_unrounded_gating', () => {
  const { sandbox, elementsById } = createTestSandbox();

  // Set Arabic UI
  sandbox.setUiLanguage('ar', false);

  // Trigger showSummaryModal with unrounded values
  sandbox.showSummaryModal(60, 29.5, 32.7, 89.5);

  const netWpmText = elementsById.get('summary-net-wpm').textContent;
  const grossWpmText = elementsById.get('summary-gross-wpm').textContent;
  const accText = elementsById.get('summary-acc').textContent;

  assert.equal(netWpmText, '30 ك/د', 'Net WPM in summary must be rounded integer');
  assert.equal(grossWpmText, '33 ك/د', 'Gross WPM in summary must be rounded integer');
  assert.equal(accText, '90%', 'Accuracy in summary must be rounded integer');

  // Ensure no decimals exist in any display stat
  assert.ok(!/\.\d+/.test(netWpmText), `Net WPM must not contain decimal: ${netWpmText}`);
  assert.ok(!/\.\d+/.test(grossWpmText), `Gross WPM must not contain decimal: ${grossWpmText}`);
  assert.ok(!/\.\d+/.test(accText), `Accuracy must not contain decimal: ${accText}`);

  // Test with English UI
  sandbox.setUiLanguage('en', false);
  sandbox.showSummaryModal(60, 29.5, 32.7, 89.5);

  const netWpmEn = elementsById.get('summary-net-wpm').textContent;
  assert.equal(netWpmEn, '30 WPM', 'Net WPM in English summary must be rounded integer with WPM unit');
  assert.ok(!/\.\d+/.test(netWpmEn));

  // Verify that underlying calculation and pass gating STILL compares unrounded floats!
  // Target is 30 WPM and 90% accuracy: 29.5 WPM must FAIL despite rounding up to 30 for display!
  const isPassing = sandbox.window.CertificateCore.isPassingSession(
    { net_wpm: 29.5, accuracy: 89.5 },
    30
  );
  assert.equal(isPassing, false, 'Unrounded 29.5 WPM and 89.5% accuracy must fail target 30 WPM / 90% accuracy');
});

test('test_physical_layout_direction_invariant', () => {
  // Physical keyboard and hand guide elements must have explicit LTR in HTML
  assert.ok(
    indexHtml.includes('id="keyboard-view"') && indexHtml.includes('dir="ltr"'),
    'index.html must maintain dir="ltr" on physical keyboard view'
  );

  // Physical keyboard CSS must enforce direction: ltr !important
  assert.ok(
    /#keyboard-view[^\{]*\{[^\}]*direction:\s*ltr\s*!important/i.test(styleCss) ||
    /\.keyboard-card\s*\{[^}]*direction:\s*ltr\s*!important/i.test(styleCss),
    'style.css must enforce direction: ltr !important on keyboard'
  );

  assert.ok(
    /\.guide-section\s*\{[^}]*direction:\s*ltr\s*!important/i.test(styleCss),
    'style.css must enforce direction: ltr !important on guide-section'
  );
});

test('test_main_screen_has_zero_arabic_text_when_ui_english', () => {
  const { sandbox, elementsById } = createTestSandbox();

  // Set UI language to English
  sandbox.setUiLanguage('en', true);

  // Assert dropdowns are populated and non-empty after init in English UI (Reviewer Note 2)
  const lessonsDropdown = elementsById.get('dropdown-lessons');
  const testsDropdown = elementsById.get('dropdown-tests');
  assert.ok(lessonsDropdown.children.length > 0, 'dropdown-lessons must be populated with items after init');
  assert.ok(testsDropdown.children.length > 0, 'dropdown-tests must be populated with items after init');

  // Verify dropdowns in Arabic UI as well
  sandbox.setUiLanguage('ar', false);
  assert.ok(lessonsDropdown.children.length > 0, 'dropdown-lessons must be populated in Arabic UI');
  assert.ok(testsDropdown.children.length > 0, 'dropdown-tests must be populated in Arabic UI');

  // Switch back to English UI for main screen inspection
  sandbox.setUiLanguage('en', false);

  const arabicRegex = /[\u0600-\u06FF]/;
  const mainScreenIds = [
    'exercise-title',
    'exercise-instruction',
    'val-time',
    'val-acc',
    'val-net-wpm',
    'val-gross-wpm',
    'val-correct',
    'val-errors',
    'val-rating',
    'user-display-level',
    'pace-target-text',
    'pace-delta-badge',
    'badge-left-finger',
    'badge-right-finger'
  ];

  const offenders = [];
  for (const id of mainScreenIds) {
    const el = elementsById.get(id);
    if (!el) continue;
    // For finger badges, strip the training exercise character in parentheses: e.g. "Pinky (ك)" -> "Pinky"
    const textToCheck = (id === 'badge-left-finger' || id === 'badge-right-finger')
      ? (el.textContent || '').replace(/\([^)]*\)/, '').trim()
      : (el.textContent || '');
    if (textToCheck && arabicRegex.test(textToCheck)) {
      offenders.push(`Element #${id} has Arabic text: "${el.textContent}"`);
    }
    if (el.title && arabicRegex.test(el.title)) {
      offenders.push(`Element #${id} has Arabic title: "${el.title}"`);
    }
  }

  assert.deepStrictEqual(
    offenders,
    [],
    `Main screen contains Arabic text when UI is English:\n${offenders.join('\n')}`
  );

  // When training language is ALSO English, even the finger badge character has zero Arabic
  sandbox.toggleLanguage();
  sandbox.updateVisualGuide();
  const badgeRightEn = elementsById.get('badge-right-finger').textContent;
  const badgeLeftEn = elementsById.get('badge-left-finger').textContent;
  assert.ok(!arabicRegex.test(badgeRightEn), `badge-right-finger must contain zero Arabic when training in English: "${badgeRightEn}"`);
  assert.ok(!arabicRegex.test(badgeLeftEn), `badge-left-finger must contain zero Arabic when training in English: "${badgeLeftEn}"`);
});

test('test_main_screen_error_path_flags_untranslated_arabic_node', () => {
  const arabicRegex = /[\u0600-\u06FF]/;
  const mockElements = [
    { id: 'clean-el', textContent: 'Speed: 30 WPM' },
    { id: 'arabic-el', textContent: 'الدرس 1: تمرين تفاعلي' }
  ];

  const detected = mockElements.filter(el => arabicRegex.test(el.textContent));
  assert.equal(detected.length, 1);
  assert.equal(detected[0].id, 'arabic-el');
});

test('test_finger_badge_and_level_translations_in_both_languages', () => {
  const { sandbox, elementsById } = createTestSandbox();

  // Test formatLevel
  assert.equal(typeof sandbox.formatLevel, 'function', 'formatLevel must be exported as a function');

  // English UI
  sandbox.setUiLanguage('en', false);
  assert.equal(sandbox.formatLevel('مبتدئ'), 'Beginner');
  assert.equal(sandbox.formatLevel('متوسط'), 'Intermediate');
  assert.equal(sandbox.formatLevel('متقدم'), 'Advanced');
  assert.equal(sandbox.formatLevel('Beginner'), 'Beginner');
  assert.equal(sandbox.formatLevel('Intermediate'), 'Intermediate');
  assert.equal(sandbox.formatLevel('Advanced'), 'Advanced');
  assert.equal(sandbox.formatLevel('Custom Level'), 'Custom Level', 'Unknown level must be shown as stored');

  // Arabic UI
  sandbox.setUiLanguage('ar', false);
  assert.equal(sandbox.formatLevel('مبتدئ'), 'مبتدئ');
  assert.equal(sandbox.formatLevel('متوسط'), 'متوسط');
  assert.equal(sandbox.formatLevel('متقدم'), 'متقدم');
  assert.equal(sandbox.formatLevel('Beginner'), 'مبتدئ');
  assert.equal(sandbox.formatLevel('Intermediate'), 'متوسط');
  assert.equal(sandbox.formatLevel('Advanced'), 'متقدم');
  assert.equal(sandbox.formatLevel('Custom Level'), 'Custom Level', 'Unknown level must be shown as stored');
});
