use std::fs;
use std::path::PathBuf;
use typing_tutor::model::profile::ProfileStore;
use typing_tutor::storage::{
    get_legacy_webview2_candidates, migrate_webview2_dir, prepare_data_dir, publish_temp_file,
    publish_temp_file_via_create_new, should_allow_profile_save, APP_DIR_NAME, LEGACY_APP_DIR_NAME,
    LEGACY_INSTALL_DIR_NAME, LEGACY_WEBVIEW2_DIR_NAME, PROFILES_FILE_NAME,
};

fn unique_temp_dir(suffix: &str) -> PathBuf {
    let dir = std::env::temp_dir().join(format!("tt_storage_test_{}_{}", suffix, std::process::id()));
    let _ = fs::remove_dir_all(&dir);
    fs::create_dir_all(&dir).expect("Failed to create test temp dir");
    dir
}

#[test]
fn test_prepare_data_dir_creates_new_dir_when_neither_exists() {
    let appdata = unique_temp_dir("neither_exists");
    let result = prepare_data_dir(&appdata);
    assert!(result.is_ok(), "prepare_data_dir should succeed when neither exists");

    let target_dir = result.unwrap();
    assert_eq!(target_dir, appdata.join(APP_DIR_NAME));
    assert!(target_dir.exists(), "Target directory must exist");
    assert!(!target_dir.join(PROFILES_FILE_NAME).exists(), "profiles.json should not exist yet");

    let _ = fs::remove_dir_all(&appdata);
}

#[test]
fn test_prepare_data_dir_migrates_legacy_profiles_byte_identical() {
    let appdata = unique_temp_dir("migrate_legacy");
    let legacy_dir = appdata.join(LEGACY_APP_DIR_NAME);
    fs::create_dir_all(&legacy_dir).unwrap();

    let legacy_file = legacy_dir.join(PROFILES_FILE_NAME);
    let sample_payload = b"{\"active_user\": \"\xd8\xb3\xd8\xa7\xd8\xb1\xd8\xa9\", \"profiles\": []}\r\n";
    fs::write(&legacy_file, sample_payload).unwrap();

    let result = prepare_data_dir(&appdata);
    assert!(result.is_ok(), "Migration should succeed");

    let target_dir = result.unwrap();
    assert_eq!(target_dir, appdata.join(APP_DIR_NAME));

    let target_file = target_dir.join(PROFILES_FILE_NAME);
    assert!(target_file.exists(), "Target profiles.json must be created");

    let migrated_bytes = fs::read(&target_file).unwrap();
    assert_eq!(migrated_bytes, sample_payload, "Migrated file must be byte-identical");

    let _ = fs::remove_dir_all(&appdata);
}

#[test]
fn test_prepare_data_dir_never_overwrites_existing_new_profiles() {
    let appdata = unique_temp_dir("never_overwrite");
    let legacy_dir = appdata.join(LEGACY_APP_DIR_NAME);
    fs::create_dir_all(&legacy_dir).unwrap();
    let legacy_file = legacy_dir.join(PROFILES_FILE_NAME);
    fs::write(&legacy_file, b"OLD_LEGACY_DATA").unwrap();

    let new_dir = appdata.join(APP_DIR_NAME);
    fs::create_dir_all(&new_dir).unwrap();
    let new_file = new_dir.join(PROFILES_FILE_NAME);
    let existing_new_payload = b"NEW_DATA_ALREADY_EXISTS";
    fs::write(&new_file, existing_new_payload).unwrap();

    let result = prepare_data_dir(&appdata);
    assert!(result.is_ok());

    let target_file = new_dir.join(PROFILES_FILE_NAME);
    let current_bytes = fs::read(&target_file).unwrap();
    assert_eq!(current_bytes, existing_new_payload, "Existing profiles.json must never be overwritten");

    let _ = fs::remove_dir_all(&appdata);
}

#[test]
fn test_prepare_data_dir_never_modifies_or_deletes_legacy_data() {
    let appdata = unique_temp_dir("leave_legacy_untouched");
    let legacy_dir = appdata.join(LEGACY_APP_DIR_NAME);
    fs::create_dir_all(&legacy_dir).unwrap();
    let legacy_file = legacy_dir.join(PROFILES_FILE_NAME);
    let legacy_content = b"LEGACY_MUST_STAY_INTACT";
    fs::write(&legacy_file, legacy_content).unwrap();

    let result = prepare_data_dir(&appdata);
    assert!(result.is_ok());

    assert!(legacy_file.exists(), "Legacy file must never be moved or deleted");
    let read_legacy = fs::read(&legacy_file).unwrap();
    assert_eq!(read_legacy, legacy_content, "Legacy file contents must remain untouched");

    let _ = fs::remove_dir_all(&appdata);
}

#[test]
fn test_prepare_data_dir_copy_failure_leaves_no_partial_file() {
    let appdata = unique_temp_dir("copy_failure");
    let legacy_dir = appdata.join(LEGACY_APP_DIR_NAME);
    fs::create_dir_all(&legacy_dir).unwrap();

    // Create a directory where the file was expected, so fs::copy fails with an I/O error
    let legacy_as_dir = legacy_dir.join(PROFILES_FILE_NAME);
    fs::create_dir(&legacy_as_dir).unwrap();

    let result = prepare_data_dir(&appdata);
    assert!(result.is_err(), "Copying a directory as a file must return an error");

    let target_dir = appdata.join(APP_DIR_NAME);
    let target_file = target_dir.join(PROFILES_FILE_NAME);
    assert!(!target_file.exists(), "No profiles.json must be left behind after failure");

    // Check that no temporary files were left behind in target_dir
    if target_dir.exists() {
        let entries = fs::read_dir(&target_dir).unwrap();
        let tmp_count = entries
            .filter_map(|e| e.ok())
            .filter(|e| e.file_name().to_string_lossy().contains(".tmp"))
            .count();
        assert_eq!(tmp_count, 0, "No partial or temporary files must remain");
    }

    let _ = fs::remove_dir_all(&appdata);
}

#[test]
fn test_prepare_data_dir_handles_invalid_root() {
    let appdata = unique_temp_dir("invalid_root");
    let file_root = appdata.join("not_a_directory.txt");
    fs::write(&file_root, b"blocking file").unwrap();

    // Point appdata root into the file path so create_dir_all fails
    let invalid_path = file_root.join("sub_dir");
    let result = prepare_data_dir(&invalid_path);
    assert!(result.is_err(), "Must return error when data directory cannot be created");

    let _ = fs::remove_dir_all(&appdata);
}

#[test]
fn test_startup_load_or_default_does_not_persist_when_missing() {
    let temp_dir = unique_temp_dir("load_or_default_no_persist");
    let target_file = temp_dir.join(APP_DIR_NAME).join(PROFILES_FILE_NAME);

    // Call load_or_default on non-existent path
    let store = ProfileStore::load_or_default(&target_file);
    assert_eq!(store.active_user, "المتدرب");
    assert!(!target_file.exists(), "load_or_default must not persist empty store to disk at startup");

    let _ = fs::remove_dir_all(&temp_dir);
}

#[test]
fn test_failed_migration_leaves_no_profiles_and_subsequent_run_succeeds() {
    let appdata = unique_temp_dir("failed_migration_retry");
    let legacy_dir = appdata.join(LEGACY_APP_DIR_NAME);
    fs::create_dir_all(&legacy_dir).unwrap();

    let legacy_file = legacy_dir.join(PROFILES_FILE_NAME);
    let sample_payload = b"{\"active_user\": \"legacy_user\", \"profiles\": []}";
    fs::write(&legacy_file, sample_payload).unwrap();

    // Block prepare_data_dir by placing a regular file where the target directory should be
    let blocking_target_file = appdata.join(APP_DIR_NAME);
    fs::write(&blocking_target_file, b"I am a file, blocking dir creation").unwrap();

    let first_result = prepare_data_dir(&appdata);
    assert!(first_result.is_err(), "prepare_data_dir must fail when target dir is blocked");

    // Startup profile loading using load_or_default must NOT persist an empty store
    let target_file = appdata.join(APP_DIR_NAME).join(PROFILES_FILE_NAME);
    let _ = ProfileStore::load_or_default(&target_file);
    assert!(!target_file.exists(), "No profiles.json should be written when migration failed");

    // Fix the cause: remove the blocking file
    fs::remove_file(&blocking_target_file).unwrap();

    // Second startup: prepare_data_dir succeeds and migrates legacy data
    let second_result = prepare_data_dir(&appdata);
    assert!(second_result.is_ok(), "Second migration attempt must succeed after unblocking");
    assert!(target_file.exists(), "Target profiles.json must now exist");
    let migrated_bytes = fs::read(&target_file).unwrap();
    assert_eq!(migrated_bytes, sample_payload, "Legacy profile bytes must be migrated intact");

    let _ = fs::remove_dir_all(&appdata);
}

#[test]
fn test_should_allow_profile_save_logic() {
    // Normal cases
    assert!(should_allow_profile_save(false, false));
    assert!(should_allow_profile_save(false, true));

    // Migration failed but no legacy file existed anyway
    assert!(should_allow_profile_save(true, false));

    // Migration failed AND legacy file exists: MUST block saving to prevent stranding data
    assert!(!should_allow_profile_save(true, true));
}

#[test]
fn test_publish_temp_file_preexisting_target_leaves_bytes_unchanged_and_cleans_temp() {
    let temp_dir = unique_temp_dir("publish_temp_preexisting");
    let target_path = temp_dir.join("profiles.json");
    let temp_path = temp_dir.join(".profiles.json.tmp.123");

    let original_bytes = b"ORIGINAL_TARGET_BYTES";
    let temp_bytes = b"NEW_TEMP_BYTES";
    fs::write(&target_path, original_bytes).unwrap();
    fs::write(&temp_path, temp_bytes).unwrap();

    // Call publish helper directly with pre-existing target
    let res = publish_temp_file(&temp_path, &target_path);
    assert!(res.is_ok(), "publish_temp_file should succeed when target exists");
    assert!(!temp_path.exists(), "Temp file must be removed even when target exists");

    let current_bytes = fs::read(&target_path).unwrap();
    assert_eq!(current_bytes, original_bytes, "Pre-existing target bytes must remain completely unchanged");

    let _ = fs::remove_dir_all(&temp_dir);
}

#[test]
fn test_publish_temp_file_via_create_new_fallback() {
    let temp_dir = unique_temp_dir("publish_create_new_fallback");

    // 1. Target doesn't exist: writes bytes and deletes temp
    let target_path = temp_dir.join("published.json");
    let temp_path = temp_dir.join(".temp_for_create_new");
    let content = b"FALLBACK_BYTES";
    fs::write(&temp_path, content).unwrap();

    let res = publish_temp_file_via_create_new(&temp_path, &target_path);
    assert!(res.is_ok());
    assert!(!temp_path.exists(), "Temp file must be removed after create_new publish");
    assert_eq!(fs::read(&target_path).unwrap(), content);

    // 2. Target exists: keeps target bytes and deletes temp
    let temp_path2 = temp_dir.join(".temp_for_create_new_2");
    fs::write(&temp_path2, b"DIFFERENT_BYTES").unwrap();

    let res2 = publish_temp_file_via_create_new(&temp_path2, &target_path);
    assert!(res2.is_ok());
    assert!(!temp_path2.exists(), "Temp file must be removed when target already exists");
    assert_eq!(fs::read(&target_path).unwrap(), content, "Target must remain unchanged");

    let _ = fs::remove_dir_all(&temp_dir);
}

#[test]
fn test_prepare_data_dir_removes_stale_temp_files() {
    let appdata = unique_temp_dir("clean_stale_temp");
    let target_dir = appdata.join(APP_DIR_NAME);
    fs::create_dir_all(&target_dir).unwrap();

    let stale1 = target_dir.join(".profiles.json.tmp.11111");
    let stale2 = target_dir.join(".profiles.json.tmp.22222");
    fs::write(&stale1, b"stale data 1").unwrap();
    fs::write(&stale2, b"stale data 2").unwrap();

    let res = prepare_data_dir(&appdata);
    assert!(res.is_ok());

    assert!(!stale1.exists(), "Stale temp file 1 must be cleaned up");
    assert!(!stale2.exists(), "Stale temp file 2 must be cleaned up");

    let _ = fs::remove_dir_all(&appdata);
}

#[test]
fn test_get_legacy_webview2_candidates_ordering_and_filtering() {
    let exe_dir = PathBuf::from(r"C:\TypingTutor\bin");
    let local_app_data = PathBuf::from(r"C:\Users\Alice\AppData\Local");
    let program_files = PathBuf::from(r"C:\Program Files");

    // All 3 present
    let candidates = get_legacy_webview2_candidates(
        Some(&exe_dir),
        Some(&local_app_data),
        Some(&program_files),
    );
    assert_eq!(candidates.len(), 3);
    assert_eq!(candidates[0], exe_dir.join(LEGACY_WEBVIEW2_DIR_NAME));
    assert_eq!(
        candidates[1],
        local_app_data
            .join("Programs")
            .join(LEGACY_INSTALL_DIR_NAME)
            .join(LEGACY_WEBVIEW2_DIR_NAME)
    );
    assert_eq!(
        candidates[2],
        program_files
            .join(LEGACY_INSTALL_DIR_NAME)
            .join(LEGACY_WEBVIEW2_DIR_NAME)
    );

    // Filter None values
    let filtered = get_legacy_webview2_candidates(None, None, Some(&program_files));
    assert_eq!(filtered.len(), 1);
    assert_eq!(
        filtered[0],
        program_files
            .join(LEGACY_INSTALL_DIR_NAME)
            .join(LEGACY_WEBVIEW2_DIR_NAME)
    );
}

#[test]
fn test_migrate_webview2_dir_nested_tree_copied_byte_identical() {
    let temp_dir = unique_temp_dir("wv2_nested_success");
    let src = temp_dir.join("legacy_wv2_src");
    let target = temp_dir.join("WebView2");

    // Create nested directory structure in src
    let sub1 = src.join("EBWebView").join("Default").join("IndexedDB");
    let sub2 = src.join("EBWebView").join("Crashpad");
    fs::create_dir_all(&sub1).unwrap();
    fs::create_dir_all(&sub2).unwrap();

    let file1 = sub1.join("data.txt");
    let file2 = sub2.join("settings.dat");
    fs::write(&file1, b"INDEXED_DB_PAYLOAD_12345").unwrap();
    fs::write(&file2, b"SETTINGS_BINARY_DATA_67890").unwrap();

    let res = migrate_webview2_dir(&src, &target);
    assert!(res.is_ok(), "migrate_webview2_dir should succeed");
    assert!(target.exists(), "Target WebView2 directory must be created");

    // Verify byte-identical copies
    let target_file1 = target.join("EBWebView").join("Default").join("IndexedDB").join("data.txt");
    let target_file2 = target.join("EBWebView").join("Crashpad").join("settings.dat");
    assert!(target_file1.exists());
    assert!(target_file2.exists());
    assert_eq!(fs::read(&target_file1).unwrap(), b"INDEXED_DB_PAYLOAD_12345");
    assert_eq!(fs::read(&target_file2).unwrap(), b"SETTINGS_BINARY_DATA_67890");

    // Verify temp sibling folder does not exist
    let sibling_temp = temp_dir.join("WebView2.migrating");
    assert!(!sibling_temp.exists(), "Sibling temp folder must not exist after success");

    let _ = fs::remove_dir_all(&temp_dir);
}

#[test]
fn test_migrate_webview2_dir_failure_leaves_no_target_and_cleans_temp() {
    let temp_dir = unique_temp_dir("wv2_failure");
    let non_existent_src = temp_dir.join("does_not_exist_source");
    let target = temp_dir.join("WebView2");

    let res = migrate_webview2_dir(&non_existent_src, &target);
    assert!(res.is_err(), "Migration must fail when source does not exist");

    assert!(!target.exists(), "Target WebView2 must not be created on failure");
    let sibling_temp = temp_dir.join("WebView2.migrating");
    assert!(!sibling_temp.exists(), "Sibling temp folder must be removed on failure");

    let _ = fs::remove_dir_all(&temp_dir);
}

#[test]
fn test_migrate_webview2_dir_skips_when_target_already_exists() {
    let temp_dir = unique_temp_dir("wv2_already_exists");
    let src = temp_dir.join("legacy_wv2_src");
    let target = temp_dir.join("WebView2");
    fs::create_dir_all(&src).unwrap();
    fs::create_dir_all(&target).unwrap();

    let target_file = target.join("existing_file.txt");
    let src_file = src.join("should_not_copy.txt");
    fs::write(&target_file, b"EXISTING_DATA").unwrap();
    fs::write(&src_file, b"NEW_DATA").unwrap();

    let res = migrate_webview2_dir(&src, &target);
    assert!(res.is_ok(), "migrate_webview2_dir should succeed without action if target exists");

    assert!(target_file.exists());
    assert!(!target.join("should_not_copy.txt").exists(), "Existing WebView2 directory must not be modified");

    let _ = fs::remove_dir_all(&temp_dir);
}

#[test]
fn test_resolve_webview2_cache_dir_prefers_localappdata_and_falls_back_to_roaming() {
    use typing_tutor::storage::resolve_webview2_cache_dir;

    let roaming = PathBuf::from(r"C:\Users\Alice\AppData\Roaming");
    let local = PathBuf::from(r"C:\Users\Alice\AppData\Local");

    assert_eq!(
        resolve_webview2_cache_dir(&roaming, Some(&local)),
        local.join(APP_DIR_NAME).join("WebView2")
    );
    assert_eq!(
        resolve_webview2_cache_dir(&roaming, None),
        roaming.join(APP_DIR_NAME).join("WebView2")
    );
}

#[test]
fn test_resolve_app_storage_paths_relocates_webview2_from_roaming_to_localappdata() {
    use typing_tutor::storage::resolve_app_storage_paths;

    let temp_root = unique_temp_dir("relocate_wv2_local");
    let roaming = temp_root.join("Roaming");
    let local = temp_root.join("Local");

    // Pre-existing Roaming WebView2 cache from older version
    let old_roaming_wv2 = roaming.join(APP_DIR_NAME).join("WebView2").join("EBWebView");
    fs::create_dir_all(&old_roaming_wv2).unwrap();
    fs::write(old_roaming_wv2.join("Cache.dat"), b"WV2_CACHE_BYTES").unwrap();

    let paths = resolve_app_storage_paths(&roaming, Some(&local));
    assert_eq!(paths.profiles_path, roaming.join(APP_DIR_NAME).join(PROFILES_FILE_NAME));
    assert_eq!(paths.dictations_dir, roaming.join(APP_DIR_NAME).join("dictations"));
    assert_eq!(paths.webview2_dir, local.join(APP_DIR_NAME).join("WebView2"));

    let migrated_cache = paths.webview2_dir.join("EBWebView").join("Cache.dat");
    assert!(migrated_cache.exists(), "Roaming WebView2 cache must migrate to LOCALAPPDATA");
    assert_eq!(fs::read(&migrated_cache).unwrap(), b"WV2_CACHE_BYTES");

    let _ = fs::remove_dir_all(&temp_root);
}

#[test]
fn test_is_portable_mode_requires_regular_file_not_directory() {
    use typing_tutor::storage::is_portable_mode;

    assert!(!is_portable_mode(None));

    let root = unique_temp_dir("portable_marker");
    assert!(!is_portable_mode(Some(&root)));

    let marker_path = root.join("portable.txt");
    fs::create_dir_all(&marker_path).unwrap();
    assert!(
        !is_portable_mode(Some(&root)),
        "A directory named portable.txt must not activate portable mode"
    );
    fs::remove_dir(&marker_path).unwrap();

    fs::write(&marker_path, b"").unwrap();
    assert!(
        is_portable_mode(Some(&root)),
        "A regular portable.txt file beside the executable must activate portable mode"
    );

    let _ = fs::remove_dir_all(&root);
}

#[test]
fn test_resolve_runtime_storage_paths_portable_isolates_data_and_skips_legacy_migration() {
    use typing_tutor::storage::{
        resolve_portable_storage_paths, resolve_profiles_path, resolve_runtime_storage_paths,
    };
    use typing_tutor::ui::browser_server::browser_session_file_path;

    let root = unique_temp_dir("portable_isolation");
    let exe_dir = root.join("app");
    let roaming = root.join("Roaming");
    let local = root.join("Local");
    fs::create_dir_all(&exe_dir).unwrap();
    fs::write(exe_dir.join("portable.txt"), b"portable").unwrap();

    // Seed legacy AppData that must remain completely untouched in portable mode.
    let legacy_dir = roaming.join(LEGACY_APP_DIR_NAME);
    fs::create_dir_all(&legacy_dir).unwrap();
    fs::write(legacy_dir.join(PROFILES_FILE_NAME), b"LEGACY_UNTOUCHED").unwrap();

    let portable_direct = resolve_portable_storage_paths(&exe_dir);
    let resolved = resolve_runtime_storage_paths(Some(&exe_dir), &roaming, Some(&local));

    assert_eq!(resolved, portable_direct);
    assert_eq!(resolved.data_dir, exe_dir.join("data"));
    assert_eq!(
        resolved.profiles_path,
        exe_dir.join("data").join(PROFILES_FILE_NAME)
    );
    assert_eq!(resolved.dictations_dir, exe_dir.join("data").join("dictations"));
    assert_eq!(resolved.webview2_dir, exe_dir.join("data").join("WebView2"));
    assert!(resolved.allow_save, "Portable mode must allow profile saves");
    assert!(
        resolved.data_dir.is_dir(),
        "Portable mode should initialize <exe_dir>/data"
    );
    assert!(
        !roaming.join(APP_DIR_NAME).exists(),
        "Portable mode must skip Roaming AppData creation & migration"
    );
    assert!(
        !local.join(APP_DIR_NAME).exists(),
        "Portable mode must skip Local AppData creation"
    );
    assert_eq!(
        resolve_profiles_path(Some(&exe_dir), &roaming),
        resolved.profiles_path
    );
    assert_eq!(
        browser_session_file_path(&resolved.profiles_path),
        exe_dir.join("data").join(".browser_session.json")
    );

    let _ = fs::remove_dir_all(&root);
}

#[test]
fn test_resolve_runtime_storage_paths_standard_mode_when_no_portable_file() {
    use typing_tutor::storage::{resolve_profiles_path, resolve_runtime_storage_paths};

    let root = unique_temp_dir("standard_no_portable");
    let exe_dir = root.join("app");
    let roaming = root.join("Roaming");
    let local = root.join("Local");
    fs::create_dir_all(&exe_dir).unwrap();

    let resolved = resolve_runtime_storage_paths(Some(&exe_dir), &roaming, Some(&local));
    assert_eq!(
        resolved.profiles_path,
        roaming.join(APP_DIR_NAME).join(PROFILES_FILE_NAME)
    );
    assert_eq!(resolved.dictations_dir, roaming.join(APP_DIR_NAME).join("dictations"));
    assert_eq!(resolved.webview2_dir, local.join(APP_DIR_NAME).join("WebView2"));
    assert_eq!(
        resolve_profiles_path(Some(&exe_dir), &roaming),
        resolved.profiles_path
    );
    assert!(
        !exe_dir.join("data").exists(),
        "Standard mode must never create <exe_dir>/data"
    );

    let _ = fs::remove_dir_all(&root);
}
