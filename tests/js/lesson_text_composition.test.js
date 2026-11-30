const test = require('node:test');
const assert = require('node:assert/strict');
const typingCore = require('../../assets/ui/typing-core.js');

test('test_obsolete_intensive_mode_helpers_removed_from_typing_core', () => {
  assert.equal(typingCore.composeLessonText, undefined, 'composeLessonText must be removed in 5-exercise model');
  assert.equal(typingCore.hasIntensiveDrill, undefined, 'hasIntensiveDrill must be removed in 5-exercise model');
});

test('test_numpad_mappings_and_code_map_cover_all_keypad_keys_with_right_hand', () => {
  const { NUMPAD_CODE_MAP, NUMPAD_MAPPINGS } = typingCore;
  assert.ok(NUMPAD_CODE_MAP && typeof NUMPAD_CODE_MAP === 'object', 'NUMPAD_CODE_MAP must be exported');
  assert.ok(NUMPAD_MAPPINGS && typeof NUMPAD_MAPPINGS === 'object', 'NUMPAD_MAPPINGS must be exported');

  for (let d = 0; d <= 9; d++) {
    const ch = String(d);
    assert.equal(NUMPAD_CODE_MAP[`Numpad${ch}`], ch);
    assert.ok(NUMPAD_MAPPINGS[ch], `NUMPAD_MAPPINGS must map digit ${ch}`);
    assert.equal(NUMPAD_MAPPINGS[ch].hand, 'right', `Numpad ${ch} must map to right hand`);
  }
  assert.equal(NUMPAD_MAPPINGS['0'].finger, 'thumb');
  assert.equal(NUMPAD_MAPPINGS['4'].finger, 'index');
  assert.equal(NUMPAD_MAPPINGS['5'].finger, 'middle');
  assert.equal(NUMPAD_MAPPINGS['6'].finger, 'ring');
  assert.equal(NUMPAD_MAPPINGS['+'].finger, 'pinky');
  assert.equal(NUMPAD_MAPPINGS['-'].finger, 'pinky');
  assert.equal(NUMPAD_MAPPINGS['*'].finger, 'ring');
  assert.equal(NUMPAD_MAPPINGS['/'].finger, 'middle');
  assert.equal(NUMPAD_MAPPINGS['.'].finger, 'ring');
  assert.equal(NUMPAD_MAPPINGS['\n'].code, 'NumpadEnter');
  assert.equal(NUMPAD_MAPPINGS['\n'].finger, 'pinky');
  assert.equal(NUMPAD_MAPPINGS[' '].code, 'Space');
  assert.equal(NUMPAD_MAPPINGS[' '].finger, 'thumb');
});
