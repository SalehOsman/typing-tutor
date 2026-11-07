const test = require('node:test');
const assert = require('node:assert/strict');

const i18nCore = require('../../assets/ui/i18n-core.js');
const { createTranslator, detectDefaultLanguage } = i18nCore;

/* ==========================================================================
   A. createTranslator Tests
   ========================================================================== */

test('test_create_translator_primary_dict', () => {
  const primary = { 'app.title': 'مدرب الطباعة', 'btn.start': 'ابدأ' };
  const fallback = { 'app.title': 'Typing Tutor', 'btn.cancel': 'Cancel' };
  const t = createTranslator(primary, fallback);

  assert.equal(t('app.title'), 'مدرب الطباعة', 'Must return primaryDict value when present');
  assert.equal(t('btn.start'), 'ابدأ', 'Must return primaryDict value when present');
});

test('test_create_translator_fallback_dict', () => {
  const primary = { 'app.title': 'مدرب الطباعة' };
  const fallback = { 'btn.cancel': 'Cancel', 'app.title': 'Typing Tutor' };
  const t = createTranslator(primary, fallback);

  assert.equal(t('btn.cancel'), 'Cancel', 'Must return fallbackDict value when missing in primaryDict');
});

test('test_create_translator_missing_key_fallback_to_key', () => {
  const primary = { 'app.title': 'مدرب الطباعة' };
  const fallback = { 'btn.cancel': 'Cancel' };
  const t = createTranslator(primary, fallback);

  assert.equal(t('unknown.key.here'), 'unknown.key.here', 'Must return key itself when missing in both dictionaries');
});

test('test_create_translator_placeholder_substitution', () => {
  const primary = {
    'welcome.user': 'مرحباً {name}!',
    'track.info': 'المسار {num} من {total}: {title}'
  };
  const t = createTranslator(primary, {});

  assert.equal(
    t('welcome.user', { name: 'سارة' }),
    'مرحباً سارة!',
    'Must replace single placeholder'
  );
  assert.equal(
    t('track.info', { num: 1, total: 10, title: 'الدرس الأول' }),
    'المسار 1 من 10: الدرس الأول',
    'Must replace multiple numeric and string placeholders'
  );
});

test('test_create_translator_missing_placeholder_retained', () => {
  const primary = {
    'welcome.user': 'Hello {name}, your role is {role}!'
  };
  const t = createTranslator(primary, {});

  assert.equal(
    t('welcome.user', { name: 'Alice' }),
    'Hello Alice, your role is {role}!',
    'Missing placeholder parameter must remain untouched as {name}'
  );
  assert.equal(
    t('welcome.user'),
    'Hello {name}, your role is {role}!',
    'Omitted params object must leave all placeholders untouched'
  );
});

test('test_create_translator_handles_null_and_empty_dicts', () => {
  const t1 = createTranslator(null, null);
  assert.equal(t1('any.key'), 'any.key');
  assert.equal(t1('greeting {name}', { name: 'Bob' }), 'greeting Bob');

  const t2 = createTranslator(undefined, undefined);
  assert.equal(t2('another.key'), 'another.key');
});

/* ==========================================================================
   B. detectDefaultLanguage Tests
   ========================================================================== */

test('test_detect_default_language_arabic_variants', () => {
  assert.equal(detectDefaultLanguage(['ar']), 'ar');
  assert.equal(detectDefaultLanguage(['ar-SA', 'en-US']), 'ar');
  assert.equal(detectDefaultLanguage(['AR-EG', 'fr-FR']), 'ar');
  assert.equal(detectDefaultLanguage(['Ar-dz']), 'ar');
});

test('test_detect_default_language_english_and_other_variants', () => {
  assert.equal(detectDefaultLanguage(['en']), 'en');
  assert.equal(detectDefaultLanguage(['en-US', 'ar-SA']), 'en');
  assert.equal(detectDefaultLanguage(['en-GB']), 'en');
  assert.equal(detectDefaultLanguage(['fr-FR', 'ar-SA']), 'en');
  assert.equal(detectDefaultLanguage(['es-ES']), 'en');
});

test('test_detect_default_language_empty_and_invalid', () => {
  assert.equal(detectDefaultLanguage([]), 'en');
  assert.equal(detectDefaultLanguage(null), 'en');
  assert.equal(detectDefaultLanguage(undefined), 'en');
  assert.equal(detectDefaultLanguage('not-an-array'), 'en');
  assert.equal(detectDefaultLanguage([null]), 'en');
  assert.equal(detectDefaultLanguage(['']), 'en');
});
