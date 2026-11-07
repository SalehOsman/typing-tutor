use crate::dictations::DictationStore;
use crate::model::profile::ProfileStore;
use crate::ui::ipc::{handle_ipc_message, IpcRequest, IpcResponse};
use crate::ui::window::{handle_dictation_route, resolve_asset};
use std::env;
use std::io::{BufRead, BufReader, Read, Write};
use std::net::{TcpListener, TcpStream};
use std::path::{Path, PathBuf};
use std::process::Command;
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::{Arc, Mutex};
use std::thread;
use std::time::{Duration, SystemTime, UNIX_EPOCH};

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
}

fn now_unix_secs() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_secs()
}

impl BrowserServerState {
    pub fn touch(&self) {
        self.last_activity_secs.store(now_unix_secs(), Ordering::SeqCst);
    }
}

pub fn handle_http_request(
    method: &str,
    raw_path: &str,
    body: &[u8],
    state: &BrowserServerState,
) -> (u16, String, Vec<u8>) {
    state.touch();
    let path = raw_path.split('?').next().unwrap_or("/");

    if path == "/index.html" || path == "/" {
        state.client_connected_once.store(true, Ordering::SeqCst);
    }

    if path == "/api/heartbeat" {
        state.client_connected_once.store(true, Ordering::SeqCst);
        return (
            200,
            "application/json; charset=utf-8".to_string(),
            b"{\"ok\":true}".to_vec(),
        );
    }

    if path == "/api/profile" && method == "GET" {
        state.client_connected_once.store(true, Ordering::SeqCst);
        if let Ok(store) = state.profile_store.lock() {
            let json = serde_json::to_string(&*store).unwrap_or_else(|_| "{}".to_string());
            return (
                200,
                "application/json; charset=utf-8".to_string(),
                json.into_bytes(),
            );
        }
        return (
            500,
            "application/json; charset=utf-8".to_string(),
            b"{\"error\":\"Profile store lock poisoned\"}".to_vec(),
        );
    }

    if path == "/api/ipc" && method == "POST" {
        state.client_connected_once.store(true, Ordering::SeqCst);
        match serde_json::from_slice::<IpcRequest>(body) {
            Ok(ipc_req) => {
                if let Ok(mut store) = state.profile_store.lock() {
                    let res = handle_ipc_message(&mut store, ipc_req);
                    if let IpcResponse::Error(ref err) = res {
                        eprintln!("Error handling HTTP IPC message: {}", err);
                    }
                    if state.allow_save {
                        if let Err(e) = store.save_atomic(&state.profiles_path) {
                            eprintln!("Failed to save profile store atomically: {}", e);
                        }
                    } else if !state.blocked_logged.swap(true, Ordering::SeqCst) {
                        eprintln!(
                            "Warning: Profile saving blocked for this session because {}. User data preserved.",
                            state.blocked_reason
                        );
                    }
                    let json = serde_json::to_string(&res)
                        .unwrap_or_else(|_| "{\"ok\":true}".to_string());
                    return (
                        200,
                        "application/json; charset=utf-8".to_string(),
                        json.into_bytes(),
                    );
                }
                return (
                    500,
                    "application/json; charset=utf-8".to_string(),
                    b"{\"error\":\"Profile store lock poisoned\"}".to_vec(),
                );
            }
            Err(err) => {
                let msg = serde_json::json!({ "error": format!("Invalid IPC JSON: {}", err) });
                return (
                    400,
                    "application/json; charset=utf-8".to_string(),
                    msg.to_string().into_bytes(),
                );
            }
        }
    }

    if path.starts_with("/api/") {
        let uri = format!("http://127.0.0.1{}", path);
        if let Ok(wry_req) = wry::http::Request::builder()
            .method(method)
            .uri(&uri)
            .body(body.to_vec())
        {
            let mut guard = state.dictation_store.lock();
            let store_arg = match guard {
                Ok(ref mut opt) => match opt.as_mut() {
                    Some(s) => Ok(s),
                    None => Err("Dictation store failed to initialize"),
                },
                Err(_) => Err("Dictation store lock poisoned"),
            };
            if let Some(resp) = handle_dictation_route(&wry_req, store_arg) {
                let status = resp.status().as_u16();
                let content_type = resp
                    .headers()
                    .get("Content-Type")
                    .and_then(|v| v.to_str().ok())
                    .unwrap_or("application/octet-stream")
                    .to_string();
                let body_bytes = resp.into_body().into_owned();
                return (status, content_type, body_bytes);
            }
        }
        return (
            404,
            "application/json; charset=utf-8".to_string(),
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
            asset.bytes.into_owned(),
        ),
        None => (
            404,
            "text/plain; charset=utf-8".to_string(),
            b"404 Not Found".to_vec(),
        ),
    }
}

fn status_reason(code: u16) -> &'static str {
    match code {
        200 => "OK",
        201 => "Created",
        400 => "Bad Request",
        404 => "Not Found",
        405 => "Method Not Allowed",
        413 => "Payload Too Large",
        500 => "Internal Server Error",
        _ => "OK",
    }
}

fn serve_connection(mut stream: TcpStream, state: BrowserServerState) {
    let _ = stream.set_read_timeout(Some(Duration::from_secs(15)));
    let _ = stream.set_write_timeout(Some(Duration::from_secs(15)));

    let mut reader = match stream.try_clone() {
        Ok(s) => BufReader::new(s),
        Err(_) => return,
    };

    let mut request_line = String::new();
    if reader.read_line(&mut request_line).unwrap_or(0) == 0 {
        return;
    }

    let parts: Vec<&str> = request_line.trim_end().split_whitespace().collect();
    if parts.len() < 2 {
        return;
    }
    let method = parts[0].to_uppercase();
    let raw_path = parts[1].to_string();

    let mut content_length: usize = 0;
    loop {
        let mut header_line = String::new();
        if reader.read_line(&mut header_line).unwrap_or(0) == 0 {
            break;
        }
        let trimmed = header_line.trim_end();
        if trimmed.is_empty() {
            break;
        }
        if let Some((k, v)) = trimmed.split_once(':') {
            if k.trim().eq_ignore_ascii_case("content-length") {
                content_length = v.trim().parse::<usize>().unwrap_or(0);
            }
        }
    }

    // Cap maximum request payload at 25 MB to prevent memory exhaustion
    if content_length > 25 * 1024 * 1024 {
        let resp = b"HTTP/1.1 413 Payload Too Large\r\nContent-Type: application/json\r\nContent-Length: 36\r\nConnection: close\r\n\r\n{\"error\":\"Payload exceeds 25MB cap\"}";
        let _ = stream.write_all(resp);
        return;
    }

    let mut body = vec![0u8; content_length];
    if content_length > 0 && reader.read_exact(&mut body).is_err() {
        return;
    }

    let (status, content_type, resp_body) = handle_http_request(&method, &raw_path, &body, &state);
    let header = format!(
        "HTTP/1.1 {} {}\r\nContent-Type: {}\r\nContent-Length: {}\r\nAccept-Ranges: bytes\r\nCache-Control: no-cache\r\nConnection: close\r\n\r\n",
        status,
        status_reason(status),
        content_type,
        resp_body.len()
    );
    let _ = stream.write_all(header.as_bytes());
    let _ = stream.write_all(&resp_body);
    let _ = stream.flush();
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

pub fn start_browser_server_background(
    state: BrowserServerState,
) -> std::io::Result<(u16, thread::JoinHandle<()>)> {
    let listener = TcpListener::bind(("127.0.0.1", 0))?;
    let port = listener.local_addr()?.port();

    let handle = thread::spawn(move || {
        for stream in listener.incoming().flatten() {
            let st = state.clone();
            thread::spawn(move || {
                serve_connection(stream, st);
            });
        }
    });

    Ok((port, handle))
}

pub fn run_browser_fallback(state: BrowserServerState) -> Result<(), Box<dyn std::error::Error>> {
    let listener = TcpListener::bind(("127.0.0.1", 0))?;
    let port = listener.local_addr()?.port();
    listener.set_nonblocking(true)?;

    let url = format!("http://127.0.0.1:{}/index.html", port);
    eprintln!("Starting Typing Tutor in Universal Browser Mode at {}", url);
    let _ = launch_in_any_browser(&url);

    let startup_secs = now_unix_secs();
    state.touch();

    loop {
        match listener.accept() {
            Ok((stream, _addr)) => {
                let _ = stream.set_nonblocking(false);
                let st = state.clone();
                thread::spawn(move || {
                    serve_connection(stream, st);
                });
            }
            Err(ref e) if e.kind() == std::io::ErrorKind::WouldBlock => {
                thread::sleep(Duration::from_millis(40));
            }
            Err(_) => {
                thread::sleep(Duration::from_millis(100));
            }
        }

        let now = now_unix_secs();
        let last = state.last_activity_secs.load(Ordering::SeqCst);
        let connected = state.client_connected_once.load(Ordering::SeqCst);

        // If a browser connected and then stopped sending heartbeats for > 25 seconds (tab closed), exit cleanly.
        if connected && now.saturating_sub(last) > 25 {
            break;
        }
        // If no browser connected at all within 90 seconds of startup, exit cleanly.
        if !connected && now.saturating_sub(startup_secs) > 90 {
            break;
        }
    }

    Ok(())
}
