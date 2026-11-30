use typing_tutor::model::profile::{ExerciseType, ProfileStore};
use typing_tutor::ui::ipc::{handle_ipc_message, IpcRequest, IpcResponse};

#[test]
fn test_ipc_save_session_result() {
    let mut store = ProfileStore::new();
    let request_json = r#"{
        "action": "SaveSessionResult",
        "payload": {
            "wpm": 45.0,
            "net_wpm": 42.0,
            "accuracy": 96.5,
            "errors": 3,
            "duration_seconds": 120.0,
            "is_test": true
        }
    }"#;
    let req: IpcRequest = serde_json::from_str(request_json).unwrap();
    let response = handle_ipc_message(&mut store, req);
    assert!(matches!(response, IpcResponse::Ok(_)));
    let active = store.get_active_profile().unwrap();
    assert_eq!(active.history.len(), 1);
    assert_eq!(active.history[0].net_wpm, 42.0);
    assert_eq!(active.history[0].accuracy, 96.5);
    assert_eq!(active.history[0].error_count, 3);
}

#[test]
fn test_ipc_save_session_result_stores_real_lesson_and_title() {
    let mut store = ProfileStore::new();
    let request_json = r#"{
        "action": "SaveSessionResult",
        "payload": {
            "lesson_id": 3,
            "lesson_title": "الدرس 3: تمرين مكثف",
            "date_iso": "2026-11-07T03:00:00Z",
            "wpm": 50.0,
            "net_wpm": 48.0,
            "accuracy": 98.0,
            "errors": 1,
            "duration_seconds": 60.0,
            "is_test": false
        }
    }"#;
    let req: IpcRequest = serde_json::from_str(request_json).unwrap();
    let response = handle_ipc_message(&mut store, req);
    assert!(matches!(response, IpcResponse::Ok(_)));

    let active = store.get_active_profile().unwrap();
    assert_eq!(active.history.len(), 1);
    let record = &active.history[0];
    assert_eq!(
        record.exercise_type,
        ExerciseType::Lesson {
            number: 3,
            exercise: None
        }
    );
    assert_eq!(record.lesson_id, Some(3));
    assert_eq!(record.lesson_title.as_deref(), Some("الدرس 3: تمرين مكثف"));
    assert_eq!(record.date_iso, "2026-11-07T03:00:00Z");
    assert!(active.completed_lessons.contains(&3));
}

#[test]
fn test_ipc_save_session_result_stores_real_test_and_title() {
    let mut store = ProfileStore::new();
    let request_json = r#"{
        "action": "SaveSessionResult",
        "payload": {
            "lesson_id": 5,
            "lesson_title": "اختبار 5: تقييم السرعة",
            "date_iso": "2026-11-07T03:15:00Z",
            "wpm": 60.0,
            "net_wpm": 58.0,
            "accuracy": 99.0,
            "errors": 1,
            "duration_seconds": 120.0,
            "is_test": true
        }
    }"#;
    let req: IpcRequest = serde_json::from_str(request_json).unwrap();
    let response = handle_ipc_message(&mut store, req);
    assert!(matches!(response, IpcResponse::Ok(_)));

    let active = store.get_active_profile().unwrap();
    assert_eq!(active.history.len(), 1);
    let record = &active.history[0];
    assert_eq!(record.exercise_type, ExerciseType::Test { number: 5 });
    assert_eq!(record.lesson_id, Some(5));
    assert_eq!(record.lesson_title.as_deref(), Some("اختبار 5: تقييم السرعة"));
    assert_eq!(record.date_iso, "2026-11-07T03:15:00Z");
}

#[test]
fn test_ipc_save_session_result_null_lesson_id_stores_none_and_number_zero() {
    let mut store = ProfileStore::new();
    let request_json = r#"{
        "action": "SaveSessionResult",
        "payload": {
            "lesson_id": null,
            "lesson_title": "مقال: تاريخ الطباعة",
            "date_iso": "2026-11-07T03:30:00Z",
            "wpm": 40.0,
            "net_wpm": 39.0,
            "accuracy": 99.0,
            "errors": 1,
            "duration_seconds": 90.0,
            "is_test": false
        }
    }"#;
    let req: IpcRequest = serde_json::from_str(request_json).unwrap();
    let response = handle_ipc_message(&mut store, req);
    assert!(matches!(response, IpcResponse::Ok(_)));

    let active = store.get_active_profile().unwrap();
    assert_eq!(active.history.len(), 1);
    let record = &active.history[0];
    // Must be Lesson { number: 0 } and lesson_id: None, never invent 1!
    assert_eq!(
        record.exercise_type,
        ExerciseType::Lesson {
            number: 0,
            exercise: None
        }
    );
    assert_eq!(record.lesson_id, None, "lesson_id must be None when absent/null");
    assert_eq!(record.lesson_title.as_deref(), Some("مقال: تاريخ الطباعة"));
    assert_eq!(record.date_iso, "2026-11-07T03:30:00Z");
    assert!(!active.completed_lessons.contains(&0), "0 must not be added to completed_lessons");
}

#[test]
fn test_ipc_save_session_result_round_trips_language_and_defaults_legacy_none() {
    let mut store = ProfileStore::new();
    let en_json = r#"{
        "action": "SaveSessionResult",
        "payload": {
            "lesson_id": 1,
            "lesson_title": "Lesson 1: Home Row (Basic Keys)",
            "language": "english",
            "date_iso": "2026-11-07T04:00:00Z",
            "wpm": 52.0,
            "net_wpm": 50.0,
            "accuracy": 96.4285,
            "errors": 1,
            "duration_seconds": 60.0,
            "is_test": false
        }
    }"#;
    let req: IpcRequest = serde_json::from_str(en_json).unwrap();
    let res = handle_ipc_message(&mut store, req);
    assert!(matches!(res, IpcResponse::Ok(_)));

    let serialized = serde_json::to_string(&store).unwrap();
    let round_tripped: ProfileStore = serde_json::from_str(&serialized).unwrap();
    let active = round_tripped.get_active_profile().unwrap();
    assert_eq!(active.history.len(), 1);
    assert_eq!(active.history[0].language.as_deref(), Some("english"));
    assert!((active.history[0].accuracy - 96.4285).abs() < 1e-6);

    // Legacy payload without language defaults to None
    let legacy_req_json = r#"{
        "action": "SaveSessionResult",
        "payload": {
            "lesson_id": 2,
            "lesson_title": "الدرس 2",
            "date_iso": "2026-11-07T04:05:00Z",
            "wpm": 40.0,
            "net_wpm": 38.0,
            "accuracy": 95.0,
            "errors": 1,
            "duration_seconds": 60.0,
            "is_test": false
        }
    }"#;
    let req2: IpcRequest = serde_json::from_str(legacy_req_json).unwrap();
    let _ = handle_ipc_message(&mut store, req2);
    let active2 = store.get_active_profile().unwrap();
    assert_eq!(active2.history[1].language, None);
}

#[test]
fn test_ipc_save_session_result_stores_sample_dictation_exercise_type() {
    let mut store = ProfileStore::new();
    let request_json = r#"{
        "action": "SaveSessionResult",
        "payload": {
            "exercise_type": {
                "type": "Dictation",
                "id": "sample:ar-sample-01"
            },
            "lesson_title": "حين تنطق الأصابع",
            "language": "arabic",
            "date_iso": "2026-11-07T12:00:00Z",
            "wpm": 35.0,
            "net_wpm": 33.5,
            "accuracy": 98.2,
            "errors": 1,
            "duration_seconds": 95.0,
            "is_test": false
        }
    }"#;
    let req: IpcRequest = serde_json::from_str(request_json).unwrap();
    let res = handle_ipc_message(&mut store, req);
    assert!(matches!(res, IpcResponse::Ok(_)));

    let active = store.get_active_profile().unwrap();
    assert_eq!(active.history.len(), 1);
    let record = &active.history[0];
    assert_eq!(
        record.exercise_type,
        ExerciseType::Dictation {
            id: "sample:ar-sample-01".to_string()
        }
    );
    assert_eq!(record.lesson_title.as_deref(), Some("حين تنطق الأصابع"));
    assert_eq!(record.language.as_deref(), Some("arabic"));
    assert_eq!(record.lesson_id, None);
}

#[test]
fn test_ipc_save_session_rejects_out_of_range_exercise_index() {
    let mut store = ProfileStore::new();
    for bad_ex in [0u32, 6u32] {
        let req_json = format!(
            r#"{{
                "action": "SaveSessionResult",
                "payload": {{
                    "exercise_type": {{
                        "type": "Lesson",
                        "number": 1,
                        "exercise": {}
                    }},
                    "lesson_id": 1,
                    "lesson_title": "الدرس 1",
                    "language": "arabic",
                    "wpm": 35.0,
                    "net_wpm": 35.0,
                    "accuracy": 98.0,
                    "errors": 0,
                    "duration_seconds": 25.0,
                    "is_test": false
                }}
            }}"#,
            bad_ex
        );
        let req: IpcRequest = serde_json::from_str(&req_json).unwrap();
        let res = handle_ipc_message(&mut store, req);
        assert!(
            matches!(res, IpcResponse::Error(_)),
            "Exercise index {} must be rejected by IPC",
            bad_ex
        );
    }
    assert!(store.get_active_profile().unwrap().history.is_empty());
}

#[test]
fn test_ipc_save_session_result_tracks_five_exercises() {
    let mut store = ProfileStore::new();
    for ex in 1..=5u32 {
        let req_json = format!(
            r#"{{
                "action": "SaveSessionResult",
                "payload": {{
                    "exercise_type": {{
                        "type": "Lesson",
                        "number": 4,
                        "exercise": {}
                    }},
                    "lesson_id": 4,
                    "lesson_title": "الدرس 4",
                    "language": "arabic",
                    "wpm": 40.0,
                    "net_wpm": 39.0,
                    "accuracy": 97.5,
                    "errors": 1,
                    "duration_seconds": 30.0,
                    "is_test": false
                }}
            }}"#,
            ex
        );
        let req: IpcRequest = serde_json::from_str(&req_json).unwrap();
        let res = handle_ipc_message(&mut store, req);
        assert!(matches!(res, IpcResponse::Ok(_)));
        let active = store.get_active_profile().unwrap();
        if ex < 5 {
            assert!(!active.is_lesson_completed("arabic", 4));
        } else {
            assert!(active.is_lesson_completed("arabic", 4));
        }
    }
}


