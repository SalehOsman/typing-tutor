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
    assert_eq!(record.exercise_type, ExerciseType::Lesson { number: 3 });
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
    assert_eq!(record.exercise_type, ExerciseType::Lesson { number: 0 });
    assert_eq!(record.lesson_id, None, "lesson_id must be None when absent/null");
    assert_eq!(record.lesson_title.as_deref(), Some("مقال: تاريخ الطباعة"));
    assert_eq!(record.date_iso, "2026-11-07T03:30:00Z");
    assert!(!active.completed_lessons.contains(&0), "0 must not be added to completed_lessons");
}
