use std::fs;
use std::path::PathBuf;
use std::time::{SystemTime, UNIX_EPOCH};
use typing_tutor::dictations::{DictationStore, MAX_AUDIO_BYTES};
use typing_tutor::ui::window::handle_dictation_route;

fn temp_dictations_dir(name: &str) -> PathBuf {
    let nanos = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap()
        .as_nanos();
    let dir = std::env::temp_dir().join(format!("typing_tutor_route_test_{}_{}", name, nanos));
    let _ = fs::create_dir_all(&dir);
    dir
}

fn sample_wav() -> Vec<u8> {
    let mut bytes = vec![0u8; 44];
    bytes[0..4].copy_from_slice(b"RIFF");
    bytes[8..12].copy_from_slice(b"WAVE");
    bytes
}

fn build_post_body(json_str: &str, audio_bytes: &[u8]) -> Vec<u8> {
    let json_bytes = json_str.as_bytes();
    let meta_len = json_bytes.len() as u32;
    let mut body = Vec::with_capacity(4 + json_bytes.len() + audio_bytes.len());
    body.extend_from_slice(&meta_len.to_be_bytes());
    body.extend_from_slice(json_bytes);
    body.extend_from_slice(audio_bytes);
    body
}

#[test]
fn test_route_get_dictations_empty_and_populated() {
    let dir = temp_dictations_dir("get_dictations");
    let mut store = DictationStore::open(&dir).unwrap();

    let req = wry::http::Request::builder()
        .method("GET")
        .uri("app://localhost/api/dictations")
        .body(Vec::new())
        .unwrap();

    let res = handle_dictation_route(&req, Ok(&mut store)).expect("Route should handle /api/dictations");
    assert_eq!(res.status(), 200);
    assert_eq!(res.headers().get("Content-Type").unwrap(), "application/json");
    let json_text = String::from_utf8_lossy(res.body());
    assert_eq!(json_text.trim(), "[]");

    // Populate one entry
    store
        .add("Dict 1", "Sample text with ten or more characters", "english", &sample_wav())
        .unwrap();

    let res2 = handle_dictation_route(&req, Ok(&mut store)).unwrap();
    assert_eq!(res2.status(), 200);
    let json_text2 = String::from_utf8_lossy(res2.body());
    assert!(json_text2.contains("Dict 1"));

    let _ = fs::remove_dir_all(dir);
}

#[test]
fn test_route_post_dictation_success() {
    let dir = temp_dictations_dir("post_success");
    let mut store = DictationStore::open(&dir).unwrap();

    let json_meta = r#"{"title":"Audio Dictation","text":"Sample text with ten or more characters","language":"arabic"}"#;
    let body = build_post_body(json_meta, &sample_wav());

    let req = wry::http::Request::builder()
        .method("POST")
        .uri("app://localhost/api/dictations")
        .body(body)
        .unwrap();

    let res = handle_dictation_route(&req, Ok(&mut store)).unwrap();
    assert_eq!(res.status(), 201);
    assert_eq!(res.headers().get("Content-Type").unwrap(), "application/json");
    let json_text = String::from_utf8_lossy(res.body());
    assert!(json_text.contains("Audio Dictation"));
    assert_eq!(store.list().len(), 1);

    let _ = fs::remove_dir_all(dir);
}

#[test]
fn test_route_post_dictation_invalid_input() {
    let dir = temp_dictations_dir("post_invalid_input");
    let mut store = DictationStore::open(&dir).unwrap();

    // Short title
    let json_meta = r#"{"title":"a","text":"Sample text with ten or more characters","language":"arabic"}"#;
    let body = build_post_body(json_meta, &sample_wav());

    let req = wry::http::Request::builder()
        .method("POST")
        .uri("app://localhost/api/dictations")
        .body(body)
        .unwrap();

    let res = handle_dictation_route(&req, Ok(&mut store)).unwrap();
    assert_eq!(res.status(), 400);
    let json_text = String::from_utf8_lossy(res.body());
    assert!(json_text.contains("error"));

    let _ = fs::remove_dir_all(dir);
}

#[test]
fn test_route_post_dictation_too_large() {
    let dir = temp_dictations_dir("post_too_large");
    let mut store = DictationStore::open(&dir).unwrap();

    let json_meta = r#"{"title":"Audio Dictation","text":"Sample text with ten or more characters","language":"english"}"#;
    let mut large_audio = vec![0u8; 1024];
    large_audio[0..4].copy_from_slice(b"RIFF");
    large_audio[8..12].copy_from_slice(b"WAVE");
    large_audio.resize((MAX_AUDIO_BYTES + 1) as usize, 0);

    let body = build_post_body(json_meta, &large_audio);

    let req = wry::http::Request::builder()
        .method("POST")
        .uri("app://localhost/api/dictations")
        .body(body)
        .unwrap();

    let res = handle_dictation_route(&req, Ok(&mut store)).unwrap();
    assert_eq!(res.status(), 413);
    let json_text = String::from_utf8_lossy(res.body());
    assert!(json_text.contains("error"));

    let _ = fs::remove_dir_all(dir);
}

#[test]
fn test_route_post_dictation_unsupported_audio() {
    let dir = temp_dictations_dir("post_unsupported");
    let mut store = DictationStore::open(&dir).unwrap();

    let json_meta = r#"{"title":"Audio Dictation","text":"Sample text with ten or more characters","language":"english"}"#;
    let body = build_post_body(json_meta, b"NOT AUDIO AT ALL");

    let req = wry::http::Request::builder()
        .method("POST")
        .uri("app://localhost/api/dictations")
        .body(body)
        .unwrap();

    let res = handle_dictation_route(&req, Ok(&mut store)).unwrap();
    assert_eq!(res.status(), 400);
    let json_text = String::from_utf8_lossy(res.body());
    assert!(json_text.contains("Unsupported audio format"));

    let _ = fs::remove_dir_all(dir);
}

#[test]
fn test_route_post_dictation_body_too_short() {
    let dir = temp_dictations_dir("body_short");
    let mut store = DictationStore::open(&dir).unwrap();

    let req = wry::http::Request::builder()
        .method("POST")
        .uri("app://localhost/api/dictations")
        .body(vec![0x00, 0x01]) // only 2 bytes
        .unwrap();

    let res = handle_dictation_route(&req, Ok(&mut store)).unwrap();
    assert_eq!(res.status(), 400);

    let _ = fs::remove_dir_all(dir);
}

#[test]
fn test_route_post_dictation_meta_len_zero() {
    let dir = temp_dictations_dir("meta_zero");
    let mut store = DictationStore::open(&dir).unwrap();

    let req = wry::http::Request::builder()
        .method("POST")
        .uri("app://localhost/api/dictations")
        .body(vec![0x00, 0x00, 0x00, 0x00]) // meta_len = 0
        .unwrap();

    let res = handle_dictation_route(&req, Ok(&mut store)).unwrap();
    assert_eq!(res.status(), 400);

    let _ = fs::remove_dir_all(dir);
}

#[test]
fn test_route_post_dictation_meta_len_exceeds_64k() {
    let dir = temp_dictations_dir("meta_huge");
    let mut store = DictationStore::open(&dir).unwrap();

    let mut body = vec![0x00, 0x02, 0x00, 0x00]; // meta_len = 131072 (> 64 KiB)
    body.resize(131080, 0);

    let req = wry::http::Request::builder()
        .method("POST")
        .uri("app://localhost/api/dictations")
        .body(body)
        .unwrap();

    let res = handle_dictation_route(&req, Ok(&mut store)).unwrap();
    assert_eq!(res.status(), 400);

    let _ = fs::remove_dir_all(dir);
}

#[test]
fn test_route_post_dictation_truncated_body() {
    let dir = temp_dictations_dir("meta_truncated");
    let mut store = DictationStore::open(&dir).unwrap();

    let meta_len: u32 = 100;
    let mut body = Vec::new();
    body.extend_from_slice(&meta_len.to_be_bytes());
    body.extend_from_slice(b"only 15 bytes");

    let req = wry::http::Request::builder()
        .method("POST")
        .uri("app://localhost/api/dictations")
        .body(body)
        .unwrap();

    let res = handle_dictation_route(&req, Ok(&mut store)).unwrap();
    assert_eq!(res.status(), 400);

    let _ = fs::remove_dir_all(dir);
}

#[test]
fn test_route_post_dictation_invalid_json_meta() {
    let dir = temp_dictations_dir("invalid_json");
    let mut store = DictationStore::open(&dir).unwrap();

    let body = build_post_body("NOT VALID JSON", &sample_wav());

    let req = wry::http::Request::builder()
        .method("POST")
        .uri("app://localhost/api/dictations")
        .body(body)
        .unwrap();

    let res = handle_dictation_route(&req, Ok(&mut store)).unwrap();
    assert_eq!(res.status(), 400);

    let _ = fs::remove_dir_all(dir);
}

#[test]
fn test_route_delete_dictation_success_and_not_found() {
    let dir = temp_dictations_dir("route_delete");
    let mut store = DictationStore::open(&dir).unwrap();
    let entry = store
        .add("Dict To Delete", "Sample text with ten or more characters", "english", &sample_wav())
        .unwrap();

    // Delete existing
    let req = wry::http::Request::builder()
        .method("DELETE")
        .uri(format!("app://localhost/api/dictations/{}", entry.id))
        .body(Vec::new())
        .unwrap();

    let res = handle_dictation_route(&req, Ok(&mut store)).unwrap();
    assert_eq!(res.status(), 200);
    assert_eq!(store.list().len(), 0);

    // Delete unknown
    let req2 = wry::http::Request::builder()
        .method("DELETE")
        .uri("app://localhost/api/dictations/non_existent_id")
        .body(Vec::new())
        .unwrap();

    let res2 = handle_dictation_route(&req2, Ok(&mut store)).unwrap();
    assert_eq!(res2.status(), 404);

    let _ = fs::remove_dir_all(dir);
}

#[test]
fn test_route_get_audio_stream_success_and_not_found() {
    let dir = temp_dictations_dir("route_audio");
    let mut store = DictationStore::open(&dir).unwrap();
    let wav_data = sample_wav();
    let entry = store
        .add("Audio Stream", "Sample text with ten or more characters", "english", &wav_data)
        .unwrap();

    // GET audio for existing entry
    let req = wry::http::Request::builder()
        .method("GET")
        .uri(format!("app://localhost/api/dictations/{}/audio", entry.id))
        .body(Vec::new())
        .unwrap();

    let res = handle_dictation_route(&req, Ok(&mut store)).unwrap();
    assert_eq!(res.status(), 200);
    assert_eq!(res.headers().get("Content-Type").unwrap(), "audio/wav");
    assert_eq!(res.body().as_ref(), wav_data.as_slice());

    // GET audio for unknown entry
    let req2 = wry::http::Request::builder()
        .method("GET")
        .uri("app://localhost/api/dictations/unknown_id/audio")
        .body(Vec::new())
        .unwrap();

    let res2 = handle_dictation_route(&req2, Ok(&mut store)).unwrap();
    assert_eq!(res2.status(), 404);

    let _ = fs::remove_dir_all(dir);
}

#[test]
fn test_route_unknown_api_path_returns_404() {
    let dir = temp_dictations_dir("unknown_api");
    let mut store = DictationStore::open(&dir).unwrap();

    let req = wry::http::Request::builder()
        .method("GET")
        .uri("app://localhost/api/unknown")
        .body(Vec::new())
        .unwrap();

    let res = handle_dictation_route(&req, Ok(&mut store)).unwrap();
    assert_eq!(res.status(), 404);

    let _ = fs::remove_dir_all(dir);
}

#[test]
fn test_route_unsupported_method_returns_405() {
    let dir = temp_dictations_dir("unsupported_method");
    let mut store = DictationStore::open(&dir).unwrap();

    let req = wry::http::Request::builder()
        .method("PUT")
        .uri("app://localhost/api/dictations")
        .body(Vec::new())
        .unwrap();

    let res = handle_dictation_route(&req, Ok(&mut store)).unwrap();
    assert_eq!(res.status(), 405);

    let _ = fs::remove_dir_all(dir);
}

#[test]
fn test_route_server_error_when_store_fails() {
    let req = wry::http::Request::builder()
        .method("GET")
        .uri("app://localhost/api/dictations")
        .body(Vec::new())
        .unwrap();

    let res = handle_dictation_route(&req, Err("Dictation store failed to initialize")).unwrap();
    assert_eq!(res.status(), 500);
    let json_text = String::from_utf8_lossy(res.body());
    assert!(json_text.contains("Dictation store failed to initialize"));
}

#[cfg(windows)]
use std::os::windows::fs::OpenOptionsExt;
#[cfg(windows)]
const FILE_SHARE_READ: u32 = 1;

#[test]
fn test_route_read_only_store_returns_500_json() {
    let dir = temp_dictations_dir("route_ro");
    let index_file = dir.join("index.json");
    fs::write(&index_file, "NOT_VALID_JSON{{{").unwrap();

    #[cfg(windows)]
    let _locked = fs::OpenOptions::new()
        .read(true)
        .share_mode(FILE_SHARE_READ)
        .open(&index_file)
        .expect("Lock index.json");

    let mut store = DictationStore::open(&dir).unwrap();
    assert!(store.is_read_only());

    // POST should return 500
    let json_meta = r#"{"title":"RO Test","text":"Sample text with ten or more characters","language":"arabic"}"#;
    let body = build_post_body(json_meta, &sample_wav());
    let req_post = wry::http::Request::builder()
        .method("POST")
        .uri("app://localhost/api/dictations")
        .body(body)
        .unwrap();

    let res_post = handle_dictation_route(&req_post, Ok(&mut store)).unwrap();
    assert_eq!(res_post.status(), 500);
    let post_json: serde_json::Value = serde_json::from_slice(res_post.body()).expect("Must be valid JSON");
    assert!(post_json.get("error").is_some());
    let err_str = post_json["error"].as_str().unwrap();
    assert!(err_str.contains("read-only"));

    // DELETE should return 500
    let req_del = wry::http::Request::builder()
        .method("DELETE")
        .uri("app://localhost/api/dictations/some_id")
        .body(Vec::new())
        .unwrap();

    let res_del = handle_dictation_route(&req_del, Ok(&mut store)).unwrap();
    assert_eq!(res_del.status(), 500);
    let del_json: serde_json::Value = serde_json::from_slice(res_del.body()).expect("Must be valid JSON");
    assert!(del_json.get("error").is_some());
    let del_err_str = del_json["error"].as_str().unwrap();
    assert!(del_err_str.contains("read-only"));

    #[cfg(windows)]
    drop(_locked);
    let _ = fs::remove_dir_all(dir);
}

#[test]
fn test_route_no_cors_headers_and_options_returns_405() {
    let dir = temp_dictations_dir("route_no_cors");
    let mut store = DictationStore::open(&dir).unwrap();

    let req_get = wry::http::Request::builder()
        .method("GET")
        .uri("app://localhost/api/dictations")
        .body(Vec::new())
        .unwrap();

    let res_get = handle_dictation_route(&req_get, Ok(&mut store)).unwrap();
    assert_eq!(res_get.status(), 200);
    assert!(
        res_get.headers().get("Access-Control-Allow-Origin").is_none(),
        "Must NOT have Access-Control-Allow-Origin header"
    );

    // OPTIONS preflight is removed and should return 405 Method Not Allowed
    let req_options = wry::http::Request::builder()
        .method("OPTIONS")
        .uri("app://localhost/api/dictations")
        .body(Vec::new())
        .unwrap();

    let res_options = handle_dictation_route(&req_options, Ok(&mut store)).unwrap();
    assert_eq!(res_options.status(), 405);

    let _ = fs::remove_dir_all(dir);
}

#[test]
fn test_route_errors_are_valid_json_with_special_chars() {
    let dir = temp_dictations_dir("route_json_escape");
    let mut store = DictationStore::open(&dir).unwrap();

    // Invalid input error with quotes or backslashes
    let json_meta = r#"{"title":"a","text":"Sample text with ten or more characters","language":"arabic"}"#;
    let body = build_post_body(json_meta, &sample_wav());
    let req = wry::http::Request::builder()
        .method("POST")
        .uri("app://localhost/api/dictations")
        .body(body)
        .unwrap();

    let res = handle_dictation_route(&req, Ok(&mut store)).unwrap();
    assert_eq!(res.status(), 400);

    let parsed: serde_json::Value = serde_json::from_slice(res.body()).expect("Response must parse as valid JSON");
    assert!(parsed.get("error").is_some());

    let _ = fs::remove_dir_all(dir);
}

#[test]
fn test_route_get_audio_supports_http_range_206_and_416() {
    let dir = temp_dictations_dir("route_range");
    let mut store = DictationStore::open(&dir).unwrap();

    let mut wav = vec![0u8; 64];
    wav[0..4].copy_from_slice(b"RIFF");
    wav[8..12].copy_from_slice(b"WAVE");
    for (i, b) in wav[12..].iter_mut().enumerate() {
        *b = (i as u8).wrapping_add(1);
    }

    let entry = store
        .add("Range Route", "Sample text with ten or more characters", "english", &wav)
        .unwrap();

    // 1. Explicit closed byte range 12-19
    let req_part = wry::http::Request::builder()
        .method("GET")
        .uri(format!("app://localhost/api/dictations/{}/audio", entry.id))
        .header("Range", "bytes=12-19")
        .body(Vec::new())
        .unwrap();
    let res_part = handle_dictation_route(&req_part, Ok(&mut store)).unwrap();
    assert_eq!(res_part.status(), 206);
    assert_eq!(res_part.headers().get("Content-Range").unwrap(), "bytes 12-19/64");
    assert_eq!(res_part.headers().get("Content-Length").unwrap(), "8");
    assert_eq!(res_part.body().as_ref(), &wav[12..20]);

    // 2. Open-ended range 50-
    let req_tail = wry::http::Request::builder()
        .method("GET")
        .uri(format!("app://localhost/api/dictations/{}/audio", entry.id))
        .header("Range", "bytes=50-")
        .body(Vec::new())
        .unwrap();
    let res_tail = handle_dictation_route(&req_tail, Ok(&mut store)).unwrap();
    assert_eq!(res_tail.status(), 206);
    assert_eq!(res_tail.headers().get("Content-Range").unwrap(), "bytes 50-63/64");
    assert_eq!(res_tail.body().as_ref(), &wav[50..64]);

    // 3. Suffix range -6
    let req_suffix = wry::http::Request::builder()
        .method("GET")
        .uri(format!("app://localhost/api/dictations/{}/audio", entry.id))
        .header("Range", "bytes=-6")
        .body(Vec::new())
        .unwrap();
    let res_suffix = handle_dictation_route(&req_suffix, Ok(&mut store)).unwrap();
    assert_eq!(res_suffix.status(), 206);
    assert_eq!(res_suffix.headers().get("Content-Range").unwrap(), "bytes 58-63/64");
    assert_eq!(res_suffix.body().as_ref(), &wav[58..64]);

    // 4. Out-of-bounds range -> 416 Range Not Satisfiable
    let req_oob = wry::http::Request::builder()
        .method("GET")
        .uri(format!("app://localhost/api/dictations/{}/audio", entry.id))
        .header("Range", "bytes=100-200")
        .body(Vec::new())
        .unwrap();
    let res_oob = handle_dictation_route(&req_oob, Ok(&mut store)).unwrap();
    assert_eq!(res_oob.status(), 416);
    assert_eq!(res_oob.headers().get("Content-Range").unwrap(), "bytes */64");

    let _ = fs::remove_dir_all(dir);
}

