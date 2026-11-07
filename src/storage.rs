use std::fs;
use std::io;
use std::path::{Path, PathBuf};

pub const LEGACY_APP_DIR_NAME: &str = "ArabicTyping";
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
        match fs::copy(&legacy_file, &temp_file) {
            Ok(_) => {
                if let Err(e) = fs::rename(&temp_file, &target_file) {
                    let _ = fs::remove_file(&temp_file);
                    return Err(e);
                }
            }
            Err(e) => {
                let _ = fs::remove_file(&temp_file);
                return Err(e);
            }
        }
    }

    Ok(target_dir)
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
