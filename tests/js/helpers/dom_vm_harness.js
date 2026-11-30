const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const UI_DIR = path.resolve(__dirname, '../../../assets/ui');
const CURRICULUM_DIR = path.resolve(UI_DIR, '../curriculum');

let cachedCurriculumBundle = null;
function resolveCurriculumRelPath(lang, itemId) {
  const slug = String(itemId || '').replace(/^(?:ar|en)-/, '');
  return `${slug}.json`;
}

function loadCurriculumBundleFromDisk() {
  if (cachedCurriculumBundle) return cachedCurriculumBundle;
  const bundle = {
    index: {},
    lessons: { arabic: {}, english: {} },
    tests: {}
  };
  for (const lang of ['arabic', 'english']) {
    const idxPath = path.join(CURRICULUM_DIR, lang, 'index.json');
    if (fs.existsSync(idxPath)) {
      const idxJson = JSON.parse(fs.readFileSync(idxPath, 'utf8'));
      const units = Array.isArray(idxJson.units)
        ? idxJson.units
        : (((idxJson.levels || []).find((l) => l.id === 'beginner') || {}).units || []);
      const testId = idxJson.test !== undefined
        ? idxJson.test
        : (((idxJson.levels || []).find((l) => l.id === 'beginner') || {}).test || null);
      bundle.index[lang] = {
        language: lang,
        units,
        test: testId
      };
      for (const unit of units) {
        for (const lessonId of (unit.lessons || [])) {
          const lp = path.join(CURRICULUM_DIR, lang, resolveCurriculumRelPath(lang, lessonId));
          if (fs.existsSync(lp)) {
            const parsed = JSON.parse(fs.readFileSync(lp, 'utf8'));
            bundle.lessons[lang][String(parsed.order)] = parsed;
          }
        }
      }
      if (typeof testId === 'string') {
        const tp = path.join(CURRICULUM_DIR, lang, resolveCurriculumRelPath(lang, testId));
        if (fs.existsSync(tp)) {
          bundle.tests[lang] = JSON.parse(fs.readFileSync(tp, 'utf8'));
        }
      }
    }
  }
  cachedCurriculumBundle = bundle;
  return cachedCurriculumBundle;
}

function createDomAndWindowStub(options = {}) {
  const elementsById = new Map();
  const staticElements = [];
  const windowListeners = new Map();
  const bodyChildren = [];
  const fetchCalls = [];
  const historyReplaceCalls = [];
  const windowOpenCalls = [];
  const ipcMessages = [];
  const sessionStore = new Map();
  const localStore = new Map();

  if (options.initialUiLanguage) {
    localStore.set('ui_language', options.initialUiLanguage);
  }
  if (options.localStorage && typeof options.localStorage === 'object') {
    for (const [k, v] of Object.entries(options.localStorage)) {
      localStore.set(k, String(v));
    }
  }

  function matchesSelector(elem, sel) {
    if (!elem || !sel) return false;
    const parts = sel.split(',').map(s => s.trim());
    return parts.some(part => {
      const stripped = part.replace(/\[[^\]]*\]/g, '');
      const tagMatch = stripped.match(/^[a-zA-Z0-9_-]+/);
      if (tagMatch) {
        if (elem.tagName !== tagMatch[0].toUpperCase()) return false;
      }
      const idMatch = stripped.match(/#([a-zA-Z0-9_-]+)/);
      if (idMatch) {
        if (elem.id !== idMatch[1]) return false;
      }
      const classMatches = stripped.match(/\.([a-zA-Z0-9_-]+)/g);
      if (classMatches) {
        for (const cm of classMatches) {
          if (!elem.classList || !elem.classList.contains(cm.slice(1))) return false;
        }
      }
      const attrMatches = part.match(/\[([a-zA-Z0-9_-]+)(?:=["']?([^"'\]]*)["']?)?\]/g);
      if (attrMatches) {
        for (const am of attrMatches) {
          const m = am.match(/\[([a-zA-Z0-9_-]+)(?:=["']?([^"'\]]*)["']?)?\]/);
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

  let documentStub = null;

  function makeElement(tagName = 'div', id = '') {
    const classes = new Set();
    const attrs = new Map();
    const listeners = new Map();
    const children = [];
    const dataset = {};
    const el = {
      tagName: String(tagName).toUpperCase(),
      id,
      dataset,
      get className() {
        return Array.from(classes).join(' ');
      },
      set className(v) {
        classes.clear();
        String(v || '').split(/\s+/).filter(Boolean).forEach(c => classes.add(c));
      },
      textContent: '',
      value: '',
      title: '',
      placeholder: '',
      href: '',
      checked: false,
      disabled: false,
      dir: 'rtl',
      style: {
        display: 'none',
        cssText: '',
        width: '0%',
        left: '0%',
        fontSize: '24px',
        fontFamily: '',
        textAlign: 'right',
        direction: 'rtl'
      },
      parentNode: null,
      nextElementSibling: null,
      children,
      _listeners: listeners,
      offsetParent: {},
      getBoundingClientRect: () => ({ top: 0, left: 0, width: 100, height: 20 }),
      classList: {
        add: (...names) => {
          names.forEach(n => classes.add(n));
        },
        remove: (...names) => {
          names.forEach(n => classes.delete(n));
        },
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
        } else if (k === 'class') {
          el.className = v;
        } else if (k === 'title') {
          el.title = String(v);
        } else if (k === 'placeholder') {
          el.placeholder = String(v);
        } else if (k.startsWith('data-')) {
          const prop = k.slice(5).replace(/-([a-z])/g, (_, ch) => ch.toUpperCase());
          dataset[prop] = String(v);
        }
      },
      getAttribute: (k) => {
        if (attrs.has(k)) return attrs.get(k);
        if (k === 'id' && el.id) return el.id;
        if (k.startsWith('data-')) {
          const prop = k.slice(5).replace(/-([a-z])/g, (_, ch) => ch.toUpperCase());
          if (Object.prototype.hasOwnProperty.call(dataset, prop)) return dataset[prop];
        }
        return null;
      },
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
          if (child.id) elementsById.set(child.id, cId(child));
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
      scrollTo: () => {},
      blur: () => {
        if (documentStub && documentStub.activeElement === el) {
          documentStub.activeElement = documentStub.body;
        }
      },
      focus: () => {
        if (documentStub) {
          documentStub.activeElement = el;
        }
      },
      click: () => {
        const ev = {
          type: 'click',
          target: el,
          _propagationStopped: false,
          stopPropagation: function() { this._propagationStopped = true; },
          preventDefault: function() {}
        };
        if (typeof el.onclick === 'function') {
          el.onclick(ev);
        }
        el.dispatchEvent(ev);
      }
    };

    function cId(c) {
      return c.id;
    }

    Object.defineProperty(el, 'innerHTML', {
      get() {
        return this._innerHTML || '';
      },
      set(val) {
        this._innerHTML = String(val || '');
        children.length = 0;
        if (this._innerHTML) {
          const stack = [el];
          const tokenRegex = /<\/([a-zA-Z0-9_-]+)\s*>|<([a-zA-Z0-9_-]+)([^>]*)(\/?)>/g;
          let m;
          const voidTags = new Set(['input', 'br', 'hr', 'img', 'meta', 'link', 'line', 'circle', 'rect', 'polygon', 'polyline', 'path']);
          while ((m = tokenRegex.exec(this._innerHTML)) !== null) {
            if (m[1]) {
              const closeTag = m[1].toLowerCase();
              for (let i = stack.length - 1; i > 0; i--) {
                if (stack[i].tagName.toLowerCase() === closeTag) {
                  stack.length = i;
                  break;
                }
              }
            } else if (m[2]) {
              const tag = m[2];
              const rawAttrs = m[3] || '';
              const selfClose = m[4] === '/' || voidTags.has(tag.toLowerCase());
              const parent = stack[stack.length - 1];
              const childEl = makeElement(tag);
              childEl.parentNode = parent;

              const attrRegex = /([a-zA-Z0-9_-]+)(?:=["']([^"']*)["'])?/g;
              let a;
              while ((a = attrRegex.exec(rawAttrs)) !== null) {
                childEl.setAttribute(a[1], a[2] !== undefined ? a[2] : '');
              }
              parent.children.push(childEl);
              if (!selfClose) {
                stack.push(childEl);
              }
            }
          }
          el.textContent = this._innerHTML.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
        } else {
          el.textContent = '';
        }
      }
    });
    return el;
  }

  // Parse elements from assets/ui/index.html so IDs, tags, classes, and data-i18n* attributes match real DOM
  const indexHtmlPath = path.join(UI_DIR, 'index.html');
  const html = fs.readFileSync(indexHtmlPath, 'utf8');
  const openTagRegex = /<([a-zA-Z0-9_-]+)([^>]*)>([^<]*)/g;
  let tm;
  while ((tm = openTagRegex.exec(html)) !== null) {
    const tag = tm[1];
    const rawAttrs = tm[2] || '';
    const innerText = (tm[3] || '').trim();
    if (!(/\b(id|data-i18n|data-i18n-title|data-i18n-placeholder|data-i18n-aria-label|data-key|data-tier)=/.test(rawAttrs) || /\bguide-section\b/.test(rawAttrs))) {
      continue;
    }
    const el = makeElement(tag);
    const attrRegex = /([a-zA-Z0-9_-]+)(?:="([^"]*)")?/g;
    let a;
    while ((a = attrRegex.exec(rawAttrs)) !== null) {
      el.setAttribute(a[1], a[2] !== undefined ? a[2] : '');
    }
    if (innerText) el.textContent = innerText;
    if (rawAttrs.includes('style="display: none') || rawAttrs.includes("style='display: none")) {
      el.style.display = 'none';
    } else if (tag === 'button' || tag === 'span' || tag === 'a') {
      el.style.display = 'inline-flex';
    } else {
      el.style.display = 'block';
    }
    staticElements.push(el);
    if (el.id) {
      elementsById.set(el.id, el);
    }
  }

  documentStub = {
    activeElement: null,
    title: 'Typing Tutor',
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
      lang: 'ar',
      dir: 'rtl',
      style: {
        setProperty: () => {}
      },
      _attrs: new Map(),
      setAttribute: function(k, v) {
        this._attrs.set(k, String(v));
        if (k === 'lang') this.lang = String(v);
        if (k === 'dir') this.dir = String(v);
      },
      getAttribute: function(k) {
        return this._attrs.has(k) ? this._attrs.get(k) : null;
      }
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
      for (const node of staticElements) {
        if (matchesSelector(node, sel)) return node;
        const found = node.querySelector(sel);
        if (found) return found;
      }
      for (const [, node] of elementsById) {
        if (matchesSelector(node, sel)) return node;
        const found = node.querySelector(sel);
        if (found) return found;
      }
      return null;
    },
    querySelectorAll: (sel) => {
      const list = [];
      for (const node of staticElements) {
        if (matchesSelector(node, sel) && !list.includes(node)) list.push(node);
        for (const s of node.querySelectorAll(sel)) {
          if (!list.includes(s)) list.push(s);
        }
      }
      for (const [, node] of elementsById) {
        if (matchesSelector(node, sel) && !list.includes(node)) list.push(node);
        for (const s of node.querySelectorAll(sel)) {
          if (!list.includes(s)) list.push(s);
        }
      }
      return list;
    }
  };

  documentStub.activeElement = documentStub.body;

  const arJsonPath = path.join(UI_DIR, 'i18n/ar.json');
  const enJsonPath = path.join(UI_DIR, 'i18n/en.json');
  const articlesJsonPath = path.resolve(UI_DIR, '../articles/all_articles.json');
  const arDict = fs.existsSync(arJsonPath) ? JSON.parse(fs.readFileSync(arJsonPath, 'utf8')) : {};
  const enDict = fs.existsSync(enJsonPath) ? JSON.parse(fs.readFileSync(enJsonPath, 'utf8')) : {};
  const builtinArticlesData = fs.existsSync(articlesJsonPath)
    ? JSON.parse(fs.readFileSync(articlesJsonPath, 'utf8'))
    : [];
  const builtinCurriculumData = loadCurriculumBundleFromDisk();

  const defaultFetch = options.fetch || (async (url) => {
    fetchCalls.push({ url });
    if (typeof url === 'string') {
      if (url.includes('i18n/ar.json')) return { ok: true, status: 200, json: async () => arDict };
      if (url.includes('i18n/en.json')) return { ok: true, status: 200, json: async () => enDict };
      if (url.includes('articles/all_articles.json')) return { ok: true, status: 200, json: async () => builtinArticlesData };
      if (url === '/api/curriculum') return { ok: true, status: 200, json: async () => builtinCurriculumData };
      if (url === '/api/ipc') return { ok: true, status: 200, json: async () => ({ status: 'Ok', data: {} }) };
    }
    return {
      ok: true,
      status: 200,
      json: async () => ([]),
      arrayBuffer: async () => new ArrayBuffer(0)
    };
  });

  const sandbox = {
    I18nDictionaries: {
      ar: arDict,
      en: enDict
    },
    __INITIAL_ARTICLES__: options.preloadArticles === false ? undefined : builtinArticlesData,
    __INITIAL_CURRICULUM__: options.preloadCurriculum === false ? undefined : builtinCurriculumData,
    __INITIAL_PROFILE_STORE__: options.initialProfileStore || undefined,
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
    URL,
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
    open: (url, target, features) => {
      windowOpenCalls.push({ url, target, features });
      return null;
    },
    document: documentStub,
    Audio: class AudioStub {
      constructor(src) {
        this.src = src;
        this.playbackRate = 1.0;
        this.defaultPlaybackRate = 1.0;
        this.preservesPitch = false;
        this.webkitPreservesPitch = false;
        this.mozPreservesPitch = false;
        this.paused = true;
        this.currentTime = 0;
        this.duration = 60;
        this.muted = false;
        this.listeners = new Map();
      }
      addEventListener(type, fn) {
        if (!this.listeners.has(type)) this.listeners.set(type, []);
        this.listeners.get(type).push(fn);
      }
      play() { this.paused = false; return Promise.resolve(); }
      pause() { this.paused = true; }
    },
    getComputedStyle: (elem) => {
      const disp = (elem && elem.style && elem.style.display) ? elem.style.display : ((elem && elem.classList && elem.classList.contains('active')) ? 'flex' : 'none');
      const zi = (elem && elem.style && elem.style.zIndex) ? elem.style.zIndex : ((elem && elem.classList && elem.classList.contains('app-dialog-modal')) ? '10050' : '9999');
      return { display: disp, zIndex: zi, lineHeight: '30px', paddingTop: '0px' };
    },
    location: options.location || {
      hash: options.hash || '',
      pathname: '/index.html',
      search: '',
      protocol: 'app:',
      hostname: 'app.localhost',
      href: 'app://localhost/index.html'
    },
    history: {
      replaceState: (state, title, url) => {
        historyReplaceCalls.push({ state, title, url });
      }
    },
    navigator: {
      languages: options.navigatorLanguages || ['ar'],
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
      if (url === '/api/ipc' && init && typeof init.body === 'string') {
        try {
          ipcMessages.push(JSON.parse(init.body));
        } catch (_) {}
      }
      return defaultFetch(url, init);
    },
    addEventListener: (type, fn) => {
      if (!windowListeners.has(type)) windowListeners.set(type, []);
      windowListeners.get(type).push(fn);
    },
    dispatchWindowEvent: (type, eventObj) => {
      const ev = eventObj || {};
      if (!ev.target) ev.target = documentStub.activeElement || documentStub.body;
      if (typeof ev.preventDefault !== 'function') {
        ev.defaultPrevented = false;
        ev.preventDefault = function() { ev.defaultPrevented = true; };
      }
      if (typeof ev.stopPropagation !== 'function') {
        ev._propagationStopped = false;
        ev.stopPropagation = function() { ev._propagationStopped = true; };
      }
      const fns = windowListeners.get(type) || [];
      for (const fn of fns) {
        fn(ev);
      }
    },
    print: () => {},
    __elementsById: elementsById,
    __fetchCalls: fetchCalls,
    __historyReplaceCalls: historyReplaceCalls,
    __windowOpenCalls: windowOpenCalls,
    __ipcMessages: ipcMessages,
    __windowListeners: windowListeners
  };

  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  return sandbox;
}

function loadIndexHtmlScriptsInSingleContext(options = {}) {
  const indexHtmlPath = path.join(UI_DIR, 'index.html');
  const html = fs.readFileSync(indexHtmlPath, 'utf8');

  const scriptSrcs = [];
  const scriptRegex = /<script\s+[^>]*src=["']([^"']+)["'][^>]*>\s*<\/script>/gi;
  let match;
  while ((match = scriptRegex.exec(html)) !== null) {
    scriptSrcs.push(match[1]);
  }

  const sandbox = createDomAndWindowStub(options);
  const context = vm.createContext(sandbox);

  for (const relSrc of scriptSrcs) {
    const fullPath = path.join(UI_DIR, relSrc);
    const code = fs.readFileSync(fullPath, 'utf8');
    vm.runInContext(code, context, { filename: relSrc });
  }

  sandbox.dispatchWindowEvent('DOMContentLoaded', {});

  if (options.autoDismissStartupModals) {
    vm.runInContext('sessionIntroGuideSeen = true; if (introGuideAutoTimer) { clearTimeout(introGuideAutoTimer); introGuideAutoTimer = null; }', context);
    const selModal = sandbox.document.getElementById('modal-profile-selector');
    if (selModal) selModal.style.display = 'none';
    const introModal = sandbox.document.getElementById('modal-intro-guide');
    if (introModal) {
      introModal.style.display = 'none';
      introModal.classList.remove('active');
    }
  }

  return { sandbox, context, scriptSrcs };
}

module.exports = {
  createDomAndWindowStub,
  loadIndexHtmlScriptsInSingleContext
};
