//! tests/support_url_tests.rs
//! Verifies external URL validation and navigation handlers for FEAT-45.

use std::fs;
use std::path::Path;
use typing_tutor::ui::window::open_external_url;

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
