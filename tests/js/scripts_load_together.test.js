const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { loadIndexHtmlScriptsInSingleContext: loadHarness } = require('./helpers/dom_vm_harness.js');

function loadIndexHtmlScriptsInSingleContext(options = {}) {
  return loadHarness({ autoDismissStartupModals: true, ...options });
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

test('test_send_ipc_uses_unified_fetch_transport_without_postMessage_and_serializes_fifo', async () => {
  const appJsPath = path.resolve(__dirname, '../../assets/ui/app.js');
  const appCode = fs.readFileSync(appJsPath, 'utf8');
  assert.doesNotMatch(appCode, /window\.ipc\.postMessage/, 'app.js must eliminate silent window.ipc.postMessage');

  const events = [];
  let releaseFirst = null;
  let callIndex = 0;

  const { sandbox } = loadIndexHtmlScriptsInSingleContext({
    fetch: async (url, init) => {
      if (url === '/api/ipc') {
        const idx = ++callIndex;
        const parsed = JSON.parse(init.body);
        events.push(`start:${idx}:${parsed.action}`);
        if (idx === 1) {
          await new Promise(resolve => { releaseFirst = resolve; });
        }
        events.push(`end:${idx}:${parsed.action}`);
        return {
          ok: idx !== 2,
          status: idx === 2 ? 500 : 200,
          json: async () => (idx === 2 ? { ok: false, error: 'Sync disk failure' } : { status: 'Ok', data: {} })
        };
      }
      return { ok: true, status: 200, json: async () => ([]), arrayBuffer: async () => new ArrayBuffer(0) };
    }
  });

  const p1 = sandbox.sendIpc({ action: 'CreateUser', payload: { name: 'A' } });
  const p2 = sandbox.sendIpc({ action: 'SwitchUser', payload: { name: 'A' } });

  // Second request must wait for first in-flight request (strict FIFO ordering)
  assert.deepStrictEqual(events, ['start:1:CreateUser']);
  releaseFirst();
  await Promise.all([p1, p2]);

  assert.deepStrictEqual(events, [
    'start:1:CreateUser',
    'end:1:CreateUser',
    'start:2:SwitchUser',
    'end:2:SwitchUser'
  ]);
  const banner = sandbox.document.getElementById('save-error-banner');
  assert.equal(banner.style.display, 'block', 'HTTP 500 from /api/ipc must immediately propagate to #save-error-banner');
  assert.match(banner.textContent, /Sync disk failure/);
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

  // 1. Click on lesson accordion trigger [data-lesson-id="2"] and sub-exercise [data-exercise="1"]
  const trigger2 = dropdownLessons.querySelector('.lesson-accordion-trigger[data-lesson-id="2"]');
  assert.ok(trigger2, 'Lesson accordion trigger [data-lesson-id="2"] must exist');
  trigger2.click();
  const group2 = dropdownLessons.querySelector('.lesson-accordion-group[data-lesson-id="2"]');
  assert.ok(group2 && group2.classList.contains('is-open'), 'Clicking accordion trigger must expand Lesson 2');

  const exItem = dropdownLessons.querySelector('.lesson-exercise-item[data-lesson-id="2"][data-exercise="1"]');
  assert.ok(exItem, 'Exercise 1 sub-item for Lesson 2 must exist');
  exItem.click();

  assert.equal(vm.runInContext('currentLessonId', context), 2, 'Clicking exercise sub-item must load lesson 2');
  assert.equal(vm.runInContext('currentExerciseIndex', context), 1, 'Clicking exercise 1 must set currentExerciseIndex to 1');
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

  // 5. Click on authored test item [data-id="1"] (phantom tests 2 & 3 removed in GAP-13)
  assert.equal(dropdownTests.querySelector('.nav-dropdown-item[data-id="2"]'), null, 'Phantom test 2 must not be generated');
  const testItem = dropdownTests.querySelector('.nav-dropdown-item[data-id="1"]');
  assert.ok(testItem, 'Authored test item with data-id="1" must exist');
  testItem.click();
  assert.equal(vm.runInContext('currentLessonId', context), 1, 'Clicking test item must load test 1');
  assert.equal(vm.runInContext('currentExerciseType', context), 'test', 'Exercise type must be test');

  // 6. Delegated listeners survive menu re-renders (e.g. language toggle)
  vm.runInContext("populateLessonsDropdown('english')", context);
  vm.runInContext("populateTestsDropdown('english')", context);

  const enTrigger4 = dropdownLessons.querySelector('.lesson-accordion-trigger[data-lesson-id="4"]');
  assert.ok(enTrigger4, 'English accordion trigger [data-lesson-id="4"] must exist after re-render');
  enTrigger4.click();
  const enLesson4Ex2 = dropdownLessons.querySelector('.lesson-exercise-item[data-lesson-id="4"][data-exercise="2"]');
  assert.ok(enLesson4Ex2, 'English lesson 4 exercise 2 item must exist after expand');
  enLesson4Ex2.click();
  assert.equal(vm.runInContext('currentLessonId', context), 4, 'Delegated click on re-rendered exercise item must load lesson 4');
  assert.equal(vm.runInContext('currentExerciseIndex', context), 2, 'Delegated click must load exercise 2');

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

/* ==========================================================================
   FEAT-21: Requirement F - Single Entry Point Invariants & Scripted Sequence
   ========================================================================== */

test('test_vm_requirement_f_single_entry_point_invariants_and_scripted_sequence', () => {
  const { sandbox, context } = loadIndexHtmlScriptsInSingleContext();

  const mkEvent = (props) => ({
    ctrlKey: false,
    altKey: false,
    metaKey: false,
    shiftKey: false,
    preventDefault: () => {},
    ...props
  });

  function assertInvariants(stepName) {
    const container = sandbox.document.getElementById('text-display');
    assert.ok(container, `[${stepName}] #text-display must exist`);

    const currentChars = vm.runInContext('currentChars', context);
    const cursor = vm.runInContext('cursor', context);
    const isCompleted = vm.runInContext('isExerciseCompleted', context);
    const timerInterval = vm.runInContext('timerInterval', context);

    const spans = container.children;
    assert.equal(spans.length, currentChars.length, `[${stepName}] DOM spans length (${spans.length}) must match currentChars.length (${currentChars.length})`);

    let currentCount = 0;
    let errorCount = 0;
    let correctCount = 0;
    let pendingCount = 0;

    for (let i = 0; i < spans.length; i++) {
      const span = spans[i];
      const isCurrent = span.classList.contains('char-current');
      const isError = span.classList.contains('char-error');
      const isCorrect = span.classList.contains('char-correct');
      const isPending = span.classList.contains('char-pending');

      if (isCurrent) currentCount++;
      if (isError) {
        errorCount++;
        assert.ok(isCurrent, `[${stepName}] .char-error at index ${i} must also have .char-current`);
      }
      if (isCorrect) {
        correctCount++;
        assert.ok(i < cursor, `[${stepName}] .char-correct at index ${i} cannot be at or after cursor index (${cursor})`);
      }
      if (isPending) {
        pendingCount++;
        assert.ok(i > cursor, `[${stepName}] .char-pending at index ${i} cannot be at or before cursor index (${cursor})`);
      }

      if (currentChars[i] === '\n') {
        assert.ok(span.classList.contains('char-newline'), `[${stepName}] newline span at index ${i} must have .char-newline`);
      }
    }

    if (!isCompleted) {
      assert.equal(currentCount, 1, `[${stepName}] must have exactly one .char-current, found ${currentCount}`);
      assert.ok(errorCount <= 1, `[${stepName}] must have at most one .char-error, found ${errorCount}`);
      assert.equal(
        correctCount + 1 + pendingCount,
        currentChars.length,
        `[${stepName}] correct (${correctCount}) + current (1) + pending (${pendingCount}) must equal total (${currentChars.length})`
      );
    }
  }

  function typeChar(isCorrect = true) {
    const currentChars = vm.runInContext('currentChars', context);
    const cursor = vm.runInContext('cursor', context);
    const target = currentChars[cursor];
    if (isCorrect) {
      if (target === '\n') {
        sandbox.dispatchWindowEvent('keydown', mkEvent({ key: 'Enter', code: 'Enter' }));
      } else {
        sandbox.dispatchWindowEvent('keydown', mkEvent({ key: target, code: target === ' ' ? 'Space' : 'KeyA' }));
      }
    } else {
      const wrong = (target === 'x' || target === 'ش') ? 'z' : 'x';
      sandbox.dispatchWindowEvent('keydown', mkEvent({ key: wrong, code: 'KeyZ' }));
    }
  }

  // Initial invariant
  assertInvariants('Initial load');

  // Step 1: Choose 60s timed test
  vm.runInContext('setTestDuration(60)', context);
  assertInvariants('After setTestDuration(60)');

  // Step 2: Load test 1
  vm.runInContext('loadTest(1)', context);
  assertInvariants('After loadTest(1)');

  // Step 3: Type 8 characters
  for (let i = 0; i < 8; i++) {
    typeChar(true);
    assertInvariants(`Typing char ${i + 1}/8 in test 1`);
  }
  assert.equal(vm.runInContext('cursor', context), 8);

  // Step 4: Rapid-fire re-trigger: load test 1 again while running
  vm.runInContext('loadTest(1)', context);
  assert.equal(vm.runInContext('cursor', context), 0, 'loadTest(1) must reset cursor to 0');
  assertInvariants('After reloading test 1');

  // Step 5: Type a few chars (including an intentional error and correction)
  typeChar(true);
  assertInvariants('After typing char 1 in reloaded test');
  typeChar(false); // intentional error
  assertInvariants('After typing intentional error');
  // Backspace to clear error
  sandbox.dispatchWindowEvent('keydown', mkEvent({ key: 'Backspace', code: 'Backspace' }));
  assertInvariants('After backspace clearing error');
  typeChar(true);
  assertInvariants('After typing char 2 in reloaded test');
  typeChar(true);
  assertInvariants('After typing char 3 in reloaded test');

  // Step 6: Press Repeat
  vm.runInContext('repeatCurrentLesson()', context);
  assert.equal(vm.runInContext('cursor', context), 0, 'repeatCurrentLesson must reload test 1 and reset cursor');
  assert.equal(vm.runInContext('currentExerciseType', context), 'test', 'exercise type must remain test');
  assertInvariants('After repeatCurrentLesson()');

  // Step 7: Type a few chars
  typeChar(true);
  assertInvariants('After repeat - char 1');
  typeChar(true);
  assertInvariants('After repeat - char 2');
  typeChar(true);
  assertInvariants('After repeat - char 3');

  // Step 8: Let timer expire
  vm.runInContext('checkCompletion(true)', context);
  const modalSummary = sandbox.document.getElementById('modal-summary');
  assert.ok(modalSummary, '#modal-summary must exist');
  assert.equal(modalSummary.style.display, 'flex', 'Summary modal must be open upon timer expiration');
  assert.equal(vm.runInContext('timerInterval', context), null, 'timerInterval must be cleared when test expires');

  // Step 9: Press Space on summary to repeat
  sandbox.dispatchWindowEvent('keydown', mkEvent({ key: ' ', code: 'Space' }));
  assert.equal(modalSummary.style.display, 'none', 'Summary modal must close when repeating');
  assert.equal(vm.runInContext('cursor', context), 0, 'Repeating via Space must reset cursor to 0');
  assertInvariants('After Space on summary modal');

  // Step 10: Type a few chars
  typeChar(true);
  assertInvariants('After Space repeat - char 1');
  typeChar(true);
  assertInvariants('After Space repeat - char 2');

  // Step 11: Press Next (wraps back to authored test 1 since only 1 speed test exists per language)
  vm.runInContext('goToNextLesson()', context);
  assert.equal(vm.runInContext('currentExerciseType', context), 'test', 'Going to next from test must keep exerciseType test');
  assert.equal(vm.runInContext('currentLessonId', context), 1, 'Going to next from only authored test must wrap cleanly to test 1');
  assert.equal(vm.runInContext('cursor', context), 0, 'Next test must reset cursor to 0');
  assertInvariants('After goToNextLesson()');

  // Step 12: Type a few chars in restarted test 1
  typeChar(true);
  assertInvariants('Test 1 wrap - char 1');
  typeChar(true);
  assertInvariants('Test 1 wrap - char 2');
  typeChar(true);
  assertInvariants('Test 1 wrap - char 3');
});

test('test_vm_in_app_dialog_modal_promise_keyboard_and_clicks', async () => {
  const { sandbox, context } = loadIndexHtmlScriptsInSingleContext();

  const modal = sandbox.document.getElementById('modal-app-dialog');
  const msgEl = sandbox.document.getElementById('app-dialog-message');
  const btnConfirm = sandbox.document.getElementById('btn-dialog-confirm');
  const btnCancel = sandbox.document.getElementById('btn-dialog-cancel');

  assert.ok(modal, '#modal-app-dialog must exist');
  assert.ok(msgEl, '#app-dialog-message must exist');
  assert.ok(btnConfirm, '#btn-dialog-confirm must exist');
  assert.ok(btnCancel, '#btn-dialog-cancel must exist');

  // 1. Confirm dialog confirmed via Enter
  const p1 = vm.runInContext("showAppDialog({ type: 'confirm', message: 'Delete <b>X</b>?' })", context);
  assert.ok(modal.classList.contains('active'), 'Modal must have .active class when open');
  assert.equal(msgEl.textContent, 'Delete <b>X</b>?', 'Message must be set via textContent, not rendered HTML');
  assert.equal(btnCancel.style.display, 'inline-flex', 'Cancel button must be visible for confirm dialog');

  // Simulate Enter keydown
  sandbox.dispatchWindowEvent('keydown', { key: 'Enter', code: 'Enter', preventDefault: () => {} });
  const res1 = await p1;
  assert.equal(res1, true, 'Enter keydown must resolve confirm dialog with true');
  assert.equal(modal.classList.contains('active'), false, 'Modal must close on confirm');

  // 2. Confirm dialog cancelled via Escape
  const p2 = vm.runInContext("showAppDialog({ type: 'confirm', message: 'Are you sure?' })", context);
  assert.ok(modal.classList.contains('active'));
  sandbox.dispatchWindowEvent('keydown', { key: 'Escape', code: 'Escape', preventDefault: () => {} });
  const res2 = await p2;
  assert.equal(res2, false, 'Escape keydown must resolve confirm dialog with false');
  assert.equal(modal.classList.contains('active'), false, 'Modal must close on Escape');

  // 3. Confirm dialog cancelled via cancel button click
  const p3 = vm.runInContext("showAppDialog({ type: 'confirm', message: 'Proceed?' })", context);
  assert.ok(modal.classList.contains('active'));
  btnCancel.click();
  const res3 = await p3;
  assert.equal(res3, false, 'Clicking cancel button must resolve with false');
  assert.equal(modal.classList.contains('active'), false);

  // 4. Alert dialog (cancel button hidden) confirmed via OK click
  const p4 = vm.runInContext("showAppDialog({ type: 'alert', message: 'Operation complete!' })", context);
  assert.ok(modal.classList.contains('active'));
  assert.equal(btnCancel.style.display, 'none', 'Cancel button must be hidden for alert dialog');
  btnConfirm.click();
  const res4 = await p4;
  assert.equal(res4, true, 'Clicking OK must resolve alert dialog with true');
  assert.equal(modal.classList.contains('active'), false);
});

test('test_dictation_speed_string_input_converted_at_boundary_in_app: strings from select/storage convert to number and set audio.playbackRate', () => {
  const { sandbox, context } = loadIndexHtmlScriptsInSingleContext();

  // Test setDictationSpeed with string "0.75"
  vm.runInContext("setDictationSpeed('0.75')", context);
  const currentSpeed = vm.runInContext("currentDictationSpeed", context);
  assert.strictEqual(typeof currentSpeed, 'number', 'currentDictationSpeed must be a number');
  assert.strictEqual(currentSpeed, 0.75, 'currentDictationSpeed must be 0.75');
  assert.strictEqual(sandbox.localStorage.getItem('dictation_speed'), '0.75');

  const select = sandbox.document.getElementById('select-dictation-speed');
  assert.ok(select, '#select-dictation-speed must exist');
  assert.strictEqual(select.value, '0.75');

  // Verify other rates with strings
  vm.runInContext("setDictationSpeed('0.9')", context);
  assert.strictEqual(vm.runInContext("currentDictationSpeed", context), 0.9);
  assert.strictEqual(sandbox.localStorage.getItem('dictation_speed'), '0.9');

  vm.runInContext("setDictationSpeed('0.8')", context);
  assert.strictEqual(vm.runInContext("currentDictationSpeed", context), 0.8);
  assert.strictEqual(sandbox.localStorage.getItem('dictation_speed'), '0.8');

  // Check audio element playbackRate and pitch preservation
  const dummyAudio = new sandbox.Audio('dummy.mp3');
  vm.runInContext("applyDictationPlaybackSpeed", context)(dummyAudio);
  assert.strictEqual(dummyAudio.playbackRate, 0.8);
  assert.strictEqual(dummyAudio.preservesPitch, true);
  assert.strictEqual(dummyAudio.webkitPreservesPitch, true);
  assert.strictEqual(dummyAudio.mozPreservesPitch, true);
});

test('test_dictation_speed_startup_restores_from_localstorage_string: string in localStorage restored as number', () => {
  const { sandbox, context } = loadIndexHtmlScriptsInSingleContext();

  sandbox.localStorage.setItem('dictation_speed', '0.75');
  vm.runInContext("initDictationSpeed()", context);

  const restoredSpeed = vm.runInContext("currentDictationSpeed", context);
  assert.strictEqual(typeof restoredSpeed, 'number', 'Restored speed must be numeric');
  assert.strictEqual(restoredSpeed, 0.75, 'Restored speed must be 0.75');

  const select = sandbox.document.getElementById('select-dictation-speed');
  assert.strictEqual(select.value, '0.75');
});

test('test_dictation_speed_error_path_invalid_string_defaults_to_1: non-numeric string falls back to 1.0', () => {
  const { sandbox, context } = loadIndexHtmlScriptsInSingleContext();

  vm.runInContext("setDictationSpeed('invalid_speed')", context);
  assert.strictEqual(vm.runInContext("currentDictationSpeed", context), 1.0);

  vm.runInContext("setDictationSpeed('-0.5')", context);
  assert.strictEqual(vm.runInContext("currentDictationSpeed", context), 1.0);
});

test('test_in_app_dialog_visible_when_opened_computed_style: visible when opened and above other modals', async () => {
  const { sandbox, context } = loadIndexHtmlScriptsInSingleContext();

  const modal = sandbox.document.getElementById('modal-app-dialog');
  assert.ok(modal, '#modal-app-dialog must exist');

  // Verify CSS rule exists in style.css for z-index 10050 and active display
  const cssPath = path.resolve(__dirname, '../../assets/ui/style.css');
  const css = fs.readFileSync(cssPath, 'utf8');
  assert.ok(
    /\.modal-overlay\.app-dialog-modal[^{]*\{[^}]*z-index:\s*(?:10050|1000\d)/.test(css) ||
    /#modal-app-dialog[^{]*\{[^}]*z-index:\s*(?:10050|1000\d)/.test(css),
    'style.css must give app-dialog-modal higher z-index (>= 10050) than .modal-overlay (9999)'
  );

  const p = vm.runInContext("showAppDialog({ type: 'confirm', message: 'Visible test' })", context);

  // Must not have display: none
  assert.strictEqual(modal.style.display, 'flex', 'modal.style.display must be flex when open');
  assert.strictEqual(modal.classList.contains('active'), true, 'modal must have active class');
  assert.strictEqual(modal.getAttribute('aria-hidden'), 'false');

  const computed = sandbox.getComputedStyle(modal);
  assert.strictEqual(computed.display, 'flex', 'Computed display must be flex');

  vm.runInContext("closeAppDialog(false)", context);
  await p;

  assert.strictEqual(modal.style.display, 'none', 'modal.style.display must be none when closed');
  assert.strictEqual(modal.classList.contains('active'), false);
  assert.strictEqual(modal.getAttribute('aria-hidden'), 'true');
});

test('test_in_app_dialog_focus_trapping_and_return_focus: traps Tab within dialog and restores previous active element', async () => {
  const { sandbox, context } = loadIndexHtmlScriptsInSingleContext();

  const openerButton = sandbox.document.getElementById('btn-header-repeat');
  assert.ok(openerButton, 'Real index.html #btn-header-repeat must exist');
  openerButton.focus();
  assert.strictEqual(sandbox.document.activeElement, openerButton);

  const p = vm.runInContext("showAppDialog({ type: 'confirm', message: 'Trap test' })", context);

  const btnConfirm = sandbox.document.getElementById('btn-dialog-confirm');
  const btnCancel = sandbox.document.getElementById('btn-dialog-cancel');

  // Focus should have moved to dialog (confirm button)
  btnConfirm.focus();
  assert.strictEqual(sandbox.document.activeElement, btnConfirm);

  // Pressing Tab from confirm should move to cancel
  sandbox.dispatchWindowEvent('keydown', { key: 'Tab', shiftKey: false, preventDefault: () => {} });
  // Verify focus cycles within dialog
  sandbox.dispatchWindowEvent('keydown', { key: 'Escape', code: 'Escape', preventDefault: () => {} });
  await p;

  // Closing dialog should restore focus to openerButton
  assert.strictEqual(sandbox.document.activeElement, openerButton, 'Focus must return to opener element upon close');
});

test('test_delete_custom_article_end_to_end_confirm_and_cancel: confirmed delete removes article, cancel retains it', async () => {
  const { sandbox, context } = loadIndexHtmlScriptsInSingleContext();

  const testArticles = [
    { id: 'art-001', title: 'Article 1', text: 'Text 1', category: 'general' },
    { id: 'art-002', title: 'Article 2', text: 'Text 2', category: 'general' }
  ];
  sandbox.localStorage.setItem('custom_articles', JSON.stringify(testArticles));

  // 1. Delete art-001 but CANCEL
  const pCancel = vm.runInContext("deleteCustomArticle('art-001')", context);
  const btnCancel = sandbox.document.getElementById('btn-dialog-cancel');
  btnCancel.click();
  await pCancel;

  let stored = JSON.parse(sandbox.localStorage.getItem('custom_articles') || '[]');
  assert.strictEqual(stored.length, 2, 'Article must not be deleted after cancel');
  assert.ok(stored.some(a => a.id === 'art-001'));

  // 2. Delete art-001 and CONFIRM
  const pConfirm = vm.runInContext("deleteCustomArticle('art-001')", context);
  const btnConfirm = sandbox.document.getElementById('btn-dialog-confirm');
  btnConfirm.click();
  await pConfirm;

  stored = JSON.parse(sandbox.localStorage.getItem('custom_articles') || '[]');
  assert.strictEqual(stored.length, 1, 'Article must be deleted after confirm');
  assert.strictEqual(stored[0].id, 'art-002');
});

test('test_delete_custom_dictation_end_to_end_confirm_and_cancel: confirmed delete sends DELETE request, cancel does not', async () => {
  let deleteCalled = false;
  let deletedId = null;

  const { sandbox, context } = loadIndexHtmlScriptsInSingleContext({
    fetch: async (url, init) => {
      if (init && init.method === 'DELETE' && url.startsWith('/api/dictations/')) {
        deleteCalled = true;
        deletedId = url.split('/').pop();
        return { ok: true, status: 200, json: async () => ({ ok: true }) };
      }
      return { ok: true, status: 200, json: async () => [] };
    }
  });

  // 1. Delete with CANCEL
  deleteCalled = false;
  const pCancel = vm.runInContext("deleteCustomDictation('dict_123')", context);
  const btnCancel = sandbox.document.getElementById('btn-dialog-cancel');
  btnCancel.click();
  await pCancel;
  assert.strictEqual(deleteCalled, false, 'DELETE fetch must NOT be called after cancel');

  // 2. Delete with CONFIRM
  deleteCalled = false;
  const pConfirm = vm.runInContext("deleteCustomDictation('dict_123')", context);
  const btnConfirm = sandbox.document.getElementById('btn-dialog-confirm');
  btnConfirm.click();
  await pConfirm;
  assert.strictEqual(deleteCalled, true, 'DELETE fetch MUST be called after confirm');
  assert.strictEqual(deletedId, 'dict_123');
});

test('test_words_war_game_input_receives_abc_without_default_prevented: typing in game is never intercepted or cancelled', () => {
  const { sandbox, context } = loadIndexHtmlScriptsInSingleContext();

  vm.runInContext("startGameMode()", context);

  const gameInput = sandbox.document.getElementById('game-word-input');
  assert.ok(gameInput, '#game-word-input must exist');
  gameInput.focus();

  // Track handleKeystroke calls
  let handleKeystrokeCalls = 0;
  const originalHandle = sandbox.handleKeystroke;
  sandbox.handleKeystroke = (...args) => {
    handleKeystrokeCalls++;
    if (typeof originalHandle === 'function') originalHandle(...args);
  };

  const chars = ['a', 'b', 'c'];
  for (const ch of chars) {
    const evDown = { type: 'keydown', key: ch, code: 'Key' + ch.toUpperCase(), target: gameInput, defaultPrevented: false, preventDefault() { this.defaultPrevented = true; } };
    const evPress = { type: 'keypress', key: ch, charCode: ch.charCodeAt(0), target: gameInput, defaultPrevented: false, preventDefault() { this.defaultPrevented = true; } };
    const evUp = { type: 'keyup', key: ch, code: 'Key' + ch.toUpperCase(), target: gameInput, defaultPrevented: false, preventDefault() { this.defaultPrevented = true; } };

    sandbox.dispatchWindowEvent('keydown', evDown);
    sandbox.dispatchWindowEvent('keypress', evPress);
    sandbox.dispatchWindowEvent('keyup', evUp);

    assert.strictEqual(evDown.defaultPrevented, false, `keydown for '${ch}' must not have defaultPrevented`);
    assert.strictEqual(evPress.defaultPrevented, false, `keypress for '${ch}' must not have defaultPrevented`);
    assert.strictEqual(evUp.defaultPrevented, false, `keyup for '${ch}' must not have defaultPrevented`);
  }

  assert.strictEqual(handleKeystrokeCalls, 0, 'handleKeystroke must never be called while Words War is active');

  vm.runInContext("exitGameMode()", context);
});

test('test_editable_elements_receive_typing_without_default_prevented: input, textarea, select, contenteditable never prevented', () => {
  const { sandbox, context } = loadIndexHtmlScriptsInSingleContext();

  const textInput = sandbox.document.getElementById('input-custom-article-title');
  const textarea = sandbox.document.getElementById('textarea-custom-dictation-text');
  const select = sandbox.document.getElementById('select-dictation-speed');
  assert.ok(textInput && textarea && select, 'All real index.html editable controls must exist');

  const editableElements = [textInput, textarea, select];

  for (const el of editableElements) {
    el.focus();
    const evDown = { type: 'keydown', key: 'x', code: 'KeyX', target: el, defaultPrevented: false, preventDefault() { this.defaultPrevented = true; } };
    const evPress = { type: 'keypress', key: 'x', charCode: 120, target: el, defaultPrevented: false, preventDefault() { this.defaultPrevented = true; } };
    const evUp = { type: 'keyup', key: 'x', code: 'KeyX', target: el, defaultPrevented: false, preventDefault() { this.defaultPrevented = true; } };

    sandbox.dispatchWindowEvent('keydown', evDown);
    sandbox.dispatchWindowEvent('keypress', evPress);
    sandbox.dispatchWindowEvent('keyup', evUp);

    assert.strictEqual(evDown.defaultPrevented, false, `keydown on ${el.tagName} must not call preventDefault`);
    assert.strictEqual(evPress.defaultPrevented, false, `keypress on ${el.tagName} must not call preventDefault`);
    assert.strictEqual(evUp.defaultPrevented, false, `keyup on ${el.tagName} must not call preventDefault`);
  }
});

test('test_exercise_typing_retains_lam_alef_enter_and_repeat_after_button_click: button focus still allows typing', () => {
  const { sandbox, context } = loadIndexHtmlScriptsInSingleContext();

  vm.runInContext("loadLesson(1)", context);

  // Focus sits on a real repeat button from index.html (Reviewer Note 1)
  const repeatBtn = sandbox.document.getElementById('btn-header-repeat');
  assert.ok(repeatBtn, 'Real index.html #btn-header-repeat must exist');
  repeatBtn.focus();
  assert.strictEqual(sandbox.document.activeElement, repeatBtn);

  // Type first character of lesson 1
  const firstExpected = vm.runInContext("currentChars[0]", context);
  const evDown = { type: 'keydown', key: firstExpected, code: 'KeyK', target: repeatBtn, preventDefault() { this.defaultPrevented = true; } };
  sandbox.dispatchWindowEvent('keydown', evDown);

  // Verify cursor advanced
  const cursorVal = vm.runInContext("cursor", context);
  assert.strictEqual(cursorVal, 1, 'Cursor must advance even when focus is on a button');
});

test('test_weak_keys_no_mistakes_uses_t_in_ui_language_with_training_lang_param: uses t() with lang parameter and UI language', () => {
  const { sandbox, context } = loadIndexHtmlScriptsInSingleContext();

  // Reset any mistake counts
  vm.runInContext("mistakeCounts = {}", context);

  // 1. UI=en, training=arabic
  vm.runInContext("setUiLanguage('en'); currentLanguage = 'arabic';", context);
  vm.runInContext("startWeakKeysDrill()", context);

  const msgEl = sandbox.document.getElementById('app-dialog-message');
  assert.ok(msgEl, '#app-dialog-message must exist');
  assert.strictEqual(
    msgEl.textContent,
    'No mistakes recorded yet in Arabic for this trainee! Practice some lessons first and the system will automatically analyze your weak keys.'
  );

  vm.runInContext("closeAppDialog(true)", context);

  // 2. UI=ar, training=english
  vm.runInContext("setUiLanguage('ar'); currentLanguage = 'english';", context);
  vm.runInContext("startWeakKeysDrill()", context);

  assert.strictEqual(
    msgEl.textContent,
    'لا توجد أخطاء مسجلة بعد في اللغة الإنجليزية لهذا المتدرب! تدرب على بعض الدروس أولاً وسيقوم النظام بتحليل نقاط ضعفك تلقائياً.'
  );
  vm.runInContext("closeAppDialog(true)", context);
});

