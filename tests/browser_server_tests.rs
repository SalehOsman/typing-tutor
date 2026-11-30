use std::env;
use std::fs;
use std::io::{Read, Write};
use std::net::TcpStream;
use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, AtomicUsize, Ordering};
use std::sync::{Arc, Mutex};
use std::thread;
use std::time::Duration;
use typing_tutor::dictations::DictationStore;
use typing_tutor::model::profile::ProfileStore;
use typing_tutor::ui::browser_server::{
    check_request_allowed, constant_time_eq, find_app_mode_browser_candidates,
    find_firefox_candidates, generate_browser_token, generate_browser_token_with,
    handle_http_request, run_browser_fallback, should_exit_browser_server,
    start_browser_server_background, BrowserServerState,
};
use typing_tutor::ui::ipc::format_save_status_json;

static COUNTER: AtomicUsize = AtomicUsize::new(0);

struct TempTestDir(PathBuf);

impl TempTestDir {
    fn new(prefix: &str) -> Self {
        let id = COUNTER.fetch_add(1, Ordering::SeqCst);
        let dir = env::temp_dir().join(format!(
            "typing_tutor_browser_test_{}_{}_{}",
            prefix,
            std::process::id(),
            id
        ));
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).unwrap();
        Self(dir)
    }

    fn path(&self) -> &std::path::Path {
        &self.0
    }
}

impl Drop for TempTestDir {
    fn drop(&mut self) {
        let _ = fs::remove_dir_all(&self.0);
    }
}

fn create_test_state(dir: &std::path::Path) -> BrowserServerState {
    let dict_dir = dir.join("dictations");
    let profiles_path = dir.join("profiles.json");
    let dict_store = DictationStore::open(&dict_dir).expect("open dictation store");
    let profile_store = ProfileStore::default();
    profile_store
        .save_atomic(&profiles_path)
        .expect("save initial profile store");

    BrowserServerState::new(
        Arc::new(Mutex::new(Some(dict_store))),
        Arc::new(Mutex::new(profile_store)),
        profiles_path,
        true,
        "none",
        Arc::new(AtomicBool::new(false)),
        "test-token-0123456789abcdef0123456789abcdef".to_string(),
    )
}

#[test]
fn test_browser_server_serves_index_html_and_sets_connected_flag() {
    let tmp = TempTestDir::new("index");
    let state = create_test_state(tmp.path());

    assert!(!state.client_connected_once.load(Ordering::SeqCst));
    let (status, mime, body) = handle_http_request("GET", "/index.html", &[], &state);
    assert_eq!(status, 200);
    assert!(mime.starts_with("text/html"));
    let html = String::from_utf8_lossy(&body);
    assert!(html.contains("Typing Tutor"));
    assert!(state.client_connected_once.load(Ordering::SeqCst));
}

#[test]
fn test_browser_server_get_profile_and_post_ipc_persistence() {
    let tmp = TempTestDir::new("profile");
    let state = create_test_state(tmp.path());

    // 1. GET /api/profile returns initial store
    let (status, mime, body) = handle_http_request("GET", "/api/profile", &[], &state);
    assert_eq!(status, 200);
    assert!(mime.contains("application/json"));
    let loaded: ProfileStore = serde_json::from_slice(&body).expect("valid ProfileStore JSON");
    assert_eq!(loaded.profiles.len(), 1);

    // 2. POST /api/ipc CreateUser persists new trainee to disk
    let ipc_payload = serde_json::json!({
        "action": "CreateUser",
        "payload": {
            "name": "سارة",
            "level": "متقدم",
            "target_wpm": 65
        }
    });
    let req_bytes = serde_json::to_vec(&ipc_payload).unwrap();
    let (status2, _mime2, _body2) = handle_http_request("POST", "/api/ipc", &req_bytes, &state);
    assert_eq!(status2, 200);

    // Verify persisted on disk
    let (disk_store, _) = ProfileStore::load_or_default_with_status(&state.profiles_path);
    assert_eq!(disk_store.active_user, "سارة");
    assert_eq!(disk_store.profiles.len(), 2);
}

#[test]
fn test_browser_server_delegates_dictation_routes() {
    let tmp = TempTestDir::new("dictations");
    let state = create_test_state(tmp.path());

    let (status, mime, body) = handle_http_request("GET", "/api/dictations", &[], &state);
    assert_eq!(status, 200);
    assert!(mime.contains("application/json"));
    assert_eq!(String::from_utf8_lossy(&body), "[]");
}

#[test]
fn test_browser_candidate_discovery_finds_chrome_brave_and_firefox() {
    let tmp = TempTestDir::new("browsers");
    let pf = tmp.path().join("ProgramFiles");
    let local = tmp.path().join("LocalAppData");

    let chrome_path = pf.join("Google\\Chrome\\Application\\chrome.exe");
    fs::create_dir_all(chrome_path.parent().unwrap()).unwrap();
    fs::write(&chrome_path, b"fake-chrome").unwrap();

    let brave_path = local.join("BraveSoftware\\Brave-Browser\\Application\\brave.exe");
    fs::create_dir_all(brave_path.parent().unwrap()).unwrap();
    fs::write(&brave_path, b"fake-brave").unwrap();

    let ff_path = pf.join("Mozilla Firefox\\firefox.exe");
    fs::create_dir_all(ff_path.parent().unwrap()).unwrap();
    fs::write(&ff_path, b"fake-firefox").unwrap();

    let app_browsers = find_app_mode_browser_candidates(Some(&pf), None, Some(&local));
    assert_eq!(app_browsers.len(), 2);
    assert_eq!(app_browsers[0], chrome_path);
    assert_eq!(app_browsers[1], brave_path);

    let ff_browsers = find_firefox_candidates(Some(&pf), None, Some(&local));
    assert_eq!(ff_browsers, vec![ff_path]);
}

#[test]
fn test_check_request_allowed_rejects_bad_or_missing_host_with_403() {
    let token = "secret128bittoken";
    let port = 54321;

    // Missing Host
    assert_eq!(
        check_request_allowed("GET", "/index.html", &[], token, port),
        Err(403)
    );
    // Foreign DNS rebinding Host
    assert_eq!(
        check_request_allowed(
            "GET",
            "/index.html",
            &[("Host", "evil.example.com:54321")],
            token,
            port
        ),
        Err(403)
    );
    // Wrong port
    assert_eq!(
        check_request_allowed(
            "GET",
            "/index.html",
            &[("Host", "127.0.0.1:9999")],
            token,
            port
        ),
        Err(403)
    );
    // Valid 127.0.0.1:<port> and localhost:<port> (case-insensitive header name)
    assert_eq!(
        check_request_allowed(
            "GET",
            "/index.html",
            &[("hOsT", "127.0.0.1:54321")],
            token,
            port
        ),
        Ok(())
    );
    assert_eq!(
        check_request_allowed(
            "GET",
            "/index.html",
            &[("Host", "localhost:54321")],
            token,
            port
        ),
        Ok(())
    );
}

#[test]
fn test_check_request_allowed_rejects_foreign_origin_with_403() {
    let token = "secret128bittoken";
    let port = 54321;

    // Foreign Origin
    assert_eq!(
        check_request_allowed(
            "POST",
            "/api/ipc",
            &[
                ("Host", "127.0.0.1:54321"),
                ("Origin", "https://attacker.invalid"),
                ("X-TT-Token", token),
                ("Content-Type", "application/json"),
            ],
            token,
            port
        ),
        Err(403)
    );
    // Null Origin
    assert_eq!(
        check_request_allowed(
            "POST",
            "/api/ipc",
            &[
                ("Host", "127.0.0.1:54321"),
                ("Origin", "null"),
                ("X-TT-Token", token),
                ("Content-Type", "application/json"),
            ],
            token,
            port
        ),
        Err(403)
    );
    // Valid Origin (http://127.0.0.1:<port> and http://localhost:<port>)
    assert_eq!(
        check_request_allowed(
            "POST",
            "/api/ipc",
            &[
                ("Host", "127.0.0.1:54321"),
                ("oRiGiN", "http://127.0.0.1:54321"),
                ("x-tt-token", token),
                ("Content-Type", "application/json"),
            ],
            token,
            port
        ),
        Ok(())
    );
    assert_eq!(
        check_request_allowed(
            "POST",
            "/api/ipc",
            &[
                ("Host", "localhost:54321"),
                ("Origin", "http://localhost:54321"),
                ("X-TT-Token", token),
                ("Content-Type", "application/json; charset=utf-8"),
            ],
            token,
            port
        ),
        Ok(())
    );
}

#[test]
fn test_check_request_allowed_requires_token_on_all_api_routes() {
    let token = "secret128bittoken";
    let port = 54321;

    for api_path in ["/api/profile", "/api/dictations", "/api/heartbeat", "/api/bye"] {
        assert_eq!(
            check_request_allowed("GET", api_path, &[("Host", "127.0.0.1:54321")], token, port),
            Err(403),
            "Missing token on {} must return 403",
            api_path
        );
        assert_eq!(
            check_request_allowed(
                "GET",
                api_path,
                &[("Host", "127.0.0.1:54321"), ("X-TT-Token", "wrong")],
                token,
                port
            ),
            Err(403),
            "Wrong token on {} must return 403",
            api_path
        );
        assert_eq!(
            check_request_allowed(
                "GET",
                api_path,
                &[("Host", "127.0.0.1:54321"), ("x-Tt-ToKeN", token)],
                token,
                port
            ),
            Ok(()),
            "Matching token on {} must succeed",
            api_path
        );
    }

    // /api/bye?t=<token> is allowed for sendBeacon only
    assert_eq!(
        check_request_allowed(
            "POST",
            "/api/bye?t=secret128bittoken",
            &[("Host", "127.0.0.1:54321")],
            token,
            port
        ),
        Ok(())
    );
    assert_eq!(
        check_request_allowed(
            "POST",
            "/api/bye?t=wrong",
            &[("Host", "127.0.0.1:54321")],
            token,
            port
        ),
        Err(403)
    );
    // Query token is NOT accepted on other /api/* routes
    assert_eq!(
        check_request_allowed(
            "GET",
            "/api/profile?t=secret128bittoken",
            &[("Host", "127.0.0.1:54321")],
            token,
            port
        ),
        Err(403)
    );
}

#[test]
fn test_check_request_allowed_requires_json_content_type_on_post_ipc_with_415() {
    let token = "secret128bittoken";
    let port = 54321;

    // Missing Content-Type -> 415
    assert_eq!(
        check_request_allowed(
            "POST",
            "/api/ipc",
            &[("Host", "127.0.0.1:54321"), ("X-TT-Token", token)],
            token,
            port
        ),
        Err(415)
    );
    // text/plain Content-Type -> 415
    assert_eq!(
        check_request_allowed(
            "POST",
            "/api/ipc",
            &[
                ("Host", "127.0.0.1:54321"),
                ("X-TT-Token", token),
                ("Content-Type", "text/plain"),
            ],
            token,
            port
        ),
        Err(415)
    );
    // application/json with parameter -> Ok(())
    assert_eq!(
        check_request_allowed(
            "POST",
            "/api/ipc",
            &[
                ("Host", "127.0.0.1:54321"),
                ("X-TT-Token", token),
                ("cOnTeNt-TyPe", "application/json; charset=UTF-8"),
            ],
            token,
            port
        ),
        Ok(())
    );
}

#[test]
fn test_serve_connection_enforces_header_caps_and_check_request_allowed() {
    let t1 = generate_browser_token().expect("t1 token");
    let t2 = generate_browser_token().expect("t2 token");
    assert!(t1.len() >= 32, "Token must be at least 128 bits (32 hex chars)");
    assert_ne!(t1, t2, "Tokens must be randomly generated per launch");

    let tmp = TempTestDir::new("tcp_security");
    let state = create_test_state(tmp.path());
    let token = state.token.clone();
    let (port, _handle) = start_browser_server_background(state).unwrap();

    let send_raw = |raw: &str| -> String {
        let mut stream = TcpStream::connect(("127.0.0.1", port)).unwrap();
        stream.write_all(raw.as_bytes()).unwrap();
        stream.flush().unwrap();
        let mut resp = String::new();
        let _ = stream.read_to_string(&mut resp);
        resp
    };

    // 1. >64 headers -> 431
    let mut many_headers = format!("GET /index.html HTTP/1.1\r\nHost: 127.0.0.1:{}\r\n", port);
    for i in 0..66 {
        many_headers.push_str(&format!("X-Extra-{}: val\r\n", i));
    }
    many_headers.push_str("\r\n");
    let resp_many = send_raw(&many_headers);
    assert!(resp_many.starts_with("HTTP/1.1 431"), "Expected 431 for >64 headers, got: {}", resp_many);

    // 2. >8 KiB header line -> 431
    let huge_val = "a".repeat(8300);
    let huge_req = format!(
        "GET /index.html HTTP/1.1\r\nHost: 127.0.0.1:{}\r\nX-Big: {}\r\n\r\n",
        port, huge_val
    );
    let resp_huge = send_raw(&huge_req);
    assert!(resp_huge.starts_with("HTTP/1.1 431"), "Expected 431 for >8KiB header line, got: {}", resp_huge);

    // 3. /api/profile without token -> 403 JSON error
    let no_tok_req = format!("GET /api/profile HTTP/1.1\r\nHost: 127.0.0.1:{}\r\n\r\n", port);
    let resp_no_tok = send_raw(&no_tok_req);
    assert!(resp_no_tok.starts_with("HTTP/1.1 403"), "Expected 403 without token, got: {}", resp_no_tok);

    // 4. /api/profile with valid token -> 200 OK
    let ok_req = format!(
        "GET /api/profile HTTP/1.1\r\nHost: 127.0.0.1:{}\r\nX-TT-Token: {}\r\n\r\n",
        port, token
    );
    let resp_ok = send_raw(&ok_req);
    assert!(resp_ok.starts_with("HTTP/1.1 200"), "Expected 200 with valid token, got: {}", resp_ok);
}

#[test]
fn test_bye_grace_period_cancelled_by_request_and_exits_on_silence() {
    let tmp = TempTestDir::new("bye_grace");
    let mut state = create_test_state(tmp.path());
    state.bye_grace_duration = Duration::from_millis(120);

    // 1. Trigger /api/bye (simulating pagehide on F5 reload)
    let (status, _, _) = handle_http_request("POST", "/api/bye", &[], &state);
    assert_eq!(status, 200);
    assert!(state.bye_deadline_ms.load(Ordering::SeqCst) > 0);

    // 2. Subsequent request arrives within grace period (reload completed) -> cancels shutdown!
    thread::sleep(Duration::from_millis(30));
    let (status2, _, _) = handle_http_request("GET", "/index.html", &[], &state);
    assert_eq!(status2, 200);
    assert_eq!(
        state.bye_deadline_ms.load(Ordering::SeqCst),
        0,
        "Subsequent request must cancel pending /api/bye shutdown deadline"
    );

    // Wait past original 120ms grace window: server must NOT exit
    thread::sleep(Duration::from_millis(120));
    assert!(
        !should_exit_browser_server(&state, 0),
        "Server must stay up when a request arrived during the bye grace period"
    );

    // 3. Trigger /api/bye again and stay silent past grace period -> server exits!
    let (status3, _, _) = handle_http_request("POST", "/api/bye", &[], &state);
    assert_eq!(status3, 200);
    thread::sleep(Duration::from_millis(150));
    assert!(
        should_exit_browser_server(&state, 0),
        "Server must exit when silence follows /api/bye past the grace period"
    );
}

#[test]
fn test_browser_server_post_ipc_surfaces_save_failure_and_writes_log() {
    let tmp = TempTestDir::new("save_fail");
    let state = create_test_state(tmp.path());
    // Replace profiles.json file with a directory so save_atomic fails
    let _ = fs::remove_file(&state.profiles_path);
    fs::create_dir_all(&state.profiles_path).unwrap();

    let ipc_payload = serde_json::json!({
        "action": "CreateUser",
        "payload": {
            "name": "طارق",
            "level": "متقدم",
            "target_wpm": 50
        }
    });
    let req_bytes = serde_json::to_vec(&ipc_payload).unwrap();
    let (status, _mime, body) = handle_http_request("POST", "/api/ipc", &req_bytes, &state);
    assert_eq!(status, 500, "Failed save_atomic on /api/ipc must return HTTP 500");
    let body_str = String::from_utf8_lossy(&body);
    assert!(body_str.contains("error"), "Response must contain JSON error field: {}", body_str);

    let log_path = tmp.path().join("typing-tutor.log");
    assert!(log_path.exists(), "Save failure must append to <data dir>/typing-tutor.log");
    let log_content = fs::read_to_string(&log_path).unwrap();
    assert!(log_content.contains("Failed to save profile store"));
}

#[test]
fn test_constant_time_eq_matches_and_mismatches() {
    assert!(constant_time_eq("", ""));
    assert!(constant_time_eq("abc", "abc"));
    assert!(constant_time_eq(
        "0123456789abcdef0123456789abcdef",
        "0123456789abcdef0123456789abcdef"
    ));

    assert!(!constant_time_eq("abc", "abd"));
    assert!(!constant_time_eq("abc", "abcd"));
    assert!(!constant_time_eq("abcd", "abc"));
    assert!(!constant_time_eq("", "a"));
    assert!(!constant_time_eq("a", ""));
}

#[test]
fn test_generate_browser_token_fails_closed_when_rng_fails() {
    // 1. Injected RNG failure must return Err and never fall back to time/pid
    let err_res = generate_browser_token_with(|_buf| Err("CSPRNG unavailable".to_string()));
    assert!(
        err_res.is_err(),
        "Token generation must fail closed when CSPRNG is unavailable"
    );
    let err_msg = err_res.unwrap_err();
    assert!(
        err_msg.contains("Failed to acquire secure OS random bytes")
            || err_msg.contains("CSPRNG unavailable"),
        "Error message must clearly explain RNG failure: {}",
        err_msg
    );

    // 2. Default token generator produces valid 32-char hex token
    let ok_tok = generate_browser_token().expect("live OS CSPRNG token");
    assert_eq!(ok_tok.len(), 32);
    assert!(ok_tok.chars().all(|c| c.is_ascii_hexdigit()));

    // 3. run_browser_fallback refuses to run with invalid/empty token
    let tmp = TempTestDir::new("refuse_invalid_token");
    let mut state = create_test_state(tmp.path());
    state.token = String::new(); // Invalid token
    let run_res = run_browser_fallback(state);
    assert!(
        run_res.is_err(),
        "run_browser_fallback must refuse to start when token length < 32"
    );
}

#[test]
fn test_save_status_and_ipc_error_produce_unified_json_shape() {
    // 1. format_save_status_json unit tests
    let ok_json = format_save_status_json(None);
    assert_eq!(ok_json, "{\"error\":null,\"ok\":true}");

    let err_msg = "Failed to save profile store atomically: Access is denied.";
    let err_json = format_save_status_json(Some(err_msg));
    assert_eq!(
        err_json,
        "{\"error\":\"Failed to save profile store atomically: Access is denied.\",\"ok\":false}"
    );

    // 2. GET /api/save-status in browser_server returns unified format
    let tmp = TempTestDir::new("save_status_unified");
    let state = create_test_state(tmp.path());

    // Healthy state
    let (s1, _m1, b1) = handle_http_request("GET", "/api/save-status", &[], &state);
    assert_eq!(s1, 200);
    let v1: serde_json::Value = serde_json::from_slice(&b1).unwrap();
    assert_eq!(v1["ok"], true);
    assert_eq!(v1["error"], serde_json::Value::Null);

    // Error state
    if let Ok(mut g) = state.last_save_error.lock() {
        *g = Some(err_msg.to_string());
    }
    let (s2, _m2, b2) = handle_http_request("GET", "/api/save-status", &[], &state);
    assert_eq!(s2, 200);
    let v2: serde_json::Value = serde_json::from_slice(&b2).unwrap();
    assert_eq!(v2["ok"], false);
    assert_eq!(v2["error"], err_msg);

    // 3. POST /api/ipc returning error produces unified { ok: false, error: ... }
    let bad_ipc = serde_json::json!({
        "action": "SwitchUser",
        "payload": { "name": "user_does_not_exist_xyz" }
    });
    let (s3, _m3, b3) = handle_http_request("POST", "/api/ipc", &serde_json::to_vec(&bad_ipc).unwrap(), &state);
    assert_eq!(s3, 200);
    let v3: serde_json::Value = serde_json::from_slice(&b3).unwrap();
    assert_eq!(v3["ok"], false);
    assert_eq!(v3["error"], "المستخدم غير موجود");
}

#[test]
fn test_socket_level_host_origin_content_type_and_valid_requests() {
    let tmp = TempTestDir::new("socket_level_sec");
    let state = create_test_state(tmp.path());
    let token = state.token.clone();
    let (port, _handle) = start_browser_server_background(state).unwrap();

    let send_raw = |raw: &str| -> String {
        let mut stream = TcpStream::connect(("127.0.0.1", port)).unwrap();
        stream.write_all(raw.as_bytes()).unwrap();
        stream.flush().unwrap();
        let mut resp = String::new();
        let _ = stream.read_to_string(&mut resp);
        resp
    };

    // A. Foreign Host on /index.html -> 403
    let req_foreign_host = format!(
        "GET /index.html HTTP/1.1\r\nHost: evil.example:{}\r\n\r\n",
        port
    );
    let resp_foreign_host = send_raw(&req_foreign_host);
    assert!(
        resp_foreign_host.starts_with("HTTP/1.1 403"),
        "Foreign Host must return 403, got: {}",
        resp_foreign_host
    );

    // B. Foreign Origin on /api/dictations -> 403
    let req_foreign_origin = format!(
        "GET /api/dictations HTTP/1.1\r\nHost: 127.0.0.1:{}\r\nX-TT-Token: {}\r\nOrigin: https://evil.example\r\n\r\n",
        port, token
    );
    let resp_foreign_origin = send_raw(&req_foreign_origin);
    assert!(
        resp_foreign_origin.starts_with("HTTP/1.1 403"),
        "Foreign Origin must return 403, got: {}",
        resp_foreign_origin
    );

    // C. POST /api/ipc with text/plain -> 415
    let req_text_plain = format!(
        "POST /api/ipc HTTP/1.1\r\nHost: 127.0.0.1:{}\r\nX-TT-Token: {}\r\nContent-Type: text/plain\r\nContent-Length: 2\r\n\r\n{{}}",
        port, token
    );
    let resp_text_plain = send_raw(&req_text_plain);
    assert!(
        resp_text_plain.starts_with("HTTP/1.1 415"),
        "Content-Type text/plain must return 415, got: {}",
        resp_text_plain
    );

    // D. Valid GET /index.html -> 200
    let req_valid_index = format!(
        "GET /index.html HTTP/1.1\r\nHost: 127.0.0.1:{}\r\n\r\n",
        port
    );
    let resp_valid_index = send_raw(&req_valid_index);
    assert!(
        resp_valid_index.starts_with("HTTP/1.1 200"),
        "Valid GET /index.html must return 200, got: {}",
        resp_valid_index
    );

    // E. Valid GET /api/dictations -> 200
    let req_valid_dict = format!(
        "GET /api/dictations HTTP/1.1\r\nHost: 127.0.0.1:{}\r\nX-TT-Token: {}\r\n\r\n",
        port, token
    );
    let resp_valid_dict = send_raw(&req_valid_dict);
    assert!(
        resp_valid_dict.starts_with("HTTP/1.1 200"),
        "Valid GET /api/dictations must return 200, got: {}",
        resp_valid_dict
    );

    // F. Valid POST /api/ipc application/json -> 200
    let body_json = "{\"action\":\"GetStore\"}";
    let req_valid_ipc = format!(
        "POST /api/ipc HTTP/1.1\r\nHost: 127.0.0.1:{}\r\nX-TT-Token: {}\r\nContent-Type: application/json\r\nContent-Length: {}\r\n\r\n{}",
        port, token, body_json.len(), body_json
    );
    let resp_valid_ipc = send_raw(&req_valid_ipc);
    assert!(
        resp_valid_ipc.starts_with("HTTP/1.1 200"),
        "Valid POST /api/ipc must return 200, got: {}",
        resp_valid_ipc
    );
}

#[test]
fn test_unified_api_router_handles_profile_ipc_and_save_status_in_sync_and_worker_modes() {
    use typing_tutor::ui::ipc::{
        handle_unified_api_request, ProfilePersistenceMode, ProfilePersistenceWorker, UnifiedApiState,
    };

    let tmp = TempTestDir::new("unified_api");
    let profiles_path = tmp.path().join("profiles.json");
    let dict_store = DictationStore::open(&tmp.path().join("dictations")).unwrap();
    let profile_store = ProfileStore::default();
    profile_store.save_atomic(&profiles_path).unwrap();

    let worker = Arc::new(ProfilePersistenceWorker::spawn(profiles_path.clone()));
    let worker_state = UnifiedApiState {
        dictation_store: Arc::new(Mutex::new(Some(dict_store))),
        profile_store: Arc::new(Mutex::new(profile_store)),
        profiles_path: profiles_path.clone(),
        allow_save: true,
        blocked_reason: "none",
        blocked_logged: Arc::new(AtomicBool::new(false)),
        last_save_error: worker.last_save_error_handle(),
        persistence: ProfilePersistenceMode::Worker(Arc::clone(&worker)),
    };

    // 1. GET /api/profile returns store JSON via unified router
    let get_prof_req = wry::http::Request::builder()
        .method("GET")
        .uri("app://localhost/api/profile")
        .body(Vec::new())
        .unwrap();
    let prof_resp = handle_unified_api_request(&get_prof_req, &worker_state).expect("handles /api/profile");
    assert_eq!(prof_resp.status(), 200);
    let loaded: ProfileStore = serde_json::from_slice(prof_resp.body()).unwrap();
    assert_eq!(loaded.profiles.len(), 1);

    // 2. POST /api/ipc with unknown user synchronously returns { ok: false, error }
    let bad_ipc_req = wry::http::Request::builder()
        .method("POST")
        .uri("app://localhost/api/ipc")
        .body(br#"{"action":"SwitchUser","payload":{"name":"ghost"}}"#.to_vec())
        .unwrap();
    let bad_resp = handle_unified_api_request(&bad_ipc_req, &worker_state).expect("handles /api/ipc");
    assert_eq!(bad_resp.status(), 200);
    let bad_json: serde_json::Value = serde_json::from_slice(bad_resp.body()).unwrap();
    assert_eq!(bad_json["ok"], false);
    assert_eq!(bad_json["error"], "المستخدم غير موجود");

    // 3. POST /api/ipc CreateUser enqueues worker save and flushes cleanly
    let create_req = wry::http::Request::builder()
        .method("POST")
        .uri("app://localhost/api/ipc")
        .body(r#"{"action":"CreateUser","payload":{"name":"نورة","level":"مبتدئ","target_wpm":40}}"#.as_bytes().to_vec())
        .unwrap();
    let create_resp = handle_unified_api_request(&create_req, &worker_state).expect("handles CreateUser");
    assert_eq!(create_resp.status(), 200);
    worker.flush();

    let (disk_store, _) = ProfileStore::load_or_default_with_status(&profiles_path);
    assert_eq!(disk_store.active_user, "نورة");

    // 4. GET /api/save-status returns unified { ok: true, error: null }
    let status_req = wry::http::Request::builder()
        .method("GET")
        .uri("app://localhost/api/save-status")
        .body(Vec::new())
        .unwrap();
    let status_resp = handle_unified_api_request(&status_req, &worker_state).expect("handles /api/save-status");
    assert_eq!(status_resp.status(), 200);
    let status_json: serde_json::Value = serde_json::from_slice(status_resp.body()).unwrap();
    assert_eq!(status_json["ok"], true);
}

#[test]
fn test_browser_server_shutdown_requested_flag_triggers_clean_exit() {
    let tmp = TempTestDir::new("shutdown_flag");
    let state = create_test_state(tmp.path());
    assert!(!should_exit_browser_server(&state, 0));

    state.shutdown_requested.store(true, Ordering::SeqCst);
    assert!(
        should_exit_browser_server(&state, 0),
        "OS logoff/shutdown signal flag must trigger browser server clean exit"
    );
}

#[test]
fn test_browser_server_bounds_concurrent_connections_with_503() {
    use typing_tutor::ui::browser_server::MAX_CONCURRENT_CONNECTIONS;
    const { assert!(MAX_CONCURRENT_CONNECTIONS >= 16); }

    let tmp = TempTestDir::new("bounded_conc");
    let mut state = create_test_state(tmp.path());
    state.max_concurrent_connections = 1;

    let (port, _handle) = start_browser_server_background(state.clone()).unwrap();

    // 1. Open one incomplete HTTP connection and hold it open so it consumes the single slot
    let mut held = TcpStream::connect(("127.0.0.1", port)).unwrap();
    held.write_all(b"GET /index.html HTTP/1.1\r\n").unwrap();
    held.flush().unwrap();

    // Give the accept loop a moment to acquire slot 1 and block reading remaining headers
    for _ in 0..40 {
        if state.active_requests.load(Ordering::SeqCst) >= 1 {
            break;
        }
        thread::sleep(Duration::from_millis(10));
    }
    assert_eq!(state.active_requests.load(Ordering::SeqCst), 1);

    // 2. Second concurrent connection exceeds max_concurrent_connections=1 -> immediate 503
    let mut overflow = TcpStream::connect(("127.0.0.1", port)).unwrap();
    overflow.set_read_timeout(Some(Duration::from_secs(2))).unwrap();
    let _ = overflow.write_all(
        format!("GET /index.html HTTP/1.1\r\nHost: 127.0.0.1:{}\r\n\r\n", port).as_bytes(),
    );
    let mut resp = String::new();
    let _ = overflow.read_to_string(&mut resp);
    assert!(
        resp.starts_with("HTTP/1.1 503"),
        "Expected 503 Service Unavailable when connection cap reached, got: {}",
        resp
    );

    drop(held);
}

#[test]
fn test_browser_server_rejects_unauthenticated_and_oversized_or_malformed_lengths() {
    let tmp = TempTestDir::new("len_limits");
    let mut state = create_test_state(tmp.path());
    // Seed an audio sample for socket-level Range check
    let mut wav = vec![0u8; 40];
    wav[0..4].copy_from_slice(b"RIFF");
    wav[8..12].copy_from_slice(b"WAVE");
    for (i, b) in wav[12..].iter_mut().enumerate() {
        *b = (i as u8).wrapping_add(10);
    }
    let audio_id = {
        let mut guard = state.dictation_store.lock().unwrap();
        guard
            .as_mut()
            .unwrap()
            .add("Range Test", "Sample text with ten or more characters", "english", &wav)
            .unwrap()
            .id
    };
    state.token = "test-token-0123456789abcdef0123456789abcdef".to_string();

    let (port, _handle) = start_browser_server_background(state.clone()).unwrap();

    // 1. Unauthenticated request claiming huge Content-Length -> immediate 403 without reading/allocating
    {
        let mut stream = TcpStream::connect(("127.0.0.1", port)).unwrap();
        stream.set_read_timeout(Some(Duration::from_secs(2))).unwrap();
        let raw = format!(
            "POST /api/dictations HTTP/1.1\r\nHost: 127.0.0.1:{}\r\nContent-Length: 9999999999\r\n\r\n",
            port
        );
        stream.write_all(raw.as_bytes()).unwrap();
        let mut resp = String::new();
        let _ = stream.read_to_string(&mut resp);
        assert!(resp.starts_with("HTTP/1.1 403"), "Expected 403, got: {}", resp);
    }

    // 2. Authenticated POST /api/ipc exceeding JSON API body limit (3 MB) -> 413 Payload Too Large
    {
        let mut stream = TcpStream::connect(("127.0.0.1", port)).unwrap();
        stream.set_read_timeout(Some(Duration::from_secs(2))).unwrap();
        let raw = format!(
            "POST /api/ipc HTTP/1.1\r\nHost: 127.0.0.1:{}\r\nX-TT-Token: {}\r\nContent-Type: application/json\r\nContent-Length: 3145728\r\n\r\n",
            port, state.token
        );
        stream.write_all(raw.as_bytes()).unwrap();
        let mut resp = String::new();
        let _ = stream.read_to_string(&mut resp);
        assert!(
            resp.starts_with("HTTP/1.1 413"),
            "Expected 413 for oversized /api/ipc body, got: {}",
            resp
        );
    }

    // 3. Authenticated request with invalid negative Content-Length -> 400 Bad Request
    {
        let mut stream = TcpStream::connect(("127.0.0.1", port)).unwrap();
        stream.set_read_timeout(Some(Duration::from_secs(2))).unwrap();
        let raw = format!(
            "POST /api/ipc HTTP/1.1\r\nHost: 127.0.0.1:{}\r\nX-TT-Token: {}\r\nContent-Type: application/json\r\nContent-Length: -5\r\n\r\n",
            port, state.token
        );
        stream.write_all(raw.as_bytes()).unwrap();
        let mut resp = String::new();
        let _ = stream.read_to_string(&mut resp);
        assert!(
            resp.starts_with("HTTP/1.1 400"),
            "Expected 400 for invalid Content-Length, got: {}",
            resp
        );
    }

    // 4. Socket-level Range request returns HTTP 206 Partial Content + Content-Range
    {
        let mut stream = TcpStream::connect(("127.0.0.1", port)).unwrap();
        stream.set_read_timeout(Some(Duration::from_secs(2))).unwrap();
        let raw = format!(
            "GET /api/dictations/{}/audio HTTP/1.1\r\nHost: 127.0.0.1:{}\r\nX-TT-Token: {}\r\nRange: bytes=12-15\r\n\r\n",
            audio_id, port, state.token
        );
        stream.write_all(raw.as_bytes()).unwrap();
        let mut resp_bytes = Vec::new();
        let _ = stream.read_to_end(&mut resp_bytes);
        let resp_str = String::from_utf8_lossy(&resp_bytes);
        assert!(
            resp_str.starts_with("HTTP/1.1 206 Partial Content"),
            "Expected 206 Partial Content over socket, got: {}",
            resp_str
        );
        assert!(resp_str.contains("Content-Range: bytes 12-15/40"));
        assert!(resp_bytes.ends_with(&[10, 11, 12, 13]));
    }
}

#[test]
fn test_browser_reactivation_channel_reopens_tab_and_cancels_bye_deadline() {
    use typing_tutor::ui::browser_server::{
        try_reactivate_browser_session_with, write_browser_session_info,
    };

    let tmp = TempTestDir::new("reactivate");
    let state = create_test_state(tmp.path());
    state.bye_deadline_ms.store(u64::MAX / 2, Ordering::SeqCst);

    let (port, _handle) = start_browser_server_background(state.clone()).unwrap();
    let session_path = tmp.path().join(".browser_session.json");
    write_browser_session_info(&session_path, port, &state.token).unwrap();

    let mut launched_url = String::new();
    let reactivated = try_reactivate_browser_session_with(&session_path, |url| {
        launched_url = url.to_string();
        Ok(())
    });
    assert!(reactivated, "Active browser server session must reactivate");
    assert_eq!(
        launched_url,
        format!("http://127.0.0.1:{}/index.html#t={}", port, state.token)
    );
    assert_eq!(
        state.bye_deadline_ms.load(Ordering::SeqCst),
        0,
        "Reactivation must cancel pending /api/bye shutdown deadline"
    );

    // Dead port session file must fail closed (return false without launching)
    let stale_path = tmp.path().join(".stale_session.json");
    write_browser_session_info(&stale_path, 1, &state.token).unwrap();
    let mut stale_launched = false;
    assert!(!try_reactivate_browser_session_with(&stale_path, |_| {
        stale_launched = true;
        Ok(())
    }));
    assert!(!stale_launched);
}

#[test]
fn test_api_curriculum_endpoint_requires_token_and_serves_complete_bundle() {
    let tmp = TempTestDir::new("api_curriculum");
    let state = create_test_state(tmp.path());
    let token = state.token.clone();
    let (port, _handle) = start_browser_server_background(state).unwrap();

    let send_raw = |raw: &str| -> String {
        let mut stream = TcpStream::connect(("127.0.0.1", port)).unwrap();
        stream.write_all(raw.as_bytes()).unwrap();
        stream.flush().unwrap();
        let mut resp = String::new();
        let _ = stream.read_to_string(&mut resp);
        resp
    };

    // Unauthenticated GET /api/curriculum must return 403
    let unauth_req = format!(
        "GET /api/curriculum HTTP/1.1\r\nHost: 127.0.0.1:{}\r\nConnection: close\r\n\r\n",
        port
    );
    let unauth_resp = send_raw(&unauth_req);
    assert!(
        unauth_resp.starts_with("HTTP/1.1 403"),
        "Unauthenticated GET /api/curriculum must be rejected with 403, got: {}",
        unauth_resp
    );

    // Authenticated GET /api/curriculum must return 200 with full index, 40 lessons, and 2 tests
    let auth_req = format!(
        "GET /api/curriculum HTTP/1.1\r\nHost: 127.0.0.1:{}\r\nX-TT-Token: {}\r\nConnection: close\r\n\r\n",
        port, token
    );
    let auth_resp = send_raw(&auth_req);
    assert!(
        auth_resp.starts_with("HTTP/1.1 200"),
        "Authenticated GET /api/curriculum must return 200, got: {}",
        auth_resp
    );

    let (_, body) = auth_resp.split_once("\r\n\r\n").expect("HTTP response body separator");
    let bundle: serde_json::Value = serde_json::from_str(body).expect("Valid /api/curriculum JSON");
    assert_eq!(bundle["index"]["arabic"]["language"], "arabic");
    assert_eq!(bundle["index"]["english"]["language"], "english");
    for lang in ["arabic", "english"] {
        for order in 0..=19 {
            let key = order.to_string();
            assert!(
                bundle["lessons"][lang][&key].is_object(),
                "Missing {} lesson {} in /api/curriculum bundle",
                lang,
                order
            );
        }
        assert!(
            bundle["tests"][lang]["text"]
                .as_str()
                .map(|s| s.chars().count() >= 300)
                .unwrap_or(false),
            "Missing or short level test for {}",
            lang
        );
    }
}

