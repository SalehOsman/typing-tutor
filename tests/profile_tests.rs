use typing_tutor::model::profile::{ExerciseType, SessionRecord, UserProfile};

#[test]
fn test_user_profile_creation_and_defaults() {
    let profile = UserProfile::new("صالح", "arabic", "beginner", 30);
    assert_eq!(profile.name, "صالح");
    assert_eq!(profile.language, "arabic");
    assert_eq!(profile.level, "beginner");
    assert_eq!(profile.target_wpm, 30);
    assert!(profile.completed_lessons.is_empty());
    assert!(profile.history.is_empty());
}

#[test]
fn test_user_profile_record_session() {
    let mut profile = UserProfile::new("صالح", "arabic", "beginner", 30);

    let record = SessionRecord {
        exercise_type: ExerciseType::Lesson { number: 1 },
        date_iso: "2026-11-06T15:00:00Z".to_string(),
        timestamp: Some("2026-11-06T15:00:00Z".to_string()),
        lesson_id: Some(1),
        lesson_title: Some("الدرس الأول".to_string()),
        language: Some("arabic".to_string()),
        duration_secs: 60.0,
        gross_wpm: 32.5,
        net_wpm: 30.0,
        accuracy: 96.5,
        error_count: 2,
    };

    profile.add_record(record);
    assert_eq!(profile.history.len(), 1);
    assert!(profile.completed_lessons.contains(&1));

    let stats = profile.calculate_overall_stats();
    assert_eq!(stats.total_sessions, 1);
    assert!((stats.average_net_wpm - 30.0).abs() < 0.01);
    assert!((stats.average_accuracy - 96.5).abs() < 0.01);
}

#[test]
fn test_profile_json_serialization_and_deserialization() {
    let mut profile = UserProfile::new("نور", "english", "intermed", 45);
    profile.add_record(SessionRecord {
        exercise_type: ExerciseType::Test { number: 2 },
        date_iso: "2026-11-06T15:30:00Z".to_string(),
        timestamp: Some("2026-11-06T15:30:00Z".to_string()),
        lesson_id: Some(2),
        lesson_title: Some("اختبار 2".to_string()),
        language: Some("english".to_string()),
        duration_secs: 120.0,
        gross_wpm: 50.0,
        net_wpm: 46.0,
        accuracy: 98.0,
        error_count: 3,
    });

    let temp_dir = std::env::temp_dir().join("typing_tutor_test_profile");
    let file_path = temp_dir.join("profile.json");

    profile.save_to_file(&file_path).expect("save should succeed");
    let loaded = UserProfile::load_from_file(&file_path).expect("load should succeed");

    assert_eq!(loaded.name, "نور");
    assert_eq!(loaded.language, "english");
    assert_eq!(loaded.history.len(), 1);
    assert_eq!(loaded.history[0].net_wpm, 46.0);
}

#[test]
fn test_session_record_deserialization_legacy_timestamp_compatibility() {
    // 1. Legacy record with only "timestamp" and no "date_iso"
    let legacy_json = r#"{
        "exercise_type": { "type": "Lesson", "number": 1 },
        "timestamp": "2026-11-05T10:00:00Z",
        "duration_secs": 45.0,
        "gross_wpm": 30.0,
        "net_wpm": 28.0,
        "accuracy": 95.0,
        "error_count": 1
    }"#;
    let rec1: SessionRecord = serde_json::from_str(legacy_json).expect("legacy record should deserialize");
    assert_eq!(rec1.date_iso, "2026-11-05T10:00:00Z");
    assert_eq!(rec1.timestamp, Some("2026-11-05T10:00:00Z".to_string()));

    // 2. Modern record containing both "date_iso" and "timestamp"
    let modern_json = r#"{
        "exercise_type": { "type": "Lesson", "number": 2 },
        "date_iso": "2026-11-06T12:00:00Z",
        "timestamp": "2026-11-06T12:00:00Z",
        "duration_secs": 50.0,
        "gross_wpm": 40.0,
        "net_wpm": 38.0,
        "accuracy": 98.0,
        "error_count": 0
    }"#;
    let rec2: SessionRecord = serde_json::from_str(modern_json).expect("modern record should deserialize");
    assert_eq!(rec2.date_iso, "2026-11-06T12:00:00Z");
    assert_eq!(rec2.timestamp, Some("2026-11-06T12:00:00Z".to_string()));

    // 3. Record containing only "date_iso"
    let date_only_json = r#"{
        "exercise_type": { "type": "Lesson", "number": 3 },
        "date_iso": "2026-11-07T08:00:00Z",
        "duration_secs": 60.0,
        "gross_wpm": 35.0,
        "net_wpm": 34.0,
        "accuracy": 99.0,
        "error_count": 0
    }"#;
    let rec3: SessionRecord = serde_json::from_str(date_only_json).expect("date_iso only record should deserialize");
    assert_eq!(rec3.date_iso, "2026-11-07T08:00:00Z");
    assert_eq!(rec3.timestamp, None);
}

#[test]
fn test_session_record_deserialization_missing_both_errors() {
    let missing_both_json = r#"{
        "exercise_type": { "type": "Lesson", "number": 4 },
        "duration_secs": 60.0,
        "gross_wpm": 35.0,
        "net_wpm": 34.0,
        "accuracy": 99.0,
        "error_count": 0
    }"#;
    let res: Result<SessionRecord, _> = serde_json::from_str(missing_both_json);
    assert!(res.is_err(), "Must fail when both date_iso and timestamp are absent");
    let err = res.unwrap_err().to_string();
    assert!(
        err.contains("date_iso"),
        "Error should indicate missing date_iso field, got: {}",
        err
    );
}

#[test]
fn test_user_preferences_defaults_and_backward_compatibility() {
    use typing_tutor::model::profile::{UserPreferences, UserProfile};

    let legacy_json = r#"{
        "name": "سالم",
        "language": "arabic",
        "level": "مبتدئ",
        "target_wpm": 30,
        "completed_lessons": [],
        "history": []
    }"#;
    let profile: UserProfile = serde_json::from_str(legacy_json).expect("legacy profile should deserialize");
    assert_eq!(profile.preferences, None);

    let modern_json = r#"{
        "name": "سالم",
        "language": "arabic",
        "level": "مبتدئ",
        "target_wpm": 30,
        "completed_lessons": [],
        "history": [],
        "preferences": {
            "training_language": "english",
            "font_family": "Amiri",
            "font_size": 28,
            "sound_theme": "typewriter",
            "sound_enabled": false
        }
    }"#;
    let prof2: UserProfile = serde_json::from_str(modern_json).expect("modern profile should deserialize");
    let prefs = prof2.preferences.expect("preferences must be present");
    assert_eq!(prefs.training_language, "english");
    assert_eq!(prefs.font_family, "Amiri");
    assert_eq!(prefs.font_size, 28);
    assert_eq!(prefs.sound_theme, "typewriter");
    assert_eq!(prefs.sound_enabled, false);

    let def = UserPreferences::default();
    assert_eq!(def.training_language, "arabic");
    assert_eq!(def.font_family, "Cairo");
    assert_eq!(def.font_size, 24);
    assert_eq!(def.sound_theme, "mechanical");
    assert_eq!(def.sound_enabled, true);
}

#[test]
fn test_profile_store_record_user_session_scoped() {
    use typing_tutor::model::profile::{ExerciseType, ProfileStore, SessionRecord, UserProfile};

    let mut store = ProfileStore::new();
    assert_eq!(store.active_user, "المتدرب");
    store.profiles.push(UserProfile::new("سالم", "arabic", "مبتدئ", 30));

    let record = SessionRecord {
        exercise_type: ExerciseType::Lesson { number: 0 },
        date_iso: "2026-11-08T10:00:00Z".to_string(),
        timestamp: Some("2026-11-08T10:00:00Z".to_string()),
        lesson_id: Some(0),
        lesson_title: Some("الدرس 0".to_string()),
        language: Some("arabic".to_string()),
        duration_secs: 30.0,
        gross_wpm: 25.0,
        net_wpm: 25.0,
        accuracy: 98.0,
        error_count: 0,
    };

    // Record targeting "سالم" explicitly
    store.record_user_session(Some("سالم"), record.clone());

    let salem = store.profiles.iter().find(|p| p.name == "سالم").unwrap();
    let motadarreb = store.profiles.iter().find(|p| p.name == "المتدرب").unwrap();
    assert_eq!(salem.history.len(), 1, "Salem must receive the recorded session");
    assert_eq!(motadarreb.history.len(), 0, "Active user must not receive session targeted to Salem");
}

#[test]
fn test_lesson_zero_is_added_to_completed_lessons() {
    let mut user = UserProfile::new("سالم", "arabic", "مبتدئ", 30);
    assert!(user.completed_lessons.is_empty());

    user.add_record(SessionRecord {
        exercise_type: ExerciseType::Lesson { number: 0 },
        date_iso: "2026-11-08T10:00:00Z".to_string(),
        timestamp: None,
        lesson_id: Some(0),
        lesson_title: Some("الدرس 0".to_string()),
        language: Some("arabic".to_string()),
        duration_secs: 60.0,
        gross_wpm: 25.0,
        net_wpm: 25.0,
        accuracy: 98.0,
        error_count: 0,
    });

    assert_eq!(user.completed_lessons, vec![0]);
}

#[test]
fn test_deserialize_various_exercise_types_gracefully() {
    let weak_keys_json = r#"{"type": "WeakKeys", "target_keys": ["س", "ش"]}"#;
    let ex1: ExerciseType = serde_json::from_str(weak_keys_json).unwrap();
    assert_eq!(ex1, ExerciseType::WeakKeys { target_keys: vec!["س".to_string(), "ش".to_string()] });

    let article_json = r#"{"type": "Article", "title": "مقال تجريبي"}"#;
    let ex2: ExerciseType = serde_json::from_str(article_json).unwrap();
    assert_eq!(ex2, ExerciseType::Article {
        category: String::new(),
        filename: String::new(),
        title: Some("مقال تجريبي".to_string()),
    });

    let unknown_json = r#"{"type": "FutureGameMode", "level": 99}"#;
    let ex3: ExerciseType = serde_json::from_str(unknown_json).unwrap();
    assert_eq!(ex3, ExerciseType::Other);
}
