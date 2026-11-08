use std::env;
use std::fs;
use typing_tutor::model::profile::ProfileStore;
use typing_tutor::ui::ipc::{
    handle_ipc_message, IpcRequest, IpcResponse, ProfilePersistenceWorker,
};

#[test]
fn test_user_ipc_requests() {
    let mut store = ProfileStore::new();
    assert_eq!(store.active_user, "المتدرب");

    // 1. GetStore
    let res = handle_ipc_message(&mut store, IpcRequest::GetStore);
    match res {
        IpcResponse::Ok(val) => {
            assert_eq!(val["active_user"], "المتدرب");
            assert_eq!(val["profiles"].as_array().unwrap().len(), 1);
        }
        _ => panic!("Expected Ok response for GetStore"),
    }

    // 2. CreateUser
    let create_req = IpcRequest::CreateUser {
        name: "خالد".to_string(),
        level: "متقدم".to_string(),
        target_wpm: 50,
        language: "arabic".to_string(),
    };
    let res = handle_ipc_message(&mut store, create_req);
    match res {
        IpcResponse::Ok(val) => {
            assert_eq!(val["active_user"], "خالد");
            assert_eq!(val["profiles"].as_array().unwrap().len(), 2);
        }
        _ => panic!("Expected Ok response for CreateUser"),
    }

    // 3. SwitchUser
    let switch_req = IpcRequest::SwitchUser {
        name: "المتدرب".to_string(),
    };
    let res = handle_ipc_message(&mut store, switch_req);
    match res {
        IpcResponse::Ok(val) => {
            assert_eq!(val["active_user"], "المتدرب");
        }
        _ => panic!("Expected Ok response for SwitchUser"),
    }

    // 4. SaveSessionResult
    let save_req = IpcRequest::SaveSessionResult {
        target_user: None,
        exercise_type: None,
        lesson_id: Some(1),
        lesson_title: Some("الدرس الأول".to_string()),
        language: Some("arabic".to_string()),
        date_iso: Some("2026-11-06T15:00:00Z".to_string()),
        wpm: 45.0,
        net_wpm: 42.0,
        accuracy: 97.0,
        errors: 2,
        duration_seconds: 30.0,
        is_test: false,
    };
    let res = handle_ipc_message(&mut store, save_req);
    match res {
        IpcResponse::Ok(val) => {
            assert!(val["saved"].as_bool().unwrap());
        }
        _ => panic!("Expected Ok response for SaveSessionResult"),
    }

    let active = store.get_active_profile().unwrap();
    assert_eq!(active.history.len(), 1);
    assert_eq!(active.history[0].net_wpm, 42.0);

    // 5. UpdatePreferences
    use typing_tutor::model::profile::UserPreferences;
    let update_pref_req = IpcRequest::UpdatePreferences {
        username: "المتدرب".to_string(),
        preferences: UserPreferences {
            training_language: "english".to_string(),
            font_family: "Amiri".to_string(),
            font_size: 26,
            sound_theme: "soft".to_string(),
            sound_enabled: false,
        },
    };
    let res = handle_ipc_message(&mut store, update_pref_req);
    match res {
        IpcResponse::Ok(val) => {
            assert_eq!(val["status"], "updated");
        }
        _ => panic!("Expected Ok response for UpdatePreferences"),
    }
    let p = store.get_active_profile().unwrap();
    let prefs = p.preferences.as_ref().unwrap();
    assert_eq!(prefs.font_family, "Amiri");
    assert_eq!(prefs.font_size, 26);
    assert_eq!(prefs.sound_enabled, false);

    // 6. SaveSessionResult with explicit target_user
    let save_scoped_req = IpcRequest::SaveSessionResult {
        target_user: Some("خالد".to_string()),
        exercise_type: None,
        lesson_id: Some(2),
        lesson_title: Some("درس 2".to_string()),
        language: Some("arabic".to_string()),
        date_iso: Some("2026-11-08T11:00:00Z".to_string()),
        wpm: 50.0,
        net_wpm: 48.0,
        accuracy: 99.0,
        errors: 0,
        duration_seconds: 40.0,
        is_test: false,
    };
    let res = handle_ipc_message(&mut store, save_scoped_req);
    match res {
        IpcResponse::Ok(val) => {
            assert!(val["saved"].as_bool().unwrap());
        }
        _ => panic!("Expected Ok response for scoped SaveSessionResult"),
    }
    let khaled = store.profiles.iter().find(|p| p.name == "خالد").unwrap();
    assert_eq!(khaled.history.len(), 1);
    assert_eq!(khaled.history[0].net_wpm, 48.0);

    // 7. DeleteUser
    let del_req = IpcRequest::DeleteUser {
        name: "خالد".to_string(),
    };
    let res = handle_ipc_message(&mut store, del_req);
    match res {
        IpcResponse::Ok(val) => {
            assert_eq!(val["profiles"].as_array().unwrap().len(), 1);
        }
        _ => panic!("Expected Ok response for DeleteUser"),
    }
}

#[test]
fn test_background_persistence_worker_saves_and_coalesces() {
    let dir = env::temp_dir().join(format!("typing_tutor_worker_test_{}", std::process::id()));
    let _ = fs::remove_dir_all(&dir);
    fs::create_dir_all(&dir).unwrap();
    let target_path = dir.join("profiles.json");

    let worker = ProfilePersistenceWorker::spawn(target_path.clone());
    let mut store = ProfileStore::new();

    for i in 1..=10 {
        let req = IpcRequest::CreateUser {
            name: format!("متدرب_{}", i),
            level: "متوسط".to_string(),
            target_wpm: 30 + i,
            language: "arabic".to_string(),
        };
        let _ = handle_ipc_message(&mut store, req);
        worker.enqueue_save(store.clone());
    }

    worker.flush();
    let writes = worker.save_count();
    assert!(
        (1..10).contains(&writes),
        "Worker must coalesce rapid saves into fewer disk writes than enqueued (got {} writes for 10 enqueues)",
        writes
    );
    drop(worker);

    let (loaded, _) = ProfileStore::load_or_default_with_status(&target_path);
    assert_eq!(loaded.active_user, "متدرب_10");
    assert_eq!(loaded.profiles.len(), 11);

    let _ = fs::remove_dir_all(&dir);
}

#[test]
fn test_background_persistence_worker_logs_and_reports_save_failure() {
    let dir = env::temp_dir().join(format!("typing_tutor_worker_fail_test_{}", std::process::id()));
    let _ = fs::remove_dir_all(&dir);
    fs::create_dir_all(&dir).unwrap();
    let target_path = dir.join("profiles.json");
    // Make target_path a directory so atomic rename/save fails
    fs::create_dir_all(&target_path).unwrap();

    let worker = ProfilePersistenceWorker::spawn(target_path.clone());
    let store = ProfileStore::new();
    worker.enqueue_save(store);
    worker.flush();

    let last_err = worker.last_save_error();
    assert!(
        last_err.is_some(),
        "Worker must record last_save_error when save_atomic fails"
    );

    let log_path = dir.join("typing-tutor.log");
    assert!(
        log_path.exists(),
        "Save failure must be appended to <data dir>/typing-tutor.log"
    );
    let log_text = fs::read_to_string(&log_path).unwrap();
    assert!(
        log_text.contains("Failed to save profile store"),
        "typing-tutor.log must contain the save failure message, got: {}",
        log_text
    );

    drop(worker);
    let _ = fs::remove_dir_all(&dir);
}

