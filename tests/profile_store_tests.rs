use std::fs;
use std::path::PathBuf;
use typing_tutor::model::profile::{
    ExerciseType, LoadStatus, ProfileStore, SessionRecord, UserProfile,
};

fn unique_temp_dir(suffix: &str) -> PathBuf {
    let nanos = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_nanos())
        .unwrap_or(0);
    let dir = std::env::temp_dir().join(format!("tt_prof_test_{}_{}_{}", suffix, std::process::id(), nanos));
    let _ = fs::remove_dir_all(&dir);
    fs::create_dir_all(&dir).expect("Failed to create test temp dir");
    dir
}

#[test]
fn test_save_atomic_replaces_atomically_and_creates_backup() {
    let temp_dir = unique_temp_dir("atomic_backup");
    let store_path = temp_dir.join("profiles.json");
    let bak_path = temp_dir.join("profiles.json.bak");

    // First save creates initial store; no .bak should exist yet
    let mut store1 = ProfileStore::new();
    store1.active_user = "user1".to_string();
    assert!(store1.save_atomic(&store_path).is_ok());
    assert!(store_path.exists());
    assert!(!bak_path.exists());

    // Second save replaces destination atomically and creates profiles.json.bak with user1
    let mut store2 = ProfileStore::new();
    store2.active_user = "user2".to_string();
    assert!(store2.save_atomic(&store_path).is_ok());

    assert!(store_path.exists());
    assert!(bak_path.exists(), "profiles.json.bak must be created before replacing valid store");

    let loaded_main = ProfileStore::load_or_default(&store_path);
    assert_eq!(loaded_main.active_user, "user2");

    let loaded_bak = ProfileStore::load_or_default(&bak_path);
    assert_eq!(loaded_bak.active_user, "user1");

    let _ = fs::remove_dir_all(&temp_dir);
}

#[test]
fn test_save_atomic_initial_save_does_not_create_backup() {
    let temp_dir = unique_temp_dir("initial_no_backup");
    let store_path = temp_dir.join("profiles.json");
    let bak_path = temp_dir.join("profiles.json.bak");

    let store = ProfileStore::new();
    assert!(store.save_atomic(&store_path).is_ok());
    assert!(store_path.exists());
    assert!(!bak_path.exists(), "Initial save must not create .bak");

    let _ = fs::remove_dir_all(&temp_dir);
}

#[cfg(windows)]
#[test]
fn test_save_atomic_failure_leaves_target_intact_and_cleans_temp() {
    use std::os::windows::fs::OpenOptionsExt;
    const FILE_SHARE_READ: u32 = 0x00000001;

    let temp_dir = unique_temp_dir("failure_intact");
    let store_path = temp_dir.join("profiles.json");

    // Establish a valid store file
    let mut original_store = ProfileStore::new();
    original_store.active_user = "safe_user".to_string();
    assert!(original_store.save_atomic(&store_path).is_ok());

    let original_bytes = fs::read(&store_path).unwrap();

    // Hold the exact same path open with share_mode(FILE_SHARE_READ) only.
    // This allows reads, but denies FILE_SHARE_DELETE / delete access.
    // Any replace/rename onto store_path will fail.
    let _locked_file = fs::OpenOptions::new()
        .read(true)
        .share_mode(FILE_SHARE_READ)
        .open(&store_path)
        .expect("Failed to lock store_path with share_mode");

    let mut new_store = ProfileStore::new();
    new_store.active_user = "failed_user".to_string();
    let res = new_store.save_atomic(&store_path);
    assert!(res.is_err(), "save_atomic must fail when destination cannot be replaced");

    // Assert the original bytes survive intact
    let after_bytes = fs::read(&store_path).unwrap();
    assert_eq!(original_bytes, after_bytes, "Original bytes must survive replace failure");

    // Assert no .profiles.json.tmp.* file is left
    let tmp_files: Vec<_> = fs::read_dir(&temp_dir)
        .unwrap()
        .filter_map(|e| e.ok())
        .filter(|e| e.file_name().to_string_lossy().contains(".tmp"))
        .collect();
    assert!(
        tmp_files.is_empty(),
        "No temp files should be left behind on failure: {:?}",
        tmp_files
    );

    drop(_locked_file);
    let _ = fs::remove_dir_all(&temp_dir);
}

#[test]
fn test_save_atomic_backup_write_failure_does_not_block_atomic_save() {
    let temp_dir = unique_temp_dir("bak_failure_nonblocking");
    let store_path = temp_dir.join("profiles.json");
    let bak_path = temp_dir.join("profiles.json.bak");

    // Create initial store
    let mut store1 = ProfileStore::new();
    store1.active_user = "v1".to_string();
    assert!(store1.save_atomic(&store_path).is_ok());

    // Create a directory at profiles.json.bak to force backup copy failure
    fs::create_dir_all(&bak_path).unwrap();

    // Saving store2 should still succeed and atomically replace profiles.json
    let mut store2 = ProfileStore::new();
    store2.active_user = "v2".to_string();
    let save_res = store2.save_atomic(&store_path);
    assert!(save_res.is_ok(), "save_atomic must succeed even if backup write fails");

    let loaded = ProfileStore::load_or_default(&store_path);
    assert_eq!(loaded.active_user, "v2");

    let _ = fs::remove_dir_all(&temp_dir);
}

#[test]
fn test_load_or_default_quarantines_corrupted_file_and_recovers_from_bak() {
    let temp_dir = unique_temp_dir("quarantine_recovery");
    let store_path = temp_dir.join("profiles.json");
    let bak_path = temp_dir.join("profiles.json.bak");

    // 1. Create a valid .bak file
    let mut bak_store = ProfileStore::new();
    bak_store.active_user = "recovered_user".to_string();
    let bak_json = serde_json::to_string_pretty(&bak_store).unwrap();
    fs::write(&bak_path, bak_json).unwrap();

    // 2. Write corrupted content to profiles.json
    let corrupted_content = "NOT_VALID_JSON{{{!!!";
    fs::write(&store_path, corrupted_content).unwrap();

    // 3. Call load_or_default_with_status
    let (loaded_store, status) = ProfileStore::load_or_default_with_status(&store_path);
    assert_eq!(loaded_store.active_user, "recovered_user");

    // Verify status is Corrupted with recovered_from_bak = true
    match &status {
        LoadStatus::Corrupted { quarantined_as, recovered_from_bak } => {
            assert!(recovered_from_bak);
            assert!(quarantined_as.exists(), "Quarantined file must exist");
            let quarantined_content = fs::read_to_string(quarantined_as).unwrap();
            assert_eq!(quarantined_content, corrupted_content, "Corrupted bytes must be preserved");
        }
        _ => panic!("Expected LoadStatus::Corrupted, got {:?}", status),
    }

    // profiles.json should no longer exist (it was renamed to .corrupted.<ts>)
    assert!(!store_path.exists(), "Corrupted profiles.json must be renamed, not overwritten");

    let _ = fs::remove_dir_all(&temp_dir);
}

#[test]
fn test_load_or_default_quarantines_empty_profiles_and_falls_back_to_default() {
    let temp_dir = unique_temp_dir("quarantine_empty");
    let store_path = temp_dir.join("profiles.json");

    // Write valid JSON but with empty profiles array
    let empty_store_json = r#"{"active_user": "ghost", "profiles": []}"#;
    fs::write(&store_path, empty_store_json).unwrap();

    let (loaded_store, status) = ProfileStore::load_or_default_with_status(&store_path);
    assert_eq!(loaded_store.active_user, "المتدرب");
    assert_eq!(loaded_store.profiles.len(), 1);

    match &status {
        LoadStatus::Corrupted { quarantined_as, recovered_from_bak } => {
            assert!(!recovered_from_bak);
            assert!(quarantined_as.exists());
            let quarantined_content = fs::read_to_string(quarantined_as).unwrap();
            assert_eq!(quarantined_content, empty_store_json);
        }
        _ => panic!("Expected LoadStatus::Corrupted, got {:?}", status),
    }

    // Must not write default store to disk at load time
    assert!(!store_path.exists(), "Must not write default store to disk at load time");

    let _ = fs::remove_dir_all(&temp_dir);
}

#[test]
fn test_load_or_default_transient_io_error_does_not_quarantine() {
    let temp_dir = unique_temp_dir("transient_io");
    let store_path = temp_dir.join("profiles.json");

    // Make store_path a directory to simulate a read I/O error
    fs::create_dir_all(&store_path).unwrap();

    let (loaded_store, status) = ProfileStore::load_or_default_with_status(&store_path);
    assert_eq!(loaded_store.active_user, "المتدرب");

    match &status {
        LoadStatus::TransientIoError { error, recovered_from_bak } => {
            assert!(!recovered_from_bak);
            assert!(!error.is_empty());
        }
        _ => panic!("Expected LoadStatus::TransientIoError, got {:?}", status),
    }

    // store_path directory must still be there, NOT renamed or deleted!
    assert!(store_path.exists());
    assert!(store_path.is_dir());

    let _ = fs::remove_dir_all(&temp_dir);
}

#[test]
fn test_load_or_default_quarantine_collision_adds_numeric_suffix() {
    let temp_dir = unique_temp_dir("quarantine_suffix");
    let store_path = temp_dir.join("profiles.json");

    let unix_secs = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(0);

    // Pre-create the first quarantine file
    let existing_quarantine = temp_dir.join(format!("profiles.json.corrupted.{}", unix_secs));
    fs::write(&existing_quarantine, "first_corrupted").unwrap();

    // Now write a corrupted profiles.json
    fs::write(&store_path, "second_corrupted").unwrap();

    let (_store, status) = ProfileStore::load_or_default_with_status(&store_path);

    match &status {
        LoadStatus::Corrupted { quarantined_as, .. } => {
            assert!(quarantined_as.exists());
            assert_ne!(quarantined_as, &existing_quarantine);
            let name = quarantined_as.file_name().unwrap().to_string_lossy();
            assert!(name.starts_with(&format!("profiles.json.corrupted.{}.", unix_secs)));
            let content = fs::read_to_string(quarantined_as).unwrap();
            assert_eq!(content, "second_corrupted");
        }
        _ => panic!("Expected LoadStatus::Corrupted, got {:?}", status),
    }

    // First quarantine file was not touched
    assert_eq!(fs::read_to_string(&existing_quarantine).unwrap(), "first_corrupted");

    let _ = fs::remove_dir_all(&temp_dir);
}

#[test]
fn test_load_or_create_persists_default_profile_to_disk() {
    let temp_dir = unique_temp_dir("load_or_create_meaningful");
    let store_path = temp_dir.join("profiles.json");

    assert!(!store_path.exists());
    let store = ProfileStore::load_or_create(&store_path);
    assert_eq!(store.active_user, "المتدرب");

    // Must physically exist on disk
    assert!(store_path.exists());
    assert!(store_path.is_file());

    // Direct read and parse to verify real serialized JSON on disk
    let raw_content = fs::read_to_string(&store_path).expect("Must be readable from disk");
    let parsed: ProfileStore = serde_json::from_str(&raw_content).expect("Must be valid JSON");
    assert_eq!(parsed.active_user, "المتدرب");
    assert_eq!(parsed.profiles.len(), 1);
    assert_eq!(parsed.profiles[0].target_wpm, 30);

    // Now test calling load_or_create on existing file with custom profile
    let mut custom_store = ProfileStore::new();
    custom_store.active_user = "custom_persisted".to_string();
    custom_store.save_atomic(&store_path).unwrap();

    let loaded_existing = ProfileStore::load_or_create(&store_path);
    assert_eq!(loaded_existing.active_user, "custom_persisted", "load_or_create must load existing data");

    let _ = fs::remove_dir_all(&temp_dir);
}


#[test]
fn test_profile_store_crud_and_atomic_persistence() {
    let temp_dir = std::env::temp_dir().join("typing_tutor_test_profile_store");
    let _ = fs::create_dir_all(&temp_dir);
    let store_path = temp_dir.join("test_profiles.json");
    let legacy_path = temp_dir.join("profile.json");
    let _ = fs::remove_file(&store_path);
    let _ = fs::remove_file(&legacy_path);

    // 1. Fresh store creation with default profile
    let mut store = ProfileStore::load_or_create(&store_path);
    assert_eq!(store.active_user, "المتدرب");
    assert_eq!(store.profiles.len(), 1);
    assert_eq!(store.profiles[0].name, "المتدرب");

    // 2. Add second user
    let res = store.add_user("أحمد", "مبتدئ", 40, "arabic");
    assert!(res.is_ok());
    assert_eq!(store.profiles.len(), 2);

    // Adding duplicate user should fail
    let res_dup = store.add_user("أحمد", "متوسط", 50, "arabic");
    assert!(res_dup.is_err());

    // 3. Switch user
    assert!(store.switch_user("أحمد"));
    assert_eq!(store.active_user, "أحمد");
    assert!(!store.switch_user("مستخدم_غير_موجود"));

    // 4. Record session into active user
    let record = SessionRecord {
        exercise_type: ExerciseType::Lesson { number: 1, exercise: None },
        date_iso: "2026-11-06T14:00:00Z".to_string(),
        timestamp: Some("2026-11-06T14:00:00Z".to_string()),
        lesson_id: Some(1),
        lesson_title: Some("الدرس الأول".to_string()),
        language: Some("arabic".to_string()),
        duration_secs: 25.5,
        gross_wpm: 38.0,
        net_wpm: 35.0,
        accuracy: 98.5,
        error_count: 1,
    };
    store.record_active_session(record);

    let active_profile = store.get_active_profile().expect("Must have active profile");
    assert_eq!(active_profile.history.len(), 1);
    assert_eq!(active_profile.history[0].net_wpm, 35.0);

    // Ensure the other profile was NOT polluted
    let other_profile = store.profiles.iter().find(|p| p.name == "المتدرب").unwrap();
    assert_eq!(other_profile.history.len(), 0);

    // 5. Windows-safe atomic save and reload
    let save_res = store.save_atomic(&store_path);
    assert!(save_res.is_ok(), "save_atomic must succeed");

    // Overwrite save should succeed repeatedly on Windows without AlreadyExists error
    let save_res2 = store.save_atomic(&store_path);
    assert!(save_res2.is_ok(), "Repeated save_atomic must succeed on Windows");

    let loaded_store = ProfileStore::load_or_create(&store_path);
    assert_eq!(loaded_store.active_user, "أحمد");
    assert_eq!(loaded_store.profiles.len(), 2);
    assert_eq!(loaded_store.get_active_profile().unwrap().history.len(), 1);

    // 6. Delete user and fallback
    let del_res = store.delete_user("أحمد");
    assert!(del_res.is_ok());
    // Active user should safely fall back to the remaining profile
    assert_eq!(store.active_user, "المتدرب");
    assert_eq!(store.profiles.len(), 1);

    // Deleting the last remaining user should fail
    let del_last = store.delete_user("المتدرب");
    assert!(del_last.is_err());

    // Clean up
    let _ = fs::remove_file(&store_path);
    let _ = fs::remove_dir_all(&temp_dir);
}

#[test]
fn test_profile_store_legacy_migration() {
    let temp_dir = std::env::temp_dir().join("typing_tutor_test_migration");
    let _ = fs::create_dir_all(&temp_dir);
    let store_path = temp_dir.join("profiles.json");
    let legacy_path = temp_dir.join("profile.json");
    let _ = fs::remove_file(&store_path);
    let _ = fs::remove_file(&legacy_path);

    // Create legacy profile.json
    let legacy_profile = UserProfile::new("سارة", "arabic", "متوسط", 45);
    legacy_profile.save_to_file(&legacy_path).expect("Failed to save legacy profile");

    // Load store in the directory
    let store = ProfileStore::load_or_create(&store_path);
    assert_eq!(store.active_user, "سارة");
    assert_eq!(store.profiles[0].name, "سارة");
    assert_eq!(store.profiles[0].target_wpm, 45);

    // Clean up
    let _ = fs::remove_file(&store_path);
    let _ = fs::remove_file(temp_dir.join("profile.json.bak"));
    let _ = fs::remove_dir_all(&temp_dir);
}

#[cfg(windows)]
#[test]
fn test_load_or_default_quarantine_failure_blocks_saves() {
    use std::os::windows::fs::OpenOptionsExt;
    const FILE_SHARE_READ: u32 = 0x00000001;

    let temp_dir = unique_temp_dir("quarantine_fail");
    let store_path = temp_dir.join("profiles.json");
    let bak_path = temp_dir.join("profiles.json.bak");

    // Write a valid .bak file
    let mut bak_store = ProfileStore::new();
    bak_store.active_user = "bak_user".to_string();
    fs::write(&bak_path, serde_json::to_string_pretty(&bak_store).unwrap()).unwrap();

    // Write corrupted content to profiles.json
    let corrupted_content = "CORRUPT_JSON_DATA{{{{";
    fs::write(&store_path, corrupted_content).unwrap();

    // Hold profiles.json open with share_mode(FILE_SHARE_READ) only.
    // Read succeeds, but rename/delete is denied.
    let _locked_file = fs::OpenOptions::new()
        .read(true)
        .share_mode(FILE_SHARE_READ)
        .open(&store_path)
        .expect("Failed to lock profiles.json with share_mode");

    let (store, status) = ProfileStore::load_or_default_with_status(&store_path);
    assert_eq!(store.active_user, "bak_user");

    match &status {
        LoadStatus::QuarantineFailed { error, recovered_from_bak } => {
            assert!(recovered_from_bak);
            assert!(!error.is_empty());
        }
        _ => panic!("Expected QuarantineFailed, got {:?}", status),
    }

    // Corrupted file still exists at store_path with original bytes intact
    let disk_bytes = fs::read_to_string(&store_path).unwrap();
    assert_eq!(disk_bytes, corrupted_content);

    drop(_locked_file);
    let _ = fs::remove_dir_all(&temp_dir);
}

#[test]
fn test_load_or_default_missing_profiles_recovers_from_bak_only() {
    let temp_dir = unique_temp_dir("missing_bak_only");
    let store_path = temp_dir.join("profiles.json");
    let bak_path = temp_dir.join("profiles.json.bak");

    // profiles.json does not exist, but profiles.json.bak is valid
    let mut bak_store = ProfileStore::new();
    bak_store.active_user = "only_bak_user".to_string();
    fs::write(&bak_path, serde_json::to_string_pretty(&bak_store).unwrap()).unwrap();

    assert!(!store_path.exists());
    assert!(bak_path.exists());

    let (loaded_store, status) = ProfileStore::load_or_default_with_status(&store_path);
    assert_eq!(loaded_store.active_user, "only_bak_user");
    assert_eq!(status, LoadStatus::RecoveredFromBakOnly);

    // Load must NOT write profiles.json yet
    assert!(!store_path.exists(), "load_or_default_with_status must not create file on disk");

    // The next save writes profiles.json from it and must not overwrite the good .bak
    let bak_bytes_before = fs::read(&bak_path).unwrap();
    let save_res = loaded_store.save_atomic(&store_path);
    assert!(save_res.is_ok());

    assert!(store_path.exists(), "Next save must write profiles.json");
    let loaded_main = ProfileStore::load_or_default(&store_path);
    assert_eq!(loaded_main.active_user, "only_bak_user");

    // Assert .bak was NOT overwritten or corrupted
    let bak_bytes_after = fs::read(&bak_path).unwrap();
    assert_eq!(
        bak_bytes_before, bak_bytes_after,
        "profiles.json.bak must not be overwritten with a default"
    );

    let _ = fs::remove_dir_all(&temp_dir);
}

#[test]
fn test_load_or_default_transient_io_error_with_valid_bak_recovers_and_reports_status() {
    let temp_dir = unique_temp_dir("transient_io_bak");
    let store_path = temp_dir.join("profiles.json");
    let bak_path = temp_dir.join("profiles.json.bak");

    // Valid .bak file
    let mut bak_store = ProfileStore::new();
    bak_store.active_user = "bak_user_io".to_string();
    fs::write(&bak_path, serde_json::to_string_pretty(&bak_store).unwrap()).unwrap();

    // Make store_path a directory to trigger I/O read error
    fs::create_dir_all(&store_path).unwrap();

    let (loaded_store, status) = ProfileStore::load_or_default_with_status(&store_path);
    assert_eq!(loaded_store.active_user, "bak_user_io");

    match &status {
        LoadStatus::TransientIoError { error, recovered_from_bak } => {
            assert!(recovered_from_bak);
            assert!(!error.is_empty());
        }
        _ => panic!("Expected TransientIoError with recovered_from_bak: true, got {:?}", status),
    }

    let _ = fs::remove_dir_all(&temp_dir);
}

#[test]
fn test_save_after_corrupted_bak_recovery_rewrites_profiles_and_preserves_quarantine() {
    let temp_dir = unique_temp_dir("corrupt_save_rewrite");
    let store_path = temp_dir.join("profiles.json");
    let bak_path = temp_dir.join("profiles.json.bak");

    // 1. Valid .bak
    let mut bak_store = ProfileStore::new();
    bak_store.active_user = "recovered_user_2".to_string();
    fs::write(&bak_path, serde_json::to_string_pretty(&bak_store).unwrap()).unwrap();

    // 2. Corrupt profiles.json
    let corrupted_content = "NOT_JSON_AT_ALL_XYZ";
    fs::write(&store_path, corrupted_content).unwrap();

    // 3. Load with status
    let (mut loaded_store, status) = ProfileStore::load_or_default_with_status(&store_path);
    assert_eq!(loaded_store.active_user, "recovered_user_2");

    let quarantined_file = match &status {
        LoadStatus::Corrupted { quarantined_as, recovered_from_bak } => {
            assert!(recovered_from_bak);
            assert!(quarantined_as.exists());
            quarantined_as.clone()
        }
        _ => panic!("Expected Corrupted status, got {:?}", status),
    };

    // 4. Modify and save store
    loaded_store.active_user = "new_active_user".to_string();
    let save_res = loaded_store.save_atomic(&store_path);
    assert!(save_res.is_ok(), "save_atomic must succeed after recovery");

    // 5. Assert profiles.json has the updated store
    let reloaded = ProfileStore::load_or_default(&store_path);
    assert_eq!(reloaded.active_user, "new_active_user");

    // 6. Assert quarantined file is untouched and still has original corrupted bytes
    assert!(quarantined_file.exists());
    let quarantined_content = fs::read_to_string(&quarantined_file).unwrap();
    assert_eq!(quarantined_content, corrupted_content);

    let _ = fs::remove_dir_all(&temp_dir);
}

#[test]
fn test_save_atomic_backup_write_failure_cleans_up_temp_bak() {
    let temp_dir = unique_temp_dir("bak_tmp_cleanup");
    let store_path = temp_dir.join("profiles.json");
    let bak_path = temp_dir.join("profiles.json.bak");

    let mut store1 = ProfileStore::new();
    store1.active_user = "v1".to_string();
    assert!(store1.save_atomic(&store_path).is_ok());

    // Create a directory at bak_path to force backup failure
    fs::create_dir_all(&bak_path).unwrap();

    let mut store2 = ProfileStore::new();
    store2.active_user = "v2".to_string();
    assert!(store2.save_atomic(&store_path).is_ok());

    // Assert no .bak.tmp.* files left in temp_dir
    let bak_tmp_files: Vec<_> = fs::read_dir(&temp_dir)
        .unwrap()
        .filter_map(|e| e.ok())
        .filter(|e| e.file_name().to_string_lossy().contains(".bak.tmp."))
        .collect();
    assert!(
        bak_tmp_files.is_empty(),
        "No .bak.tmp files should remain after backup failure: {:?}",
        bak_tmp_files
    );

    let _ = fs::remove_dir_all(&temp_dir);
}

#[test]
fn test_load_sweeps_stale_temp_files() {
    let temp_dir = unique_temp_dir("stale_temp_sweep");
    let store_path = temp_dir.join("profiles.json");

    // Pre-create stale temp files as if left behind by crashed processes
    let stale_tmp1 = temp_dir.join(".profiles.json.tmp.9999.11111111");
    let stale_tmp2 = temp_dir.join(".profiles.json.tmp.8888.22222222");
    let stale_bak_tmp1 = temp_dir.join(".profiles.json.bak.tmp.9999.33333333");
    let regular_file = temp_dir.join("other_file.txt");

    fs::write(&stale_tmp1, "stale tmp 1").unwrap();
    fs::write(&stale_tmp2, "stale tmp 2").unwrap();
    fs::write(&stale_bak_tmp1, "stale bak tmp 1").unwrap();
    fs::write(&regular_file, "keep me").unwrap();

    assert!(stale_tmp1.exists());
    assert!(stale_tmp2.exists());
    assert!(stale_bak_tmp1.exists());
    assert!(regular_file.exists());

    // Calling load_or_default_with_status should sweep all stale .profiles.json.tmp.* and .profiles.json.bak.tmp.*
    let (_store, _status) = ProfileStore::load_or_default_with_status(&store_path);

    assert!(!stale_tmp1.exists(), "stale .tmp file must be swept");
    assert!(!stale_tmp2.exists(), "stale .tmp file must be swept");
    assert!(!stale_bak_tmp1.exists(), "stale .bak.tmp file must be swept");
    assert!(regular_file.exists(), "regular non-temp file must not be touched");

    let _ = fs::remove_dir_all(&temp_dir);
}

#[test]
fn test_legacy_profile_migration_renames_only_on_save_success() {
    let temp_dir = unique_temp_dir("legacy_save_check");
    let store_path = temp_dir.join("profiles.json");
    let legacy_path = temp_dir.join("profile.json");
    let legacy_bak = temp_dir.join("profile.json.bak");

    // 1. Success case: save_atomic succeeds -> profile.json is renamed to profile.json.bak
    let legacy_profile = UserProfile::new("نجوى", "arabic", "مبتدئ", 30);
    legacy_profile.save_to_file(&legacy_path).unwrap();

    let (store, status) = ProfileStore::load_or_default_with_status(&store_path);
    assert_eq!(store.active_user, "نجوى");
    assert_eq!(status, LoadStatus::NotFound);
    assert!(store_path.exists(), "profiles.json must be written");
    assert!(!legacy_path.exists(), "profile.json must have been renamed");
    assert!(legacy_bak.exists(), "profile.json.bak must exist");

    let _ = fs::remove_file(&store_path);
    let _ = fs::remove_file(&legacy_bak);

    // 2. Failure case: target path cannot be created so save_atomic fails
    let blocked_dir = temp_dir.join("blocked_sub");
    fs::create_dir_all(&blocked_dir).unwrap();
    let target_blocked = blocked_dir.join("profiles:invalid.json");
    let sub_legacy = blocked_dir.join("profile.json");
    legacy_profile.save_to_file(&sub_legacy).unwrap();

    let (failed_store, _) = ProfileStore::load_or_default_with_status(&target_blocked);
    assert_eq!(failed_store.active_user, "نجوى");
    // Assert sub_legacy was NOT renamed to .bak because save_atomic failed!
    assert!(sub_legacy.exists(), "Legacy profile.json must NOT be renamed to .bak if save failed");
    assert!(!blocked_dir.join("profile.json.bak").exists());

    let _ = fs::remove_dir_all(&temp_dir);
}

#[test]
fn test_profile_store_persists_durable_state_custom_articles_weak_keys_high_scores_and_app_settings() {
    use typing_tutor::model::profile::{AppSettings, CustomArticle};

    let temp_dir = unique_temp_dir("durable_state_roundtrip");
    let store_path = temp_dir.join("profiles.json");

    let mut store = ProfileStore::new();
    store.custom_articles.push(CustomArticle {
        id: "art_1".to_string(),
        category: "science".to_string(),
        title: "Quantum Typing".to_string(),
        text: "Typing fast requires steady rhythm and calm focus.".to_string(),
        created_at: "2026-11-30T10:00:00Z".to_string(),
    });
    store.app_settings = AppSettings {
        theme: Some("dark".to_string()),
        ui_language: Some("en".to_string()),
        font_ar: Some("Amiri".to_string()),
        font_en: Some("Consolas".to_string()),
        sound_theme: Some("soft".to_string()),
        pace_racer_visible: Some(false),
        auto_next: Some(false),
        show_sample_dictations: Some(false),
        dictation_speed: Some(0.75),
    };
    let active = store.get_active_profile_mut().unwrap();
    active.weak_keys.insert("ش".to_string(), 7);
    active.words_war_high_scores.insert("beginner".to_string(), 640);

    store.save_atomic(&store_path).unwrap();

    let (reloaded, status) = ProfileStore::load_or_default_with_status(&store_path);
    assert_eq!(status, LoadStatus::LoadedValid);
    assert_eq!(reloaded.custom_articles.len(), 1);
    assert_eq!(reloaded.custom_articles[0].id, "art_1");
    assert_eq!(reloaded.app_settings.theme.as_deref(), Some("dark"));
    assert_eq!(reloaded.app_settings.ui_language.as_deref(), Some("en"));
    assert_eq!(reloaded.app_settings.pace_racer_visible, Some(false));
    assert_eq!(reloaded.app_settings.auto_next, Some(false));
    assert_eq!(reloaded.app_settings.dictation_speed, Some(0.75));
    let prof = reloaded.get_active_profile().unwrap();
    assert_eq!(prof.weak_keys.get("ش"), Some(&7));
    assert_eq!(prof.words_war_high_scores.get("beginner"), Some(&640));

    let _ = fs::remove_dir_all(&temp_dir);
}

#[test]
fn test_rename_with_retry_succeeds_after_transient_sharing_violations() {
    use std::cell::Cell;
    use std::io;
    use std::time::Duration;
    use typing_tutor::storage::rename_with_retry_with;

    let attempts = Cell::new(0usize);
    let sleeps = Cell::new(0usize);
    let backoffs = [
        Duration::from_millis(1),
        Duration::from_millis(2),
        Duration::from_millis(4),
    ];

    let res = rename_with_retry_with(
        &backoffs,
        || {
            let n = attempts.get() + 1;
            attempts.set(n);
            if n < 3 {
                // Simulate Windows ERROR_SHARING_VIOLATION (32) or PermissionDenied
                #[cfg(windows)]
                {
                    Err(io::Error::from_raw_os_error(32))
                }
                #[cfg(not(windows))]
                {
                    Err(io::Error::new(io::ErrorKind::PermissionDenied, "locked"))
                }
            } else {
                Ok(())
            }
        },
        |_| {
            sleeps.set(sleeps.get() + 1);
        },
    );

    assert!(res.is_ok(), "Transient sharing violation must succeed on retry");
    assert_eq!(attempts.get(), 3, "Should stop immediately once rename succeeds");
    assert_eq!(sleeps.get(), 2, "Should sleep once per failed transient attempt");
}

#[test]
fn test_rename_with_retry_stops_after_bounded_attempts_and_fails_fast_on_non_transient() {
    use std::cell::Cell;
    use std::io;
    use std::time::Duration;
    use typing_tutor::storage::rename_with_retry_with;

    let backoffs = [
        Duration::from_millis(1),
        Duration::from_millis(2),
        Duration::from_millis(4),
    ];

    // 1. Permanent sharing violation must stop after initial + backoffs.len() attempts
    let perm_attempts = Cell::new(0usize);
    let perm_sleeps = Cell::new(0usize);
    let perm_res = rename_with_retry_with(
        &backoffs,
        || {
            perm_attempts.set(perm_attempts.get() + 1);
            Err(io::Error::new(io::ErrorKind::PermissionDenied, "still locked"))
        },
        |_| {
            perm_sleeps.set(perm_sleeps.get() + 1);
        },
    );
    assert!(perm_res.is_err());
    assert_eq!(perm_attempts.get(), 4, "1 initial + 3 bounded retries");
    assert_eq!(perm_sleeps.get(), 3);

    // 2. Non-transient NotFound must fail fast on attempt 1 with 0 retries
    let nf_attempts = Cell::new(0usize);
    let nf_sleeps = Cell::new(0usize);
    let nf_res = rename_with_retry_with(
        &backoffs,
        || {
            nf_attempts.set(nf_attempts.get() + 1);
            Err(io::Error::new(io::ErrorKind::NotFound, "missing"))
        },
        |_| {
            nf_sleeps.set(nf_sleeps.get() + 1);
        },
    );
    assert!(nf_res.is_err());
    assert_eq!(nf_attempts.get(), 1, "Non-transient errors must not be retried");
    assert_eq!(nf_sleeps.get(), 0);
}

#[cfg(windows)]
#[test]
fn test_save_atomic_succeeds_when_transient_windows_lock_releases_within_retry_window() {
    use std::os::windows::fs::OpenOptionsExt;
    use std::sync::{Arc, Barrier};
    use std::thread;
    use std::time::Duration;
    const FILE_SHARE_READ: u32 = 0x00000001;

    let temp_dir = unique_temp_dir("transient_lock_retry");
    let store_path = temp_dir.join("profiles.json");

    let mut initial = ProfileStore::new();
    initial.active_user = "before_lock".to_string();
    initial.save_atomic(&store_path).unwrap();

    let locked_file = fs::OpenOptions::new()
        .read(true)
        .share_mode(FILE_SHARE_READ)
        .open(&store_path)
        .expect("Lock profiles.json transiently");

    let barrier = Arc::new(Barrier::new(2));
    let barrier_bg = Arc::clone(&barrier);
    let releaser = thread::spawn(move || {
        barrier_bg.wait();
        thread::sleep(Duration::from_millis(25));
        drop(locked_file);
    });

    barrier.wait();
    let mut updated = ProfileStore::new();
    updated.active_user = "after_transient_lock".to_string();
    let save_res = updated.save_atomic(&store_path);
    releaser.join().unwrap();

    assert!(
        save_res.is_ok(),
        "save_atomic must recover via bounded rename retry when transient Windows lock releases: {:?}",
        save_res
    );
    let loaded = ProfileStore::load_or_default(&store_path);
    assert_eq!(loaded.active_user, "after_transient_lock");

    let _ = fs::remove_dir_all(&temp_dir);
}

#[test]
fn test_legacy_profile_json_import_runs_v0_to_v1_migration_before_saving() {
    let temp_dir = unique_temp_dir("legacy_profile_json_v1_mig");
    let store_path = temp_dir.join("profiles.json");
    let legacy_path = temp_dir.join("profile.json");

    // Legacy single-profile JSON with completed Lesson 19 Review (must be scrubbed!) + Lesson 2
    let legacy_json = r#"{
        "name": "سارة",
        "language": "arabic",
        "level": "مبتدئ",
        "target_wpm": 35,
        "completed_lessons": [2, 19],
        "history": [
            {
                "exercise_type": { "type": "Lesson", "number": 2 },
                "lesson_id": 2,
                "language": "arabic",
                "date_iso": "2026-11-01T10:00:00Z",
                "duration_secs": 30.0,
                "gross_wpm": 38.0,
                "net_wpm": 36.0,
                "accuracy": 98.0,
                "error_count": 2
            },
            {
                "exercise_type": { "type": "Lesson", "number": 19 },
                "lesson_id": 19,
                "language": "arabic",
                "date_iso": "2026-11-02T10:00:00Z",
                "duration_secs": 40.0,
                "gross_wpm": 40.0,
                "net_wpm": 39.0,
                "accuracy": 99.0,
                "error_count": 1
            }
        ]
    }"#;
    fs::write(&legacy_path, legacy_json).unwrap();

    let (store, _status) = ProfileStore::load_or_default_with_status(&store_path);
    assert_eq!(store.schema_version, 1);
    let profile = &store.profiles[0];
    assert_eq!(profile.name, "سارة");
    assert_eq!(profile.completed_lessons, vec![2]);
    assert_eq!(
        profile.completed_lessons_by_language.get("arabic"),
        Some(&vec![2])
    );
    assert!(!profile.is_lesson_completed("arabic", 19));

    let persisted = ProfileStore::load_or_default(&store_path);
    assert_eq!(persisted.profiles[0].completed_lessons, vec![2]);
    assert!(!persisted.profiles[0].is_lesson_completed("arabic", 19));

    let _ = fs::remove_dir_all(&temp_dir);
}


