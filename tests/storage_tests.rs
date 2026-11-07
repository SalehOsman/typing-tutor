use std::fs;
use std::path::PathBuf;
use typing_tutor::storage::{prepare_data_dir, APP_DIR_NAME, LEGACY_APP_DIR_NAME, PROFILES_FILE_NAME};

fn unique_temp_dir(suffix: &str) -> PathBuf {
    let dir = std::env::temp_dir().join(format!("tt_storage_test_{}_{}", suffix, std::process::id()));
    let _ = fs::remove_dir_all(&dir);
    fs::create_dir_all(&dir).expect("Failed to create test temp dir");
    dir
}

#[test]
fn test_prepare_data_dir_creates_new_dir_when_neither_exists() {
    let appdata = unique_temp_dir("neither_exists");
    let result = prepare_data_dir(&appdata);
    assert!(result.is_ok(), "prepare_data_dir should succeed when neither exists");

    let target_dir = result.unwrap();
    assert_eq!(target_dir, appdata.join(APP_DIR_NAME));
    assert!(target_dir.exists(), "Target directory must exist");
    assert!(!target_dir.join(PROFILES_FILE_NAME).exists(), "profiles.json should not exist yet");

    let _ = fs::remove_dir_all(&appdata);
}

#[test]
fn test_prepare_data_dir_migrates_legacy_profiles_byte_identical() {
    let appdata = unique_temp_dir("migrate_legacy");
    let legacy_dir = appdata.join(LEGACY_APP_DIR_NAME);
    fs::create_dir_all(&legacy_dir).unwrap();

    let legacy_file = legacy_dir.join(PROFILES_FILE_NAME);
    let sample_payload = b"{\"active_user\": \"\xd8\xb3\xd8\xa7\xd8\xb1\xd8\xa9\", \"profiles\": []}\r\n";
    fs::write(&legacy_file, sample_payload).unwrap();

    let result = prepare_data_dir(&appdata);
    assert!(result.is_ok(), "Migration should succeed");

    let target_dir = result.unwrap();
    assert_eq!(target_dir, appdata.join(APP_DIR_NAME));

    let target_file = target_dir.join(PROFILES_FILE_NAME);
    assert!(target_file.exists(), "Target profiles.json must be created");

    let migrated_bytes = fs::read(&target_file).unwrap();
    assert_eq!(migrated_bytes, sample_payload, "Migrated file must be byte-identical");

    let _ = fs::remove_dir_all(&appdata);
}

#[test]
fn test_prepare_data_dir_never_overwrites_existing_new_profiles() {
    let appdata = unique_temp_dir("never_overwrite");
    let legacy_dir = appdata.join(LEGACY_APP_DIR_NAME);
    fs::create_dir_all(&legacy_dir).unwrap();
    let legacy_file = legacy_dir.join(PROFILES_FILE_NAME);
    fs::write(&legacy_file, b"OLD_LEGACY_DATA").unwrap();

    let new_dir = appdata.join(APP_DIR_NAME);
    fs::create_dir_all(&new_dir).unwrap();
    let new_file = new_dir.join(PROFILES_FILE_NAME);
    let existing_new_payload = b"NEW_DATA_ALREADY_EXISTS";
    fs::write(&new_file, existing_new_payload).unwrap();

    let result = prepare_data_dir(&appdata);
    assert!(result.is_ok());

    let target_file = new_dir.join(PROFILES_FILE_NAME);
    let current_bytes = fs::read(&target_file).unwrap();
    assert_eq!(current_bytes, existing_new_payload, "Existing profiles.json must never be overwritten");

    let _ = fs::remove_dir_all(&appdata);
}

#[test]
fn test_prepare_data_dir_never_modifies_or_deletes_legacy_data() {
    let appdata = unique_temp_dir("leave_legacy_untouched");
    let legacy_dir = appdata.join(LEGACY_APP_DIR_NAME);
    fs::create_dir_all(&legacy_dir).unwrap();
    let legacy_file = legacy_dir.join(PROFILES_FILE_NAME);
    let legacy_content = b"LEGACY_MUST_STAY_INTACT";
    fs::write(&legacy_file, legacy_content).unwrap();

    let result = prepare_data_dir(&appdata);
    assert!(result.is_ok());

    assert!(legacy_file.exists(), "Legacy file must never be moved or deleted");
    let read_legacy = fs::read(&legacy_file).unwrap();
    assert_eq!(read_legacy, legacy_content, "Legacy file contents must remain untouched");

    let _ = fs::remove_dir_all(&appdata);
}

#[test]
fn test_prepare_data_dir_copy_failure_leaves_no_partial_file() {
    let appdata = unique_temp_dir("copy_failure");
    let legacy_dir = appdata.join(LEGACY_APP_DIR_NAME);
    fs::create_dir_all(&legacy_dir).unwrap();

    // Create a directory where the file was expected, so fs::copy fails with an I/O error
    let legacy_as_dir = legacy_dir.join(PROFILES_FILE_NAME);
    fs::create_dir(&legacy_as_dir).unwrap();

    let result = prepare_data_dir(&appdata);
    assert!(result.is_err(), "Copying a directory as a file must return an error");

    let target_dir = appdata.join(APP_DIR_NAME);
    let target_file = target_dir.join(PROFILES_FILE_NAME);
    assert!(!target_file.exists(), "No profiles.json must be left behind after failure");

    // Check that no temporary files were left behind in target_dir
    if target_dir.exists() {
        let entries = fs::read_dir(&target_dir).unwrap();
        let tmp_count = entries
            .filter_map(|e| e.ok())
            .filter(|e| e.file_name().to_string_lossy().contains(".tmp"))
            .count();
        assert_eq!(tmp_count, 0, "No partial or temporary files must remain");
    }

    let _ = fs::remove_dir_all(&appdata);
}

#[test]
fn test_prepare_data_dir_handles_invalid_root() {
    let appdata = unique_temp_dir("invalid_root");
    let file_root = appdata.join("not_a_directory.txt");
    fs::write(&file_root, b"blocking file").unwrap();

    // Point appdata root into the file path so create_dir_all fails
    let invalid_path = file_root.join("sub_dir");
    let result = prepare_data_dir(&invalid_path);
    assert!(result.is_err(), "Must return error when data directory cannot be created");

    let _ = fs::remove_dir_all(&appdata);
}
