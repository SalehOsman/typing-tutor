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
  escapeHtml,
  renderDictationDropdownItemHtml,
  renderCustomDictationRowHtml,
  renderCustomArticleRowHtml,
  renderTraineeCardHtml,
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

test('validateDictationInput rejects short title with ERR_TITLE_TOO_SHORT', () => {
  const result = validateDictationInput({
    title: ' a ',
    text: 'A valid text that is longer than ten characters',
    language: 'english',
    sizeBytes: 1000
  });
  assert.strictEqual(result.valid, false);
  assert.strictEqual(result.code, 'ERR_TITLE_TOO_SHORT');
});

test('validateDictationInput rejects short text with ERR_TEXT_TOO_SHORT', () => {
  const result = validateDictationInput({
    title: 'Valid Title',
    text: 'Short',
    language: 'english',
    sizeBytes: 1000
  });
  assert.strictEqual(result.valid, false);
  assert.strictEqual(result.code, 'ERR_TEXT_TOO_SHORT');
});

test('validateDictationInput rejects invalid language with ERR_INVALID_LANGUAGE', () => {
  const result = validateDictationInput({
    title: 'Valid Title',
    text: 'A valid text that is longer than ten characters',
    language: 'spanish',
    sizeBytes: 1000
  });
  assert.strictEqual(result.valid, false);
  assert.strictEqual(result.code, 'ERR_INVALID_LANGUAGE');
});

test('validateDictationInput rejects files larger than 20MB with ERR_AUDIO_TOO_LARGE', () => {
  const result = validateDictationInput({
    title: 'Valid Title',
    text: 'A valid text that is longer than ten characters',
    language: 'arabic',
    sizeBytes: MAX_AUDIO_BYTES + 1
  });
  assert.strictEqual(result.valid, false);
  assert.strictEqual(result.code, 'ERR_AUDIO_TOO_LARGE');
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

test('escapeHtml escapes dangerous HTML characters (<, >, &, ", \')', () => {
  assert.strictEqual(
    escapeHtml('<script>alert("XSS" & \'test\')</script>'),
    '&lt;script&gt;alert(&quot;XSS&quot; &amp; &#39;test&#39;)&lt;/script&gt;'
  );
  assert.strictEqual(escapeHtml(null), '');
  assert.strictEqual(escapeHtml(undefined), '');
  assert.strictEqual(escapeHtml(12345), '12345');
});

test('removeMigratedDictation removes item by legacy_id when id differs', () => {
  const list = [
    { id: 'new_id_1', legacy_id: 'legacy_123', title: 'One' },
    { id: 'new_id_2', legacy_id: 'legacy_456', title: 'Two' }
  ];
  const updated = removeMigratedDictation(list, 'legacy_123');
  assert.strictEqual(updated.length, 1);
  assert.strictEqual(updated[0].id, 'new_id_2');
});

test('decodeDataUrlToUint8Array decodes via atob fallback without Buffer', () => {
  const origBuffer = globalThis.Buffer;
  try {
    globalThis.Buffer = undefined;
    const dataUrl = 'data:audio/wav;base64,UklGRldBVkU=';
    const bytes = decodeDataUrlToUint8Array(dataUrl);
    assert.strictEqual(bytes.length, 8);
    assert.strictEqual(String.fromCharCode(...bytes), 'RIFFWAVE');
  } finally {
    globalThis.Buffer = origBuffer;
  }
});

test('decodeDataUrlToUint8Array handles malformed base64 safely without throwing', () => {
  const origBuffer = globalThis.Buffer;
  try {
    globalThis.Buffer = undefined;
    const malformed = 'data:audio/wav;base64,!!!NOT_VALID_BASE64###';
    const bytes = decodeDataUrlToUint8Array(malformed);
    assert.strictEqual(bytes.length, 0);
  } finally {
    globalThis.Buffer = origBuffer;
  }
});

test('pure HTML rendering helpers escape XSS payload and omit inline onclick handlers', () => {
  const xssPayload = '<img src=x onerror=alert(1)>';
  const sampleId = 'dict_test_123';

  // 1. Dictation dropdown item HTML
  const dropdownHtml = renderDictationDropdownItemHtml({
    id: sampleId,
    title: xssPayload
  }, 0, false);
  assert.ok(!dropdownHtml.includes('<img'));
  assert.ok(!dropdownHtml.includes('onclick'));
  assert.ok(dropdownHtml.includes('&lt;img src=x onerror=alert(1)&gt;'));
  assert.ok(dropdownHtml.includes('data-dictation-id="dict_test_123"'));

  // 2. Custom dictation settings row HTML
  const customDictRowHtml = renderCustomDictationRowHtml({
    id: sampleId,
    title: xssPayload,
    language: 'arabic',
    size_bytes: 2048
  });
  assert.ok(!customDictRowHtml.includes('<img'));
  assert.ok(!customDictRowHtml.includes('onclick'));
  assert.ok(customDictRowHtml.includes('&lt;img src=x onerror=alert(1)&gt;'));
  assert.ok(customDictRowHtml.includes('data-dictation-id="dict_test_123"'));

  // 3. Custom article settings row HTML
  const customArtRowHtml = renderCustomArticleRowHtml({
    id: 'art_123',
    title: xssPayload,
    category: '<script>alert(3)</script>'
  });
  assert.ok(!customArtRowHtml.includes('<img'));
  assert.ok(!customArtRowHtml.includes('<script'));
  assert.ok(!customArtRowHtml.includes('onclick'));
  assert.ok(customArtRowHtml.includes('&lt;img src=x onerror=alert(1)&gt;'));
  assert.ok(customArtRowHtml.includes('data-article-id="art_123"'));

  // 4. Trainee card HTML
  const traineeCardHtml = renderTraineeCardHtml({
    name: xssPayload,
    level: 'مبتدئ',
    target_wpm: 40,
    history: []
  }, false, 2);
  assert.ok(!traineeCardHtml.includes('<img'));
  assert.ok(!traineeCardHtml.includes('onclick'));
  assert.ok(traineeCardHtml.includes('&lt;img src=x onerror=alert(1)&gt;'));
  assert.ok(traineeCardHtml.includes(`data-trainee-name="${escapeHtml(xssPayload)}"`));
});
