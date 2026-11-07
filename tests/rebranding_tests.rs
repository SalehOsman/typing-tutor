use std::fs;
use std::path::PathBuf;

#[test]
fn test_rebranding_no_sakhr_in_ui() {
    let manifest = PathBuf::from(env!("CARGO_MANIFEST_DIR"));
    let html = fs::read_to_string(manifest.join("assets/ui/index.html")).unwrap();
    let js = fs::read_to_string(manifest.join("assets/ui/app.js")).unwrap();
    let main_rs = fs::read_to_string(manifest.join("src/main.rs")).unwrap();
    let window_rs = fs::read_to_string(manifest.join("src/ui/window.rs")).unwrap();

    assert!(!html.contains("صخر"), "index.html must not contain صخر");
    assert!(!html.contains("Sakhr"), "index.html must not contain Sakhr");
    assert!(!js.contains("صخر"), "app.js must not contain صخر");
    assert!(!js.contains("Sakhr"), "app.js must not contain Sakhr");
    assert!(!main_rs.contains("Sakhr"), "main.rs must not contain Sakhr");
    assert!(!window_rs.contains("صخر"), "window.rs must not contain صخر");
    assert!(html.contains("مدرب الطباعة"), "index.html must contain مدرب الطباعة");
}
