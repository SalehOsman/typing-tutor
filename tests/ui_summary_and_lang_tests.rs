use std::fs;
use std::path::PathBuf;

#[test]
fn test_ui_summary_modal_buttons_and_shortcuts() {
    let manifest = PathBuf::from(env!("CARGO_MANIFEST_DIR"));
    let html = fs::read_to_string(manifest.join("assets/ui/index.html")).expect("index.html must exist");
    let js = fs::read_to_string(manifest.join("assets/ui/app.js")).expect("app.js must exist");

    // 1. Summary modal buttons
    assert!(html.contains("id=\"btn-modal-next\""), "Must contain #btn-modal-next");
    assert!(html.contains("id=\"btn-modal-repeat\""), "Must contain #btn-modal-repeat");
    assert!(html.contains("id=\"btn-modal-close\""), "Must contain #btn-modal-close");

    // 2. Keyboard shortcuts in JavaScript
    assert!(js.contains("nextLesson"), "app.js must contain nextLesson");
    assert!(js.contains("repeatLesson"), "app.js must contain repeatLesson");
    assert!(js.contains("e.key === 'Enter'"), "app.js must handle Enter key shortcut on modal");
    assert!(js.contains("e.key === ' '"), "app.js must handle Space key shortcut on modal");

    // 3. Language toggle functionality in JavaScript
    assert!(js.contains("ENGLISH_MAPPINGS"), "app.js must define ENGLISH_MAPPINGS");
    assert!(js.contains("updateKeyboardForLanguage"), "app.js must contain updateKeyboardForLanguage");
}
