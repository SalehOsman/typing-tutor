//! Guards against absolute custom-scheme URLs in the UI scripts.
//!
//! WebView2 (wry on Windows) serves the `app` custom protocol under an http(s) origin, and its
//! fetch implementation rejects `app://` URLs ("URL scheme \"app\" is not supported"). The UI must
//! call its own routes with relative URLs such as `/api/dictations`.

use std::fs;
use std::path::Path;

#[test]
fn ui_scripts_never_use_absolute_app_scheme_urls() {
    let ui_dir = Path::new(env!("CARGO_MANIFEST_DIR")).join("assets").join("ui");
    let mut offenders = Vec::new();
    for entry in fs::read_dir(&ui_dir).expect("assets/ui must exist") {
        let path = entry.expect("readable dir entry").path();
        let is_ui_source = matches!(
            path.extension().and_then(|e| e.to_str()),
            Some("js") | Some("html")
        );
        if !is_ui_source {
            continue;
        }
        let content = fs::read_to_string(&path).expect("UI source must be UTF-8");
        for (line_no, line) in content.lines().enumerate() {
            if line.contains("app://") {
                offenders.push(format!("{}:{}: {}", path.display(), line_no + 1, line.trim()));
            }
        }
    }
    assert!(
        offenders.is_empty(),
        "absolute app:// URLs found (use relative URLs like /api/...):\n{}",
        offenders.join("\n")
    );
}

#[test]
fn dictation_api_calls_use_relative_urls() {
    let js = fs::read_to_string(
        Path::new(env!("CARGO_MANIFEST_DIR")).join("assets").join("ui").join("app.js"),
    )
    .expect("app.js must exist");
    assert!(
        js.contains("fetch('/api/dictations'"),
        "app.js must list/upload dictations via the relative /api/dictations route"
    );
}
