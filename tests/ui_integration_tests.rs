use std::path::PathBuf;

#[test]
fn test_ui_assets_integrity() {
    let manifest_dir = PathBuf::from(env!("CARGO_MANIFEST_DIR"));
    let html_path = manifest_dir.join("assets").join("ui").join("index.html");
    let css_path = manifest_dir.join("assets").join("ui").join("style.css");
    let js_path = manifest_dir.join("assets").join("ui").join("app.js");

    assert!(html_path.exists(), "index.html must exist");
    assert!(css_path.exists(), "style.css must exist");
    assert!(js_path.exists(), "app.js must exist");

    let html_content = std::fs::read_to_string(&html_path).expect("Failed to read index.html");
    assert!(
        html_content.contains("مدرب الطباعة") || html_content.contains("Arabic Typing Tutor"),
        "HTML must contain title"
    );
    assert!(html_content.contains("keyboard-view"), "HTML must have keyboard-view");
    assert!(html_content.contains("svg-hand-left"), "HTML must have svg-hand-left");
    assert!(html_content.contains("svg-hand-right"), "HTML must have svg-hand-right");
    assert!(html_content.contains("game-screen"), "HTML must have Words War game-screen");
    assert!(html_content.contains("summary-modal"), "HTML must have summary-modal");

    // Verify 10 anatomical fingers are present
    assert!(html_content.contains("hand-l-pinky"));
    assert!(html_content.contains("hand-l-ring"));
    assert!(html_content.contains("hand-l-middle"));
    assert!(html_content.contains("hand-l-index"));
    assert!(html_content.contains("hand-l-thumb"));
    assert!(html_content.contains("hand-r-thumb"));
    assert!(html_content.contains("hand-r-index"));
    assert!(html_content.contains("hand-r-middle"));
    assert!(html_content.contains("hand-r-ring"));
    assert!(html_content.contains("hand-r-pinky"));

    let js_content = std::fs::read_to_string(&js_path).expect("Failed to read app.js");
    assert!(js_content.contains("ARABIC_MAPPINGS"), "app.js must contain Arabic mappings");
    assert!(js_content.contains("startWordsWar"), "app.js must contain Words War arcade runner");
    assert!(js_content.contains("playSound"), "app.js must contain sound effects synthesizer");
}
