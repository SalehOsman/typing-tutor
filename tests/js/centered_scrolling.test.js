const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function createScrollingContext() {
  const code = fs.readFileSync(path.resolve(__dirname, '../../assets/ui/app.js'), 'utf8');
  const context = {
    console,
    setTimeout: (fn) => setTimeout(fn, 0),
    clearTimeout: (id) => clearTimeout(id),
    setInterval: () => {},
    clearInterval: () => {},
    AudioContext: null,
    webkitAudioContext: null,
    document: {
      addEventListener: () => {},
      getElementById: () => null,
      querySelector: () => null,
      querySelectorAll: () => [],
      documentElement: { style: { setProperty: () => {}, getPropertyValue: () => '' } }
    },
    window: {
      addEventListener: () => {},
      matchMedia: () => ({ matches: false, addEventListener: () => {} }),
      localStorage: {
        getItem: () => null,
        setItem: () => {},
        removeItem: () => {}
      }
    }
  };
  context.window.window = context.window;
  context.window.document = context.document;
  vm.createContext(context);

  return { context };
}

test('test_scroll_active_span_into_center_keeps_line_1_at_top', () => {
  const { context } = createScrollingContext();

  // Extract scrollActiveSpanIntoCenter function from app.js
  const script = new vm.Script(`
    ${fs.readFileSync(path.resolve(__dirname, '../../assets/ui/app.js'), 'utf8')}
    if (typeof scrollActiveSpanIntoCenter === 'function') {
      window.scrollActiveSpanIntoCenter = scrollActiveSpanIntoCenter;
    }
  `);
  script.runInContext(context);

  const fn = context.window.scrollActiveSpanIntoCenter;
  assert.equal(typeof fn, 'function', 'scrollActiveSpanIntoCenter must be defined');

  // Container height = 150px (approx 3 lines of 50px each)
  let recordedScroll = null;
  const container = {
    clientHeight: 150,
    scrollTop: 0,
    scrollTo: (opts) => { recordedScroll = opts; container.scrollTop = opts.top; }
  };

  // Span on Line 1 (offsetTop: 10, offsetHeight: 50)
  const spanLine1 = { offsetTop: 10, offsetHeight: 50 };
  fn(container, spanLine1);

  // Target top = Math.max(0, 10 - 75 + 25) = 0
  assert.equal(container.scrollTop, 0, 'Line 1 must remain at top of container (scrollTop 0)');
});

test('test_scroll_active_span_into_center_centers_line_3_and_above', () => {
  const { context } = createScrollingContext();

  const script = new vm.Script(`
    ${fs.readFileSync(path.resolve(__dirname, '../../assets/ui/app.js'), 'utf8')}
    if (typeof scrollActiveSpanIntoCenter === 'function') {
      window.scrollActiveSpanIntoCenter = scrollActiveSpanIntoCenter;
    }
  `);
  script.runInContext(context);

  const fn = context.window.scrollActiveSpanIntoCenter;

  const container = {
    clientHeight: 150,
    scrollTop: 0,
    scrollTo: (opts) => { container.scrollTop = opts.top; }
  };

  // Line 2 (offsetTop: 60, offsetHeight: 50): 60 - 75 + 25 = 10
  const spanLine2 = { offsetTop: 60, offsetHeight: 50 };
  fn(container, spanLine2);
  assert.equal(container.scrollTop, 10, 'Line 2 active position');

  // Line 3 (offsetTop: 110, offsetHeight: 50): 110 - 75 + 25 = 60
  // Line 3 is centered: line 2 is at top (0-50), line 3 is in middle (50-100), line 4 is at bottom (100-150)
  const spanLine3 = { offsetTop: 110, offsetHeight: 50 };
  fn(container, spanLine3);
  assert.equal(container.scrollTop, 60, 'Line 3 must be centered in container (scrollTop 60)');

  // Line 4 (offsetTop: 160, offsetHeight: 50): 160 - 75 + 25 = 110
  const spanLine4 = { offsetTop: 160, offsetHeight: 50 };
  fn(container, spanLine4);
  assert.equal(container.scrollTop, 110, 'Line 4 must be centered in container (scrollTop 110)');

  // Backspacing back to Line 3
  fn(container, spanLine3);
  assert.equal(container.scrollTop, 60, 'Backspacing to Line 3 must smoothly re-center Line 3');
});

test('test_scroll_active_span_into_center_works_identically_for_arabic_and_english', () => {
  const { context } = createScrollingContext();

  const script = new vm.Script(`
    ${fs.readFileSync(path.resolve(__dirname, '../../assets/ui/app.js'), 'utf8')}
    if (typeof scrollActiveSpanIntoCenter === 'function') {
      window.scrollActiveSpanIntoCenter = scrollActiveSpanIntoCenter;
    }
  `);
  script.runInContext(context);

  const fn = context.window.scrollActiveSpanIntoCenter;

  const arContainer = { clientHeight: 160, scrollTop: 0, dir: 'rtl', scrollTo: (opts) => { arContainer.scrollTop = opts.top; } };
  const enContainer = { clientHeight: 160, scrollTop: 0, dir: 'ltr', scrollTo: (opts) => { enContainer.scrollTop = opts.top; } };

  // Line 3 with 52px line height: 104 - 80 + 26 = 50px
  const arSpan = { offsetTop: 104, offsetHeight: 52 };
  const enSpan = { offsetTop: 104, offsetHeight: 52 };

  fn(arContainer, arSpan);
  fn(enContainer, enSpan);

  assert.equal(arContainer.scrollTop, 50, 'Arabic Line 3 must center at scrollTop 50');
  assert.equal(enContainer.scrollTop, 50, 'English Line 3 must center at scrollTop 50');
  assert.equal(arContainer.scrollTop, enContainer.scrollTop, 'Arabic and English vertical centering must be identical');
});

test('test_scroll_active_span_into_center_handles_edge_cases_safely', () => {
  const { context } = createScrollingContext();

  const script = new vm.Script(`
    ${fs.readFileSync(path.resolve(__dirname, '../../assets/ui/app.js'), 'utf8')}
    if (typeof scrollActiveSpanIntoCenter === 'function') {
      window.scrollActiveSpanIntoCenter = scrollActiveSpanIntoCenter;
    }
  `);
  script.runInContext(context);

  const fn = context.window.scrollActiveSpanIntoCenter;

  // Null or undefined arguments must not throw
  assert.doesNotThrow(() => fn(null, null));
  assert.doesNotThrow(() => fn({}, null));
  assert.doesNotThrow(() => fn(null, {}));

  // Non-numeric offsetTop (mock DOM fallback)
  let scrollIntoViewCalled = false;
  const mockSpan = {
    scrollIntoView: (opts) => {
      scrollIntoViewCalled = true;
      assert.equal(opts.block, 'center');
    }
  };
  assert.doesNotThrow(() => fn({ clientHeight: 0 }, mockSpan));
  assert.equal(scrollIntoViewCalled, true, 'Fallback to scrollIntoView({ block: "center" }) when clientHeight is 0');
});
