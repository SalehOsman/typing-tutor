const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { loadIndexHtmlScriptsInSingleContext } = require('./helpers/dom_vm_harness.js');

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

  // Save session result on built-in science/1 must record category 'science' instead of 'general'
  vm.runInContext("loadArticle('science', 1); saveSessionResult(30, 40, 42, 98);", context);
  const history = vm.runInContext('getActiveProfile().history', context);
  const lastRecord = history[history.length - 1];
  assert.equal(lastRecord.exercise_type.type, 'Article');
  assert.equal(lastRecord.exercise_type.category, 'science');
});
