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
    assert!(!prefs.sound_enabled);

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

#[test]
fn test_update_preferences_valid_and_font_size_clamping() {
    let mut store = ProfileStore::new();

    // Out-of-range font_size (low -> 16, high -> 42) must clamp
    let low_req: IpcRequest = serde_json::from_str(
        r#"{
            "action": "UpdatePreferences",
            "payload": {
                "username": "المتدرب",
                "preferences": {
                    "training_language": "English",
                    "font_family": "Segoe UI Variable",
                    "font_size": 4,
                    "sound_theme": "TYPEWRITER",
                    "sound_enabled": true
                }
            }
        }"#,
    )
    .expect("valid request with normalizable casing must parse");

    let res = handle_ipc_message(&mut store, low_req);
    assert!(matches!(res, IpcResponse::Ok(_)));
    let prefs = store.get_active_profile().unwrap().preferences.as_ref().unwrap();
    assert_eq!(prefs.training_language, "english");
    assert_eq!(prefs.font_family, "Segoe UI Variable");
    assert_eq!(prefs.font_size, 16);
    assert_eq!(prefs.sound_theme, "typewriter");

    let high_req: IpcRequest = serde_json::from_str(
        r#"{
            "action": "UpdatePreferences",
            "payload": {
                "username": "المتدرب",
                "preferences": {
                    "training_language": "arabic",
                    "font_family": "Cairo",
                    "font_size": 999,
                    "sound_theme": "soft",
                    "sound_enabled": true
                }
            }
        }"#,
    )
    .unwrap();
    let res2 = handle_ipc_message(&mut store, high_req);
    assert!(matches!(res2, IpcResponse::Ok(_)));
    let prefs2 = store.get_active_profile().unwrap().preferences.as_ref().unwrap();
    assert_eq!(prefs2.font_size, 42);
}

#[test]
fn test_update_preferences_rejects_bad_language_theme_long_strings_and_unknown_fields() {
    use typing_tutor::model::profile::UserPreferences;

    let mut store = ProfileStore::new();
    let baseline = UserPreferences {
        training_language: "arabic".to_string(),
        font_family: "Cairo".to_string(),
        font_size: 24,
        sound_theme: "mechanical".to_string(),
        sound_enabled: true,
    };
    store.get_active_profile_mut().unwrap().preferences = Some(baseline.clone());

    // 1. Unknown field on UpdatePreferences payload -> rejected at deserialization
    let unknown_payload_field = r#"{
        "action": "UpdatePreferences",
        "payload": {
            "username": "المتدرب",
            "extra": 123,
            "preferences": {
                "training_language": "english",
                "font_family": "Cairo",
                "font_size": 24,
                "sound_theme": "soft",
                "sound_enabled": true
            }
        }
    }"#;
    assert!(
        serde_json::from_str::<IpcRequest>(unknown_payload_field).is_err(),
        "Unknown field on UpdatePreferences payload must be rejected"
    );

    // 2. Unknown field inside preferences -> rejected at deserialization
    let unknown_pref_field = r#"{
        "action": "UpdatePreferences",
        "payload": {
            "username": "المتدرب",
            "preferences": {
                "training_language": "english",
                "font_family": "Cairo",
                "font_size": 24,
                "sound_theme": "soft",
                "sound_enabled": true,
                "injected": true
            }
        }
    }"#;
    assert!(
        serde_json::from_str::<IpcRequest>(unknown_pref_field).is_err(),
        "Unknown field inside UpdatePreferences preferences must be rejected"
    );

    // 3. Disallowed language, sound_theme, unsafe/overlong font_family, overlong username -> error, nothing saved
    let bad_requests = vec![
        IpcRequest::UpdatePreferences {
            username: "المتدرب".to_string(),
            preferences: UserPreferences {
                training_language: "french".to_string(),
                ..baseline.clone()
            },
        },
        IpcRequest::UpdatePreferences {
            username: "المتدرب".to_string(),
            preferences: UserPreferences {
                sound_theme: "airhorn".to_string(),
                ..baseline.clone()
            },
        },
        IpcRequest::UpdatePreferences {
            username: "المتدرب".to_string(),
            preferences: UserPreferences {
                font_family: "Cairo; background: url(evil)".to_string(),
                ..baseline.clone()
            },
        },
        IpcRequest::UpdatePreferences {
            username: "المتدرب".to_string(),
            preferences: UserPreferences {
                font_family: "A".repeat(65),
                ..baseline.clone()
            },
        },
        IpcRequest::UpdatePreferences {
            username: "المتدرب".to_string(),
            preferences: UserPreferences {
                font_family: "   ".to_string(),
                ..baseline.clone()
            },
        },
        IpcRequest::UpdatePreferences {
            username: "x".repeat(65),
            preferences: UserPreferences {
                training_language: "english".to_string(),
                ..baseline.clone()
            },
        },
    ];

    for bad in bad_requests {
        let res = handle_ipc_message(&mut store, bad);
        assert!(matches!(res, IpcResponse::Error(_)), "Bad preference input must return IpcResponse::Error");
        assert_eq!(
            store.get_active_profile().unwrap().preferences.as_ref().unwrap(),
            &baseline,
            "Rejected preference update must not alter saved preferences"
        );
    }
}

#[test]
fn test_ipc_save_session_result_unknown_target_user_returns_error() {
    let mut store = ProfileStore::new();
    let req = IpcRequest::SaveSessionResult {
        target_user: Some("ghost_user".to_string()),
        exercise_type: None,
        lesson_id: Some(1),
        lesson_title: Some("Lesson 1".to_string()),
        language: Some("english".to_string()),
        date_iso: Some("2026-11-12T12:00:00Z".to_string()),
        wpm: 40.0,
        net_wpm: 38.0,
        accuracy: 98.0,
        errors: 1,
        duration_seconds: 30.0,
        is_test: false,
    };

    let res = handle_ipc_message(&mut store, req);
    assert!(matches!(res, IpcResponse::Error(_)), "Unknown target_user must return IpcResponse::Error");
    assert!(
        store.get_active_profile().unwrap().history.is_empty(),
        "Unknown target_user session must not be credited to active user"
    );
}

#[test]
fn test_update_preferences_rejects_username_over_32_chars() {
    use typing_tutor::model::profile::UserPreferences;
    let mut store = ProfileStore::new();
    let req = IpcRequest::UpdatePreferences {
        username: "x".repeat(33),
        preferences: UserPreferences::default(),
    };
    let res = handle_ipc_message(&mut store, req);
    assert!(
        matches!(res, IpcResponse::Error(ref msg) if msg == "Invalid username"),
        "Username > 32 chars must return Invalid username error, got: {:?}",
        res
    );
}

#[test]
fn test_flush_persistence_on_event_flushes_on_loop_destroyed_and_close_requested() {
    use std::path::Path;
    use tao::event::{Event, StartCause, WindowEvent};
    use typing_tutor::ui::window::{flush_persistence_on_event, flush_persistence_on_window_event};

    let dir = env::temp_dir().join(format!("tt_shutdown_flush_test_{}", std::process::id()));
    let _ = fs::remove_dir_all(&dir);
    fs::create_dir_all(&dir).unwrap();
    let target_path = dir.join("profiles.json");

    let worker = ProfilePersistenceWorker::spawn(target_path.clone());
    let mut store = ProfileStore::new();
    store.active_user = "shutdown_saved_user".to_string();
    worker.enqueue_save(store);

    // Non-shutdown event does not flush
    let init_ev: Event<'_, ()> = Event::NewEvents(StartCause::Init);
    assert!(!flush_persistence_on_event(&init_ev, &worker));

    // LoopDestroyed (emitted by tao on Windows WM_ENDSESSION OS logoff/shutdown before exit(0)) MUST flush
    let loop_ev: Event<'_, ()> = Event::LoopDestroyed;
    assert!(flush_persistence_on_event(&loop_ev, &worker));

    let (loaded, _) = ProfileStore::load_or_default_with_status(&target_path);
    assert_eq!(
        loaded.active_user, "shutdown_saved_user",
        "Event::LoopDestroyed must flush queued ProfileStore writes before OS shutdown exit"
    );

    // WindowEvent::CloseRequested MUST also flush
    let mut store2 = ProfileStore::new();
    store2.active_user = "close_saved_user".to_string();
    worker.enqueue_save(store2);
    assert!(flush_persistence_on_window_event(&WindowEvent::CloseRequested, &worker));

    let (loaded2, _) = ProfileStore::load_or_default_with_status(&target_path);
    assert_eq!(loaded2.active_user, "close_saved_user");

    // Verify window.rs routes IPC through the unified custom protocol API without legacy with_ipc_handler
    let window_rs = fs::read_to_string(Path::new("src/ui/window.rs")).unwrap();
    assert!(
        !window_rs.contains(".with_ipc_handler("),
        "window.rs must use unified /api/ipc transport instead of legacy one-way with_ipc_handler"
    );

    drop(worker);
    let _ = fs::remove_dir_all(&dir);
}

#[test]
fn test_ipc_persists_app_settings_custom_articles_weak_keys_and_words_war_high_scores() {
    use std::collections::BTreeMap;

    let mut store = ProfileStore::new();

    // 1. UpdateAppSettings valid + invalid rejection
    let settings_req: IpcRequest = serde_json::from_str(
        r#"{
            "action": "UpdateAppSettings",
            "payload": {
                "theme": "DARK",
                "ui_language": "EN",
                "font_ar": "Amiri",
                "font_en": "Consolas",
                "sound_theme": "soft",
                "pace_racer_visible": false,
                "auto_next": false,
                "show_sample_dictations": false,
                "dictation_speed": 0.75
            }
        }"#,
    )
    .unwrap();
    assert!(matches!(handle_ipc_message(&mut store, settings_req), IpcResponse::Ok(_)));
    assert_eq!(store.app_settings.theme.as_deref(), Some("dark"));
    assert_eq!(store.app_settings.ui_language.as_deref(), Some("en"));
    assert_eq!(store.app_settings.pace_racer_visible, Some(false));
    assert_eq!(store.app_settings.auto_next, Some(false));
    assert_eq!(store.app_settings.dictation_speed, Some(0.75));

    let bad_theme_req = IpcRequest::UpdateAppSettings {
        theme: Some("neon".to_string()),
        ui_language: None,
        font_ar: None,
        font_en: None,
        sound_theme: None,
        pace_racer_visible: None,
        auto_next: None,
        show_sample_dictations: None,
        dictation_speed: None,
    };
    assert!(matches!(handle_ipc_message(&mut store, bad_theme_req), IpcResponse::Error(_)));

    // 2. SaveCustomArticle + DeleteCustomArticle
    let add_art = IpcRequest::SaveCustomArticle {
        id: "c_art_1".to_string(),
        category: "science".to_string(),
        title: "Physics".to_string(),
        text: "Energy and momentum conservation.".to_string(),
        created_at: "2026-11-30T10:00:00Z".to_string(),
    };
    assert!(matches!(handle_ipc_message(&mut store, add_art), IpcResponse::Ok(_)));
    assert_eq!(store.custom_articles.len(), 1);

    let del_art = IpcRequest::DeleteCustomArticle {
        id: "c_art_1".to_string(),
    };
    assert!(matches!(handle_ipc_message(&mut store, del_art), IpcResponse::Ok(_)));
    assert!(store.custom_articles.is_empty());

    // 3. UpdateWeakKeys (replace & merge)
    let mut mistakes = BTreeMap::new();
    mistakes.insert("ب".to_string(), 3);
    let wk_req = IpcRequest::UpdateWeakKeys {
        username: "المتدرب".to_string(),
        mistakes,
        merge: false,
    };
    assert!(matches!(handle_ipc_message(&mut store, wk_req), IpcResponse::Ok(_)));
    assert_eq!(store.get_active_profile().unwrap().weak_keys.get("ب"), Some(&3));

    // 4. UpdateWordsWarHighScore keeps max score and validates tier
    let hs1 = IpcRequest::UpdateWordsWarHighScore {
        username: "المتدرب".to_string(),
        tier: "beginner".to_string(),
        score: 500,
    };
    assert!(matches!(handle_ipc_message(&mut store, hs1), IpcResponse::Ok(_)));
    let hs2 = IpcRequest::UpdateWordsWarHighScore {
        username: "المتدرب".to_string(),
        tier: "beginner".to_string(),
        score: 300,
    };
    assert!(matches!(handle_ipc_message(&mut store, hs2), IpcResponse::Ok(_)));
    assert_eq!(
        store.get_active_profile().unwrap().words_war_high_scores.get("beginner"),
        Some(&500)
    );

    let bad_tier = IpcRequest::UpdateWordsWarHighScore {
        username: "المتدرب".to_string(),
        tier: "godmode".to_string(),
        score: 999,
    };
    assert!(matches!(handle_ipc_message(&mut store, bad_tier), IpcResponse::Error(_)));
}

