use std::fs;
use std::io;
use std::path::{Path, PathBuf};

pub const LEGACY_APP_DIR_NAME: &str = "ArabicTyping";
pub const LEGACY_INSTALL_DIR_NAME: &str = "ArabicTyping";
pub const LEGACY_WEBVIEW2_DIR_NAME: &str = "arabictyping.exe.WebView2";
pub const APP_DIR_NAME: &str = "TypingTutor";
pub const PROFILES_FILE_NAME: &str = "profiles.json";

/// Prepares the application data directory under the provided appdata root.
/// Returns the path to the app data directory, creating it if missing.
///
/// If a legacy profiles file exists under `LEGACY_APP_DIR_NAME` and no
/// target profiles file exists in the new directory, performs an atomic byte-identical copy.
/// The legacy directory and file are never modified or deleted.
/// An existing target file is never overwritten.
/// In case of copy failure, any partial/temporary file is cleanly removed.
pub fn prepare_data_dir(appdata_root: &Path) -> io::Result<PathBuf> {
    let target_dir = appdata_root.join(APP_DIR_NAME);
    fs::create_dir_all(&target_dir)?;

    // Remove any stale .profiles.json.tmp.* files left behind by crashed processes
    if let Ok(entries) = fs::read_dir(&target_dir) {
        for entry in entries.flatten() {
            if let Some(name) = entry.file_name().to_str() {
                if name.starts_with(".profiles.json.tmp.") {
                    let _ = fs::remove_file(entry.path());
                }
            }
        }
    }

    let target_file = target_dir.join(PROFILES_FILE_NAME);
    if target_file.exists() {
        return Ok(target_dir);
    }

    let legacy_file = appdata_root.join(LEGACY_APP_DIR_NAME).join(PROFILES_FILE_NAME);
    if legacy_file.exists() {
        // Create temp file inside target_dir (same filesystem/volume)
        let temp_file = target_dir.join(format!(
            ".profiles.json.tmp.{}",
            std::process::id()
        ));

        // Copy legacy to temp file, cleaning up on any error
        if let Err(e) = fs::copy(&legacy_file, &temp_file) {
            let _ = fs::remove_file(&temp_file);
            return Err(e);
        }

        publish_temp_file(&temp_file, &target_file)?;
    }

    Ok(target_dir)
}

/// Publishes `temp_path` to `target_path` using `create_new(true)`.
/// If `target_path` already exists, `AlreadyExists` counts as success and the existing
/// target file is kept untouched.
/// If a write error occurs after creating `target_path`, `target_path` is cleaned up.
/// `temp_path` is removed on every path.
pub fn publish_temp_file_via_create_new(temp_path: &Path, target_path: &Path) -> io::Result<()> {
    match fs::OpenOptions::new().write(true).create_new(true).open(target_path) {
        Ok(mut target_file) => {
            let copy_res = (|| -> io::Result<()> {
                let mut temp_file = fs::File::open(temp_path)?;
                io::copy(&mut temp_file, &mut target_file)?;
                target_file.sync_all()?;
                Ok(())
            })();

            drop(target_file);
            let _ = fs::remove_file(temp_path);

            if let Err(e) = copy_res {
                let _ = fs::remove_file(target_path);
                return Err(e);
            }
            Ok(())
        }
        Err(e) if e.kind() == io::ErrorKind::AlreadyExists => {
            let _ = fs::remove_file(temp_path);
            Ok(())
        }
        Err(e) => {
            let _ = fs::remove_file(temp_path);
            Err(e)
        }
    }
}

/// Publishes `temp_path` to `target_path` without replacing an existing target.
/// Uses `fs::hard_link`, falling back to `publish_temp_file_via_create_new`
/// if hard links are unsupported (e.g. FAT32/exFAT).
/// If `target_path` already exists, it is preserved and considered a success.
/// `temp_path` is removed on every path.
pub fn publish_temp_file(temp_path: &Path, target_path: &Path) -> io::Result<()> {
    match fs::hard_link(temp_path, target_path) {
        Ok(_) => {
            let _ = fs::remove_file(temp_path);
            Ok(())
        }
        Err(e) if e.kind() == io::ErrorKind::AlreadyExists => {
            let _ = fs::remove_file(temp_path);
            Ok(())
        }
        Err(_) => {
            // Fallback for filesystems that do not support hard links (FAT32, exFAT, etc.)
            publish_temp_file_via_create_new(temp_path, target_path)
        }
    }
}

/// Determines whether profile persistence to disk is permitted.
/// If migration failed and a legacy profile exists, writing to the new directory
/// is blocked to prevent stranding legacy user data.
pub fn should_allow_profile_save(migration_failed: bool, legacy_profiles_exist: bool) -> bool {
    !(migration_failed && legacy_profiles_exist)
}

/// Recursively copies a directory tree from `src` to `dst`.
pub fn copy_dir_all(src: &Path, dst: &Path) -> io::Result<()> {
    fs::create_dir_all(dst)?;
    for entry in fs::read_dir(src)? {
        let entry = entry?;
        let ty = entry.file_type()?;
        let dst_child = dst.join(entry.file_name());
        if ty.is_dir() {
            copy_dir_all(&entry.path(), &dst_child)?;
        } else {
            fs::copy(&entry.path(), &dst_child)?;
        }
    }
    Ok(())
}

/// Returns candidate search paths for legacy WebView2 data in priority order:
/// 1. Next to the running executable (`<exe_dir>/LEGACY_WEBVIEW2_DIR_NAME`)
/// 2. `%LOCALAPPDATA%\Programs\LEGACY_INSTALL_DIR_NAME\LEGACY_WEBVIEW2_DIR_NAME`
/// 3. `%ProgramFiles%\LEGACY_INSTALL_DIR_NAME\LEGACY_WEBVIEW2_DIR_NAME`
pub fn get_legacy_webview2_candidates(
    exe_dir: Option<&Path>,
    local_app_data: Option<&Path>,
    program_files: Option<&Path>,
) -> Vec<PathBuf> {
    let mut candidates = Vec::new();

    if let Some(dir) = exe_dir {
        candidates.push(dir.join(LEGACY_WEBVIEW2_DIR_NAME));
    }

    if let Some(dir) = local_app_data {
        candidates.push(
            dir.join("Programs")
                .join(LEGACY_INSTALL_DIR_NAME)
                .join(LEGACY_WEBVIEW2_DIR_NAME),
        );
    }

    if let Some(dir) = program_files {
        candidates.push(
            dir.join(LEGACY_INSTALL_DIR_NAME)
                .join(LEGACY_WEBVIEW2_DIR_NAME),
        );
    }

    candidates
}

/// Atomically migrates a legacy WebView2 directory to `target_webview2_dir`.
/// Copies contents into a sibling temp directory (`<target>.migrating`) and renames
/// to `target_webview2_dir` only after a full successful copy.
/// On failure, the temp directory is cleaned up and no `target_webview2_dir` is created.
/// If `target_webview2_dir` already exists, returns Ok(()) without doing anything.
pub fn migrate_webview2_dir(src: &Path, target_webview2_dir: &Path) -> io::Result<()> {
    if target_webview2_dir.exists() {
        return Ok(());
    }

    let parent = target_webview2_dir.parent().unwrap_or_else(|| Path::new("."));
    let target_name = target_webview2_dir
        .file_name()
        .and_then(|s| s.to_str())
        .unwrap_or("WebView2");
    let temp_dir = parent.join(format!("{}.migrating", target_name));

    if temp_dir.exists() {
        let _ = fs::remove_dir_all(&temp_dir);
    }

    if let Err(e) = copy_dir_all(src, &temp_dir) {
        let _ = fs::remove_dir_all(&temp_dir);
        return Err(e);
    }

    if target_webview2_dir.exists() {
        let _ = fs::remove_dir_all(&temp_dir);
        return Ok(());
    }

    if let Err(e) = fs::rename(&temp_dir, target_webview2_dir) {
        let _ = fs::remove_dir_all(&temp_dir);
        return Err(e);
    }

    Ok(())
}
