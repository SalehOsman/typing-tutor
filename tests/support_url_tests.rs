//! tests/support_url_tests.rs
//! Verifies strict URL parsing, navigation/external allow-lists, and single-instance checks.

use std::fs;
use std::path::Path;
use typing_tutor::ui::window::{
    already_running_message, is_allowed_app_navigation, is_allowed_external_url,
    is_local_app_url, open_external_url, should_acquire_single_instance,
};

#[test]
fn test_allowed_app_navigation_accepts_exact_app_origins_and_about_blank() {
    assert!(is_allowed_app_navigation("app://localhost/index.html", None));
    assert!(is_allowed_app_navigation("http://app.localhost/index.html", None));
    assert!(is_allowed_app_navigation("https://app.localhost/index.html", None));
    assert!(is_allowed_app_navigation("about:blank", None));
    assert!(is_allowed_app_navigation("http://127.0.0.1:43210/index.html", Some(43210)));

    // Compatibility alias with no fallback port
    assert!(is_local_app_url("app://localhost/index.html"));
    assert!(is_local_app_url("http://app.localhost/index.html"));
    assert!(is_local_app_url("https://app.localhost/index.html"));
    assert!(is_local_app_url("about:blank"));
}

#[test]
fn test_allowed_app_navigation_rejects_schemes_userinfo_and_lookalike_hosts() {
    // Disallowed schemes
    assert!(!is_allowed_app_navigation("data:text/html,<script>alert(1)</script>", None));
    assert!(!is_allowed_app_navigation("blob:http://app.localhost/uuid", None));
    assert!(!is_allowed_app_navigation("file:///c:/windows/system32", None));
    assert!(!is_allowed_app_navigation("javascript:alert(1)", None));
    assert!(!is_allowed_app_navigation("custom://app/index.html", None));
    assert!(!is_allowed_app_navigation("", None));

    // Look-alike hosts and userinfo smuggling
    assert!(!is_allowed_app_navigation("http://localhost.evil.com/", None));
    assert!(!is_allowed_app_navigation("http://localhost@evil.com/", None));
    assert!(!is_allowed_app_navigation("http://app.localhost@evil.com/index.html", None));
    assert!(!is_allowed_app_navigation("http://app.localhost.evil.com/index.html", None));
    assert!(!is_allowed_app_navigation("http://127.0.0.1.nip.io/", None));
    assert!(!is_allowed_app_navigation("app://evil.com/index.html", None));
    assert!(!is_allowed_app_navigation("app:localhost", None));

    // Port mismatch or absent fallback port for 127.0.0.1
    assert!(!is_allowed_app_navigation("http://127.0.0.1:8080/", None));
    assert!(!is_allowed_app_navigation("http://127.0.0.1:8080/", Some(43210)));
    assert!(!is_allowed_app_navigation("https://127.0.0.1:43210/", Some(43210)));
    assert!(!is_allowed_app_navigation("http://localhost:3000/", None));

    // External URLs are not local app URLs
    assert!(!is_local_app_url("https://ko-fi.com/salehosman"));
    assert!(!is_local_app_url("http://example.com/"));
    assert!(open_external_url("http://app.localhost/index.html").is_err());
    assert!(open_external_url("https://app.localhost/index.html").is_err());
    assert!(open_external_url("app://localhost/index.html").is_err());
}

#[test]
fn test_external_url_allowlist_permits_only_exact_support_url() {
    assert!(is_allowed_external_url("https://ko-fi.com/salehosman"));
    assert!(is_allowed_external_url("https://ko-fi.com/salehosman/"));

    // Non-allowlisted hosts, paths, schemes, userinfo, and injection attempts
    assert!(!is_allowed_external_url("https://example.com/"));
    assert!(!is_allowed_external_url("https://ko-fi.com/otheruser"));
    assert!(!is_allowed_external_url("http://ko-fi.com/salehosman"));
    assert!(!is_allowed_external_url("https://ko-fi.com.evil.com/salehosman"));
    assert!(!is_allowed_external_url("https://user@ko-fi.com/salehosman"));

    assert!(open_external_url("https://example.com/").is_err());
    assert!(open_external_url("https://ko-fi.com/other").is_err());
    assert!(open_external_url("file:///c:/windows/system32").is_err());
    assert!(open_external_url("powershell:calc").is_err());
    assert!(open_external_url("cmd:dir").is_err());
    assert!(open_external_url("javascript:alert(1)").is_err());
    assert!(open_external_url("").is_err());
    assert!(open_external_url("   ").is_err());
    assert!(open_external_url("https://ko-fi.com/salehosman\"quote").is_err());
    assert!(open_external_url("https://ko-fi.com/salehosman'quote").is_err());
    assert!(open_external_url("https://ko-fi.com/salehosman\nnewline").is_err());
}

#[test]
fn test_single_instance_required_in_browser_mode_and_fallback_message_when_no_window() {
    assert!(should_acquire_single_instance(false));
    assert!(should_acquire_single_instance(true));

    let msg_en = already_running_message(true);
    let msg_ar = already_running_message(false);
    assert!(!msg_en.trim().is_empty());
    assert!(!msg_ar.trim().is_empty());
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

#[test]
fn test_get_mime_type_supports_m4a_ogg_and_webm() {
    use typing_tutor::ui::window::get_mime_type;

    assert_eq!(get_mime_type("sample.M4A"), "audio/mp4");
    assert_eq!(get_mime_type("clip.ogg"), "audio/ogg");
    assert_eq!(get_mime_type("recording.webm"), "audio/webm");
}
