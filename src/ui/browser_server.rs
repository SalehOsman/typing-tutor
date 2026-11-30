use crate::dictations::DictationStore;
use crate::model::profile::ProfileStore;
use crate::ui::ipc::{
    format_save_status_json, handle_unified_api_request, ProfilePersistenceMode, UnifiedApiState,
};
use crate::ui::window::resolve_asset;
use serde::{Deserialize, Serialize};
use std::env;
use std::fs;
use std::io::{BufRead, BufReader, Read, Write};
use std::net::{SocketAddr, TcpListener, TcpStream};
use std::path::{Path, PathBuf};
use std::process::Command;
use std::sync::atomic::{AtomicBool, AtomicU16, AtomicU64, AtomicUsize, Ordering};
use std::sync::{Arc, Mutex, OnceLock, Weak};
use std::thread;
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};

pub const BROWSER_IDLE_TIMEOUT_SECS: u64 = 1800; // 30 minutes
pub const DEFAULT_BYE_GRACE_SECS: u64 = 10;
pub const MAX_CONCURRENT_CONNECTIONS: usize = 32;
const MAX_HEADER_COUNT: usize = 64;
const MAX_HEADER_LINE_BYTES: usize = 8 * 1024;
const MAX_DICTATION_UPLOAD_BODY_BYTES: usize = 25 * 1024 * 1024;
const MAX_JSON_API_BODY_BYTES: usize = 2 * 1024 * 1024;
const MAX_STATIC_REQUEST_BODY_BYTES: usize = 64 * 1024;

pub fn constant_time_eq(a: &str, b: &str) -> bool {
    let a_bytes = a.as_bytes();
    let b_bytes = b.as_bytes();
    if a_bytes.len() != b_bytes.len() {
        return false;
    }
    let mut diff = 0u8;
    for (x, y) in a_bytes.iter().zip(b_bytes.iter()) {
        diff |= x ^ y;
    }
    diff == 0
}

pub fn generate_browser_token_with<F>(mut fill_fn: F) -> Result<String, String>
where
    F: FnMut(&mut [u8]) -> Result<(), String>,
{
    let mut bytes = [0u8; 16]; // 128 bits from OS CSPRNG
    fill_fn(&mut bytes).map_err(|e| {
        format!(
            "Failed to acquire secure OS random bytes for browser token: {}",
            e
        )
    })?;
    let mut out = String::with_capacity(32);
    for b in bytes {
        out.push_str(&format!("{:02x}", b));
    }
    Ok(out)
}

pub fn generate_browser_token() -> Result<String, String> {
    generate_browser_token_with(|buf| getrandom::fill(buf).map_err(|e| e.to_string()))
}

pub fn check_request_allowed(
    method: &str,
    path: &str,
    headers: &[(&str, &str)],
    token: &str,
    port: u16,
) -> Result<(), u16> {
    let get_header = |name: &str| -> Option<&str> {
        headers
            .iter()
            .find(|(k, _)| k.trim().eq_ignore_ascii_case(name))
            .map(|(_, v)| v.trim())
    };

    let expected_host_ip = format!("127.0.0.1:{}", port);
    let expected_host_local = format!("localhost:{}", port);

    match get_header("Host") {
        Some(h)
            if h.eq_ignore_ascii_case(&expected_host_ip)
                || h.eq_ignore_ascii_case(&expected_host_local) => {}
        _ => return Err(403),
    }

    if let Some(origin) = get_header("Origin") {
        let expected_origin_ip = format!("http://127.0.0.1:{}", port);
        let expected_origin_local = format!("http://localhost:{}", port);
        if !origin.eq_ignore_ascii_case(&expected_origin_ip)
            && !origin.eq_ignore_ascii_case(&expected_origin_local)
        {
            return Err(403);
        }
    }

    let (clean_path, query) = match path.split_once('?') {
        Some((p, q)) => (p, q),
        None => (path, ""),
    };

    if clean_path.starts_with("/api/") {
        let header_tok = get_header("X-TT-Token");
        let header_matches = header_tok
            .map(|t| !token.is_empty() && constant_time_eq(t, token))
            .unwrap_or(false);

        let bye_query_matches = if clean_path == "/api/bye" && !token.is_empty() {
            query.split('&').any(|pair| {
                if let Some((k, v)) = pair.split_once('=') {
                    k == "t" && constant_time_eq(v, token)
                } else {
                    false
                }
            })
        } else {
            false
        };

        if !header_matches && !bye_query_matches {
            return Err(403);
        }
    }

    if clean_path == "/api/ipc" && method.eq_ignore_ascii_case("POST") {
        match get_header("Content-Type") {
            Some(ct) => {
                let media_type = ct.split(';').next().unwrap_or("").trim();
                if !media_type.eq_ignore_ascii_case("application/json") {
                    return Err(415);
                }
            }
            None => return Err(415),
        }
    }

    Ok(())
}

pub struct ActiveRequestGuard(Arc<AtomicUsize>);

impl Drop for ActiveRequestGuard {
    fn drop(&mut self) {
        self.0.fetch_sub(1, Ordering::SeqCst);
    }
}

#[derive(Clone)]
pub struct BrowserServerState {
    pub dictation_store: Arc<Mutex<Option<DictationStore>>>,
    pub profile_store: Arc<Mutex<ProfileStore>>,
    pub profiles_path: PathBuf,
    pub allow_save: bool,
    pub blocked_reason: &'static str,
    pub blocked_logged: Arc<AtomicBool>,
    pub last_activity_secs: Arc<AtomicU64>,
    pub client_connected_once: Arc<AtomicBool>,
    pub token: String,
    pub port: Arc<AtomicU16>,
    pub bye_grace_duration: Duration,
    pub bye_deadline_ms: Arc<AtomicU64>,
    pub last_save_error: Arc<Mutex<Option<String>>>,
    pub shutdown_requested: Arc<AtomicBool>,
    pub active_requests: Arc<AtomicUsize>,
    pub max_concurrent_connections: usize,
}

fn now_unix_secs() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_secs()
}

fn now_unix_millis() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_millis() as u64
}

impl BrowserServerState {
    pub fn new(
        dictation_store: Arc<Mutex<Option<DictationStore>>>,
        profile_store: Arc<Mutex<ProfileStore>>,
        profiles_path: PathBuf,
        allow_save: bool,
        blocked_reason: &'static str,
        blocked_logged: Arc<AtomicBool>,
        token: String,
    ) -> Self {
        Self {
            dictation_store,
            profile_store,
            profiles_path,
            allow_save,
            blocked_reason,
            blocked_logged,
            last_activity_secs: Arc::new(AtomicU64::new(now_unix_secs())),
            client_connected_once: Arc::new(AtomicBool::new(false)),
            token,
            port: Arc::new(AtomicU16::new(0)),
            bye_grace_duration: Duration::from_secs(DEFAULT_BYE_GRACE_SECS),
            bye_deadline_ms: Arc::new(AtomicU64::new(0)),
            last_save_error: Arc::new(Mutex::new(None)),
            shutdown_requested: Arc::new(AtomicBool::new(false)),
            active_requests: Arc::new(AtomicUsize::new(0)),
            max_concurrent_connections: MAX_CONCURRENT_CONNECTIONS,
        }
    }

    pub fn try_acquire_connection_slot(&self) -> Option<ActiveRequestGuard> {
        let cap = self.max_concurrent_connections.max(1);
        loop {
            let cur = self.active_requests.load(Ordering::SeqCst);
            if cur >= cap {
                return None;
            }
            if self
                .active_requests
                .compare_exchange(cur, cur + 1, Ordering::SeqCst, Ordering::SeqCst)
                .is_ok()
            {
                return Some(ActiveRequestGuard(Arc::clone(&self.active_requests)));
            }
        }
    }

    pub fn touch(&self) {
        self.last_activity_secs.store(now_unix_secs(), Ordering::SeqCst);
    }

    pub fn to_unified_api_state(&self) -> UnifiedApiState {
        UnifiedApiState {
            dictation_store: Arc::clone(&self.dictation_store),
            profile_store: Arc::clone(&self.profile_store),
            profiles_path: self.profiles_path.clone(),
            allow_save: self.allow_save,
            blocked_reason: self.blocked_reason,
            blocked_logged: Arc::clone(&self.blocked_logged),
            last_save_error: Arc::clone(&self.last_save_error),
            persistence: ProfilePersistenceMode::Sync {
                profiles_path: self.profiles_path.clone(),
            },
        }
    }
}

pub fn should_exit_browser_server(state: &BrowserServerState, startup_secs: u64) -> bool {
    if state.shutdown_requested.load(Ordering::SeqCst) {
        return true;
    }

    let deadline_ms = state.bye_deadline_ms.load(Ordering::SeqCst);
    if deadline_ms > 0 && now_unix_millis() >= deadline_ms {
        return true;
    }

    let now = now_unix_secs();
    let last = state.last_activity_secs.load(Ordering::SeqCst);
    let connected = state.client_connected_once.load(Ordering::SeqCst);

    if connected && last > 0 && now.saturating_sub(last) > BROWSER_IDLE_TIMEOUT_SECS {
        return true;
    }
    if !connected && startup_secs > 0 && now.saturating_sub(startup_secs) > BROWSER_IDLE_TIMEOUT_SECS {
        return true;
    }

    false
}

pub fn handle_http_request(
    method: &str,
    raw_path: &str,
    body: &[u8],
    state: &BrowserServerState,
) -> (u16, String, Vec<u8>) {
    let (status, mime, _content_range, resp_body) =
        handle_http_request_with_headers(method, raw_path, &[], body, state);
    (status, mime, resp_body)
}

pub fn handle_http_request_with_headers(
    method: &str,
    raw_path: &str,
    headers: &[(&str, &str)],
    body: &[u8],
    state: &BrowserServerState,
) -> (u16, String, Option<String>, Vec<u8>) {
    let path = raw_path.split('?').next().unwrap_or("/");

    if path == "/api/bye" {
        let deadline = now_unix_millis().saturating_add(state.bye_grace_duration.as_millis() as u64);
        state.bye_deadline_ms.store(deadline.max(1), Ordering::SeqCst);
        return (
            200,
            "application/json; charset=utf-8".to_string(),
            None,
            b"{\"ok\":true}".to_vec(),
        );
    }

    if path == "/api/activate" {
        if !method.eq_ignore_ascii_case("POST") {
            return (
                405,
                "application/json; charset=utf-8".to_string(),
                None,
                format_save_status_json(Some("Method not allowed")).into_bytes(),
            );
        }
        state.bye_deadline_ms.store(0, Ordering::SeqCst);
        state.touch();
        let port = state.port.load(Ordering::SeqCst);
        let resp = serde_json::json!({
            "ok": true,
            "reactivated": true,
            "port": port,
        })
        .to_string()
        .into_bytes();
        return (200, "application/json; charset=utf-8".to_string(), None, resp);
    }

    // Any subsequent non-bye request (such as after an F5 reload) cancels pending bye shutdown
    state.bye_deadline_ms.store(0, Ordering::SeqCst);
    state.touch();

    if matches!(path, "/index.html" | "/" | "/api/profile" | "/api/ipc" | "/api/heartbeat") {
        state.client_connected_once.store(true, Ordering::SeqCst);
    }

    if path == "/api/heartbeat" {
        return (
            200,
            "application/json; charset=utf-8".to_string(),
            None,
            b"{\"ok\":true}".to_vec(),
        );
    }

    if path.starts_with("/api/") {
        let uri = format!("http://127.0.0.1{}", path);
        let mut builder = wry::http::Request::builder().method(method).uri(&uri);
        if let Some((_, range_val)) = headers
            .iter()
            .find(|(k, _)| k.trim().eq_ignore_ascii_case("range"))
        {
            builder = builder.header("Range", range_val.trim());
        }
        if let Ok(wry_req) = builder.body(body.to_vec()) {
            let api_state = state.to_unified_api_state();
            if let Some(resp) = handle_unified_api_request(&wry_req, &api_state) {
                let status = resp.status().as_u16();
                let content_type = resp
                    .headers()
                    .get("Content-Type")
                    .and_then(|v| v.to_str().ok())
                    .unwrap_or("application/octet-stream")
                    .to_string();
                let content_range = resp
                    .headers()
                    .get("Content-Range")
                    .and_then(|v| v.to_str().ok())
                    .map(|s| s.to_string());
                let body_bytes = resp.into_body().into_owned();
                return (status, content_type, content_range, body_bytes);
            }
        }
        return (
            404,
            "application/json; charset=utf-8".to_string(),
            None,
            b"{\"error\":\"Not found\"}".to_vec(),
        );
    }

    let is_debug = cfg!(debug_assertions);
    let exe_dir = env::current_exe()
        .ok()
        .and_then(|p| p.parent().map(|p| p.to_path_buf()));

    match resolve_asset(path, is_debug, exe_dir.as_deref()) {
        Some(asset) => (
            200,
            asset.mime.to_string(),
            None,
            asset.bytes.into_owned(),
        ),
        None => (
            404,
            "text/plain; charset=utf-8".to_string(),
            None,
            b"404 Not Found".to_vec(),
        ),
    }
}

fn status_reason(code: u16) -> &'static str {
    match code {
        200 => "OK",
        201 => "Created",
        206 => "Partial Content",
        400 => "Bad Request",
        403 => "Forbidden",
        404 => "Not Found",
        405 => "Method Not Allowed",
        413 => "Payload Too Large",
        415 => "Unsupported Media Type",
        416 => "Range Not Satisfiable",
        431 => "Request Header Fields Too Large",
        500 => "Internal Server Error",
        503 => "Service Unavailable",
        _ => "OK",
    }
}

fn write_json_error(stream: &mut TcpStream, status: u16, msg: &str) {
    let body = format_save_status_json(Some(msg));
    let resp = format!(
        "HTTP/1.1 {} {}\r\nContent-Type: application/json; charset=utf-8\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}",
        status,
        status_reason(status),
        body.len(),
        body
    );
    let _ = stream.write_all(resp.as_bytes());
    let _ = stream.flush();
}

fn read_bounded_line<R: BufRead>(reader: &mut R, max_bytes: usize) -> Result<Option<String>, ()> {
    let mut buf = Vec::new();
    let mut limited = reader.take((max_bytes + 1) as u64);
    match limited.read_until(b'\n', &mut buf) {
        Ok(0) => Ok(None),
        Ok(n) => {
            if n > max_bytes && !buf.ends_with(b"\n") {
                return Err(());
            }
            if buf.len() > max_bytes {
                return Err(());
            }
            String::from_utf8(buf).map(Some).map_err(|_| ())
        }
        Err(_) => Ok(None),
    }
}

fn serve_connection_with_guard(
    mut stream: TcpStream,
    state: BrowserServerState,
    _active_guard: ActiveRequestGuard,
) {
    let _ = stream.set_read_timeout(Some(Duration::from_secs(15)));
    let _ = stream.set_write_timeout(Some(Duration::from_secs(15)));

    let local_port = stream
        .local_addr()
        .map(|a| a.port())
        .unwrap_or_else(|_| state.port.load(Ordering::SeqCst));

    let mut reader = match stream.try_clone() {
        Ok(s) => BufReader::new(s),
        Err(_) => return,
    };

    let request_line = match read_bounded_line(&mut reader, MAX_HEADER_LINE_BYTES) {
        Ok(Some(line)) => line,
        Ok(None) => return,
        Err(()) => {
            write_json_error(&mut stream, 431, "Request line exceeds 8 KiB cap");
            return;
        }
    };

    let parts: Vec<&str> = request_line.split_whitespace().collect();
    if parts.len() < 2 {
        return;
    }
    let method = parts[0].to_uppercase();
    let raw_path = parts[1].to_string();

    let mut content_length: Option<usize> = None;
    let mut has_chunked_encoding = false;
    let mut headers_owned: Vec<(String, String)> = Vec::new();

    loop {
        let header_line = match read_bounded_line(&mut reader, MAX_HEADER_LINE_BYTES) {
            Ok(Some(line)) => line,
            Ok(None) => break,
            Err(()) => {
                write_json_error(&mut stream, 431, "Header line exceeds 8 KiB cap");
                return;
            }
        };
        let trimmed = header_line.trim_end();
        if trimmed.is_empty() {
            break;
        }
        if headers_owned.len() >= MAX_HEADER_COUNT {
            write_json_error(&mut stream, 431, "Too many request headers (max 64)");
            return;
        }
        if let Some((k, v)) = trimmed.split_once(':') {
            let k_trim = k.trim().to_string();
            let v_trim = v.trim().to_string();
            if k_trim.eq_ignore_ascii_case("content-length") {
                let parsed = match v_trim.parse::<usize>() {
                    Ok(n) => n,
                    Err(_) => {
                        write_json_error(&mut stream, 400, "Invalid Content-Length header");
                        return;
                    }
                };
                if let Some(prev) = content_length
                    && prev != parsed
                {
                    write_json_error(&mut stream, 400, "Conflicting Content-Length headers");
                    return;
                }
                content_length = Some(parsed);
            } else if k_trim.eq_ignore_ascii_case("transfer-encoding")
                && v_trim.to_ascii_lowercase().contains("chunked")
            {
                has_chunked_encoding = true;
            }
            headers_owned.push((k_trim, v_trim));
        }
    }

    let header_refs: Vec<(&str, &str)> = headers_owned
        .iter()
        .map(|(k, v)| (k.as_str(), v.as_str()))
        .collect();

    if let Err(code) = check_request_allowed(&method, &raw_path, &header_refs, &state.token, local_port) {
        let msg = if code == 415 {
            "Unsupported Media Type: expected application/json"
        } else {
            "Forbidden: invalid Host, Origin, or missing/invalid X-TT-Token"
        };
        write_json_error(&mut stream, code, msg);
        return;
    }

    if has_chunked_encoding {
        write_json_error(&mut stream, 400, "Chunked Transfer-Encoding is not supported");
        return;
    }

    let clean_path = raw_path.split('?').next().unwrap_or("/");
    let max_body = if clean_path == "/api/dictations" && method == "POST" {
        MAX_DICTATION_UPLOAD_BODY_BYTES
    } else if clean_path.starts_with("/api/") {
        MAX_JSON_API_BODY_BYTES
    } else {
        MAX_STATIC_REQUEST_BODY_BYTES
    };
    let len = content_length.unwrap_or(0);
    if len > max_body {
        write_json_error(&mut stream, 413, "Payload exceeds endpoint body limit");
        return;
    }

    let mut body = Vec::with_capacity(len.min(64 * 1024));
    if len > 0
        && (reader.by_ref().take(len as u64).read_to_end(&mut body).is_err() || body.len() != len)
    {
        write_json_error(&mut stream, 400, "Truncated request body");
        return;
    }

    let (status, content_type, content_range, resp_body) =
        handle_http_request_with_headers(&method, &raw_path, &header_refs, &body, &state);
    let range_header_line = match content_range {
        Some(cr) => format!("Content-Range: {}\r\n", cr),
        None => String::new(),
    };
    let header = format!(
        "HTTP/1.1 {} {}\r\nContent-Type: {}\r\nContent-Length: {}\r\n{}Accept-Ranges: bytes\r\nCache-Control: no-cache\r\nConnection: close\r\n\r\n",
        status,
        status_reason(status),
        content_type,
        resp_body.len(),
        range_header_line
    );
    let _ = stream.write_all(header.as_bytes());
    let _ = stream.write_all(&resp_body);
    let _ = stream.flush();
}

fn dispatch_accepted_connection(mut stream: TcpStream, state: BrowserServerState) {
    let _ = stream.set_nonblocking(false);
    if let Some(guard) = state.try_acquire_connection_slot() {
        thread::spawn(move || {
            serve_connection_with_guard(stream, state, guard);
        });
    } else {
        let _ = stream.set_write_timeout(Some(Duration::from_secs(1)));
        write_json_error(
            &mut stream,
            503,
            "Server busy: too many concurrent connections",
        );
    }
}

/// Returns candidate paths for installed browsers that support standalone `--app=<url>` window mode.
pub fn find_app_mode_browser_candidates(
    program_files: Option<&Path>,
    program_files_x86: Option<&Path>,
    local_app_data: Option<&Path>,
) -> Vec<PathBuf> {
    let rel_candidates = [
        "Google\\Chrome\\Application\\chrome.exe",
        "BraveSoftware\\Brave-Browser\\Application\\brave.exe",
        "Vivaldi\\Application\\vivaldi.exe",
        "Microsoft\\Edge\\Application\\msedge.exe",
        "Programs\\Opera\\opera.exe",
        "Opera\\opera.exe",
    ];

    let roots: Vec<&Path> = [program_files, program_files_x86, local_app_data]
        .into_iter()
        .flatten()
        .collect();

    let mut found = Vec::new();
    for rel in &rel_candidates {
        for root in &roots {
            let candidate = root.join(rel);
            if candidate.exists() && !found.contains(&candidate) {
                found.push(candidate);
            }
        }
    }
    found
}

/// Returns candidate paths for installed Mozilla Firefox browsers.
pub fn find_firefox_candidates(
    program_files: Option<&Path>,
    program_files_x86: Option<&Path>,
    local_app_data: Option<&Path>,
) -> Vec<PathBuf> {
    let rel_candidates = [
        "Mozilla Firefox\\firefox.exe",
        "Firefox Developer Edition\\firefox.exe",
        "Waterfox\\waterfox.exe",
        "Floorp\\floorp.exe",
    ];

    let roots: Vec<&Path> = [program_files, program_files_x86, local_app_data]
        .into_iter()
        .flatten()
        .collect();

    let mut found = Vec::new();
    for rel in &rel_candidates {
        for root in &roots {
            let candidate = root.join(rel);
            if candidate.exists() && !found.contains(&candidate) {
                found.push(candidate);
            }
        }
    }
    found
}

/// Opens `url` in any available browser on the system:
/// 1. Chromium-based browsers (Chrome, Brave, Vivaldi, Edge, Opera) in standalone `--app=<url>` window mode.
/// 2. Firefox-based browsers in a new window (`-new-window <url>`).
/// 3. System default browser via `rundll32 url.dll,FileProtocolHandler` or `cmd /C start`.
pub fn launch_in_any_browser(url: &str) -> std::io::Result<()> {
    let pf = env::var_os("ProgramFiles").map(PathBuf::from);
    let pf86 = env::var_os("ProgramFiles(x86)").map(PathBuf::from);
    let local = env::var_os("LOCALAPPDATA").map(PathBuf::from);

    for browser_exe in find_app_mode_browser_candidates(pf.as_deref(), pf86.as_deref(), local.as_deref()) {
        if Command::new(&browser_exe)
            .arg(format!("--app={}", url))
            .arg("--window-size=1240,840")
            .spawn()
            .is_ok()
        {
            return Ok(());
        }
    }

    for firefox_exe in find_firefox_candidates(pf.as_deref(), pf86.as_deref(), local.as_deref()) {
        if Command::new(&firefox_exe)
            .arg("-new-window")
            .arg(url)
            .spawn()
            .is_ok()
        {
            return Ok(());
        }
    }

    if Command::new("rundll32.exe")
        .arg("url.dll,FileProtocolHandler")
        .arg(url)
        .spawn()
        .is_ok()
    {
        return Ok(());
    }

    Command::new("cmd")
        .args(["/C", "start", "", url])
        .spawn()
        .map(|_| ())
}

#[derive(Debug, Clone, Serialize, Deserialize)]
struct BrowserSessionInfo {
    port: u16,
    token: String,
}

pub fn browser_session_file_path(profiles_path: &Path) -> PathBuf {
    profiles_path
        .parent()
        .unwrap_or_else(|| Path::new("."))
        .join(".browser_session.json")
}

pub fn write_browser_session_info(path: &Path, port: u16, token: &str) -> std::io::Result<()> {
    let parent = path.parent().unwrap_or_else(|| Path::new("."));
    fs::create_dir_all(parent)?;
    let payload = serde_json::to_string(&BrowserSessionInfo {
        port,
        token: token.to_string(),
    })
    .map_err(std::io::Error::other)?;
    let tmp = parent.join(format!(".browser_session.tmp.{}", std::process::id()));
    fs::write(&tmp, payload.as_bytes())?;
    if let Err(e) = crate::storage::rename_with_retry(&tmp, path) {
        let _ = fs::remove_file(&tmp);
        return Err(e);
    }
    Ok(())
}

struct BrowserSessionFileGuard(PathBuf);

impl Drop for BrowserSessionFileGuard {
    fn drop(&mut self) {
        let _ = fs::remove_file(&self.0);
    }
}

pub fn try_reactivate_browser_session_with<F>(session_path: &Path, mut open_url_fn: F) -> bool
where
    F: FnMut(&str) -> std::io::Result<()>,
{
    let raw = match fs::read_to_string(session_path) {
        Ok(s) => s,
        Err(_) => return false,
    };
    let info: BrowserSessionInfo = match serde_json::from_str(&raw) {
        Ok(i) => i,
        Err(_) => return false,
    };
    if info.port == 0 || info.token.len() < 32 {
        return false;
    }

    let addr = SocketAddr::from(([127, 0, 0, 1], info.port));
    let mut stream = match TcpStream::connect_timeout(&addr, Duration::from_millis(500)) {
        Ok(s) => s,
        Err(_) => return false,
    };
    let _ = stream.set_read_timeout(Some(Duration::from_millis(1000)));
    let _ = stream.set_write_timeout(Some(Duration::from_millis(1000)));

    let req = format!(
        "POST /api/activate HTTP/1.1\r\nHost: 127.0.0.1:{}\r\nX-TT-Token: {}\r\nContent-Length: 0\r\nConnection: close\r\n\r\n",
        info.port, info.token
    );
    if stream.write_all(req.as_bytes()).is_err() || stream.flush().is_err() {
        return false;
    }

    let mut resp_buf = Vec::new();
    let _ = stream.take(4096).read_to_end(&mut resp_buf);
    let resp_str = String::from_utf8_lossy(&resp_buf);
    if !resp_str.starts_with("HTTP/1.1 200") {
        return false;
    }

    let url = format!("http://127.0.0.1:{}/index.html#t={}", info.port, info.token);
    open_url_fn(&url).is_ok()
}

pub fn try_reactivate_browser_session(profiles_path: &Path) -> bool {
    let session_path = browser_session_file_path(profiles_path);
    try_reactivate_browser_session_with(&session_path, launch_in_any_browser)
}

pub fn start_browser_server_background(
    state: BrowserServerState,
) -> std::io::Result<(u16, thread::JoinHandle<()>)> {
    let listener = TcpListener::bind(("127.0.0.1", 0))?;
    let port = listener.local_addr()?.port();
    state.port.store(port, Ordering::SeqCst);

    let handle = thread::spawn(move || {
        for stream in listener.incoming().flatten() {
            dispatch_accepted_connection(stream, state.clone());
        }
    });

    Ok((port, handle))
}

static SHUTDOWN_FLAGS: OnceLock<Mutex<Vec<Weak<AtomicBool>>>> = OnceLock::new();

#[cfg(target_os = "windows")]
unsafe extern "system" fn browser_console_ctrl_handler(ctrl_type: u32) -> i32 {
    // CTRL_C_EVENT=0, CTRL_BREAK_EVENT=1, CTRL_CLOSE_EVENT=2, CTRL_LOGOFF_EVENT=5, CTRL_SHUTDOWN_EVENT=6
    if matches!(ctrl_type, 0 | 1 | 2 | 5 | 6)
        && let Some(list) = SHUTDOWN_FLAGS.get()
        && let Ok(mut flags) = list.lock()
    {
        flags.retain(|w| {
            if let Some(flag) = w.upgrade() {
                flag.store(true, Ordering::SeqCst);
                true
            } else {
                false
            }
        });
        return 1;
    }
    0
}

fn register_shutdown_flag(flag: &Arc<AtomicBool>) {
    let list = SHUTDOWN_FLAGS.get_or_init(|| Mutex::new(Vec::new()));
    if let Ok(mut guard) = list.lock() {
        guard.retain(|w| w.strong_count() > 0);
        guard.push(Arc::downgrade(flag));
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
                let _ = SetConsoleCtrlHandler(Some(browser_console_ctrl_handler), 1);
            }
        });
    }
}

fn wait_for_inflight_requests(state: &BrowserServerState, max_wait: Duration) {
    let start = Instant::now();
    while state.active_requests.load(Ordering::SeqCst) > 0 && start.elapsed() < max_wait {
        thread::sleep(Duration::from_millis(20));
    }
}

pub fn run_browser_fallback(state: BrowserServerState) -> Result<(), Box<dyn std::error::Error>> {
    if state.token.len() < 32 {
        let msg = "Browser fallback mode refused to start: secure random token is unavailable or invalid.";
        eprintln!("Error: {}", msg);
        return Err(msg.into());
    }

    register_shutdown_flag(&state.shutdown_requested);

    let listener = TcpListener::bind(("127.0.0.1", 0))?;
    let port = listener.local_addr()?.port();
    state.port.store(port, Ordering::SeqCst);
    listener.set_nonblocking(true)?;

    let session_path = browser_session_file_path(&state.profiles_path);
    let _session_guard = if write_browser_session_info(&session_path, port, &state.token).is_ok() {
        Some(BrowserSessionFileGuard(session_path))
    } else {
        None
    };

    let launch_url = format!("http://127.0.0.1:{}/index.html#t={}", port, state.token);
    eprintln!(
        "Starting Typing Tutor in Universal Browser Mode at http://127.0.0.1:{}/index.html",
        port
    );
    let _ = launch_in_any_browser(&launch_url);

    let startup_secs = now_unix_secs();
    state.touch();

    loop {
        match listener.accept() {
            Ok((stream, _addr)) => {
                dispatch_accepted_connection(stream, state.clone());
            }
            Err(ref e) if e.kind() == std::io::ErrorKind::WouldBlock => {
                thread::sleep(Duration::from_millis(40));
            }
            Err(_) => {
                thread::sleep(Duration::from_millis(100));
            }
        }

        if should_exit_browser_server(&state, startup_secs) {
            break;
        }
    }

    wait_for_inflight_requests(&state, Duration::from_secs(2));
    Ok(())
}
