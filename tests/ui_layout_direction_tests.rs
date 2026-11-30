use std::fs;
use std::path::PathBuf;

#[test]
fn test_ui_physical_layout_direction_and_ordering() {
    let manifest = PathBuf::from(env!("CARGO_MANIFEST_DIR"));
    let html = fs::read_to_string(manifest.join("assets/ui/index.html")).expect("index.html must exist");
    let css = fs::read_to_string(manifest.join("assets/ui/style.css")).expect("style.css must exist");

    // 1. Verify CSS enforces strict LTR on physical hardware elements
    assert!(css.contains(".guide-section"), "CSS must target guide-section");
    assert!(css.contains("direction: ltr !important"), "CSS must enforce strict LTR on guide components");

    // 2. Verify HTML cards sequence: Left Hand -> Keyboard -> Right Hand
    let pos_left_card = html.find("id=\"left-hand-card\"").expect("left-hand-card must exist");
    let pos_kbd = html.find("id=\"keyboard-view\"").expect("keyboard-view must exist");
    let pos_right_card = html.find("id=\"right-hand-card\"").expect("right-hand-card must exist");

    assert!(
        pos_left_card < pos_kbd && pos_kbd < pos_right_card,
        "Physical layout sequence must be strictly: Left Hand -> Keyboard -> Right Hand!"
    );

    // 3. Verify Left Hand anatomical sequence (LTR: Pinky -> Ring -> Middle -> Index -> Thumb pointing to Spacebar)
    let pos_l_pinky = html.find("id=\"hand-l-pinky\"").unwrap();
    let pos_l_ring = html.find("id=\"hand-l-ring\"").unwrap();
    let pos_l_middle = html.find("id=\"hand-l-middle\"").unwrap();
    let pos_l_index = html.find("id=\"hand-l-index\"").unwrap();
    let pos_l_thumb = html.find("id=\"hand-l-thumb\"").unwrap();

    assert!(pos_l_pinky < pos_l_ring, "Left pinky must precede ring finger");
    assert!(pos_l_ring < pos_l_middle, "Left ring must precede middle finger");
    assert!(pos_l_middle < pos_l_index, "Left middle must precede index finger");
    assert!(pos_l_index < pos_l_thumb, "Left index must precede thumb (thumb points right towards spacebar)");

    // 4. Verify Right Hand anatomical sequence (LTR: Thumb pointing to Spacebar -> Index -> Middle -> Ring -> Pinky)
    let pos_r_thumb = html.find("id=\"hand-r-thumb\"").unwrap();
    let pos_r_index = html.find("id=\"hand-r-index\"").unwrap();
    let pos_r_middle = html.find("id=\"hand-r-middle\"").unwrap();
    let pos_r_ring = html.find("id=\"hand-r-ring\"").unwrap();
    let pos_r_pinky = html.find("id=\"hand-r-pinky\"").unwrap();

    assert!(pos_r_thumb < pos_r_index, "Right thumb must precede index (thumb points left towards spacebar)");
    assert!(pos_r_index < pos_r_middle, "Right index must precede middle finger");
    assert!(pos_r_middle < pos_r_ring, "Right middle must precede ring finger");
    assert!(pos_r_ring < pos_r_pinky, "Right ring must precede pinky finger");

    // 5. Verify Keyboard Row 2 starts with ض (KeyQ) on far left and ends with د (BracketRight) on far right
    let pos_key_q = html.find("data-key=\"KeyQ\"").unwrap();
    let pos_key_d = html.find("data-key=\"BracketRight\"").unwrap();
    assert!(pos_key_q < pos_key_d, "KeyQ (ض) must be to the left of BracketRight (د)!");

    // 6. Verify Keyboard Row 3 (Home Row) starts with ش (KeyA) on left and ends with ط (Quote) on right
    let pos_key_a = html.find("data-key=\"KeyA\"").unwrap();
    let pos_key_quote = html.find("data-key=\"Quote\"").unwrap();
    assert!(pos_key_a < pos_key_quote, "KeyA (ش) must be to the left of Quote (ط)!");

    // 7. Verify dir="ltr" attributes on visual guide elements
    assert!(html.contains("<section class=\"guide-section\" dir=\"ltr\">"), "guide-section must have explicit dir='ltr'");
    assert!(html.contains("<div class=\"keyboard-card\" id=\"keyboard-view\" dir=\"ltr\">"), "keyboard-card must have explicit dir='ltr'");

    // 8. Verify #numpad-view inside #keyboard-view, single Spacebar, #numlock-indicator, and #exercise-step-bar
    let pos_numpad = html.find("id=\"numpad-view\"").expect("#numpad-view must exist inside #keyboard-view");
    assert!(
        pos_kbd < pos_numpad && pos_numpad < pos_right_card,
        "#numpad-view must sit inside #keyboard-view before #right-hand-card"
    );
    for code in [
        "NumLock", "NumpadDivide", "NumpadMultiply", "NumpadSubtract",
        "Numpad7", "Numpad8", "Numpad9", "NumpadAdd",
        "Numpad4", "Numpad5", "Numpad6",
        "Numpad1", "Numpad2", "Numpad3", "NumpadEnter",
        "Numpad0", "NumpadDecimal"
    ] {
        let needle = format!("data-key=\"{}\"", code);
        assert!(html.contains(&needle), "#numpad-view must contain {}", needle);
    }
    assert!(
        html.contains("class=\"key home-anchor\" data-key=\"Numpad5\""),
        "Numpad5 must carry the tactile .home-anchor bump marker"
    );
    assert_eq!(
        html.matches("data-key=\"Space\"").count(),
        1,
        "Exactly one shared Spacebar [data-key=\"Space\"] must exist across #keyboard-view"
    );
    assert!(html.contains("id=\"numlock-indicator\""), "#numlock-indicator badge must exist");
    assert!(html.contains("id=\"exercise-step-bar\""), "#exercise-step-bar indicator must exist");
    assert!(css.contains(".guide-section.numpad-mode") && css.contains(".kbd-numpad"), "CSS must style Numpad grid mode");
    assert!(css.contains(".key.home-anchor"), "CSS must visually style tactile .home-anchor on Numpad5");
    assert!(
        css.contains(".keyboard-card .kbd-main-rows .key") && css.contains(".keyboard-card .kbd-numpad"),
        "Height media queries must scope .key height to .kbd-main-rows so .numpad-tall row spans do not collapse"
    );
}
