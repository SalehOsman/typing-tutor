use std::fs;
use typing_tutor::model::profile::{ExerciseType, ProfileStore, SessionRecord, UserProfile};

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
