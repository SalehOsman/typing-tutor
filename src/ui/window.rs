use crate::model::profile::ProfileStore;
use crate::storage::{
    get_legacy_webview2_candidates, migrate_webview2_dir, prepare_data_dir,
    should_allow_profile_save, APP_DIR_NAME, LEGACY_APP_DIR_NAME, PROFILES_FILE_NAME,
};
use crate::ui::assets_embed::EmbeddedAssets;
use crate::ui::ipc::{handle_ipc_message, IpcRequest};
use std::borrow::Cow;
use std::env;
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex};
use tao::{
    event::{Event, StartCause, WindowEvent},
    event_loop::{ControlFlow, EventLoop},
    window::WindowBuilder,
};
use wry::{WebContext, WebViewBuilder};

fn get_appdata_paths() -> (PathBuf, PathBuf, bool) {
    let base = env::var("APPDATA")
        .map(PathBuf::from)
        .unwrap_or_else(|_| PathBuf::from("."));

    let (data_dir, migration_failed) = match prepare_data_dir(&base) {
        Ok(dir) => (dir, false),
        Err(e) => {
            eprintln!("Error preparing data directory: {}", e);
            (base.join(APP_DIR_NAME), true)
        }
    };

    let legacy_profiles_exist = base.join(LEGACY_APP_DIR_NAME).join(PROFILES_FILE_NAME).exists();
    let allow_save = should_allow_profile_save(migration_failed, legacy_profiles_exist);

    let profiles_path = data_dir.join(PROFILES_FILE_NAME);
    let webview2_dir = data_dir.join("WebView2");

    // Best-effort atomic migration of WebView2 data
    if !webview2_dir.exists() {
        let exe_buf = env::current_exe().ok();
        let exe_dir = exe_buf.as_deref().and_then(|p| p.parent());
        let local_app_data = env::var_os("LOCALAPPDATA");
        let program_files = env::var_os("ProgramFiles");

        let candidates = get_legacy_webview2_candidates(
            exe_dir,
            local_app_data.as_deref().map(Path::new),
            program_files.as_deref().map(Path::new),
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

    (profiles_path, webview2_dir, allow_save)
}

pub fn run_desktop_app() -> Result<(), Box<dyn std::error::Error>> {
    let event_loop = EventLoop::new();
    let window = WindowBuilder::new()
        .with_title("Typing Tutor")
        .with_inner_size(tao::dpi::LogicalSize::new(1240.0, 840.0))
        .build(&event_loop)?;

    let (profiles_path, webview2_dir, allow_save) = get_appdata_paths();
    let mut web_context = WebContext::new(Some(webview2_dir));

    let initial_store = ProfileStore::load_or_default(&profiles_path);
    let store_json = serde_json::to_string(&initial_store).unwrap_or_else(|_| "{}".to_string());
    let init_script = format!("window.__INITIAL_PROFILE_STORE__ = {};", store_json);

    let store_lock = Arc::new(Mutex::new(initial_store));
    let store_for_ipc = Arc::clone(&store_lock);
    let store_path_for_ipc = profiles_path.clone();

    let _webview = WebViewBuilder::new_with_web_context(&mut web_context)
        .with_custom_protocol("app".into(), move |_webview, req| {
            let path = req.uri().path();
            let clean_path = path.trim_start_matches('/');
            let target_file = if clean_path.is_empty() { "index.html" } else { clean_path };

            let mime = if target_file.ends_with(".html") {
                "text/html; charset=utf-8"
            } else if target_file.ends_with(".css") {
                "text/css; charset=utf-8"
            } else if target_file.ends_with(".js") {
                "application/javascript; charset=utf-8"
            } else if target_file.ends_with(".svg") {
                "image/svg+xml"
            } else if target_file.ends_with(".ttf") {
                "font/ttf"
            } else if target_file.ends_with(".woff2") {
                "font/woff2"
            } else if target_file.ends_with(".png") {
                "image/png"
            } else if target_file.ends_with(".wav") || target_file.ends_with(".WAV") {
                "audio/wav"
            } else if target_file.ends_with(".mp3") {
                "audio/mpeg"
            } else if target_file.ends_with(".json") {
                "application/json; charset=utf-8"
            } else {
                "application/octet-stream"
            };

            // 1. Try local disk path first (allows hot editing in development)
            let local_path = PathBuf::from("assets").join("ui").join(target_file);
            if local_path.exists() {
                if let Ok(bytes) = fs::read(&local_path) {
                    let len = bytes.len().to_string();
                    return wry::http::Response::builder()
                        .header("Content-Type", mime)
                        .header("Content-Length", len)
                        .header("Accept-Ranges", "bytes")
                        .header("Access-Control-Allow-Origin", "*")
                        .body(Cow::Owned(bytes))
                        .unwrap();
                }
            }

            // Fallback for direct assets folder (e.g. assets/audio)
            let direct_assets_path = PathBuf::from("assets").join(target_file);
            if direct_assets_path.exists() {
                if let Ok(bytes) = fs::read(&direct_assets_path) {
                    let len = bytes.len().to_string();
                    return wry::http::Response::builder()
                        .header("Content-Type", mime)
                        .header("Content-Length", len)
                        .header("Accept-Ranges", "bytes")
                        .header("Access-Control-Allow-Origin", "*")
                        .body(Cow::Owned(bytes))
                        .unwrap();
                }
            }

            // 2. Try next to exe
            if let Ok(exe) = env::current_exe() {
                if let Some(parent) = exe.parent() {
                    let exe_local = parent.join("assets").join("ui").join(target_file);
                    if exe_local.exists() {
                        if let Ok(bytes) = fs::read(&exe_local) {
                            let len = bytes.len().to_string();
                            return wry::http::Response::builder()
                                .header("Content-Type", mime)
                                .header("Content-Length", len)
                                .header("Accept-Ranges", "bytes")
                                .header("Access-Control-Allow-Origin", "*")
                                .body(Cow::Owned(bytes))
                                .unwrap();
                        }
                    }
                }
            }

            // 3. Fall back to embedded assets bundled into the binary
            if let Some(asset) = EmbeddedAssets::get(target_file) {
                let len = asset.data.len().to_string();
                return wry::http::Response::builder()
                    .header("Content-Type", mime)
                    .header("Content-Length", len)
                    .header("Accept-Ranges", "bytes")
                    .header("Access-Control-Allow-Origin", "*")
                    .body(Cow::from(asset.data))
                    .unwrap();
            }

            wry::http::Response::builder()
                .status(wry::http::StatusCode::NOT_FOUND)
                .body(Cow::from("404 Not Found".as_bytes()))
                .unwrap()
        })
        .with_url("app://localhost/index.html")
        .with_initialization_script(&init_script)
        .with_ipc_handler(move |req: wry::http::Request<String>| {
            let msg = req.body();
            if let Ok(ipc_req) = serde_json::from_str::<IpcRequest>(msg) {
                if let Ok(mut store) = store_for_ipc.lock() {
                    let _ = handle_ipc_message(&mut store, ipc_req);
                    if allow_save {
                        let _ = store.save_atomic(&store_path_for_ipc);
                    } else {
                        eprintln!(
                            "Warning: Profile saving blocked because migration from legacy profiles failed. Legacy data preserved."
                        );
                    }
                }
            }
        })
        .build(&window)?;

    let _web_context = web_context;
    event_loop.run(move |event, _, control_flow| {
        let _ = (&_webview, &_web_context);
        *control_flow = ControlFlow::Wait;

        match event {
            Event::NewEvents(StartCause::Init) => {}
            Event::WindowEvent {
                event: WindowEvent::CloseRequested,
                ..
            } => *control_flow = ControlFlow::Exit,
            _ => (),
        }
    });
}
