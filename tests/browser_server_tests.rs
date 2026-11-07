use std::env;
use std::fs;
use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, AtomicU64, AtomicUsize, Ordering};
use std::sync::{Arc, Mutex};
use typing_tutor::dictations::DictationStore;
use typing_tutor::model::profile::ProfileStore;
use typing_tutor::ui::browser_server::{
    find_app_mode_browser_candidates, find_firefox_candidates, handle_http_request,
    BrowserServerState,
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

    BrowserServerState {
        dictation_store: Arc::new(Mutex::new(Some(dict_store))),
        profile_store: Arc::new(Mutex::new(profile_store)),
        profiles_path,
        allow_save: true,
        blocked_reason: "none",
        blocked_logged: Arc::new(AtomicBool::new(false)),
        last_activity_secs: Arc::new(AtomicU64::new(0)),
        client_connected_once: Arc::new(AtomicBool::new(false)),
    }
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
