use crate::dictations::{DictationError, DictationStore};
use crate::model::profile::{LoadStatus, ProfileStore};
use serde::Deserialize;
use crate::storage::{resolve_profiles_path, resolve_runtime_storage_paths};
use crate::ui::assets_embed::{ArticleAssets, CurriculumAssets, EmbeddedAssets};
use crate::ui::browser_server::{
    generate_browser_token, run_browser_fallback, try_reactivate_browser_session, BrowserServerState,
};
use crate::ui::ipc::{
    handle_unified_api_request, ProfilePersistenceMode, ProfilePersistenceWorker, UnifiedApiState,
};
use std::borrow::Cow;
use std::env;
use std::fs;
use std::io::{Read, Seek, SeekFrom};
use std::path::{Path, PathBuf};
use std::sync::atomic::AtomicBool;
use std::sync::{Arc, Mutex, OnceLock, Weak};
use tao::{
    event::{Event, StartCause, WindowEvent},
    event_loop::{ControlFlow, EventLoop},
    window::WindowBuilder,
};
#[cfg(target_os = "windows")]
use tao::platform::windows::IconExtWindows;
use wry::{WebContext, WebViewBuilder};

#[derive(Debug, Clone)]
pub struct ResolvedAsset {
    pub bytes: Cow<'static, [u8]>,
    pub mime: &'static str,
}

#[derive(Debug, Clone, PartialEq)]
pub struct WindowLaunchConfig {
    pub title: &'static str,
    pub maximized: bool,
    pub focused: bool,
    pub elevate_on_launch: bool,
    pub logical_width: f64,
    pub logical_height: f64,
}

impl Default for WindowLaunchConfig {
    fn default() -> Self {
        Self {
            title: "Typing Tutor",
            maximized: true,
            focused: true,
            elevate_on_launch: true,
            logical_width: 1240.0,
            logical_height: 840.0,
        }
    }
}

struct ParsedUrl<'a> {
    scheme: String,
    host: String,
    port: Option<u16>,
    tail: &'a str,
}

fn parse_strict_url(raw: &str) -> Option<ParsedUrl<'_>> {
    let trimmed = raw.trim();
    if trimmed.is_empty()
        || trimmed
            .chars()
            .any(|c| c.is_control() || c.is_whitespace() || c == '\\' || c == '"' || c == '\'')
    {
        return None;
    }

    let (raw_scheme, rest) = trimmed.split_once("://")?;
    if raw_scheme.is_empty()
        || !raw_scheme
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || matches!(c, '+' | '-' | '.'))
    {
        return None;
    }
    let scheme = raw_scheme.to_ascii_lowercase();

    let auth_end = rest.find(['/', '?', '#']).unwrap_or(rest.len());
    let authority = &rest[..auth_end];
    let tail = &rest[auth_end..];

    // Reject empty authority or any userinfo (@) to block userinfo-smuggling look-alikes
    if authority.is_empty() || authority.contains('@') {
        return None;
    }

    let (raw_host, port) = match authority.split_once(':') {
        Some((h, p_str)) => {
            if h.is_empty() || p_str.is_empty() || p_str.contains(':') {
                return None;
            }
            let p = p_str.parse::<u16>().ok()?;
            (h, Some(p))
        }
        None => (authority, None),
    };

    if raw_host.is_empty() {
        return None;
    }

    Some(ParsedUrl {
        scheme,
        host: raw_host.to_ascii_lowercase(),
        port,
        tail,
    })
}

/// Returns true only when `url` is `about:blank` or matches one of the exact local app origins:
/// `app://localhost`, `http(s)://app.localhost`, or `http://127.0.0.1:<fallback_port>`.
pub fn is_allowed_app_navigation(url: &str, fallback_port: Option<u16>) -> bool {
    let trimmed = url.trim();
    if trimmed.is_empty() || trimmed.chars().any(|c| c.is_control() || c.is_whitespace()) {
        return false;
    }
    if trimmed.eq_ignore_ascii_case("about:blank") {
        return true;
    }
    let Some(parsed) = parse_strict_url(trimmed) else {
        return false;
    };
    match (parsed.scheme.as_str(), parsed.host.as_str(), parsed.port) {
        ("app", "localhost", None) => true,
        ("http" | "https", "app.localhost", None) => true,
        ("http", "127.0.0.1", Some(port)) => fallback_port == Some(port),
        _ => false,
    }
}

/// Compatibility helper checking local app navigation without a fallback server port.
pub fn is_local_app_url(url: &str) -> bool {
    is_allowed_app_navigation(url, None)
}

/// Returns true only for the allow-listed external support URL(s).
pub fn is_allowed_external_url(url: &str) -> bool {
    let Some(parsed) = parse_strict_url(url) else {
        return false;
    };
    parsed.scheme == "https"
        && parsed.host == "ko-fi.com"
        && parsed.port.is_none()
        && (parsed.tail == "/salehosman" || parsed.tail == "/salehosman/")
}

/// Opens an allow-listed external HTTPS URL in the operating system's default browser.
pub fn open_external_url(url: &str) -> Result<(), String> {
    let trimmed = url.trim();
    if is_local_app_url(trimmed) {
        return Err("Local app URLs cannot be launched externally".into());
    }
    if !is_allowed_external_url(trimmed) {
        return Err("URL is not in the external support allow-list".into());
    }

    #[cfg(target_os = "windows")]
    {
        use std::ffi::OsStr;
        use std::os::windows::ffi::OsStrExt;

        #[link(name = "shell32")]
        unsafe extern "system" {
            fn ShellExecuteW(
                hwnd: isize,
                operation: *const u16,
                file: *const u16,
                parameters: *const u16,
                directory: *const u16,
                show_cmd: i32,
            ) -> isize;
        }

        let op: Vec<u16> = OsStr::new("open").encode_wide().chain(Some(0)).collect();
        let target: Vec<u16> = OsStr::new(trimmed).encode_wide().chain(Some(0)).collect();
        let res = unsafe {
            ShellExecuteW(0, op.as_ptr(), target.as_ptr(), std::ptr::null(), std::ptr::null(), 1)
        };
        if res > 32 {
            Ok(())
        } else {
            Err(format!("ShellExecuteW failed with error code: {}", res))
        }
    }

    #[cfg(target_os = "macos")]
    {
        std::process::Command::new("open")
            .arg(trimmed)
            .spawn()
            .map(|_| ())
            .map_err(|e| format!("Failed to open URL on macOS: {}", e))
    }

    #[cfg(all(not(target_os = "windows"), not(target_os = "macos")))]
    {
        std::process::Command::new("xdg-open")
            .arg(trimmed)
            .spawn()
            .map(|_| ())
            .map_err(|e| format!("Failed to open URL on Linux: {}", e))
    }
}

#[cfg(target_os = "windows")]
pub struct SingleInstanceGuard {
    handle: isize,
}

#[cfg(target_os = "windows")]
impl SingleInstanceGuard {
    pub fn try_acquire(name: &str) -> Option<Self> {
        use std::ffi::OsStr;
        use std::os::windows::ffi::OsStrExt;

        #[link(name = "kernel32")]
        unsafe extern "system" {
            fn CreateMutexW(
                lpMutexAttributes: *mut std::ffi::c_void,
                bInitialOwner: i32,
                lpName: *const u16,
            ) -> isize;
            fn GetLastError() -> u32;
            fn CloseHandle(hObject: isize) -> i32;
        }

        let wide_name: Vec<u16> = OsStr::new(name).encode_wide().chain(Some(0)).collect();
        let handle = unsafe { CreateMutexW(std::ptr::null_mut(), 1, wide_name.as_ptr()) };
        if handle == 0 {
            return None;
        }
        const ERROR_ALREADY_EXISTS: u32 = 183;
        if unsafe { GetLastError() } == ERROR_ALREADY_EXISTS {
            unsafe { CloseHandle(handle) };
            return None;
        }
        Some(SingleInstanceGuard { handle })
    }
}

#[cfg(target_os = "windows")]
impl Drop for SingleInstanceGuard {
    fn drop(&mut self) {
        if self.handle != 0 {
            #[link(name = "kernel32")]
            unsafe extern "system" {
                fn ReleaseMutex(hMutex: isize) -> i32;
                fn CloseHandle(hObject: isize) -> i32;
            }
            unsafe {
                ReleaseMutex(self.handle);
                CloseHandle(self.handle);
            }
        }
    }
}

pub fn should_acquire_single_instance(_force_browser_mode: bool) -> bool {
    true
}

pub fn already_running_message(is_en: bool) -> String {
    let file = if is_en { "i18n/en.json" } else { "i18n/ar.json" };
    if let Some(asset) = EmbeddedAssets::get(file)
        && let Ok(dict) = serde_json::from_slice::<serde_json::Value>(&asset.data)
        && let Some(msg) = dict.get("app.already_running").and_then(|v| v.as_str())
        && !msg.trim().is_empty()
    {
        return msg.to_string();
    }
    if is_en {
        "Typing Tutor is already running.".to_string()
    } else {
        "برنامج مدرب الطباعة يعمل بالفعل.".to_string()
    }
}

#[cfg(target_os = "windows")]
pub fn focus_existing_window(title: &str) -> bool {
    use std::ffi::OsStr;
    use std::os::windows::ffi::OsStrExt;

    #[link(name = "user32")]
    unsafe extern "system" {
        fn FindWindowW(lpClassName: *const u16, lpWindowName: *const u16) -> isize;
        fn SetForegroundWindow(hWnd: isize) -> i32;
        fn ShowWindow(hWnd: isize, nCmdShow: i32) -> i32;
    }

    let wide_title: Vec<u16> = OsStr::new(title).encode_wide().chain(Some(0)).collect();
    let hwnd = unsafe { FindWindowW(std::ptr::null(), wide_title.as_ptr()) };
    if hwnd != 0 {
        const SW_RESTORE: i32 = 9;
        unsafe {
            ShowWindow(hwnd, SW_RESTORE);
            SetForegroundWindow(hwnd);
        }
        true
    } else {
        false
    }
}

#[cfg(target_os = "windows")]
fn notify_already_running() {
    let msg = already_running_message(true);
    eprintln!("{}", msg);

    if cfg!(test)
        || env::var_os("CI").is_some()
        || env::var_os("TYPING_TUTOR_NO_DIALOG").is_some()
    {
        return;
    }

    #[link(name = "kernel32")]
    unsafe extern "system" {
        fn GetStdHandle(nStdHandle: u32) -> isize;
        fn GetFileType(hFile: isize) -> u32;
    }
    const STD_INPUT_HANDLE: u32 = (-10i32) as u32;
    const FILE_TYPE_PIPE: u32 = 0x0003;
    const FILE_TYPE_DISK: u32 = 0x0001;
    let stdin_handle = unsafe { GetStdHandle(STD_INPUT_HANDLE) };
    let stdin_type = if stdin_handle != 0 && stdin_handle != -1 {
        unsafe { GetFileType(stdin_handle) }
    } else {
        0
    };
    if stdin_type == FILE_TYPE_PIPE || stdin_type == FILE_TYPE_DISK {
        return;
    }

    use std::ffi::OsStr;
    use std::os::windows::ffi::OsStrExt;
    #[link(name = "user32")]
    unsafe extern "system" {
        fn MessageBoxW(hWnd: isize, lpText: *const u16, lpCaption: *const u16, uType: u32) -> i32;
    }
    let wide_text: Vec<u16> = OsStr::new(&msg).encode_wide().chain(Some(0)).collect();
    let wide_title: Vec<u16> = OsStr::new("Typing Tutor").encode_wide().chain(Some(0)).collect();
    unsafe {
        MessageBoxW(0, wide_text.as_ptr(), wide_title.as_ptr(), 0x00000040);
    }
}

pub fn get_mime_type(file_name: &str) -> &'static str {
    let lower = file_name.to_lowercase();
    if lower.ends_with(".html") {
        "text/html; charset=utf-8"
    } else if lower.ends_with(".css") {
        "text/css; charset=utf-8"
    } else if lower.ends_with(".js") {
        "application/javascript; charset=utf-8"
    } else if lower.ends_with(".svg") {
        "image/svg+xml"
    } else if lower.ends_with(".ttf") {
        "font/ttf"
    } else if lower.ends_with(".woff2") {
        "font/woff2"
    } else if lower.ends_with(".png") {
        "image/png"
    } else if lower.ends_with(".wav") {
        "audio/wav"
    } else if lower.ends_with(".mp3") {
        "audio/mpeg"
    } else if lower.ends_with(".ogg") {
        "audio/ogg"
    } else if lower.ends_with(".webm") {
        "audio/webm"
    } else if lower.ends_with(".m4a") {
        "audio/mp4"
    } else if lower.ends_with(".json") {
        "application/json; charset=utf-8"
    } else {
        "application/octet-stream"
    }
}

fn percent_decode(s: &str) -> Option<String> {
    let mut bytes = Vec::with_capacity(s.len());
    let mut chars = s.as_bytes().iter().copied();
    while let Some(b) = chars.next() {
        if b == b'%' {
            let h1 = chars.next()?;
            let h2 = chars.next()?;
            let v1 = match h1 {
                b'0'..=b'9' => h1 - b'0',
                b'a'..=b'f' => h1 - b'a' + 10,
                b'A'..=b'F' => h1 - b'A' + 10,
                _ => return None,
            };
            let v2 = match h2 {
                b'0'..=b'9' => h2 - b'0',
                b'a'..=b'f' => h2 - b'a' + 10,
                b'A'..=b'F' => h2 - b'A' + 10,
                _ => return None,
            };
            bytes.push((v1 << 4) | v2);
        } else {
            bytes.push(b);
        }
    }
    String::from_utf8(bytes).ok()
}

pub fn resolve_asset_with_roots(
    uri_path: &str,
    is_debug: bool,
    disk_roots: &[&Path],
) -> Option<ResolvedAsset> {
    // Percent-decode first
    let decoded = percent_decode(uri_path)?;

    // Reject null bytes, drive letters, backslashes, absolute paths, and ..
    if decoded.contains('\0') || decoded.contains('\\') || decoded.contains("..") {
        return None;
    }

    // Clean leading slashes
    let clean_path = decoded.trim_start_matches('/');
    if clean_path.contains("..") || (clean_path.len() >= 2 && clean_path.as_bytes()[1] == b':') {
        return None;
    }

    let target_file = if clean_path.is_empty() {
        "index.html"
    } else {
        clean_path
    };

    // Check path segments for .. or empty or .
    for segment in target_file.split('/') {
        if segment == ".." || segment == "." || segment.is_empty() {
            return None;
        }
    }

    let mime = get_mime_type(target_file);

    // In debug mode ONLY, allow disk lookups for hot editing
    if is_debug {
        for root in disk_roots {
            let candidate = root.join(target_file);
            if candidate.is_file()
                && let Ok(bytes) = fs::read(&candidate)
            {
                return Some(ResolvedAsset {
                    bytes: Cow::Owned(bytes),
                    mime,
                });
            }
        }
    }

    // In release mode (and as fallback in debug mode), check embedded assets only
    // Per Reviewer Note 2: Release mode must not even read the roots
    if let Some(asset) = EmbeddedAssets::get(target_file) {
        return Some(ResolvedAsset {
            bytes: asset.data,
            mime,
        });
    }

    if let Some(curr_file) = target_file.strip_prefix("curriculum/")
        && let Some(asset) = CurriculumAssets::get(curr_file)
    {
        return Some(ResolvedAsset {
            bytes: asset.data,
            mime,
        });
    }

    if let Some(article_file) = target_file.strip_prefix("articles/")
        && let Some(asset) = ArticleAssets::get(article_file)
    {
        return Some(ResolvedAsset {
            bytes: asset.data,
            mime,
        });
    }

    None
}

pub fn resolve_asset(
    uri_path: &str,
    is_debug: bool,
    exe_dir: Option<&Path>,
) -> Option<ResolvedAsset> {
    let local_ui = PathBuf::from("assets").join("ui");
    let local_assets = PathBuf::from("assets");
    let exe_ui = exe_dir.map(|p| p.join("assets").join("ui"));

    let mut roots: Vec<&Path> = vec![&local_ui, &local_assets];
    if let Some(ref p) = exe_ui {
        roots.push(p);
    }

    resolve_asset_with_roots(uri_path, is_debug, &roots)
}

#[derive(Debug, Deserialize)]
struct PostDictationMeta {
    title: String,
    text: String,
    language: String,
    #[serde(default)]
    legacy_id: Option<String>,
}

fn parse_http_byte_range(header_val: &str, total_len: u64) -> Option<Result<(u64, u64), ()>> {
    let trimmed = header_val.trim();
    let spec = trimmed
        .strip_prefix("bytes=")
        .or_else(|| {
            if trimmed.len() >= 6 && trimmed[..6].eq_ignore_ascii_case("bytes=") {
                Some(&trimmed[6..])
            } else {
                None
            }
        })?
        .trim();

    if total_len == 0 || spec.contains(',') {
        return Some(Err(()));
    }

    let (start_str, end_str) = match spec.split_once('-') {
        Some((s, e)) => (s.trim(), e.trim()),
        None => return Some(Err(())),
    };

    if start_str.is_empty() {
        let suffix: u64 = match end_str.parse() {
            Ok(n) if n > 0 => n,
            _ => return Some(Err(())),
        };
        let start = total_len.saturating_sub(suffix);
        return Some(Ok((start, total_len - 1)));
    }

    let start: u64 = match start_str.parse() {
        Ok(n) => n,
        Err(_) => return Some(Err(())),
    };
    if start >= total_len {
        return Some(Err(()));
    }

    let end = if end_str.is_empty() {
        total_len - 1
    } else {
        let raw_end: u64 = match end_str.parse() {
            Ok(n) => n,
            Err(_) => return Some(Err(())),
        };
        if raw_end < start {
            return Some(Err(()));
        }
        raw_end.min(total_len - 1)
    };

    Some(Ok((start, end)))
}

fn serve_dictation_audio(
    req: &wry::http::Request<Vec<u8>>,
    audio_file: &Path,
    mime: String,
) -> Option<wry::http::Response<Cow<'static, [u8]>>> {
    let mut file = fs::File::open(audio_file).ok()?;
    let total_len = file.metadata().ok()?.len();

    let range_header = req
        .headers()
        .get("Range")
        .and_then(|v| v.to_str().ok());

    if let Some(range_val) = range_header
        && let Some(parsed) = parse_http_byte_range(range_val, total_len)
    {
        match parsed {
            Ok((start, end)) => {
                let slice_len = end - start + 1;
                if file.seek(SeekFrom::Start(start)).is_err() {
                    return None;
                }
                let mut buf = Vec::with_capacity((slice_len as usize).min(1024 * 1024));
                if file.take(slice_len).read_to_end(&mut buf).is_err() {
                    return None;
                }
                let actual_end = start + (buf.len() as u64).saturating_sub(1);
                let len_str = buf.len().to_string();
                return Some(
                    wry::http::Response::builder()
                        .status(wry::http::StatusCode::PARTIAL_CONTENT)
                        .header("Content-Type", mime)
                        .header("Content-Length", len_str)
                        .header("Accept-Ranges", "bytes")
                        .header(
                            "Content-Range",
                            format!("bytes {}-{}/{}", start, actual_end, total_len),
                        )
                        .body(Cow::Owned(buf))
                        .unwrap(),
                );
            }
            Err(()) => {
                return Some(
                    wry::http::Response::builder()
                        .status(wry::http::StatusCode::RANGE_NOT_SATISFIABLE)
                        .header("Content-Range", format!("bytes */{}", total_len))
                        .header("Content-Length", "0")
                        .header("Accept-Ranges", "bytes")
                        .body(Cow::Borrowed(&[] as &[u8]))
                        .unwrap(),
                );
            }
        }
    }

    let mut bytes = Vec::with_capacity(total_len as usize);
    if file.read_to_end(&mut bytes).is_err() {
        return None;
    }
    let len = bytes.len().to_string();
    Some(
        wry::http::Response::builder()
            .status(wry::http::StatusCode::OK)
            .header("Content-Type", mime)
            .header("Content-Length", len)
            .header("Accept-Ranges", "bytes")
            .body(Cow::Owned(bytes))
            .unwrap(),
    )
}

pub fn handle_dictation_route(
    req: &wry::http::Request<Vec<u8>>,
    mut store_res: Result<&mut DictationStore, &str>,
) -> Option<wry::http::Response<Cow<'static, [u8]>>> {
    let path = req.uri().path();
    if !path.starts_with("/api/") {
        return None;
    }

    let make_json_response = |status: wry::http::StatusCode, body: String| {
        wry::http::Response::builder()
            .status(status)
            .header("Content-Type", "application/json")
            .body(Cow::Owned(body.into_bytes()))
            .unwrap()
    };

    let make_json_error = |status: wry::http::StatusCode, msg: &str| {
        let json_body = serde_json::to_string(&serde_json::json!({ "error": msg }))
            .unwrap_or_else(|_| "{\"error\":\"Internal error\"}".into());
        wry::http::Response::builder()
            .status(status)
            .header("Content-Type", "application/json")
            .body(Cow::Owned(json_body.into_bytes()))
            .unwrap()
    };

    if path == "/api/dictations" {
        match req.method().as_str() {
            "GET" => {
                let store = match store_res {
                    Ok(ref mut s) => s,
                    Err(e) => {
                        return Some(make_json_error(
                            wry::http::StatusCode::INTERNAL_SERVER_ERROR,
                            e,
                        ));
                    }
                };
                let list = store.list();
                let json = serde_json::to_string(&list).unwrap_or_else(|_| "[]".into());
                return Some(make_json_response(wry::http::StatusCode::OK, json));
            }
            "POST" => {
                let store = match store_res {
                    Ok(ref mut s) => s,
                    Err(e) => {
                        return Some(make_json_error(
                            wry::http::StatusCode::INTERNAL_SERVER_ERROR,
                            e,
                        ));
                    }
                };
                let body = req.body();
                if body.len() < 4 {
                    return Some(make_json_error(
                        wry::http::StatusCode::BAD_REQUEST,
                        "Body too short: missing metadata length",
                    ));
                }
                let meta_len = u32::from_be_bytes([body[0], body[1], body[2], body[3]]) as usize;
                if meta_len == 0 || meta_len > 64 * 1024 {
                    return Some(make_json_error(
                        wry::http::StatusCode::BAD_REQUEST,
                        "Invalid metadata length: must be between 1 and 65536 bytes",
                    ));
                }
                if meta_len + 4 > body.len() {
                    return Some(make_json_error(
                        wry::http::StatusCode::BAD_REQUEST,
                        "Body truncated: metadata length exceeds body size",
                    ));
                }
                let meta_slice = &body[4..4 + meta_len];
                let meta: PostDictationMeta = match serde_json::from_slice(meta_slice) {
                    Ok(m) => m,
                    Err(_) => {
                        return Some(make_json_error(
                            wry::http::StatusCode::BAD_REQUEST,
                            "Invalid JSON metadata",
                        ));
                    }
                };
                let audio_bytes = &body[4 + meta_len..];
                match store.add_with_legacy_id(
                    &meta.title,
                    &meta.text,
                    &meta.language,
                    audio_bytes,
                    meta.legacy_id,
                ) {
                    Ok(entry) => {
                        let json = serde_json::to_string(&entry).unwrap_or_else(|_| "{}".into());
                        return Some(make_json_response(wry::http::StatusCode::CREATED, json));
                    }
                    Err(DictationError::TooLarge) => {
                        return Some(make_json_error(
                            wry::http::StatusCode::PAYLOAD_TOO_LARGE,
                            "Audio file exceeds maximum size of 20MB",
                        ));
                    }
                    Err(DictationError::UnsupportedAudio) => {
                        return Some(make_json_error(
                            wry::http::StatusCode::BAD_REQUEST,
                            "Unsupported audio format. Supported formats: WAV, MP3, OGG, WebM",
                        ));
                    }
                    Err(DictationError::InvalidInput(msg)) => {
                        return Some(make_json_error(
                            wry::http::StatusCode::BAD_REQUEST,
                            &msg,
                        ));
                    }
                    Err(DictationError::ReadOnly) => {
                        return Some(make_json_error(
                            wry::http::StatusCode::INTERNAL_SERVER_ERROR,
                            "Dictation library is temporarily read-only due to startup I/O or quarantine failure. Please restart the application.",
                        ));
                    }
                    Err(DictationError::Io(err)) => {
                        return Some(make_json_error(
                            wry::http::StatusCode::INTERNAL_SERVER_ERROR,
                            &format!("I/O error: {}", err),
                        ));
                    }
                }
            }
            _ => {
                return Some(make_json_error(
                    wry::http::StatusCode::METHOD_NOT_ALLOWED,
                    "Method not allowed",
                ));
            }
        }
    }

    if let Some(rest) = path.strip_prefix("/api/dictations/") {
        if let Some(id) = rest.strip_suffix("/audio") {
            if req.method() != "GET" {
                return Some(make_json_error(
                    wry::http::StatusCode::METHOD_NOT_ALLOWED,
                    "Method not allowed",
                ));
            }
            let store = match store_res {
                Ok(ref mut s) => s,
                Err(e) => {
                    return Some(make_json_error(
                        wry::http::StatusCode::INTERNAL_SERVER_ERROR,
                        e,
                    ));
                }
            };
            if let Some(audio_file) = store.audio_path(id) {
                let mime = store
                    .list()
                    .iter()
                    .find(|e| e.id == id)
                    .map(|e| e.mime.clone())
                    .unwrap_or_else(|| "application/octet-stream".into());
                if let Some(resp) = serve_dictation_audio(req, &audio_file, mime) {
                    return Some(resp);
                }
            }
            return Some(make_json_error(
                wry::http::StatusCode::NOT_FOUND,
                "Audio not found",
            ));
        } else {
            let id = rest;
            if req.method() == "DELETE" {
                let store = match store_res {
                    Ok(ref mut s) => s,
                    Err(e) => {
                        return Some(make_json_error(
                            wry::http::StatusCode::INTERNAL_SERVER_ERROR,
                            e,
                        ));
                    }
                };
                match store.delete(id) {
                    Ok(true) => {
                        let json = serde_json::to_string(&serde_json::json!({ "success": true })).unwrap_or_default();
                        return Some(make_json_response(wry::http::StatusCode::OK, json));
                    }
                    Ok(false) => {
                        return Some(make_json_error(
                            wry::http::StatusCode::NOT_FOUND,
                            "Dictation not found",
                        ));
                    }
                    Err(e) => {
                        return Some(make_json_error(
                            wry::http::StatusCode::INTERNAL_SERVER_ERROR,
                            &e.to_string(),
                        ));
                    }
                }
            } else {
                return Some(make_json_error(
                    wry::http::StatusCode::METHOD_NOT_ALLOWED,
                    "Method not allowed",
                ));
            }
        }
    }

    Some(make_json_error(
        wry::http::StatusCode::NOT_FOUND,
        "API route not found",
    ))
}

fn current_exe_dir() -> Option<PathBuf> {
    env::current_exe()
        .ok()
        .and_then(|p| p.parent().map(|d| d.to_path_buf()))
}

fn get_profiles_path_only() -> PathBuf {
    let base = env::var("APPDATA")
        .map(PathBuf::from)
        .unwrap_or_else(|_| PathBuf::from("."));
    let exe_dir = current_exe_dir();
    resolve_profiles_path(exe_dir.as_deref(), &base)
}

fn get_appdata_paths() -> (PathBuf, PathBuf, PathBuf, bool) {
    let base = env::var("APPDATA")
        .map(PathBuf::from)
        .unwrap_or_else(|_| PathBuf::from("."));
    let local_app_data = env::var_os("LOCALAPPDATA").map(PathBuf::from);
    let exe_dir = current_exe_dir();
    let paths = resolve_runtime_storage_paths(
        exe_dir.as_deref(),
        &base,
        local_app_data.as_deref(),
    );
    (
        paths.dictations_dir,
        paths.profiles_path,
        paths.webview2_dir,
        paths.allow_save,
    )
}

pub fn run_desktop_app() -> Result<(), Box<dyn std::error::Error>> {
    let force_browser_mode = env::args().any(|arg| arg == "--browser" || arg == "--web");
    let launch_config = WindowLaunchConfig::default();

    #[cfg(target_os = "windows")]
    let _single_instance = if should_acquire_single_instance(force_browser_mode) {
        match SingleInstanceGuard::try_acquire("Local\\TypingTutorAppMutex") {
            Some(guard) => Some(guard),
            None => {
                let profiles_path = get_profiles_path_only();
                if !focus_existing_window(launch_config.title)
                    && !try_reactivate_browser_session(&profiles_path)
                {
                    notify_already_running();
                }
                return Ok(());
            }
        }
    } else {
        None
    };

    let (dictations_dir, profiles_path, webview2_dir, initial_allow_save) = get_appdata_paths();

    let dictation_store = match DictationStore::open(&dictations_dir) {
        Ok(s) => Arc::new(Mutex::new(Some(s))),
        Err(e) => {
            eprintln!("Failed to open dictation store: {}", e);
            Arc::new(Mutex::new(None))
        }
    };

    let (initial_store, load_status) = ProfileStore::load_or_default_with_status(&profiles_path);
    let mut allow_save = initial_allow_save;
    let mut blocked_reason: &'static str = if !initial_allow_save {
        "migration from legacy profiles failed"
    } else {
        "unknown"
    };

    match &load_status {
        LoadStatus::TransientIoError { .. } => {
            allow_save = false;
            blocked_reason = "profiles.json could not be read due to an I/O error";
            eprintln!(
                "Warning: profiles.json could not be read due to an I/O error. Saves blocked for this session to protect user data."
            );
        }
        LoadStatus::QuarantineFailed { error, .. } => {
            allow_save = false;
            blocked_reason = "corrupted profiles.json quarantine failed";
            eprintln!(
                "Warning: profiles.json quarantine failed ({}). Saves blocked for this session to protect user data.",
                error
            );
        }
        _ => {}
    }

    let store_json = serde_json::to_string(&initial_store).unwrap_or_else(|_| "{}".to_string());
    let init_script = format!(
        "window.__TT_DESKTOP_MODE__ = true;\nwindow.__INITIAL_PROFILE_STORE__ = {};",
        store_json
    );

    let store_lock = Arc::new(Mutex::new(initial_store));
    let blocked_logged = Arc::new(AtomicBool::new(false));
    let browser_token = match generate_browser_token() {
        Ok(tok) => tok,
        Err(err) => {
            if force_browser_mode || wry::webview_version().is_err() {
                let msg = format!(
                    "Refusing to start Universal Browser Mode: failed to generate secure random token: {}",
                    err
                );
                eprintln!("Error: {}", msg);
                return Err(msg.into());
            }
            eprintln!(
                "Warning: Failed to generate browser token from OS RNG: {}",
                err
            );
            String::new()
        }
    };

    let browser_state = BrowserServerState::new(
        Arc::clone(&dictation_store),
        Arc::clone(&store_lock),
        profiles_path.clone(),
        allow_save,
        blocked_reason,
        Arc::clone(&blocked_logged),
        browser_token,
    );

    if force_browser_mode || wry::webview_version().is_err() {
        return run_browser_fallback(browser_state);
    }

    let event_loop = EventLoop::new();
    let window_icon = {
        #[cfg(target_os = "windows")]
        {
            tao::window::Icon::from_resource(1, None)
                .map_err(|e| eprintln!("Warning: Failed to load window icon from resource: {}", e))
                .ok()
        }
        #[cfg(not(target_os = "windows"))]
        {
            None
        }
    };

    let mut window_builder = WindowBuilder::new()
        .with_title(launch_config.title)
        .with_maximized(launch_config.maximized)
        .with_focused(launch_config.focused)
        .with_inner_size(tao::dpi::LogicalSize::new(
            launch_config.logical_width,
            launch_config.logical_height,
        ));
    if let Some(icon) = window_icon {
        window_builder = window_builder.with_window_icon(Some(icon));
    }

    let window = match window_builder.build(&event_loop) {
        Ok(w) => {
            if launch_config.elevate_on_launch {
                w.set_always_on_top(true);
                w.set_always_on_top(false);
                w.set_focus();
            }
            w
        }
        Err(e) => {
            eprintln!("Window creation failed ({}), falling back to Universal Browser Mode...", e);
            return run_browser_fallback(browser_state);
        }
    };

    let mut web_context = WebContext::new(Some(webview2_dir));
    let persistence_worker = Arc::new(ProfilePersistenceWorker::spawn(profiles_path.clone()));
    register_worker_shutdown_hook(&persistence_worker);

    let api_state_for_protocol = UnifiedApiState {
        dictation_store: Arc::clone(&dictation_store),
        profile_store: Arc::clone(&store_lock),
        profiles_path: profiles_path.clone(),
        allow_save,
        blocked_reason,
        blocked_logged: Arc::clone(&blocked_logged),
        last_save_error: persistence_worker.last_save_error_handle(),
        persistence: ProfilePersistenceMode::Worker(Arc::clone(&persistence_worker)),
    };

    let webview_res = WebViewBuilder::new_with_web_context(&mut web_context)
        .with_custom_protocol("app".into(), move |_webview, req| {
            if let Some(resp) = handle_unified_api_request(&req, &api_state_for_protocol) {
                return resp;
            }
            let path = req.uri().path();
            let is_debug = cfg!(debug_assertions);
            let exe_dir = current_exe_dir();

            match resolve_asset(path, is_debug, exe_dir.as_deref()) {
                Some(asset) => {
                    let len = asset.bytes.len().to_string();
                    wry::http::Response::builder()
                        .header("Content-Type", asset.mime)
                        .header("Content-Length", len)
                        .header("Accept-Ranges", "bytes")
                        .body(asset.bytes)
                        .unwrap()
                }
                None => wry::http::Response::builder()
                    .status(wry::http::StatusCode::NOT_FOUND)
                    .body(Cow::from("404 Not Found".as_bytes()))
                    .unwrap(),
            }
        })
        .with_url("app://localhost/index.html")
        .with_autoplay(true)
        .with_initialization_script(&init_script)
        .with_new_window_req_handler(|url, _features| {
            if !is_allowed_app_navigation(&url, None) && is_allowed_external_url(&url) {
                let _ = open_external_url(&url);
            }
            wry::NewWindowResponse::Deny
        })
        .with_navigation_handler(|url| {
            if is_allowed_app_navigation(&url, None) {
                true
            } else {
                if is_allowed_external_url(&url) {
                    let _ = open_external_url(&url);
                }
                false
            }
        })
        .build(&window);

    let _webview = match webview_res {
        Ok(wv) => wv,
        Err(e) => {
            eprintln!("WebView2 build failed ({}), falling back to Universal Browser Mode...", e);
            drop(window);
            return run_browser_fallback(browser_state);
        }
    };

    let _web_context = web_context;
    event_loop.run(move |event, _, control_flow| {
        let _ = (&_webview, &_web_context, &persistence_worker);
        *control_flow = ControlFlow::Wait;

        flush_persistence_on_event(&event, &persistence_worker);
        match event {
            Event::NewEvents(StartCause::Init) => {}
            Event::WindowEvent {
                event: WindowEvent::CloseRequested | WindowEvent::Destroyed,
                ..
            } => {
                *control_flow = ControlFlow::Exit;
            }
            _ => (),
        }
    });
}

/// Flushes queued persistence writes when a Tao `WindowEvent` closes or destroys the window.
pub fn flush_persistence_on_window_event(
    event: &WindowEvent,
    worker: &ProfilePersistenceWorker,
) -> bool {
    if matches!(event, WindowEvent::CloseRequested | WindowEvent::Destroyed) {
        worker.flush();
        true
    } else {
        false
    }
}

/// Flushes queued persistence writes on window close, destruction, or `Event::LoopDestroyed` (including Windows `WM_ENDSESSION`).
pub fn flush_persistence_on_event<T>(
    event: &Event<'_, T>,
    worker: &ProfilePersistenceWorker,
) -> bool {
    match event {
        Event::WindowEvent { event, .. } => flush_persistence_on_window_event(event, worker),
        Event::LoopDestroyed => {
            worker.flush();
            true
        }
        _ => false,
    }
}

static WORKER_SHUTDOWN_HOOKS: OnceLock<Mutex<Vec<Weak<ProfilePersistenceWorker>>>> =
    OnceLock::new();

#[cfg(target_os = "windows")]
unsafe extern "system" fn desktop_console_ctrl_handler(ctrl_type: u32) -> i32 {
    if matches!(ctrl_type, 0 | 1 | 2 | 5 | 6)
        && let Some(list) = WORKER_SHUTDOWN_HOOKS.get()
        && let Ok(mut workers) = list.lock()
    {
        workers.retain(|w| {
            if let Some(worker) = w.upgrade() {
                worker.flush();
                true
            } else {
                false
            }
        });
    }
    0
}

fn register_worker_shutdown_hook(worker: &Arc<ProfilePersistenceWorker>) {
    let list = WORKER_SHUTDOWN_HOOKS.get_or_init(|| Mutex::new(Vec::new()));
    if let Ok(mut guard) = list.lock() {
        guard.retain(|w| w.strong_count() > 0);
        guard.push(Arc::downgrade(worker));
    }
    #[cfg(target_os = "windows")]
    {
        static HOOK_ONCE: std::sync::Once = std::sync::Once::new();
        HOOK_ONCE.call_once(|| {
            #[link(name = "kernel32")]
            unsafe extern "system" {
                fn SetConsoleCtrlHandler(
                    handler_routine: Option<unsafe extern "system" fn(u32) -> i32>,
                    add: i32,
                ) -> i32;
            }
            unsafe {
                let _ = SetConsoleCtrlHandler(Some(desktop_console_ctrl_handler), 1);
            }
        });
    }
}
