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

#[test]
fn test_save_atomic_failure_leaves_target_intact_and_cleans_temp() {
    let temp_dir = unique_temp_dir("failure_intact");
    let store_path = temp_dir.join("profiles.json");

    // Establish a valid store file
    let mut original_store = ProfileStore::new();
    original_store.active_user = "safe_user".to_string();
    assert!(original_store.save_atomic(&store_path).is_ok());

    let original_bytes = fs::read(&store_path).unwrap();

    // Now try to save into an invalid path where parent cannot be written or invalid path
    // On Windows, saving into a directory path that is already a directory fails during create/rename
    let invalid_target = temp_dir.join("invalid_dir");
    fs::create_dir_all(&invalid_target).unwrap();
    let invalid_file = invalid_target.join("blocked_path");
    // Make target an existing directory so File::create or rename fails
    fs::create_dir_all(&invalid_file).unwrap();

    let new_store = ProfileStore::new();
    let res = new_store.save_atomic(&invalid_file);
    assert!(res.is_err(), "save_atomic to directory path must fail");

    // Assert no .tmp files left in invalid_target
    let tmp_files: Vec<_> = fs::read_dir(&invalid_target)
        .unwrap()
        .filter_map(|e| e.ok())
        .filter(|e| e.file_name().to_string_lossy().contains(".tmp"))
        .collect();
    assert!(tmp_files.is_empty(), "No temp files should be left behind on failure");

    // And original store path is still byte-identical
    let after_bytes = fs::read(&store_path).unwrap();
    assert_eq!(original_bytes, after_bytes);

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
fn test_load_or_create_delegates_to_load_or_default_and_persists() {
    let temp_dir = unique_temp_dir("load_or_create_persists");
    let store_path = temp_dir.join("profiles.json");

    assert!(!store_path.exists());
    let store = ProfileStore::load_or_create(&store_path);
    assert_eq!(store.active_user, "المتدرب");
    assert!(store_path.exists(), "load_or_create must persist store to disk");

    let loaded = ProfileStore::load_or_default(&store_path);
    assert_eq!(loaded.active_user, "المتدرب");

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
        exercise_type: ExerciseType::Lesson { number: 1 },
        date_iso: "2026-11-06T14:00:00Z".to_string(),
        timestamp: Some("2026-11-06T14:00:00Z".to_string()),
        lesson_id: Some(1),
        lesson_title: Some("الدرس الأول".to_string()),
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
