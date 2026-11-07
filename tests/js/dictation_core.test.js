const test = require('node:test');
const assert = require('node:assert');
const {
  detectLanguageFromText,
  validateDictationInput,
  filterDictationsByLanguage,
  getPendingMigrations,
  removeMigratedDictation,
  decodeDataUrlToUint8Array,
  encodeDictationPayload,
  MAX_AUDIO_BYTES
} = require('../../assets/ui/dictation-core.js');

test('detectLanguageFromText detects Arabic correctly', () => {
  assert.strictEqual(detectLanguageFromText('السياحة الدولية في العصر الحديث'), 'arabic');
  assert.strictEqual(detectLanguageFromText('Hello مرحبا'), 'arabic');
});

test('detectLanguageFromText detects English correctly', () => {
  assert.strictEqual(detectLanguageFromText('Digital Innovation and Technology'), 'english');
  assert.strictEqual(detectLanguageFromText('12345 Hello World!'), 'english');
});

test('validateDictationInput accepts valid input', () => {
  const result = validateDictationInput({
    title: 'Valid Dictation',
    text: 'A valid text that is longer than ten characters',
    language: 'english',
    sizeBytes: 1000
  });
  assert.strictEqual(result.valid, true);
  assert.strictEqual(result.error, undefined);
});

test('validateDictationInput rejects short title', () => {
  const result = validateDictationInput({
    title: ' a ',
    text: 'A valid text that is longer than ten characters',
    language: 'english',
    sizeBytes: 1000
  });
  assert.strictEqual(result.valid, false);
  assert.ok(result.error.includes('عنوان') || result.error.includes('title'));
});

test('validateDictationInput rejects short text', () => {
  const result = validateDictationInput({
    title: 'Valid Title',
    text: 'Short',
    language: 'english',
    sizeBytes: 1000
  });
  assert.strictEqual(result.valid, false);
  assert.ok(result.error.includes('النص') || result.error.includes('text'));
});

test('validateDictationInput rejects invalid language', () => {
  const result = validateDictationInput({
    title: 'Valid Title',
    text: 'A valid text that is longer than ten characters',
    language: 'spanish',
    sizeBytes: 1000
  });
  assert.strictEqual(result.valid, false);
  assert.ok(result.error.includes('اللغة') || result.error.includes('language'));
});

test('validateDictationInput rejects files larger than 20MB', () => {
  const result = validateDictationInput({
    title: 'Valid Title',
    text: 'A valid text that is longer than ten characters',
    language: 'arabic',
    sizeBytes: MAX_AUDIO_BYTES + 1
  });
  assert.strictEqual(result.valid, false);
  assert.ok(result.error.includes('الحجم') || result.error.includes('size'));
});

test('filterDictationsByLanguage filters properly', () => {
  const list = [
    { id: '1', language: 'arabic', title: 'عربي 1' },
    { id: '2', language: 'english', title: 'English 1' },
    { id: '3', language: 'arabic', title: 'عربي 2' }
  ];
  const ar = filterDictationsByLanguage(list, 'arabic');
  assert.strictEqual(ar.length, 2);
  assert.strictEqual(ar[0].id, '1');
  assert.strictEqual(ar[1].id, '3');

  const en = filterDictationsByLanguage(list, 'english');
  assert.strictEqual(en.length, 1);
  assert.strictEqual(en[0].id, '2');
});

test('getPendingMigrations detects language when missing and maps legacy id', () => {
  const legacy = [
    { id: 'c_dict_1', title: 'عربي بدون لغة', text: 'نص إملاء عربي لا يقل عن عشرة أحرف', audioDataUrl: 'data:audio/wav;base64,AAAA' },
    { id: 'c_dict_2', title: 'English with lang', text: 'English text exceeding ten characters length', language: 'english', audioDataUrl: 'data:audio/wav;base64,BBBB' }
  ];

  const pending = getPendingMigrations(legacy);
  assert.strictEqual(pending.length, 2);
  assert.strictEqual(pending[0].language, 'arabic');
  assert.strictEqual(pending[0].legacy_id, 'c_dict_1');
  assert.strictEqual(pending[1].language, 'english');
  assert.strictEqual(pending[1].legacy_id, 'c_dict_2');
});

test('removeMigratedDictation removes item by id', () => {
  const list = [
    { id: '1', title: 'One' },
    { id: '2', title: 'Two' }
  ];
  const updated = removeMigratedDictation(list, '1');
  assert.strictEqual(updated.length, 1);
  assert.strictEqual(updated[0].id, '2');
});

test('decodeDataUrlToUint8Array decodes base64 payload', () => {
  // btoa("RIFFWAVE") = "UklGRldBVkU="
  const dataUrl = 'data:audio/wav;base64,UklGRldBVkU=';
  const bytes = decodeDataUrlToUint8Array(dataUrl);
  assert.strictEqual(bytes.length, 8);
  assert.strictEqual(String.fromCharCode(...bytes), 'RIFFWAVE');
});

test('encodeDictationPayload frames 4-byte length + JSON + audio', () => {
  const meta = { title: 'Test Title', text: 'Test text with length > 10', language: 'english' };
  const audioBytes = new Uint8Array([1, 2, 3, 4, 5]);

  const payload = encodeDictationPayload(meta, audioBytes);
  const view = new DataView(payload.buffer, payload.byteOffset, payload.byteLength);
  const metaLen = view.getUint32(0, false); // big endian

  const metaSlice = payload.slice(4, 4 + metaLen);
  const decodedMeta = JSON.parse(new TextDecoder().decode(metaSlice));
  assert.strictEqual(decodedMeta.title, meta.title);
  assert.strictEqual(decodedMeta.language, meta.language);

  const audioSlice = payload.slice(4 + metaLen);
  assert.deepStrictEqual(Array.from(audioSlice), [1, 2, 3, 4, 5]);
});
