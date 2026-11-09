//! tests/support_url_tests.rs
//! Verifies external URL validation and navigation handlers for FEAT-45.

use std::fs;
use std::path::Path;
use typing_tutor::ui::window::{is_local_app_url, open_external_url};

#[test]
fn test_is_local_app_url_classification() {
    // Windows WebView2 virtual host mappings for custom protocol "app"
    assert!(is_local_app_url("http://app.localhost/index.html"));
    assert!(is_local_app_url("https://app.localhost/index.html"));
    assert!(is_local_app_url("app://localhost/index.html"));
    assert!(is_local_app_url("http://localhost:3000/"));
    assert!(is_local_app_url("http://127.0.0.1:8080/"));
    assert!(is_local_app_url("data:text/html,<html></html>"));
    assert!(is_local_app_url("about:blank"));
    assert!(is_local_app_url("blob:http://app.localhost/uuid"));
    assert!(is_local_app_url(""));

    // External URLs must NOT be classified as local
    assert!(!is_local_app_url("https://ko-fi.com/salehosman"));
    assert!(!is_local_app_url("http://example.com/"));

    // open_external_url rejects local app URLs to prevent launching default browser on startup
    assert!(open_external_url("http://app.localhost/index.html").is_err());
    assert!(open_external_url("https://app.localhost/index.html").is_err());
    assert!(open_external_url("app://localhost/index.html").is_err());
}

#[test]
fn test_open_external_url_protocol_validation() {
    // Protocol validation rejects arbitrary non-http protocols
    assert!(open_external_url("file:///c:/windows/system32").is_err());
    assert!(open_external_url("powershell:calc").is_err());
    assert!(open_external_url("cmd:dir").is_err());
    assert!(open_external_url("javascript:alert(1)").is_err());
    assert!(open_external_url("").is_err());
    assert!(open_external_url("   ").is_err());

    // Rejects forbidden shell/quote characters
    assert!(open_external_url("https://ko-fi.com/test\"quote").is_err());
    assert!(open_external_url("https://ko-fi.com/test'quote").is_err());
    assert!(open_external_url("https://ko-fi.com/test\nnewline").is_err());
}

#[test]
fn test_window_rs_contains_wry_navigation_handlers() {
    let window_rs_path = Path::new("src/ui/window.rs");
    assert!(window_rs_path.exists(), "src/ui/window.rs must exist");

    let content = fs::read_to_string(window_rs_path).expect("Failed to read src/ui/window.rs");

    assert!(
        content.contains(".with_new_window_req_handler("),
        "window.rs must configure .with_new_window_req_handler on WebViewBuilder"
    );
    assert!(
        content.contains(".with_navigation_handler("),
        "window.rs must configure .with_navigation_handler on WebViewBuilder"
    );
    assert!(
        content.contains("NewWindowResponse::Deny"),
        "window.rs must deny popup webview creation via NewWindowResponse::Deny"
    );
}

#[cfg(target_os = "windows")]
#[test]
fn test_single_instance_guard_behavior() {
    use typing_tutor::ui::window::SingleInstanceGuard;

    let mutex_name = "Local\\TypingTutorUnitTestMutex";
    let guard1 = SingleInstanceGuard::try_acquire(mutex_name);
    assert!(guard1.is_some(), "First acquisition must succeed");

    // Second acquisition of same mutex must return None
    let guard2 = SingleInstanceGuard::try_acquire(mutex_name);
    assert!(guard2.is_none(), "Concurrent acquisition of same mutex must return None");

    // Dropping first guard releases mutex
    drop(guard1);

    // After release, acquisition succeeds again
    let guard3 = SingleInstanceGuard::try_acquire(mutex_name);
    assert!(guard3.is_some(), "Acquisition after drop must succeed");
}
