use arabictyping::model::profile::ProfileStore;
use arabictyping::ui::ipc::{handle_ipc_message, IpcRequest, IpcResponse};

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
