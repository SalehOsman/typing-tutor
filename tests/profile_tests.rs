use arabictyping::model::profile::{ExerciseType, SessionRecord, UserProfile};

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
        duration_secs: 120.0,
        gross_wpm: 50.0,
        net_wpm: 46.0,
        accuracy: 98.0,
        error_count: 3,
    });

    let temp_dir = std::env::temp_dir().join("sakhr_test_profile");
    let file_path = temp_dir.join("profile.json");

    profile.save_to_file(&file_path).expect("save should succeed");
    let loaded = UserProfile::load_from_file(&file_path).expect("load should succeed");

    assert_eq!(loaded.name, "نور");
    assert_eq!(loaded.language, "english");
    assert_eq!(loaded.history.len(), 1);
    assert_eq!(loaded.history[0].net_wpm, 46.0);
}
