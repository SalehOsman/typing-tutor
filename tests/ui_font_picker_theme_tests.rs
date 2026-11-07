use std::fs;
use std::path::PathBuf;

fn get_style_css() -> String {
    let manifest = PathBuf::from(env!("CARGO_MANIFEST_DIR"));
    let path = manifest.join("assets/ui/style.css");
    fs::read_to_string(&path).expect("Failed to read assets/ui/style.css")
}

pub fn validate_font_picker_theme_css(css: &str) -> Result<(), String> {
    // 1. Verify color-scheme in light theme (:root or [data-theme="light"])
    let has_light_color_scheme = css.contains("color-scheme: light") || css.contains("color-scheme:light");
    if !has_light_color_scheme {
        return Err("Missing color-scheme: light declaration".to_string());
    }

    // 2. Verify color-scheme: dark in [data-theme="dark"]
    let has_dark_theme_block = css.contains("[data-theme=\"dark\"]");
    if !has_dark_theme_block {
        return Err("Missing [data-theme=\"dark\"] block".to_string());
    }

    // Check if [data-theme="dark"] block contains color-scheme: dark
    let dark_block_has_dark_scheme = css.lines().enumerate().any(|(i, line)| {
        let trimmed = line.trim();
        if trimmed.starts_with("[data-theme=\"dark\"]") {
            if trimmed.contains('{') && trimmed.contains('}') {
                trimmed.contains("color-scheme:") && trimmed.contains("dark")
            } else if trimmed.contains('{') {
                css.lines().skip(i + 1).take_while(|l| !l.trim().contains('}')).any(|l| {
                    l.trim().starts_with("color-scheme:") && l.contains("dark")
                })
            } else {
                false
            }
        } else {
            false
        }
    });

    if !dark_block_has_dark_scheme {
        return Err("Missing color-scheme: dark declaration inside [data-theme=\"dark\"]".to_string());
    }

    // 3. Verify .font-select option has themed background and text color
    let has_option_rule = css.contains(".font-select option");
    if !has_option_rule {
        return Err("Missing .font-select option CSS rule".to_string());
    }

    let option_block = if let Some(idx) = css.find(".font-select option") {
        let rest = &css[idx..];
        if let Some(open_idx) = rest.find('{') {
            let after_open = &rest[open_idx..];
            if let Some(close_idx) = after_open.find('}') {
                &after_open[..close_idx]
            } else {
                ""
            }
        } else {
            ""
        }
    } else {
        ""
    };

    if option_block.contains("transparent") {
        return Err(".font-select option has transparent background".to_string());
    }
    if !option_block.contains("var(--card-bg)") {
        return Err(".font-select option missing background-color: var(--card-bg)".to_string());
    }
    if !option_block.contains("var(--text-main)") {
        return Err(".font-select option missing color: var(--text-main)".to_string());
    }

    Ok(())
}

#[test]
fn test_font_select_option_has_non_transparent_themed_background_and_color() {
    let css = get_style_css();
    let res = validate_font_picker_theme_css(&css);
    assert!(
        res.is_ok(),
        "Validation failed: {}",
        res.err().unwrap_or_default()
    );
}

#[test]
fn test_color_scheme_declared_for_light_and_dark_themes() {
    let css = get_style_css();

    // Verify light color scheme
    assert!(
        css.contains("color-scheme: light"),
        "style.css must declare color-scheme: light"
    );

    // Verify dark color scheme
    assert!(
        css.contains("color-scheme: dark"),
        "style.css must declare color-scheme: dark"
    );
}

#[test]
fn test_font_select_closed_control_retains_transparent_background() {
    let css = get_style_css();
    let mut in_font_select = false;
    let mut has_transparent_bg = false;
    let mut has_text_main = false;

    for line in css.lines() {
        let trimmed = line.trim();
        if trimmed == ".font-select {" {
            in_font_select = true;
        }
        if in_font_select {
            if trimmed.starts_with("background:") && trimmed.contains("transparent") {
                has_transparent_bg = true;
            }
            if trimmed.starts_with("color:") && trimmed.contains("var(--text-main)") {
                has_text_main = true;
            }
            if trimmed == "}" {
                in_font_select = false;
            }
        }
    }

    assert!(
        has_transparent_bg,
        ".font-select closed control must keep background: transparent in header"
    );
    assert!(
        has_text_main,
        ".font-select closed control must keep color: var(--text-main)"
    );
}

#[test]
fn test_other_selects_unaffected() {
    let css = get_style_css();

    // Verify .pref-select keeps its card-bg and text-main tokens
    assert!(
        css.contains(".pref-select {"),
        ".pref-select rule must exist"
    );
    assert!(
        css.contains("background: var(--card-bg);"),
        "style.css must contain background: var(--card-bg) for selects"
    );

    // Verify .dictation-speed-select keeps its styling
    assert!(
        css.contains(".dictation-speed-select {"),
        ".dictation-speed-select rule must exist"
    );
}

#[test]
fn test_css_scanner_rejects_missing_or_transparent_option_background_error_path() {
    // 1. Missing option rule
    let bad_css_no_option = r#"
        :root { color-scheme: light; }
        [data-theme="dark"] { color-scheme: dark; }
        .font-select { background: transparent; }
    "#;
    let res = validate_font_picker_theme_css(bad_css_no_option);
    assert!(res.is_err());
    assert!(res.unwrap_err().contains("Missing .font-select option"));

    // 2. Transparent option background
    let bad_css_transparent_option = r#"
        :root { color-scheme: light; }
        [data-theme="dark"] { color-scheme: dark; }
        .font-select option { background: transparent; color: var(--text-main); }
    "#;
    let res2 = validate_font_picker_theme_css(bad_css_transparent_option);
    assert!(res2.is_err());
    assert!(res2.unwrap_err().contains("transparent background"));

    // 3. Missing color-scheme: dark
    let bad_css_no_dark_scheme = r#"
        :root { color-scheme: light; }
        [data-theme="dark"] { --bg-color: #1a1a1a; }
        .font-select option { background: var(--card-bg); color: var(--text-main); }
    "#;
    let res3 = validate_font_picker_theme_css(bad_css_no_dark_scheme);
    assert!(res3.is_err());
    assert!(res3.unwrap_err().contains("color-scheme: dark"));
}
