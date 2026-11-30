use std::fs;
use std::path::PathBuf;
use typing_tutor::assets::loader::AssetRegistry;
use typing_tutor::ui::window::{resolve_asset, resolve_asset_with_roots};

fn unique_temp_dir(suffix: &str) -> PathBuf {
    let nanos = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_nanos())
        .unwrap_or(0);
    let dir = std::env::temp_dir().join(format!("tt_asset_test_{}_{}_{}", suffix, std::process::id(), nanos));
    let _ = fs::remove_dir_all(&dir);
    fs::create_dir_all(&dir).expect("Failed to create test temp dir");
    dir
}

#[test]
fn test_asset_resolution_release_mode_embed_only_never_touches_disk() {
    // 1. Embedded assets resolve successfully in release mode
    let res = resolve_asset("index.html", false, None);
    assert!(res.is_some(), "Embedded index.html must resolve in release mode");
    let asset = res.unwrap();
    assert_eq!(asset.mime, "text/html; charset=utf-8");
    assert!(asset.bytes.len() > 100);

    // 2. A file that exists only on disk must NEVER be resolved in release mode (embed-only)
    // We create a file on disk in a dummy exe_dir
    let temp_exe_dir = unique_temp_dir("release_disk_leak");
    let exe_assets_dir = temp_exe_dir.join("assets").join("ui");
    fs::create_dir_all(&exe_assets_dir).unwrap();
    let leak_file = exe_assets_dir.join("disk_only_secret.txt");
    fs::write(&leak_file, "super_secret_disk_content").unwrap();

    let disk_only_res = resolve_asset("disk_only_secret.txt", false, Some(&temp_exe_dir));
    assert!(
        disk_only_res.is_none(),
        "Release mode must never touch disk; disk-only files must return 404 (None)"
    );

    let _ = fs::remove_dir_all(&temp_exe_dir);
}

#[test]
fn test_asset_resolution_rejects_parent_dir_and_suspicious_traversal() {
    let suspicious_paths = [
        "../Cargo.toml",
        "../../Cargo.toml",
        "foo/../../Cargo.toml",
        "%2e%2e/Cargo.toml",
        "%2E%2E/Cargo.toml",
        "..%2fCargo.toml",
        "%2e%2e%2fCargo.toml",
        "foo\\..\\bar",
        "C:\\windows\\system32",
        "C:/boot.ini",
        "D:\\data.txt",
        "/etc/passwd",
        "assets/..\\Cargo.toml",
        "null\0byte",
    ];

    for &path in &suspicious_paths {
        // Must return None in release mode
        assert!(
            resolve_asset(path, false, None).is_none(),
            "Path traversal '{}' must be rejected in release mode",
            path
        );
        // Must return None in debug mode
        assert!(
            resolve_asset(path, true, None).is_none(),
            "Path traversal '{}' must be rejected in debug mode",
            path
        );
    }
}

#[test]
fn test_asset_resolution_returns_404_for_unknown_paths() {
    assert!(resolve_asset("non_existent_file_xyz_123.bin", false, None).is_none());
    assert!(resolve_asset("non_existent_file_xyz_123.bin", true, None).is_none());
    assert!(resolve_asset("missing_folder/missing.js", false, None).is_none());
    assert!(resolve_asset("missing_folder/missing.js", true, None).is_none());
}

#[test]
fn test_asset_resolution_debug_mode_allows_disk_lookup() {
    let temp_exe_dir = unique_temp_dir("debug_disk_lookup");
    let exe_assets_dir = temp_exe_dir.join("assets").join("ui");
    fs::create_dir_all(&exe_assets_dir).unwrap();
    let hot_reload_file = exe_assets_dir.join("hot_reload_sample.js");
    fs::write(&hot_reload_file, "console.log('hot reload');").unwrap();

    // In debug mode, file from disk should be found
    let res = resolve_asset("hot_reload_sample.js", true, Some(&temp_exe_dir));
    assert!(res.is_some(), "Debug mode must resolve file from disk");
    let asset = res.unwrap();
    assert_eq!(asset.mime, "application/javascript; charset=utf-8");
    assert_eq!(asset.bytes.as_ref(), b"console.log('hot reload');");

    let _ = fs::remove_dir_all(&temp_exe_dir);
}

#[test]
fn test_asset_resolution_release_mode_embed_only_and_debug_mode_disk() {
    let temp_root = unique_temp_dir("injected_root");
    let test_file = temp_root.join("injected_only.html");
    fs::write(&test_file, "<h1>Injected Only</h1>").unwrap();

    // 1. Release mode with injected root returns None for file not in embedded set
    let release_res = resolve_asset_with_roots("injected_only.html", false, &[&temp_root]);
    assert!(
        release_res.is_none(),
        "Release mode must return None for file that exists only in injected disk root"
    );

    // 2. Debug mode with injected root returns Some
    let debug_res = resolve_asset_with_roots("injected_only.html", true, &[&temp_root]);
    assert!(
        debug_res.is_some(),
        "Debug mode must resolve file that exists in injected disk root"
    );
    let asset = debug_res.unwrap();
    assert_eq!(asset.mime, "text/html; charset=utf-8");
    assert_eq!(asset.bytes.as_ref(), b"<h1>Injected Only</h1>");

    // 3. Per Reviewer Note 2: Release mode must not even read the roots
    // Even with a root that does not exist or is unreadable, it returns None without panicking
    let non_existent_root = temp_root.join("does_not_exist_dir_xyz");
    let non_existent_res = resolve_asset_with_roots("injected_only.html", false, &[&non_existent_root]);
    assert!(non_existent_res.is_none());

    let _ = fs::remove_dir_all(&temp_root);
}

#[test]
fn test_articles_asset_resolves_in_release_mode_without_disk() {
    let res = resolve_asset("articles/all_articles.json", false, None);
    assert!(
        res.is_some(),
        "Embedded articles/all_articles.json must resolve in release mode"
    );
    let asset = res.unwrap();
    assert_eq!(asset.mime, "application/json; charset=utf-8");
    let json_text = String::from_utf8(asset.bytes.into_owned()).unwrap();
    let parsed: serde_json::Value = serde_json::from_str(&json_text).unwrap();
    assert_eq!(parsed.as_array().map(|a| a.len()), Some(80));

    // AssetRegistry must also fall back to embedded ArticleAssets when disk directory does not exist
    let missing_disk_registry = AssetRegistry::new("non_existent_assets_dir_xyz");
    let ar_science = missing_disk_registry.get_articles("arabic", Some("science"));
    assert_eq!(ar_science.len(), 10);
    assert!(!ar_science[0].title.is_empty());
}


