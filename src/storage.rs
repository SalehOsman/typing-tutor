use std::fs;
use std::io;
use std::path::{Path, PathBuf};
use std::time::Duration;

pub const LEGACY_APP_DIR_NAME: &str = "ArabicTyping";
pub const LEGACY_INSTALL_DIR_NAME: &str = "ArabicTyping";
pub const LEGACY_WEBVIEW2_DIR_NAME: &str = "arabictyping.exe.WebView2";
pub const APP_DIR_NAME: &str = "TypingTutor";
pub const PROFILES_FILE_NAME: &str = "profiles.json";

const RENAME_RETRY_BACKOFFS: [Duration; 4] = [
    Duration::from_millis(15),
    Duration::from_millis(30),
    Duration::from_millis(60),
    Duration::from_millis(120),
];

fn is_transient_rename_error(err: &io::Error) -> bool {
    #[cfg(windows)]
    {
        if matches!(err.raw_os_error(), Some(5 | 32 | 33)) {
            return true;
        }
    }
    err.kind() == io::ErrorKind::PermissionDenied
}

/// Executes a rename operation with bounded retries on transient sharing/lock violations.
pub fn rename_with_retry_with<F, S>(
    backoffs: &[Duration],
    mut op: F,
    mut sleep_fn: S,
) -> io::Result<()>
where
    F: FnMut() -> io::Result<()>,
    S: FnMut(Duration),
{
    let mut attempt = 0usize;
    loop {
        match op() {
            Ok(()) => return Ok(()),
            Err(err) if attempt < backoffs.len() && is_transient_rename_error(&err) => {
                sleep_fn(backoffs[attempt]);
                attempt += 1;
            }
            Err(err) => return Err(err),
        }
    }
}

/// Atomically renames `from` to `to`, retrying boundedly on transient Windows sharing locks.
pub fn rename_with_retry(from: &Path, to: &Path) -> io::Result<()> {
    rename_with_retry_with(&RENAME_RETRY_BACKOFFS, || fs::rename(from, to), std::thread::sleep)
}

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
            if let Some(name) = entry.file_name().to_str()
                && name.starts_with(".profiles.json.tmp.")
            {
                let _ = fs::remove_file(entry.path());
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
            fs::copy(entry.path(), &dst_child)?;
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

    if let Err(e) = rename_with_retry(&temp_dir, target_webview2_dir) {
        let _ = fs::remove_dir_all(&temp_dir);
        return Err(e);
    }

    Ok(())
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct AppStoragePaths {
    pub data_dir: PathBuf,
    pub dictations_dir: PathBuf,
    pub profiles_path: PathBuf,
    pub webview2_dir: PathBuf,
    pub allow_save: bool,
}

/// Resolves the WebView2 user-data/cache directory under `%LOCALAPPDATA%\TypingTutor\WebView2`
/// (falling back to Roaming `%APPDATA%\TypingTutor\WebView2` only if `LOCALAPPDATA` is unavailable).
pub fn resolve_webview2_cache_dir(roaming_appdata: &Path, local_appdata: Option<&Path>) -> PathBuf {
    local_appdata
        .unwrap_or(roaming_appdata)
        .join(APP_DIR_NAME)
        .join("WebView2")
}

/// Prepares Roaming `%APPDATA%\TypingTutor` for durable user data (`profiles.json`, `dictations/`)
/// and `%LOCALAPPDATA%\TypingTutor\WebView2` for WebView2 cache, migrating any legacy or older
/// Roaming WebView2 directory safely on first run.
pub fn resolve_app_storage_paths(
    roaming_appdata: &Path,
    local_appdata: Option<&Path>,
) -> AppStoragePaths {
    let (data_dir, migration_failed) = match prepare_data_dir(roaming_appdata) {
        Ok(dir) => (dir, false),
        Err(e) => {
            eprintln!("Error preparing data directory: {}", e);
            (roaming_appdata.join(APP_DIR_NAME), true)
        }
    };

    let legacy_profiles_exist = roaming_appdata
        .join(LEGACY_APP_DIR_NAME)
        .join(PROFILES_FILE_NAME)
        .exists();
    let allow_save = should_allow_profile_save(migration_failed, legacy_profiles_exist);

    let profiles_path = data_dir.join(PROFILES_FILE_NAME);
    let dictations_dir = data_dir.join("dictations");
    let webview2_dir = resolve_webview2_cache_dir(roaming_appdata, local_appdata);

    if !webview2_dir.exists() {
        if let Some(parent) = webview2_dir.parent() {
            let _ = fs::create_dir_all(parent);
        }
        let old_roaming_wv2 = data_dir.join("WebView2");
        if old_roaming_wv2 != webview2_dir && old_roaming_wv2.exists() {
            if let Err(e) = migrate_webview2_dir(&old_roaming_wv2, &webview2_dir) {
                eprintln!(
                    "Warning: failed to relocate Roaming WebView2 data from {}: {}",
                    old_roaming_wv2.display(),
                    e
                );
            }
        } else {
            let exe_buf = current_exe_dir();
            let program_files = std::env::var_os("ProgramFiles").map(PathBuf::from);

            let candidates = get_legacy_webview2_candidates(
                exe_buf.as_deref(),
                local_appdata,
                program_files.as_deref(),
            );
            for candidate in candidates {
                if candidate.exists() {
                    if let Err(e) = migrate_webview2_dir(&candidate, &webview2_dir) {
                        eprintln!(
                            "Warning: failed to migrate WebView2 data from {}: {}",
                            candidate.display(),
                            e
                        );
                    }
                    break;
                }
            }
        }
    }

    AppStoragePaths {
        data_dir,
        dictations_dir,
        profiles_path,
        webview2_dir,
        allow_save,
    }
}

/// Returns the current UTC timestamp formatted as ISO 8601: `YYYY-MM-DDTHH:MM:SSZ`
pub fn current_timestamp_iso() -> String {
    let now = std::time::SystemTime::now();
    let duration = now.duration_since(std::time::UNIX_EPOCH).unwrap_or_default();
    let secs = duration.as_secs();
    let days = secs / 86400;
    let day_secs = secs % 86400;
    let hours = day_secs / 3600;
    let minutes = (day_secs % 3600) / 60;
    let seconds = day_secs % 60;

    let mut year = 1970;
    let mut d = days;
    loop {
        let leap = if (year % 4 == 0 && year % 100 != 0) || (year % 400 == 0) { 1 } else { 0 };
        let days_in_year = 365 + leap;
        if d >= days_in_year {
            d -= days_in_year;
            year += 1;
        } else {
            break;
        }
    }
    let leap = if (year % 4 == 0 && year % 100 != 0) || (year % 400 == 0) { 1 } else { 0 };
    let month_days = [31, 28 + leap, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
    let mut month = 1;
    for &m_days in &month_days {
        if d >= m_days {
            d -= m_days;
            month += 1;
        } else {
            break;
        }
    }
    let day = d + 1;

    format!(
        "{:04}-{:02}-{:02}T{:02}:{:02}:{:02}Z",
        year, month, day, hours, minutes, seconds
    )
}


pub const PORTABLE_MARKER_FILE: &str = "portable.txt";
pub const PORTABLE_DATA_DIR_NAME: &str = "data";

/// Returns the directory containing the running executable, if available.
pub fn current_exe_dir() -> Option<PathBuf> {
    std::env::current_exe()
        .ok()
        .and_then(|p| p.parent().map(Path::to_path_buf))
}

fn portable_root(exe_dir: Option<&Path>) -> Option<&Path> {
    exe_dir.filter(|dir| dir.join(PORTABLE_MARKER_FILE).is_file())
}

/// Returns `true` only when `<exe_dir>/portable.txt` exists as a regular file.
pub fn is_portable_mode(exe_dir: Option<&Path>) -> bool {
    portable_root(exe_dir).is_some()
}

/// Resolves isolated portable storage paths under `<exe_dir>/data` without
/// migrating or touching `%APPDATA%` / `%LOCALAPPDATA%`.
pub fn resolve_portable_storage_paths(exe_dir: &Path) -> AppStoragePaths {
    let data_dir = exe_dir.join(PORTABLE_DATA_DIR_NAME);
    if let Err(e) = fs::create_dir_all(&data_dir) {
        eprintln!(
            "Warning: failed to create portable data directory ({}): {}",
            data_dir.display(),
            e
        );
    }
    AppStoragePaths {
        dictations_dir: data_dir.join("dictations"),
        profiles_path: data_dir.join(PROFILES_FILE_NAME),
        webview2_dir: data_dir.join("WebView2"),
        data_dir,
        allow_save: true,
    }
}

/// Resolves storage paths for runtime startup, isolating all state inside
/// `<exe_dir>/data` when `<exe_dir>/portable.txt` is present and otherwise
/// delegating to standard `%APPDATA%`/`%LOCALAPPDATA%` resolution.
pub fn resolve_runtime_storage_paths(
    exe_dir: Option<&Path>,
    roaming_appdata: &Path,
    local_appdata: Option<&Path>,
) -> AppStoragePaths {
    if let Some(dir) = portable_root(exe_dir) {
        return resolve_portable_storage_paths(dir);
    }
    resolve_app_storage_paths(roaming_appdata, local_appdata)
}

/// Pure profile-path lookup shared with single-instance browser reactivation so
/// secondary portable launches resolve `<exe_dir>/data/.browser_session.json`.
pub fn resolve_profiles_path(exe_dir: Option<&Path>, roaming_appdata: &Path) -> PathBuf {
    if let Some(dir) = portable_root(exe_dir) {
        return dir.join(PORTABLE_DATA_DIR_NAME).join(PROFILES_FILE_NAME);
    }
    roaming_appdata.join(APP_DIR_NAME).join(PROFILES_FILE_NAME)
}
