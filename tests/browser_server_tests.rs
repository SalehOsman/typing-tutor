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
    check_request_allowed, find_app_mode_browser_candidates, find_firefox_candidates,
    generate_browser_token, handle_http_request, should_exit_browser_server,
    start_browser_server_background, BrowserServerState,
};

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
    let t1 = generate_browser_token();
    let t2 = generate_browser_token();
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

