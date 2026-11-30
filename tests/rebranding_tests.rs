use std::fs;
use std::path::{Path, PathBuf};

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
    assert!(html.contains("Typing Tutor"), "index.html must contain Typing Tutor");
    assert!(window_rs.contains("Typing Tutor"), "window.rs must contain Typing Tutor");
}

fn check_file_no_legacy(file_path: &Path) {
    let filename = file_path.file_name().and_then(|n| n.to_str()).unwrap_or("");
    if filename == "rebranding_tests.rs" {
        return;
    }
    let is_storage_rs = filename == "storage.rs";
    let content = fs::read_to_string(file_path).unwrap_or_default();

    let legacy_brand_needle = format!("arabic{}", "typing");
    let legacy_pascal_needle = format!("Arabic{}", "Typing");
    let legacy_full_needle = format!("Arabic Typing {}", "Tutor");

    for (line_num, line) in content.lines().enumerate() {
        if is_storage_rs && line.contains("LEGACY") {
            continue;
        }
        let lower = line.to_lowercase();
        assert!(
            !lower.contains(&legacy_brand_needle),
            "Forbidden legacy brand in {} at line {}: {}",
            file_path.display(),
            line_num + 1,
            line
        );
        assert!(
            !line.contains(&legacy_pascal_needle),
            "Forbidden legacy PascalCase brand in {} at line {}: {}",
            file_path.display(),
            line_num + 1,
            line
        );
        assert!(
            !line.contains(&legacy_full_needle),
            "Forbidden legacy full brand in {} at line {}: {}",
            file_path.display(),
            line_num + 1,
            line
        );
    }
}

fn scan_dir_no_legacy(dir: &Path) {
    if let Ok(entries) = fs::read_dir(dir) {
        for entry in entries.flatten() {
            let path = entry.path();
            if path.is_dir() {
                scan_dir_no_legacy(&path);
            } else if path.is_file() {
                let ext = path.extension().and_then(|s| s.to_str()).unwrap_or("");
                if matches!(ext, "rs" | "html" | "js" | "css" | "toml" | "iss" | "bat") {
                    check_file_no_legacy(&path);
                }
            }
        }
    }
}

#[test]
fn test_rebranding_no_legacy_brand_names() {
    let manifest = PathBuf::from(env!("CARGO_MANIFEST_DIR"));
    scan_dir_no_legacy(&manifest.join("src"));
    scan_dir_no_legacy(&manifest.join("tests"));
    scan_dir_no_legacy(&manifest.join("assets/ui"));
    check_file_no_legacy(&manifest.join("Cargo.toml"));
    check_file_no_legacy(&manifest.join("packaging/installer.iss"));
    check_file_no_legacy(&manifest.join("run.bat"));
    check_file_no_legacy(&manifest.join("README.md"));
    check_file_no_legacy(&manifest.join("README.en.md"));
    assert!(!manifest.join("تشغيل_مدرب_الطباعة.bat").exists());
}

#[test]
fn test_project_metadata_uses_official_repo_and_owner_and_accurate_docs() {
    use std::fs;
    use std::path::Path;

    let root = Path::new(env!("CARGO_MANIFEST_DIR"));
    for rel in [
        "Cargo.toml",
        "LICENSE",
        "CONTRIBUTING.md",
        "README.md",
        "README.en.md",
    ] {
        let content = fs::read_to_string(root.join(rel))
            .unwrap_or_else(|e| panic!("Failed to read {}: {}", rel, e));
        assert!(
            !content.contains("saleh-alghmdi"),
            "{} must not contain stale repository owner saleh-alghmdi",
            rel
        );
    }

    for rel in ["Cargo.toml", "CONTRIBUTING.md", "README.md", "README.en.md"] {
        let content = fs::read_to_string(root.join(rel)).unwrap();
        assert!(
            content.contains("https://github.com/SalehOsman/typing-tutor"),
            "{} must reference https://github.com/SalehOsman/typing-tutor",
            rel
        );
    }

    for rel in ["Cargo.toml", "LICENSE", "THIRD_PARTY_LICENSES.md"] {
        let content = fs::read_to_string(root.join(rel)).unwrap();
        assert!(
            content.contains("Saleh Osman"),
            "{} must attribute Saleh Osman",
            rel
        );
    }

    let contributing = fs::read_to_string(root.join("CONTRIBUTING.md")).unwrap();
    assert!(
        contributing.contains("node --test tests/js/*.test.js"),
        "CONTRIBUTING.md must show exact JS test glob command"
    );

    for rel in ["README.md", "README.en.md"] {
        let content = fs::read_to_string(root.join(rel)).unwrap();
        for stale in [
            "72 درس",
            "72 lesson",
            "cargo run --bin cli",
            "A4 Landscape",
            "Landscape Certificate",
        ] {
            assert!(
                !content.contains(stale),
                "{} must not retain stale V1 claim '{}'",
                rel,
                stale
            );
        }
    }

    for rel in [
        "README.md",
        "README.en.md",
        "Cargo.toml",
        "CHANGELOG.md",
        "CONTRIBUTING.md",
        "packaging/installer.iss",
        "assets/ui/style.css",
        "assets/ui/app.js",
    ] {
        let content = fs::read_to_string(root.join(rel)).unwrap();
        assert!(
            !content.contains("Windows 11"),
            "{} must use 'Windows' rather than 'Windows 11'",
            rel
        );
    }
}
