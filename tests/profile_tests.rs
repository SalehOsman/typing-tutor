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
        exercise_type: ExerciseType::Lesson { number: 1, exercise: None },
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
    assert!(!prefs.sound_enabled);

    let def = UserPreferences::default();
    assert_eq!(def.training_language, "arabic");
    assert_eq!(def.font_family, "Cairo");
    assert_eq!(def.font_size, 24);
    assert_eq!(def.sound_theme, "mechanical");
    assert!(def.sound_enabled);
}

#[test]
fn test_profile_store_record_user_session_scoped() {
    use typing_tutor::model::profile::{ExerciseType, ProfileStore, SessionRecord, UserProfile};

    let mut store = ProfileStore::new();
    assert_eq!(store.active_user, "المتدرب");
    store.profiles.push(UserProfile::new("سالم", "arabic", "مبتدئ", 30));

    let record = SessionRecord {
        exercise_type: ExerciseType::Lesson { number: 0, exercise: None },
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
        exercise_type: ExerciseType::Lesson { number: 0, exercise: None },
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

#[test]
fn test_lesson_completion_requires_95_unrounded_accuracy() {
    let mut user = UserProfile::new("سالم", "arabic", "مبتدئ", 30);

    // 84% attempt on lesson 00 must NOT appear in completed_lessons
    user.add_record(SessionRecord {
        exercise_type: ExerciseType::Lesson { number: 0, exercise: None },
        date_iso: "2026-11-12T10:00:00Z".to_string(),
        timestamp: None,
        lesson_id: Some(0),
        lesson_title: Some("الدرس 0".to_string()),
        language: Some("arabic".to_string()),
        duration_secs: 45.0,
        gross_wpm: 25.0,
        net_wpm: 20.0,
        accuracy: 84.0,
        error_count: 8,
    });
    assert!(user.completed_lessons.is_empty(), "84% attempt must not complete lesson 00");
    assert!(!user.is_lesson_completed("arabic", 0));

    // Unrounded 94.99% must NOT pass
    user.add_record(SessionRecord {
        exercise_type: ExerciseType::Lesson { number: 1, exercise: None },
        date_iso: "2026-11-12T10:05:00Z".to_string(),
        timestamp: None,
        lesson_id: Some(1),
        lesson_title: Some("الدرس 1".to_string()),
        language: Some("arabic".to_string()),
        duration_secs: 50.0,
        gross_wpm: 30.0,
        net_wpm: 28.0,
        accuracy: 94.99,
        error_count: 3,
    });
    assert!(!user.completed_lessons.contains(&1), "94.99% must fail unrounded 95% gate");
    assert!(!user.is_lesson_completed("arabic", 1));

    // Exact 95.0% MUST pass
    user.add_record(SessionRecord {
        exercise_type: ExerciseType::Lesson { number: 1, exercise: None },
        date_iso: "2026-11-12T10:10:00Z".to_string(),
        timestamp: None,
        lesson_id: Some(1),
        lesson_title: Some("الدرس 1".to_string()),
        language: Some("arabic".to_string()),
        duration_secs: 50.0,
        gross_wpm: 32.0,
        net_wpm: 30.0,
        accuracy: 95.0,
        error_count: 2,
    });
    assert!(user.completed_lessons.contains(&1), "Exact 95.0% must complete lesson 1");
    assert!(user.is_lesson_completed("arabic", 1));
}

#[test]
fn test_lesson_completion_separated_by_training_language() {
    let mut user = UserProfile::new("سالم", "arabic", "مبتدئ", 30);

    // Pass Arabic lesson 1
    user.add_record(SessionRecord {
        exercise_type: ExerciseType::Lesson { number: 1, exercise: None },
        date_iso: "2026-11-12T10:00:00Z".to_string(),
        timestamp: None,
        lesson_id: Some(1),
        lesson_title: Some("الدرس 1".to_string()),
        language: Some("arabic".to_string()),
        duration_secs: 50.0,
        gross_wpm: 30.0,
        net_wpm: 29.0,
        accuracy: 96.0,
        error_count: 1,
    });

    // Pass English lesson 2
    user.add_record(SessionRecord {
        exercise_type: ExerciseType::Lesson { number: 2, exercise: None },
        date_iso: "2026-11-12T10:05:00Z".to_string(),
        timestamp: None,
        lesson_id: Some(2),
        lesson_title: Some("Lesson 2".to_string()),
        language: Some("english".to_string()),
        duration_secs: 50.0,
        gross_wpm: 35.0,
        net_wpm: 34.0,
        accuracy: 97.0,
        error_count: 1,
    });

    assert_eq!(user.completed_lessons_for("arabic"), vec![1]);
    assert_eq!(user.completed_lessons_for("english"), vec![2]);
    assert!(user.is_lesson_completed("arabic", 1));
    assert!(!user.is_lesson_completed("english", 1), "Arabic lesson 1 pass must not mark English lesson 1 completed");
    assert!(user.is_lesson_completed("english", 2));
    assert!(!user.is_lesson_completed("arabic", 2), "English lesson 2 pass must not mark Arabic lesson 2 completed");
    assert_eq!(user.completed_lessons, vec![1], "Primary-language completed_lessons must not mix English lesson 2");
}

#[test]
fn test_lesson_completion_invalid_nan_or_negative_accuracy_rejected() {
    let mut user = UserProfile::new("سالم", "arabic", "مبتدئ", 30);

    for bad_acc in [f64::NAN, f64::INFINITY, -10.0, 0.0] {
        user.add_record(SessionRecord {
            exercise_type: ExerciseType::Lesson { number: 3, exercise: None },
            date_iso: "2026-11-12T10:00:00Z".to_string(),
            timestamp: None,
            lesson_id: Some(3),
            lesson_title: Some("الدرس 3".to_string()),
            language: Some("arabic".to_string()),
            duration_secs: 30.0,
            gross_wpm: 30.0,
            net_wpm: 30.0,
            accuracy: bad_acc,
            error_count: 0,
        });
    }

    assert!(!user.is_lesson_completed("arabic", 3));
    assert!(user.completed_lessons.is_empty());
}

#[test]
fn test_stored_profile_with_extra_preference_field_loads_and_keeps_data() {
    use typing_tutor::model::profile::{LoadStatus, ProfileStore};

    let dir = std::env::temp_dir().join(format!("typing_tutor_extra_pref_{}", std::process::id()));
    let _ = std::fs::remove_dir_all(&dir);
    std::fs::create_dir_all(&dir).unwrap();
    let profiles_path = dir.join("profiles.json");

    let json_with_future_field = r#"{
        "active_user": "سالم",
        "profiles": [
            {
                "name": "سالم",
                "language": "arabic",
                "level": "مبتدئ",
                "target_wpm": 35,
                "completed_lessons": [0, 1],
                "history": [],
                "preferences": {
                    "training_language": "english",
                    "font_family": "Consolas",
                    "font_size": 26,
                    "sound_theme": "soft",
                    "sound_enabled": true,
                    "future_setting_v2": "keep_loading"
                }
            }
        ]
    }"#;
    std::fs::write(&profiles_path, json_with_future_field).unwrap();

    let (store, status) = ProfileStore::load_or_default_with_status(&profiles_path);
    assert_eq!(status, LoadStatus::LoadedValid, "Extra preference field in profiles.json must not fail or quarantine");
    assert_eq!(store.active_user, "سالم");
    let p = store.get_active_profile().unwrap();
    let prefs = p.preferences.as_ref().unwrap();
    assert_eq!(prefs.training_language, "english");
    assert_eq!(prefs.font_family, "Consolas");
    assert_eq!(prefs.font_size, 26);

    let _ = std::fs::remove_dir_all(&dir);
}

#[test]
fn test_record_user_session_unknown_target_user_returns_error_without_crediting_active() {
    use typing_tutor::model::profile::ProfileStore;

    let mut store = ProfileStore::new();
    let record = SessionRecord {
        exercise_type: ExerciseType::Lesson { number: 1, exercise: None },
        date_iso: "2026-11-12T10:00:00Z".to_string(),
        timestamp: None,
        lesson_id: Some(1),
        lesson_title: Some("الدرس 1".to_string()),
        language: Some("arabic".to_string()),
        duration_secs: 40.0,
        gross_wpm: 35.0,
        net_wpm: 34.0,
        accuracy: 98.0,
        error_count: 1,
    };

    let res = store.try_record_user_session(Some("nonexistent_trainee"), record);
    assert!(res.is_err(), "Unknown target_user must return an error");
    assert!(
        store.get_active_profile().unwrap().history.is_empty(),
        "Active trainee must not be credited when target_user is unknown"
    );
}

#[test]
fn test_add_user_rejects_case_insensitive_duplicates() {
    use typing_tutor::model::profile::ProfileStore;

    let mut store = ProfileStore::new();
    store
        .add_user("Alice", "beginner", 30, "english")
        .expect("First Alice must succeed");
    let dup = store.add_user("alice", "beginner", 30, "english");
    assert!(dup.is_err(), "Case-insensitive duplicate trainee name must be rejected");
}

#[test]
fn test_lesson_requires_five_distinct_exercises() {
    let mut user = UserProfile::new("سالم", "arabic", "مبتدئ", 30);

    // Repeating exercise 1 five times must NOT complete Lesson 2
    for i in 0..5 {
        user.add_record(SessionRecord {
            exercise_type: ExerciseType::Lesson {
                number: 2,
                exercise: Some(1),
            },
            date_iso: format!("2026-11-30T10:0{}:00Z", i),
            timestamp: None,
            lesson_id: Some(2),
            lesson_title: Some("الدرس 2".to_string()),
            language: Some("arabic".to_string()),
            duration_secs: 20.0,
            gross_wpm: 45.0,
            net_wpm: 45.0,
            accuracy: 98.0,
            error_count: 0,
        });
    }
    assert!(
        !user.is_lesson_completed("arabic", 2),
        "Passing exercise 1 multiple times must NOT complete lesson 2"
    );
    assert!(!user.completed_lessons.contains(&2));

    // Failing exercise 2 (< 95%) alongside passing 3, 4, 5 must NOT complete Lesson 2
    user.add_record(SessionRecord {
        exercise_type: ExerciseType::Lesson {
            number: 2,
            exercise: Some(2),
        },
        date_iso: "2026-11-30T10:10:00Z".to_string(),
        timestamp: None,
        lesson_id: Some(2),
        lesson_title: Some("الدرس 2".to_string()),
        language: Some("arabic".to_string()),
        duration_secs: 20.0,
        gross_wpm: 35.0,
        net_wpm: 32.0,
        accuracy: 92.0,
        error_count: 3,
    });
    for ex in 3..=5 {
        user.add_record(SessionRecord {
            exercise_type: ExerciseType::Lesson {
                number: 2,
                exercise: Some(ex),
            },
            date_iso: format!("2026-11-30T10:1{}:00Z", ex),
            timestamp: None,
            lesson_id: Some(2),
            lesson_title: Some("الدرس 2".to_string()),
            language: Some("arabic".to_string()),
            duration_secs: 25.0,
            gross_wpm: 38.0,
            net_wpm: 36.0,
            accuracy: 96.0,
            error_count: 1,
        });
    }
    assert!(
        !user.is_lesson_completed("arabic", 2),
        "Lesson 2 must still be incomplete while exercise 2 is below 95%"
    );

    // Passing exercise 2 completes all 1..=5 distinct exercises
    user.add_record(SessionRecord {
        exercise_type: ExerciseType::Lesson {
            number: 2,
            exercise: Some(2),
        },
        date_iso: "2026-11-30T10:20:00Z".to_string(),
        timestamp: None,
        lesson_id: Some(2),
        lesson_title: Some("الدرس 2".to_string()),
        language: Some("arabic".to_string()),
        duration_secs: 25.0,
        gross_wpm: 38.0,
        net_wpm: 36.0,
        accuracy: 95.0,
        error_count: 1,
    });
    assert!(user.is_lesson_completed("arabic", 2));
    assert!(user.completed_lessons.contains(&2));
}

#[test]
fn test_legacy_lesson_19_scrubbed_on_migration_while_0_to_18_preserved() {
    use typing_tutor::model::profile::{LoadStatus, ProfileStore, CURRENT_PROFILE_SCHEMA_VERSION};

    let dir = std::env::temp_dir().join(format!("typing_tutor_mig19_{}", std::process::id()));
    let _ = std::fs::remove_dir_all(&dir);
    std::fs::create_dir_all(&dir).unwrap();
    let profiles_path = dir.join("profiles.json");

    let legacy_json = r#"{
        "active_user": "سالم",
        "profiles": [
            {
                "name": "سالم",
                "language": "arabic",
                "level": "مبتدئ",
                "target_wpm": 35,
                "completed_lessons": [0, 19],
                "completed_lessons_by_language": {
                    "arabic": [0, 19]
                },
                "history": [
                    {
                        "exercise_type": { "type": "Lesson", "number": 0 },
                        "date_iso": "2026-11-12T10:00:00Z",
                        "lesson_id": 0,
                        "lesson_title": "الدرس 0",
                        "language": "arabic",
                        "duration_secs": 30.0,
                        "gross_wpm": 25.0,
                        "net_wpm": 25.0,
                        "accuracy": 97.0,
                        "error_count": 1
                    },
                    {
                        "exercise_type": { "type": "Lesson", "number": 19 },
                        "date_iso": "2026-11-12T11:00:00Z",
                        "lesson_id": 19,
                        "lesson_title": "الدرس 19: المراجعة الشاملة للمستوى المبتدئ",
                        "language": "arabic",
                        "duration_secs": 80.0,
                        "gross_wpm": 40.0,
                        "net_wpm": 40.0,
                        "accuracy": 98.0,
                        "error_count": 1
                    }
                ]
            },
            {
                "name": "قديم",
                "language": "arabic",
                "level": "مبتدئ",
                "target_wpm": 30,
                "completed_lessons": [0, 1, 19],
                "history": []
            }
        ]
    }"#;
    std::fs::write(&profiles_path, legacy_json).unwrap();

    let (mut store, status) = ProfileStore::load_or_default_with_status(&profiles_path);
    assert_eq!(status, LoadStatus::LoadedValid);
    assert_eq!(store.schema_version, CURRENT_PROFILE_SCHEMA_VERSION);

    let salem = store.profiles.iter().find(|p| p.name == "سالم").unwrap();
    assert_eq!(salem.history.len(), 2, "History records must never be deleted");
    assert_eq!(salem.completed_lessons, vec![0]);
    assert_eq!(salem.completed_lessons_for("arabic"), vec![0]);
    assert!(!salem.is_lesson_completed("arabic", 19), "Legacy Lesson 19 Review must NOT credit new Numpad 19");

    let qadeem = store.profiles.iter().find(|p| p.name == "قديم").unwrap();
    assert_eq!(qadeem.completed_lessons, vec![0, 1], "Empty-history profile preserves 0..=18 and scrubs 19");
    assert_eq!(qadeem.completed_lessons_for("arabic"), vec![0, 1]);

    // Later passing all 5 Numpad 19 exercises grants Lesson 19 completion
    for ex in 1..=5 {
        store.record_active_session(SessionRecord {
            exercise_type: ExerciseType::Lesson {
                number: 19,
                exercise: Some(ex),
            },
            date_iso: format!("2026-11-30T12:0{}:00Z", ex),
            timestamp: None,
            lesson_id: Some(19),
            lesson_title: Some("الدرس 19: لوحة الأرقام — ارتكاز 4 5 6".to_string()),
            language: Some("arabic".to_string()),
            duration_secs: 20.0,
            gross_wpm: 45.0,
            net_wpm: 45.0,
            accuracy: 98.0,
            error_count: 0,
        });
    }
    let salem_after = store.profiles.iter().find(|p| p.name == "سالم").unwrap();
    assert_eq!(salem_after.completed_lessons_for("arabic"), vec![0, 19]);

    let _ = std::fs::remove_dir_all(&dir);
}
