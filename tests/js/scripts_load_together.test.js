const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function createDomAndWindowStub(options = {}) {
  const elementsById = new Map();
  const windowListeners = new Map();
  const bodyChildren = [];
  const fetchCalls = [];
  const historyReplaceCalls = [];
  const sessionStore = new Map();
  const localStore = new Map();

  function matchesSelector(elem, sel) {
    if (!elem || !sel) return false;
    const parts = sel.split(',').map(s => s.trim());
    return parts.some(part => {
      const tagMatch = part.match(/^[a-zA-Z0-9_-]+/);
      if (tagMatch) {
        if (elem.tagName !== tagMatch[0].toUpperCase()) return false;
      }
      const idMatch = part.match(/#([a-zA-Z0-9_-]+)/);
      if (idMatch) {
        if (elem.id !== idMatch[1]) return false;
      }
      const classMatches = part.match(/\.([a-zA-Z0-9_-]+)/g);
      if (classMatches) {
        for (const cm of classMatches) {
          if (!elem.classList || !elem.classList.contains(cm.slice(1))) return false;
        }
      }
      const attrMatches = part.match(/\[([a-zA-Z0-9_-]+)(?:=["']?([^"']*)["']?)?\]/g);
      if (attrMatches) {
        for (const am of attrMatches) {
          const m = am.match(/\[([a-zA-Z0-9_-]+)(?:=["']?([^"']*)["']?)?\]/);
          const attrName = m[1];
          const attrVal = m[2];
          const val = elem.getAttribute(attrName);
          if (val === null || val === undefined) return false;
          if (attrVal !== undefined && val !== attrVal) return false;
        }
      }
      return true;
    });
  }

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
      disabled: false,
      dir: 'rtl',
      style: { display: 'none', cssText: '', width: '0%', left: '0%', fontSize: '24px', textAlign: 'right' },
      parentNode: null,
      nextElementSibling: null,
      children,
      _listeners: listeners,
      classList: {
        add: (...names) => {
          names.forEach(n => classes.add(n));
          el.className = Array.from(classes).join(' ');
        },
        remove: (...names) => {
          names.forEach(n => classes.delete(n));
          el.className = Array.from(classes).join(' ');
        },
        toggle: (n, force) => {
          const next = force !== undefined ? Boolean(force) : !classes.has(n);
          if (next) classes.add(n);
          else classes.delete(n);
          el.className = Array.from(classes).join(' ');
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
        if (k === 'class') {
          classes.clear();
          String(v).split(/\s+/).filter(Boolean).forEach(c => classes.add(c));
          el.className = Array.from(classes).join(' ');
        }
      },
      getAttribute: (k) => (attrs.has(k) ? attrs.get(k) : null),
      appendChild: (child) => {
        if (child && child.children && child.__isFragment) {
          for (const c of child.children) {
            c.parentNode = el;
            children.push(c);
            if (c.id) elementsById.set(c.id, c);
          }
          child.children.length = 0;
          return child;
        }
        if (child) {
          child.parentNode = el;
          children.push(child);
          if (child.id) elementsById.set(child.id, child);
        }
        return child;
      },
      removeChild: (child) => {
        const idx = children.indexOf(child);
        if (idx !== -1) children.splice(idx, 1);
        child.parentNode = null;
        return child;
      },
      remove: () => {
        if (el.parentNode) {
          el.parentNode.removeChild(el);
        }
      },
      addEventListener: (type, fn) => {
        if (!listeners.has(type)) listeners.set(type, []);
        listeners.get(type).push(fn);
      },
      closest: (sel) => {
        let cur = el;
        while (cur) {
          if (matchesSelector(cur, sel)) return cur;
          cur = cur.parentNode;
        }
        return null;
      },
      dispatchEvent: (event) => {
        if (!event.target) event.target = el;
        let cur = el;
        while (cur) {
          const fns = (cur._listeners && cur._listeners.get(event.type)) || [];
          for (const fn of fns) {
            fn(event);
            if (event._propagationStopped) break;
          }
          if (event._propagationStopped) break;
          cur = cur.parentNode;
        }
      },
      querySelector: (sel) => {
        function search(node) {
          for (const child of node.children) {
            if (matchesSelector(child, sel)) return child;
            const found = search(child);
            if (found) return found;
          }
          return null;
        }
        return search(el);
      },
      querySelectorAll: (sel) => {
        const list = [];
        function search(node) {
          for (const child of node.children) {
            if (matchesSelector(child, sel)) list.push(child);
            search(child);
          }
        }
        search(el);
        return list;
      },
      scrollIntoView: () => {},
      focus: () => {},
      click: () => {
        const ev = {
          type: 'click',
          target: el,
          _propagationStopped: false,
          stopPropagation: function() { this._propagationStopped = true; },
          preventDefault: function() {}
        };
        el.dispatchEvent(ev);
      }
    };
    Object.defineProperty(el, 'innerHTML', {
      get() {
        return this._innerHTML || '';
      },
      set(val) {
        this._innerHTML = String(val || '');
        children.length = 0;
        if (this._innerHTML) {
          const tagRegex = /<([a-zA-Z0-9_-]+)([^>]*)>([\s\S]*?)<\/\1>|<([a-zA-Z0-9_-]+)([^>]*)\/?>/g;
          let m;
          while ((m = tagRegex.exec(this._innerHTML)) !== null) {
            const tag = m[1] || m[4];
            const rawAttrs = m[2] || m[5] || '';
            const childEl = makeElement(tag);
            childEl.parentNode = el;

            const attrRegex = /([a-zA-Z0-9_-]+)(?:=["']([^"']*)["'])?/g;
            let a;
            while ((a = attrRegex.exec(rawAttrs)) !== null) {
              const k = a[1];
              const v = a[2] !== undefined ? a[2] : '';
              childEl.setAttribute(k, v);
            }
            if (m[3]) {
              childEl.innerHTML = m[3];
            }
            children.push(childEl);
          }
          el.textContent = this._innerHTML.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
        } else {
          el.textContent = '';
        }
      }
    });
    return el;
  }

  // Pre-populate key IDs from index.html so DOMContentLoaded init and typing work cleanly
  const knownIds = [
    'text-display', 'exercise-title', 'exercise-instruction',
    'val-time', 'val-acc', 'val-net-wpm', 'val-gross-wpm', 'val-correct', 'val-errors', 'val-rating',
    'summary-time', 'summary-acc', 'summary-net-wpm', 'summary-gross-wpm',
    'summary-correct', 'summary-errors', 'summary-total', 'summary-rating', 'summary-tip',
    'btn-modal-certificate', 'modal-summary', 'modal-add-user', 'modal-analytics',
    'modal-settings', 'modal-certificate', 'game-container', 'main-workspace',
    'dropdown-lessons', 'dropdown-tests', 'dropdown-articles', 'dropdown-dictation',
    'nav-tab-lessons', 'nav-tab-tests', 'nav-tab-articles', 'nav-tab-dictation', 'nav-tab-game',
    'btn-weak-keys-drill', 'dictation-upload-panel', 'dictation-record-panel',
    'users-list-container', 'user-display-name', 'user-display-level',
    'pace-target-text', 'pace-delta-badge', 'pace-user-marker', 'pace-ghost-marker',
    'pace-track-fill', 'pace-user-marker-val', 'btn-analytics-certificate',
    'lbl-analytics-certificate', 'certificate-printable-area', 'cert-main-title',
    'cert-subtitle', 'cert-attest', 'cert-trainee-name', 'cert-praise',
    'cert-metrics-band', 'cert-rows-container', 'cert-net-wpm', 'cert-accuracy',
    'cert-date', 'cert-switcher-bar', 'cert-serial-num'
  ];
  for (const id of knownIds) {
    const el = makeElement('div', id);
    if (id === 'btn-modal-certificate') {
      const span = makeElement('span');
      el.querySelector = (sel) => (sel === 'span' ? span : null);
    }
    elementsById.set(id, el);
  }

  const documentStub = {
    body: {
      classList: {
        add: () => {},
        remove: () => {},
        toggle: () => {},
        contains: () => false
      },
      appendChild: (child) => {
        bodyChildren.push(child);
        if (child && child.id) elementsById.set(child.id, child);
        return child;
      }
    },
    documentElement: {
      setAttribute: () => {},
      getAttribute: () => null
    },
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
      for (const [id, node] of elementsById) {
        if (matchesSelector(node, sel)) return node;
        const found = node.querySelector(sel);
        if (found) return found;
      }
      return null;
    },
    querySelectorAll: (sel) => {
      const list = [];
      for (const [id, node] of elementsById) {
        if (matchesSelector(node, sel) && !list.includes(node)) list.push(node);
        const sub = node.querySelectorAll(sel);
        for (const s of sub) {
          if (!list.includes(s)) list.push(s);
        }
      }
      return list;
    }
  };

  const defaultFetch = options.fetch || (async (url) => {
    fetchCalls.push({ url });
    return {
      ok: true,
      status: 200,
      json: async () => ([]),
      arrayBuffer: async () => new ArrayBuffer(0)
    };
  });

  const sandbox = {
    console,
    Date,
    Math,
    Array,
    Object,
    String,
    Number,
    Boolean,
    Set,
    Map,
    RegExp,
    Error,
    TypeError,
    Promise,
    Uint8Array,
    DataView,
    ArrayBuffer,
    TextEncoder,
    URLSearchParams,
    JSON,
    parseInt,
    parseFloat,
    isNaN,
    encodeURIComponent,
    decodeURIComponent,
    setTimeout: (fn, ms, ...args) => {
      const t = setTimeout(fn, ms, ...args);
      if (t && typeof t.unref === 'function' && ms > 500) {
        t.unref();
      }
      return t;
    },
    clearTimeout,
    setInterval: () => 1,
    clearInterval: () => {},
    alert: () => {},
    confirm: () => true,
    document: documentStub,
    location: options.location || {
      hash: options.hash || '',
      pathname: '/index.html',
      search: ''
    },
    history: {
      replaceState: (state, title, url) => {
        historyReplaceCalls.push({ state, title, url });
      }
    },
    navigator: {
      sendBeacon: () => true
    },
    sessionStorage: {
      getItem: (k) => (sessionStore.has(k) ? sessionStore.get(k) : null),
      setItem: (k, v) => sessionStore.set(k, String(v))
    },
    localStorage: {
      getItem: (k) => (localStore.has(k) ? localStore.get(k) : null),
      setItem: (k, v) => localStore.set(k, String(v)),
      removeItem: (k) => localStore.delete(k)
    },
    fetch: (url, init) => {
      fetchCalls.push({ url, init });
      return defaultFetch(url, init);
    },
    addEventListener: (type, fn) => {
      if (!windowListeners.has(type)) windowListeners.set(type, []);
      windowListeners.get(type).push(fn);
    },
    dispatchWindowEvent: (type, eventObj) => {
      const fns = windowListeners.get(type) || [];
      for (const fn of fns) {
        fn(eventObj);
      }
    },
    print: () => {},
    __elementsById: elementsById,
    __fetchCalls: fetchCalls,
    __historyReplaceCalls: historyReplaceCalls,
    __windowListeners: windowListeners
  };

  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  return sandbox;
}

function loadIndexHtmlScriptsInSingleContext(options = {}) {
  const uiDir = path.resolve(__dirname, '../../assets/ui');
  const indexHtmlPath = path.join(uiDir, 'index.html');
  const html = fs.readFileSync(indexHtmlPath, 'utf8');

  const scriptSrcs = [];
  const scriptRegex = /<script\s+[^>]*src=["']([^"']+)["'][^>]*>\s*<\/script>/gi;
  let match;
  while ((match = scriptRegex.exec(html)) !== null) {
    scriptSrcs.push(match[1]);
  }

  assert.ok(scriptSrcs.length >= 4, `Expected at least 4 <script src> tags in index.html, found: ${scriptSrcs.join(', ')}`);

  const sandbox = createDomAndWindowStub(options);
  const context = vm.createContext(sandbox);

  for (const relSrc of scriptSrcs) {
    const fullPath = path.join(uiDir, relSrc);
    const code = fs.readFileSync(fullPath, 'utf8');
    vm.runInContext(code, context, { filename: relSrc });
  }

  // Trigger DOMContentLoaded just like the browser does after parsing index.html
  sandbox.dispatchWindowEvent('DOMContentLoaded', {});

  return { sandbox, context, scriptSrcs };
}

test('test_all_index_html_scripts_load_in_single_vm_context_without_collision', () => {
  const { sandbox, context, scriptSrcs } = loadIndexHtmlScriptsInSingleContext();

  assert.deepStrictEqual(scriptSrcs, [
    'typing-core.js',
    'dictation-core.js',
    'certificate-core.js',
    'i18n-core.js',
    'app.js'
  ]);

  // All four core API objects must exist on window
  assert.ok(sandbox.window.TypingCore, 'window.TypingCore must be defined');
  assert.ok(sandbox.window.DictationCore, 'window.DictationCore must be defined');
  assert.ok(sandbox.window.CertificateCore, 'window.CertificateCore must be defined');
  assert.ok(sandbox.window.I18nCore, 'window.I18nCore must be defined');

  // Core app.js functions and cursor owner functions must exist and be callable
  assert.equal(typeof sandbox.handleKeystroke, 'function', 'handleKeystroke must exist');
  assert.equal(typeof sandbox.resetExerciseState, 'function', 'resetExerciseState must exist');
  assert.equal(typeof sandbox.renderExerciseText, 'function', 'renderExerciseText must exist');
  assert.equal(typeof sandbox.updateVisualGuide, 'function', 'updateVisualGuide must exist');
  assert.equal(typeof sandbox.checkCompletion, 'function', 'checkCompletion must exist');

  // cursor must exist in the VM global lexical scope and start at 0 after init
  const cursorVal = vm.runInContext('cursor', context);
  assert.equal(cursorVal, 0, 'cursor must be defined and initialized to 0');
});

test('test_init_browser_launch_token_strips_hash_with_history_replace_state', () => {
  const { sandbox, context } = loadIndexHtmlScriptsInSingleContext({
    location: {
      hash: '#t=0123456789abcdef0123456789abcdef',
      pathname: '/index.html',
      search: ''
    }
  });

  const tok = vm.runInContext('browserLaunchToken', context);
  assert.equal(tok, '0123456789abcdef0123456789abcdef');
  assert.ok(
    sandbox.__historyReplaceCalls.length >= 1,
    'history.replaceState must be called after reading #t= hash'
  );
  assert.equal(sandbox.__historyReplaceCalls[0].url, '/index.html');
});

test('test_save_error_banner_appears_on_rust_save_status_and_ipc_error_fixture', async () => {
  // Exact JSON fixture produced by Rust format_save_status_json(Some(...)) in window.rs & browser_server.rs
  const rustSaveErrorFixtureJson = '{"ok":false,"error":"Failed to save profile store atomically: Access is denied."}';
  const rustIpcErrorFixtureJson = '{"ok":false,"error":"المستخدم غير موجود"}';

  let currentResponseJson = rustSaveErrorFixtureJson;
  let currentHttpStatus = 200;

  const { sandbox } = loadIndexHtmlScriptsInSingleContext({
    fetch: async (url) => {
      if (url === '/api/save-status' || url === '/api/ipc') {
        return {
          ok: currentHttpStatus >= 200 && currentHttpStatus < 300,
          status: currentHttpStatus,
          json: async () => JSON.parse(currentResponseJson)
        };
      }
      return {
        ok: true,
        status: 200,
        json: async () => ([]),
        arrayBuffer: async () => new ArrayBuffer(0)
      };
    }
  });

  // 1. Trigger checkBackendSaveStatus() (used after WebView2 IPC save)
  sandbox.checkBackendSaveStatus();
  await new Promise(r => setTimeout(r, 20));

  const banner = sandbox.document.getElementById('save-error-banner');
  assert.ok(banner, '#save-error-banner must be created when save fails');
  assert.equal(banner.style.display, 'block', '#save-error-banner must be visible');
  assert.match(banner.textContent, /Failed to save profile store atomically: Access is denied\./);

  // Hide banner and test POST /api/ipc returning unified { ok: false, error } shape
  banner.style.display = 'none';
  currentResponseJson = rustIpcErrorFixtureJson;
  currentHttpStatus = 200;

  sandbox.sendIpc({ action: 'SwitchUser', payload: { name: 'غير موجود' } });
  await new Promise(r => setTimeout(r, 20));

  assert.equal(banner.style.display, 'block', '#save-error-banner must appear on /api/ipc { ok: false, error }');
  assert.match(banner.textContent, /المستخدم غير موجود/);
});

test('test_stateful_key_event_collector_with_100ms_gap_and_live_app_listeners', async () => {
  const { sandbox, context } = loadIndexHtmlScriptsInSingleContext();

  // Set exercise text to "لا لآ ب ك"
  vm.runInContext(`
    currentText = "لا لآ ب ك";
    currentTextOriginal = currentText;
    currentTextVersion++;
    resetExerciseState();
    renderExerciseText();
  `, context);

  const mkEvent = (props) => ({
    ctrlKey: false,
    altKey: false,
    metaKey: false,
    shiftKey: false,
    preventDefault: () => {},
    ...props
  });

  // 1. Unidentified/KeyB -> 100ms gap -> keypress ل -> 100ms gap -> keypress ا -> keyup
  sandbox.dispatchWindowEvent('keydown', mkEvent({ key: 'Unidentified', code: 'KeyB', shiftKey: false }));
  await new Promise(r => setTimeout(r, 100));
  sandbox.dispatchWindowEvent('keypress', mkEvent({ key: 'ل', code: 'KeyB', shiftKey: false }));
  await new Promise(r => setTimeout(r, 100));
  sandbox.dispatchWindowEvent('keypress', mkEvent({ key: 'ا', code: 'KeyB', shiftKey: false }));
  sandbox.dispatchWindowEvent('keyup', mkEvent({ key: 'Unidentified', code: 'KeyB', shiftKey: false }));

  assert.equal(vm.runInContext('cursor', context), 2, '100ms delayed KeyB Unidentified + ل + ا must advance cursor by 2');
  assert.equal(vm.runInContext('correctKeystrokes', context), 2, 'Lam-Alef must add +2 to correctKeystrokes');
  assert.equal(vm.runInContext('totalKeystrokes', context), 2, 'Lam-Alef must add +2 to totalKeystrokes');
  assert.equal(vm.runInContext('errorKeystrokes', context), 0);

  // Space
  sandbox.dispatchWindowEvent('keydown', mkEvent({ key: ' ', code: 'Space', shiftKey: false }));
  sandbox.dispatchWindowEvent('keypress', mkEvent({ key: ' ', code: 'Space', shiftKey: false }));
  sandbox.dispatchWindowEvent('keyup', mkEvent({ key: ' ', code: 'Space', shiftKey: false }));
  assert.equal(vm.runInContext('cursor', context), 3);

  // 2. Shift+KeyB with 100ms gap -> ل + آ -> لآ
  sandbox.dispatchWindowEvent('keydown', mkEvent({ key: 'Unidentified', code: 'KeyB', shiftKey: true }));
  await new Promise(r => setTimeout(r, 100));
  sandbox.dispatchWindowEvent('keypress', mkEvent({ key: 'ل', code: 'KeyB', shiftKey: true }));
  await new Promise(r => setTimeout(r, 100));
  sandbox.dispatchWindowEvent('keypress', mkEvent({ key: 'آ', code: 'KeyB', shiftKey: true }));
  sandbox.dispatchWindowEvent('keyup', mkEvent({ key: 'Unidentified', code: 'KeyB', shiftKey: true }));

  assert.equal(vm.runInContext('cursor', context), 5, 'Shift+KeyB with 100ms gap must match لآ and advance cursor to 5');
  assert.equal(vm.runInContext('correctKeystrokes', context), 5);
  assert.equal(vm.runInContext('totalKeystrokes', context), 5);

  // Space
  sandbox.dispatchWindowEvent('keydown', mkEvent({ key: ' ', code: 'Space', shiftKey: false }));
  sandbox.dispatchWindowEvent('keyup', mkEvent({ key: ' ', code: 'Space', shiftKey: false }));
  assert.equal(vm.runInContext('cursor', context), 6);

  // 3. Normal letter keydown + its keypress -> counted ONCE
  sandbox.dispatchWindowEvent('keydown', mkEvent({ key: 'ب', code: 'KeyF', shiftKey: false }));
  sandbox.dispatchWindowEvent('keypress', mkEvent({ key: 'ب', code: 'KeyF', shiftKey: false }));
  sandbox.dispatchWindowEvent('keyup', mkEvent({ key: 'ب', code: 'KeyF', shiftKey: false }));
  assert.equal(vm.runInContext('cursor', context), 7, 'Normal letter keydown + keypress must count once');
  assert.equal(vm.runInContext('totalKeystrokes', context), 7);

  // Space
  sandbox.dispatchWindowEvent('keydown', mkEvent({ key: ' ', code: 'Space', shiftKey: false }));
  sandbox.dispatchWindowEvent('keyup', mkEvent({ key: ' ', code: 'Space', shiftKey: false }));
  assert.equal(vm.runInContext('cursor', context), 8);

  // 4. Stray single-char keypress (no collector open, keydown not handled) -> counted ONCE
  sandbox.dispatchWindowEvent('keypress', mkEvent({ key: 'ك', code: 'Semicolon', shiftKey: false }));
  assert.equal(vm.runInContext('cursor', context), 9, 'Stray single-char keypress must be counted once');
  assert.equal(vm.runInContext('correctKeystrokes', context), 9);
  assert.equal(vm.runInContext('totalKeystrokes', context), 9);
});

test('test_app_js_has_no_dead_netwpm_or_accuracy_fallbacks_and_no_second_collector_copy', () => {
  const appJsPath = path.resolve(__dirname, '../../assets/ui/app.js');
  const appCode = fs.readFileSync(appJsPath, 'utf8');

  assert.doesNotMatch(appCode, /r\.netWpm\s*\|\|/, 'app.js must not contain dead r.netWpm fallback');
  assert.doesNotMatch(appCode, /l\.netWpm\s*\|\|/, 'app.js must not contain dead l.netWpm fallback');
  assert.doesNotMatch(appCode, /t\.netWpm\s*\|\|/, 'app.js must not contain dead t.netWpm fallback');
  assert.doesNotMatch(appCode, /pendingKeypressCollector/, 'app.js must not keep its own copy of the keypress collector');
});

test('test_vm_scripts_loaded_together_dropdown_delegation_actions', () => {
  const { sandbox, context } = loadIndexHtmlScriptsInSingleContext();

  // Populate lessons and tests menus
  vm.runInContext("populateLessonsDropdown('arabic')", context);
  vm.runInContext("populateTestsDropdown('arabic')", context);

  const dropdownLessons = sandbox.document.getElementById('dropdown-lessons');
  const dropdownTests = sandbox.document.getElementById('dropdown-tests');
  assert.ok(dropdownLessons, '#dropdown-lessons must exist');
  assert.ok(dropdownTests, '#dropdown-tests must exist');

  // 1. Click on generated lesson item [data-id="2"]
  const lessonItem = dropdownLessons.querySelector('.nav-dropdown-item[data-id="2"]');
  assert.ok(lessonItem, 'Generated lesson item with data-id="2" must exist');
  lessonItem.click();

  assert.equal(vm.runInContext('currentLessonId', context), 2, 'Clicking lesson item must load lesson 2');
  assert.equal(vm.runInContext('currentExerciseType', context), 'lesson', 'Exercise type must be lesson');

  // 2. Click on weak-keys drill button (with simulated mistakes)
  sandbox.localStorage.setItem('user_mistakes_المتدرب', JSON.stringify({ 'ب': 5, 'ت': 4, 'ن': 3 }));
  const weakKeysBtn = dropdownLessons.querySelector('#btn-weak-keys-drill');
  assert.ok(weakKeysBtn, '#btn-weak-keys-drill must exist in lessons dropdown');
  weakKeysBtn.click();
  assert.equal(vm.runInContext('currentExerciseType', context), 'weak-keys', 'Clicking weak-keys drill must start weak-keys drill');

  // 3. Search input live filtering
  const searchInput = dropdownLessons.querySelector('.dropdown-search-input');
  assert.ok(searchInput, '.dropdown-search-input must exist in lessons dropdown');
  searchInput.value = 'الارتكاز';
  const inputEvent = {
    type: 'input',
    target: searchInput,
    _propagationStopped: false,
    stopPropagation: function() { this._propagationStopped = true; }
  };
  dropdownLessons.dispatchEvent(inputEvent);

  // 4. Click on test duration chip [data-duration="120"]
  const chip120 = dropdownTests.querySelector('.chip-btn[data-duration="120"]');
  assert.ok(chip120, 'Duration chip [data-duration="120"] must exist');
  chip120.click();
  assert.equal(vm.runInContext('testTimeLimitSeconds', context), 120, 'Clicking duration chip must update testTimeLimitSeconds to 120');

  // 5. Click on generated test item [data-id="3"]
  const testItem = dropdownTests.querySelector('.nav-dropdown-item[data-id="3"]');
  assert.ok(testItem, 'Generated test item with data-id="3" must exist');
  testItem.click();
  assert.equal(vm.runInContext('currentLessonId', context), 3, 'Clicking test item must load test 3');
  assert.equal(vm.runInContext('currentExerciseType', context), 'test', 'Exercise type must be test');

  // 6. Delegated listeners survive menu re-renders (e.g. language toggle)
  vm.runInContext("populateLessonsDropdown('english')", context);
  vm.runInContext("populateTestsDropdown('english')", context);

  const enLesson4 = dropdownLessons.querySelector('.nav-dropdown-item[data-id="4"]');
  assert.ok(enLesson4, 'English lesson item with data-id="4" must exist after re-render');
  enLesson4.click();
  assert.equal(vm.runInContext('currentLessonId', context), 4, 'Delegated click on re-rendered lesson item must load lesson 4');

  const enChip300 = dropdownTests.querySelector('.chip-btn[data-duration="300"]');
  assert.ok(enChip300, 'Duration chip [data-duration="300"] must exist after re-render');
  enChip300.click();
  assert.equal(vm.runInContext('testTimeLimitSeconds', context), 300, 'Delegated click on re-rendered duration chip must update time to 300');

  // 7. Dictation dropdown empty-state button delegation
  vm.runInContext('storedDictations = []', context);
  vm.runInContext("populateDictationDropdown('arabic')", context);
  const dropdownDictation = sandbox.document.getElementById('dropdown-dictation');
  assert.ok(dropdownDictation, '#dropdown-dictation must exist');
  const dictationAddBtn = dropdownDictation.querySelector('button[data-action="open-dictation-settings"]');
  assert.ok(dictationAddBtn, 'Empty state button with data-action="open-dictation-settings" must exist');
  dictationAddBtn.click();
  const settingsModal = sandbox.document.getElementById('modal-settings');
  assert.ok(settingsModal, '#modal-settings must exist');
  assert.equal(settingsModal.style.display, 'flex', 'Clicking dictation empty state button must open settings modal');
});

test('test_vm_dropdown_delegation_ignores_clicks_outside_actionable_items', () => {
  const { sandbox, context } = loadIndexHtmlScriptsInSingleContext();

  vm.runInContext("populateLessonsDropdown('arabic')", context);
  const dropdownLessons = sandbox.document.getElementById('dropdown-lessons');
  assert.ok(dropdownLessons);

  const initialLesson = vm.runInContext('currentLessonId', context);

  // Click on a stage header (not an item)
  const header = dropdownLessons.querySelector('.stage-header');
  if (header) {
    header.click();
  }

  // Click on divider
  const divider = dropdownLessons.querySelector('.dropdown-divider');
  if (divider) {
    divider.click();
  }

  // Click on random unmapped container
  dropdownLessons.click();

  assert.equal(vm.runInContext('currentLessonId', context), initialLesson, 'Non-actionable clicks must not alter state');
});

