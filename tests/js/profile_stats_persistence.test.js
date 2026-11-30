const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const TypingCore = require('../../assets/ui/typing-core.js');
const DictationCore = require('../../assets/ui/dictation-core.js');
const { loadIndexHtmlScriptsInSingleContext } = require('./helpers/dom_vm_harness.js');

test('test_compute_profile_aggregate_stats_from_raw_rust_history', () => {
  assert.strictEqual(typeof TypingCore.computeProfileAggregateStats, 'function', 'computeProfileAggregateStats must be exported');

  // Matches exact Rust UserProfile JSON (omits best_net_wpm and total_practice_time_secs)
  const rawRustProfile = {
    name: 'TestLearner',
    language: 'arabic',
    level: 'مبتدئ',
    target_wpm: 35,
    completed_lessons: [0, 1],
    history: [
      { exercise_type: { type: 'Lesson', number: 0 }, net_wpm: 42.6, accuracy: 96.0, duration_secs: 75 },
      { exercise_type: { type: 'Lesson', number: 1 }, net_wpm: 58.3, accuracy: 98.4, duration_secs: 105 }
    ],
    is_default: false
  };

  const stats = TypingCore.computeProfileAggregateStats(rawRustProfile);
  assert.strictEqual(stats.bestNetWpm, 58.3);
  assert.strictEqual(stats.totalPracticeTimeSecs, 180);
  assert.ok(Math.abs(stats.avgNetWpm - 50.45) < 0.001);
  assert.ok(Math.abs(stats.avgAccuracy - 97.2) < 0.001);
});

test('test_compute_profile_aggregate_stats_handles_empty_and_invalid_profiles', () => {
  assert.deepStrictEqual(TypingCore.computeProfileAggregateStats(null), {
    bestNetWpm: 0,
    totalPracticeTimeSecs: 0,
    avgNetWpm: 0,
    avgAccuracy: 100
  });
  assert.deepStrictEqual(TypingCore.computeProfileAggregateStats({ name: 'Empty', history: [] }), {
    bestNetWpm: 0,
    totalPracticeTimeSecs: 0,
    avgNetWpm: 0,
    avgAccuracy: 100
  });
});

test('test_ui_header_analytics_and_trainee_card_retain_best_wpm_and_time_on_cold_start', () => {
  const rawRustProfile = {
    name: 'ColdStartUser',
    language: 'arabic',
    level: 'مبتدئ',
    target_wpm: 35,
    completed_lessons: [0],
    history: [
      {
        exercise_type: { type: 'Lesson', number: 0 },
        language: 'arabic',
        net_wpm: 44.0,
        gross_wpm: 45.0,
        accuracy: 96.0,
        duration_secs: 80,
        date_iso: '2026-11-20T10:00:00Z'
      },
      {
        exercise_type: { type: 'Lesson', number: 1 },
        language: 'arabic',
        net_wpm: 58.4,
        gross_wpm: 60.0,
        accuracy: 98.0,
        duration_secs: 100,
        date_iso: '2026-11-21T10:00:00Z'
      }
    ],
    is_default: false
  };

  const { sandbox, context } = loadIndexHtmlScriptsInSingleContext({
    initialProfileStore: {
      active_user: 'ColdStartUser',
      profiles: [rawRustProfile]
    },
    autoDismissStartupModals: true
  });

  vm.runInContext("setUiLanguage('en', false); renderUserHeader(); openAnalyticsModal();", context);

  const headerStats = sandbox.document.getElementById('trainee-header-stats').textContent;
  assert.ok(headerStats.includes('58 WPM'), `Header stats must show derived 58 WPM, got: ${headerStats}`);
  assert.ok(!headerStats.includes('—'), `Header stats must not show dash when history exists: ${headerStats}`);

  const bestWpmEl = sandbox.document.getElementById('stat-best-wpm').textContent;
  const totalTimeEl = sandbox.document.getElementById('stat-total-time').textContent;
  assert.strictEqual(bestWpmEl, '58 WPM');
  assert.strictEqual(totalTimeEl, '3 min');

  const cardHtml = DictationCore.renderTraineeCardHtml(rawRustProfile, true, 1, sandbox.t, sandbox.formatLevel);
  assert.ok(cardHtml.includes('58 WPM'), `Trainee card must display 58 WPM, got: ${cardHtml}`);
});
