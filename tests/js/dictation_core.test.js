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
  normalizePlaybackRate,
  mergeDictationLists,
  MAX_AUDIO_BYTES
} = require('../../assets/ui/dictation-core.js');
const fs = require('node:fs');
const path = require('node:path');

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

/* ==========================================================================
   FEAT-21: Playback Speed & Sample Dictations Tests
   ========================================================================== */

test('test_normalize_playback_rate_exact_values: returns exact allowed values', () => {
  assert.strictEqual(typeof normalizePlaybackRate, 'function', 'normalizePlaybackRate must be exported');
  assert.strictEqual(normalizePlaybackRate(1), 1);
  assert.strictEqual(normalizePlaybackRate(0.9), 0.9);
  assert.strictEqual(normalizePlaybackRate(0.8), 0.8);
  assert.strictEqual(normalizePlaybackRate(0.75), 0.75);
});

test('test_normalize_playback_rate_nearest_and_clamps: finds nearest allowed and clamps bounds', () => {
  assert.strictEqual(typeof normalizePlaybackRate, 'function');
  assert.strictEqual(normalizePlaybackRate(1.2), 1);
  assert.strictEqual(normalizePlaybackRate(0.98), 1);
  assert.strictEqual(normalizePlaybackRate(0.92), 0.9);
  assert.strictEqual(normalizePlaybackRate(0.82), 0.8);
  assert.strictEqual(normalizePlaybackRate(0.76), 0.75);
  assert.strictEqual(normalizePlaybackRate(0.5), 0.75);
  assert.strictEqual(normalizePlaybackRate(0.01), 0.75);
});

test('test_normalize_playback_rate_invalid_and_error_paths: handles invalid inputs safely with fallback 1', () => {
  assert.strictEqual(typeof normalizePlaybackRate, 'function');
  assert.strictEqual(normalizePlaybackRate(NaN), 1);
  assert.strictEqual(normalizePlaybackRate(null), 1);
  assert.strictEqual(normalizePlaybackRate(undefined), 1);
  assert.strictEqual(normalizePlaybackRate('0.8'), 1);
  assert.strictEqual(normalizePlaybackRate(0), 1);
  assert.strictEqual(normalizePlaybackRate(-0.5), 1);
  assert.strictEqual(normalizePlaybackRate({}), 1);
});

test('test_merge_dictation_lists_samples_first_with_badges: puts samples first with isSample true, then user dictations', () => {
  assert.strictEqual(typeof mergeDictationLists, 'function', 'mergeDictationLists must be exported');
  const samples = [
    { id: 'ar-s1', language: 'arabic', title: 'عينة 1', file: 'ar-s1.mp3' },
    { id: 'en-s1', language: 'english', title: 'Sample 1', file: 'en-s1.mp3' }
  ];
  const userDicts = [
    { id: 'u1', language: 'arabic', title: 'مستخدم 1', created_at: '2026-11-01T10:00:00Z' },
    { id: 'u2', language: 'arabic', title: 'مستخدم 2', created_at: '2026-11-02T10:00:00Z' }
  ];

  const merged = mergeDictationLists(samples, userDicts, 'arabic', true);
  assert.strictEqual(merged.length, 3);
  // Sample first
  assert.strictEqual(merged[0].id, 'ar-s1');
  assert.strictEqual(merged[0].isSample, true);
  // User dictations newest first (u2 was created after u1)
  assert.strictEqual(merged[1].id, 'u2');
  assert.strictEqual(merged[1].isSample, false);
  assert.strictEqual(merged[2].id, 'u1');
  assert.strictEqual(merged[2].isSample, false);
});

test('test_merge_dictation_lists_show_samples_false: omits samples when showSamples is false', () => {
  const samples = [
    { id: 'ar-s1', language: 'arabic', title: 'عينة 1' }
  ];
  const userDicts = [
    { id: 'u1', language: 'arabic', title: 'مستخدم 1', created_at: '2026-11-01T10:00:00Z' }
  ];

  const merged = mergeDictationLists(samples, userDicts, 'arabic', false);
  assert.strictEqual(merged.length, 1);
  assert.strictEqual(merged[0].id, 'u1');
  assert.strictEqual(merged[0].isSample, false);
});

test('test_merge_dictation_lists_language_filtering: filters strictly by trainingLanguage', () => {
  const samples = [
    { id: 'ar-s1', language: 'arabic', title: 'عينة 1' },
    { id: 'en-s1', language: 'english', title: 'Sample 1' }
  ];
  const userDicts = [
    { id: 'u1', language: 'arabic', title: 'مستخدم عربي' },
    { id: 'u2', language: 'english', title: 'English User' }
  ];

  const arMerged = mergeDictationLists(samples, userDicts, 'arabic', true);
  assert.strictEqual(arMerged.length, 2);
  assert.strictEqual(arMerged[0].id, 'ar-s1');
  assert.strictEqual(arMerged[1].id, 'u1');

  const enMerged = mergeDictationLists(samples, userDicts, 'english', true);
  assert.strictEqual(enMerged.length, 2);
  assert.strictEqual(enMerged[0].id, 'en-s1');
  assert.strictEqual(enMerged[1].id, 'u2');
});

test('test_merge_dictation_lists_invalid_inputs_error_path: handles null/undefined/empty gracefully', () => {
  assert.deepStrictEqual(mergeDictationLists(null, null, 'arabic', true), []);
  assert.deepStrictEqual(mergeDictationLists(undefined, undefined, 'arabic', false), []);
  assert.deepStrictEqual(mergeDictationLists([], [], 'arabic', true), []);
  assert.deepStrictEqual(mergeDictationLists('not-array', 123, 'arabic', true), []);
});

test('test_samples_json_validity_and_audio_files_exist: validates schema, texts, and physical files', () => {
  const samplesJsonPath = path.resolve(__dirname, '../../assets/ui/dictation-samples/samples.json');
  assert.ok(fs.existsSync(samplesJsonPath), 'samples.json must exist');
  const raw = fs.readFileSync(samplesJsonPath, 'utf8');
  const samples = JSON.parse(raw);
  assert.ok(Array.isArray(samples), 'samples.json must contain an array');
  assert.strictEqual(samples.length, 2, 'samples.json must contain exactly 2 sample dictations');

  const sampleDir = path.dirname(samplesJsonPath);

  for (const s of samples) {
    assert.ok(typeof s.id === 'string' && s.id.length > 0, `id must be non-empty string in ${s.id}`);
    assert.ok(s.language === 'arabic' || s.language === 'english', `language must be arabic or english in ${s.id}`);
    assert.ok(typeof s.title === 'string' && s.title.trim().length >= 2, `title must be valid in ${s.id}`);
    assert.ok(typeof s.text === 'string' && s.text.trim().length >= 10, `text must be valid in ${s.id}`);
    assert.ok(typeof s.file === 'string' && s.file.length > 0, `file must be valid in ${s.id}`);
    assert.strictEqual(s.mime, 'audio/mpeg', `mime must be audio/mpeg in ${s.id}`);

    // Verify text passes validateDictationInput
    const valResult = validateDictationInput({
      title: s.title,
      text: s.text,
      language: s.language
    });
    assert.strictEqual(valResult.valid, true, `Sample ${s.id} text must pass validateDictationInput`);

    // Verify audio file exists on disk
    const audioPath = path.join(sampleDir, s.file);
    assert.ok(fs.existsSync(audioPath), `Audio file ${s.file} must exist on disk`);
    const stats = fs.statSync(audioPath);
    assert.ok(stats.size > 10000, `Audio file ${s.file} must be non-empty (got ${stats.size} bytes)`);
  }
});

test('test_samples_and_curriculum_are_100_percent_typable: no untypable em-dash or smart punctuation remains', () => {
  const { normalizeExerciseText, matchKeystroke } = require('../../assets/ui/typing-core.js');
  const samplesJsonPath = path.resolve(__dirname, '../../assets/ui/dictation-samples/samples.json');
  const samples = JSON.parse(fs.readFileSync(samplesJsonPath, 'utf8'));

  const isTypableChar = (ch) =>
    ch === '\n' ||
    (ch.length === 1 && ch >= ' ' && ch <= '~') ||
    /^[\u0600-\u06FF]+$/.test(ch);

  for (const s of samples) {
    assert.ok(
      !/[\u2013\u2014\u2018\u2019\u201C\u201D\u2026\u00A0]/.test(s.text),
      `Sample ${s.id} must not rely on untypable typographic punctuation`
    );
    const normalized = normalizeExerciseText(s.text);
    const chars = Array.from(normalized);
    let cursor = 0;
    while (cursor < chars.length) {
      const ch = chars[cursor];
      assert.ok(
        isTypableChar(ch),
        `Sample ${s.id} contains untypable char U+${ch.codePointAt(0).toString(16).toUpperCase()} at index ${cursor}`
      );
      const key = ch === '\n' ? 'Enter' : ch;
      const res = matchKeystroke(chars, cursor, key);
      assert.strictEqual(res.status, 'correct', `Failed matching char '${ch}' in ${s.id} at ${cursor}`);
      cursor += res.advance;
    }
  }
});
