use std::fs;
use std::path::PathBuf;
use std::time::{SystemTime, UNIX_EPOCH};
use typing_tutor::dictations::{DictationError, DictationStore, MAX_AUDIO_BYTES};

fn temp_dictations_dir(name: &str) -> PathBuf {
    let nanos = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap()
        .as_nanos();
    let dir = std::env::temp_dir().join(format!("typing_tutor_test_{}_{}", name, nanos));
    let _ = fs::create_dir_all(&dir);
    dir
}

// Helper audio signatures
fn sample_wav() -> Vec<u8> {
    let mut bytes = vec![0u8; 44];
    bytes[0..4].copy_from_slice(b"RIFF");
    bytes[8..12].copy_from_slice(b"WAVE");
    bytes
}

fn sample_mp3_id3() -> Vec<u8> {
    let mut bytes = vec![0u8; 32];
    bytes[0..3].copy_from_slice(b"ID3");
    bytes
}

fn sample_mp3_sync() -> Vec<u8> {
    let mut bytes = vec![0u8; 32];
    bytes[0] = 0xFF;
    bytes[1] = 0xFB; // frame sync: 1111 1111 1111 1011 (MPEG layer 3)
    bytes
}

fn sample_ogg() -> Vec<u8> {
    let mut bytes = vec![0u8; 32];
    bytes[0..4].copy_from_slice(b"OggS");
    bytes
}

fn sample_webm() -> Vec<u8> {
    let mut bytes = vec![0u8; 32];
    bytes[0..4].copy_from_slice(&[0x1A, 0x45, 0xDF, 0xA3]);
    bytes
}

#[test]
fn test_dictation_store_open_empty_dir() {
    let dir = temp_dictations_dir("open_empty");
    let store = DictationStore::open(&dir).expect("Store should open");
    assert!(store.list().is_empty());
    let _ = fs::remove_dir_all(dir);
}

#[test]
fn test_dictation_store_add_and_list_newest_first() {
    let dir = temp_dictations_dir("add_list");
    let mut store = DictationStore::open(&dir).expect("Store should open");

    let e1 = store
        .add("First Dictation", "First sample text for typing practice", "english", &sample_wav())
        .expect("Add 1 should succeed");
    let e2 = store
        .add("Second Dictation", "Second sample text for typing practice", "arabic", &sample_ogg())
        .expect("Add 2 should succeed");

    let list = store.list();
    assert_eq!(list.len(), 2);
    // Newest first
    assert_eq!(list[0].id, e2.id);
    assert_eq!(list[1].id, e1.id);

    let _ = fs::remove_dir_all(dir);
}

#[test]
fn test_dictation_store_detects_wav() {
    let dir = temp_dictations_dir("detect_wav");
    let mut store = DictationStore::open(&dir).unwrap();
    let entry = store
        .add("Wav Test", "Sample text with ten or more characters", "english", &sample_wav())
        .unwrap();
    assert_eq!(entry.mime, "audio/wav");
    assert!(entry.file_name.ends_with(".wav"));
    let _ = fs::remove_dir_all(dir);
}

#[test]
fn test_dictation_store_detects_mp3_id3() {
    let dir = temp_dictations_dir("detect_mp3_id3");
    let mut store = DictationStore::open(&dir).unwrap();
    let entry = store
        .add("MP3 ID3 Test", "Sample text with ten or more characters", "english", &sample_mp3_id3())
        .unwrap();
    assert_eq!(entry.mime, "audio/mpeg");
    assert!(entry.file_name.ends_with(".mp3"));
    let _ = fs::remove_dir_all(dir);
}

#[test]
fn test_dictation_store_detects_mp3_sync() {
    let dir = temp_dictations_dir("detect_mp3_sync");
    let mut store = DictationStore::open(&dir).unwrap();
    let entry = store
        .add("MP3 Sync Test", "Sample text with ten or more characters", "english", &sample_mp3_sync())
        .unwrap();
    assert_eq!(entry.mime, "audio/mpeg");
    assert!(entry.file_name.ends_with(".mp3"));
    let _ = fs::remove_dir_all(dir);
}

#[test]
fn test_dictation_store_detects_ogg() {
    let dir = temp_dictations_dir("detect_ogg");
    let mut store = DictationStore::open(&dir).unwrap();
    let entry = store
        .add("OGG Test", "Sample text with ten or more characters", "english", &sample_ogg())
        .unwrap();
    assert_eq!(entry.mime, "audio/ogg");
    assert!(entry.file_name.ends_with(".ogg"));
    let _ = fs::remove_dir_all(dir);
}

#[test]
fn test_dictation_store_detects_webm() {
    let dir = temp_dictations_dir("detect_webm");
    let mut store = DictationStore::open(&dir).unwrap();
    let entry = store
        .add("WebM Test", "Sample text with ten or more characters", "arabic", &sample_webm())
        .unwrap();
    assert_eq!(entry.mime, "audio/webm");
    assert!(entry.file_name.ends_with(".webm"));
    let _ = fs::remove_dir_all(dir);
}

#[test]
fn test_dictation_store_rejects_unsupported_audio() {
    let dir = temp_dictations_dir("reject_unsupported");
    let mut store = DictationStore::open(&dir).unwrap();
    let bogus = b"THIS IS NOT AUDIO CONTENT AT ALL";
    let res = store.add("Bogus Test", "Valid sample text of length 10+", "english", bogus);
    match res {
        Err(DictationError::UnsupportedAudio) => {}
        other => panic!("Expected UnsupportedAudio, got: {:?}", other),
    }
    assert!(store.list().is_empty());
    let _ = fs::remove_dir_all(dir);
}

#[test]
fn test_dictation_store_rejects_too_large_audio() {
    let dir = temp_dictations_dir("reject_large");
    let mut store = DictationStore::open(&dir).unwrap();
    // Construct bytes larger than 20MB:
    let large_len = (MAX_AUDIO_BYTES + 1) as usize;
    // Just create a zero-length slice simulation or allocation
    let mut large_bytes = vec![0u8; 1024];
    large_bytes[0..4].copy_from_slice(b"RIFF");
    large_bytes[8..12].copy_from_slice(b"WAVE");
    large_bytes.resize(large_len, 0);

    let res = store.add("Large Test", "Valid sample text of length 10+", "english", &large_bytes);
    match res {
        Err(DictationError::TooLarge) => {}
        other => panic!("Expected TooLarge, got: {:?}", other),
    }
    assert!(store.list().is_empty());
    let _ = fs::remove_dir_all(dir);
}

#[test]
fn test_dictation_store_rejects_short_title() {
    let dir = temp_dictations_dir("short_title");
    let mut store = DictationStore::open(&dir).unwrap();
    let res = store.add(" a", "Valid sample text of length 10+", "english", &sample_wav());
    match res {
        Err(DictationError::InvalidInput(_)) => {}
        other => panic!("Expected InvalidInput for short title, got: {:?}", other),
    }
    assert!(store.list().is_empty());
    let _ = fs::remove_dir_all(dir);
}

#[test]
fn test_dictation_store_rejects_short_text() {
    let dir = temp_dictations_dir("short_text");
    let mut store = DictationStore::open(&dir).unwrap();
    let res = store.add("Valid Title", "Short", "english", &sample_wav());
    match res {
        Err(DictationError::InvalidInput(_)) => {}
        other => panic!("Expected InvalidInput for short text, got: {:?}", other),
    }
    assert!(store.list().is_empty());
    let _ = fs::remove_dir_all(dir);
}

#[test]
fn test_dictation_store_rejects_invalid_language() {
    let dir = temp_dictations_dir("invalid_lang");
    let mut store = DictationStore::open(&dir).unwrap();
    let res = store.add("Valid Title", "Valid sample text with length >= 10", "french", &sample_wav());
    match res {
        Err(DictationError::InvalidInput(_)) => {}
        other => panic!("Expected InvalidInput for invalid language, got: {:?}", other),
    }
    assert!(store.list().is_empty());
    let _ = fs::remove_dir_all(dir);
}

#[test]
fn test_dictation_store_normalises_language_to_lowercase() {
    let dir = temp_dictations_dir("norm_lang");
    let mut store = DictationStore::open(&dir).unwrap();
    let entry = store
        .add("Valid Title", "Valid sample text with length >= 10", "  ArAbiC  ", &sample_wav())
        .expect("Mixed case should succeed");
    assert_eq!(entry.language, "arabic");
    let _ = fs::remove_dir_all(dir);
}

#[test]
fn test_dictation_store_id_charset_is_safe() {
    let dir = temp_dictations_dir("charset_id");
    let mut store = DictationStore::open(&dir).unwrap();
    let entry = store
        .add("Title", "Sample text with ten or more characters", "english", &sample_wav())
        .unwrap();
    assert!(!entry.id.is_empty());
    for c in entry.id.chars() {
        assert!(
            c.is_ascii_lowercase() || c.is_ascii_digit() || c == '_',
            "Id contains invalid char '{}': {}",
            c,
            entry.id
        );
    }
    let _ = fs::remove_dir_all(dir);
}

#[test]
fn test_dictation_store_audio_path_known_and_unknown() {
    let dir = temp_dictations_dir("audio_path");
    let mut store = DictationStore::open(&dir).unwrap();
    let entry = store
        .add("Title", "Sample text with ten or more characters", "english", &sample_wav())
        .unwrap();

    let path = store.audio_path(&entry.id);
    assert!(path.is_some());
    assert!(path.unwrap().exists());

    // Unknown id
    assert!(store.audio_path("unknown_id").is_none());
    // Path traversal attempt
    assert!(store.audio_path("../etc/passwd").is_none());

    let _ = fs::remove_dir_all(dir);
}

#[test]
fn test_dictation_store_delete_removes_entry_and_audio_file() {
    let dir = temp_dictations_dir("delete_entry");
    let mut store = DictationStore::open(&dir).unwrap();
    let entry = store
        .add("Title", "Sample text with ten or more characters", "english", &sample_wav())
        .unwrap();

    let audio_file = dir.join(&entry.file_name);
    assert!(audio_file.exists());

    let deleted = store.delete(&entry.id).unwrap();
    assert!(deleted);
    assert!(store.list().is_empty());
    assert!(!audio_file.exists());

    let _ = fs::remove_dir_all(dir);
}

#[test]
fn test_dictation_store_delete_unknown_returns_false() {
    let dir = temp_dictations_dir("delete_unknown");
    let mut store = DictationStore::open(&dir).unwrap();
    let res = store.delete("non_existent").unwrap();
    assert!(!res);
    let _ = fs::remove_dir_all(dir);
}

#[test]
fn test_dictation_store_corrupted_index_quarantine() {
    let dir = temp_dictations_dir("corrupt_index");
    let index_file = dir.join("index.json");
    fs::write(&index_file, "INVALID JSON CONTENT").unwrap();

    // Also write a dummy audio file
    let audio_file = dir.join("some_audio.wav");
    fs::write(&audio_file, b"sample audio bytes").unwrap();

    let store = DictationStore::open(&dir).expect("Store should open even with corrupt index");
    assert!(store.list().is_empty());

    // Original index.json should have been renamed to corrupted
    assert!(!index_file.exists());
    let mut quarantined_found = false;
    for entry in fs::read_dir(&dir).unwrap().flatten() {
        let name = entry.file_name().to_string_lossy().to_string();
        if name.starts_with("index.json.corrupted.") {
            quarantined_found = true;
            let content = fs::read_to_string(entry.path()).unwrap();
            assert_eq!(content, "INVALID JSON CONTENT");
        }
    }
    assert!(quarantined_found, "Quarantined file must exist");
    // No audio file deleted
    assert!(audio_file.exists(), "Audio file must NOT be deleted");

    let _ = fs::remove_dir_all(dir);
}

#[test]
fn test_dictation_store_atomic_index_persistence() {
    let dir = temp_dictations_dir("atomic_persist");
    {
        let mut store = DictationStore::open(&dir).unwrap();
        store
            .add("Title 1", "Sample text with ten or more characters", "english", &sample_wav())
            .unwrap();
    }
    // Re-open from disk
    let store2 = DictationStore::open(&dir).unwrap();
    assert_eq!(store2.list().len(), 1);
    assert_eq!(store2.list()[0].title, "Title 1");

    let _ = fs::remove_dir_all(dir);
}

#[test]
fn test_dictation_store_migration_deduplication() {
    let dir = temp_dictations_dir("dedup");
    let mut store = DictationStore::open(&dir).unwrap();
    let e1 = store
        .add_with_legacy_id(
            "Migrated",
            "Sample text with ten or more characters",
            "arabic",
            &sample_wav(),
            Some("legacy_123".to_string()),
        )
        .unwrap();

    // Calling again with the same legacy_id should return existing entry without creating duplicate
    let e2 = store
        .add_with_legacy_id(
            "Migrated Again",
            "Sample text with ten or more characters",
            "arabic",
            &sample_wav(),
            Some("legacy_123".to_string()),
        )
        .unwrap();

    assert_eq!(e1.id, e2.id);
    assert_eq!(store.list().len(), 1);

    let _ = fs::remove_dir_all(dir);
}
