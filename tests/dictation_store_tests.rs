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

#[cfg(windows)]
use std::os::windows::fs::OpenOptionsExt;
#[cfg(windows)]
const FILE_SHARE_READ: u32 = 1;

#[test]
fn test_dictation_store_open_read_io_error_opens_read_only_without_quarantine() {
    let dir = temp_dictations_dir("read_io_error");
    let index_file = dir.join("index.json");
    fs::write(&index_file, r#"[{"id":"dict_1","title":"Test","text":"Valid text here","language":"arabic","file_name":"dict_1.wav","mime":"audio/wav","size_bytes":44,"created_at":"2026-11-07T10:00:00Z"}]"#).unwrap();

    // Lock index.json with share_mode 0 to prevent reading
    #[cfg(windows)]
    let _locked = fs::OpenOptions::new()
        .read(true)
        .write(true)
        .share_mode(0)
        .open(&index_file)
        .expect("Lock index.json");

    let store = DictationStore::open(&dir).expect("Store should open in read-only mode");
    assert!(store.is_read_only(), "Store must be read-only on read I/O error");
    assert!(store.list().is_empty(), "Store must be empty on read I/O error");

    // Must NOT quarantine valid file on transient read I/O error
    let mut quarantined_count = 0;
    for entry in fs::read_dir(&dir).unwrap().flatten() {
        if entry.file_name().to_string_lossy().starts_with("index.json.corrupted.") {
            quarantined_count += 1;
        }
    }
    assert_eq!(quarantined_count, 0, "No quarantine file must be created on transient read I/O error");

    #[cfg(windows)]
    drop(_locked);
    let _ = fs::remove_dir_all(dir);
}

#[test]
fn test_dictation_store_open_parse_error_quarantine_failure_opens_read_only() {
    let dir = temp_dictations_dir("quarantine_fail");
    let index_file = dir.join("index.json");
    fs::write(&index_file, "NOT_VALID_JSON{{{").unwrap();

    // Lock file with FILE_SHARE_READ: readable so parse fails, but cannot rename/quarantine
    #[cfg(windows)]
    let _locked = fs::OpenOptions::new()
        .read(true)
        .share_mode(FILE_SHARE_READ)
        .open(&index_file)
        .expect("Lock index.json");

    let store = DictationStore::open(&dir).expect("Store should open in read-only mode on quarantine rename failure");
    assert!(store.is_read_only(), "Store must be read-only when quarantine rename fails");

    #[cfg(windows)]
    drop(_locked);
    let _ = fs::remove_dir_all(dir);
}

#[test]
fn test_dictation_store_read_only_refuses_add_and_delete() {
    let dir = temp_dictations_dir("ro_refuse");
    let index_file = dir.join("index.json");
    fs::write(&index_file, "NOT_VALID_JSON{{{").unwrap();

    #[cfg(windows)]
    let _locked = fs::OpenOptions::new()
        .read(true)
        .share_mode(FILE_SHARE_READ)
        .open(&index_file)
        .expect("Lock index.json");

    let mut store = DictationStore::open(&dir).unwrap();
    assert!(store.is_read_only());

    let add_res = store.add("Test Title", "Valid text longer than ten characters", "arabic", &sample_wav());
    assert!(add_res.is_err(), "add must fail when store is read-only");
    match add_res {
        Err(DictationError::ReadOnly) => {}
        other => panic!("Expected DictationError::ReadOnly, got {:?}", other),
    }

    let del_res = store.delete("some_id");
    assert!(del_res.is_err(), "delete must fail when store is read-only");

    #[cfg(windows)]
    drop(_locked);
    let _ = fs::remove_dir_all(dir);
}

#[test]
fn test_dictation_store_drops_invalid_id_and_file_name_on_load() {
    let dir = temp_dictations_dir("drop_invalid");
    let index_file = dir.join("index.json");

    // Write index with one valid entry, one with path traversal file_name, and one with invalid id
    let content = r#"[
        {
            "id": "valid_entry_1",
            "title": "Valid Entry",
            "text": "Valid text with ten or more characters",
            "language": "arabic",
            "file_name": "valid_entry_1.wav",
            "mime": "audio/wav",
            "size_bytes": 44,
            "created_at": "2026-11-07T10:00:00Z"
        },
        {
            "id": "traversal_entry",
            "title": "Traversal",
            "text": "Valid text with ten or more characters",
            "language": "arabic",
            "file_name": "../../traversal.wav",
            "mime": "audio/wav",
            "size_bytes": 44,
            "created_at": "2026-11-07T10:00:00Z"
        },
        {
            "id": "bad/id/entry",
            "title": "Bad Id",
            "text": "Valid text with ten or more characters",
            "language": "arabic",
            "file_name": "bad_id.wav",
            "mime": "audio/wav",
            "size_bytes": 44,
            "created_at": "2026-11-07T10:00:00Z"
        }
    ]"#;
    fs::write(&index_file, content).unwrap();

    let store = DictationStore::open(&dir).expect("Store should open");
    let list = store.list();
    assert_eq!(list.len(), 1, "Only the valid entry should be kept");
    assert_eq!(list[0].id, "valid_entry_1");

    assert!(store.audio_path("traversal_entry").is_none());
    assert!(store.audio_path("bad/id/entry").is_none());

    let _ = fs::remove_dir_all(dir);
}

#[test]
fn test_dictation_store_delete_failure_on_index_save_preserves_audio_file() {
    let dir = temp_dictations_dir("del_fail");
    let mut store = DictationStore::open(&dir).unwrap();
    let entry = store
        .add("Delete Fail", "Sample text with ten or more characters", "english", &sample_wav())
        .unwrap();

    let audio_file = dir.join(&entry.file_name);
    assert!(audio_file.exists(), "Audio file must exist");

    // Lock index.json with FILE_SHARE_READ so save_index_atomic (destination replacement) will fail
    let index_file = dir.join("index.json");
    #[cfg(windows)]
    let _locked = fs::OpenOptions::new()
        .read(true)
        .share_mode(FILE_SHARE_READ)
        .open(&index_file)
        .expect("Lock index.json");

    let del_res = store.delete(&entry.id);
    assert!(del_res.is_err(), "delete should fail when atomic index save fails");

    // Invariant: audio file must STILL exist, entry must be restored in store
    assert!(audio_file.exists(), "Audio file must NOT be deleted when index save fails");
    assert_eq!(store.list().len(), 1, "Entry must be restored in store");

    #[cfg(windows)]
    drop(_locked);
    let _ = fs::remove_dir_all(dir);
}

#[test]
fn test_dictation_store_created_at_is_iso8601() {
    let dir = temp_dictations_dir("iso8601");
    let mut store = DictationStore::open(&dir).unwrap();
    let entry = store
        .add("ISO Test", "Sample text with ten or more characters", "english", &sample_wav())
        .unwrap();

    // Verify format: YYYY-MM-DDTHH:MM:SSZ
    let parts: Vec<&str> = entry.created_at.split('T').collect();
    assert_eq!(parts.len(), 2, "created_at must contain 'T'");
    let date_parts: Vec<&str> = parts[0].split('-').collect();
    assert_eq!(date_parts.len(), 3, "Date part must be YYYY-MM-DD");
    assert!(parts[1].ends_with('Z'), "Time part must end with 'Z'");

    let _ = fs::remove_dir_all(dir);
}

#[test]
fn test_dictation_store_detects_m4a_and_reloads() {
    let dir = temp_dictations_dir("detect_m4a");
    let mut m4a = vec![0u8; 32];
    m4a[0..4].copy_from_slice(&24u32.to_be_bytes());
    m4a[4..8].copy_from_slice(b"ftyp");
    m4a[8..12].copy_from_slice(b"M4A ");

    {
        let mut store = DictationStore::open(&dir).unwrap();
        let entry = store
            .add("M4A Test", "Sample text with ten or more characters", "arabic", &m4a)
            .unwrap();
        assert_eq!(entry.mime, "audio/mp4");
        assert!(entry.file_name.ends_with(".m4a"));
    }

    let reopened = DictationStore::open(&dir).unwrap();
    assert_eq!(reopened.list().len(), 1);
    assert_eq!(reopened.list()[0].mime, "audio/mp4");
    assert!(reopened.list()[0].file_name.ends_with(".m4a"));

    let _ = fs::remove_dir_all(dir);
}

#[test]
fn test_dictation_store_creates_index_bak_and_recovers_from_missing_or_corrupt_index() {
    let dir = temp_dictations_dir("index_bak_recovery");
    {
        let mut store = DictationStore::open(&dir).unwrap();
        store
            .add("First Dict", "First sample text with ten chars", "arabic", &sample_wav())
            .unwrap();
        store
            .add("Second Dict", "Second sample text with ten chars", "english", &sample_wav())
            .unwrap();
    }

    let index_path = dir.join("index.json");
    let bak_path = dir.join("index.json.bak");
    assert!(index_path.exists());
    assert!(bak_path.exists(), "Second save must create index.json.bak");

    // 1. Corrupt index.json -> quarantined, recovered from .bak cleanly without losing entries
    fs::write(&index_path, "{BROKEN_JSON").unwrap();
    let recovered = DictationStore::open(&dir).unwrap();
    assert!(!recovered.is_read_only());
    assert!(
        !recovered.list().is_empty(),
        "Recovered store must contain entries from index.json.bak"
    );
    assert!(recovered.list().iter().any(|e| e.title == "First Dict"));

    // 2. Delete index.json completely -> recovers from index.json.bak
    let _ = fs::remove_file(&index_path);
    let recovered2 = DictationStore::open(&dir).unwrap();
    assert!(!recovered2.list().is_empty());

    let _ = fs::remove_dir_all(dir);
}

