use crate::dictations::DictationStore;
use crate::model::profile::{
    AppSettings, CustomArticle, ExerciseType, ProfileStore, SessionRecord, UserPreferences,
    UserProfile,
};
use serde::{Deserialize, Deserializer, Serialize};
use std::borrow::Cow;
use std::collections::BTreeMap;
use std::sync::atomic::AtomicBool;

fn deserialize_strict_preferences<'de, D>(deserializer: D) -> Result<UserPreferences, D::Error>
where
    D: Deserializer<'de>,
{
    #[derive(Deserialize)]
    #[serde(deny_unknown_fields)]
    struct StrictUserPreferencesInput {
        #[serde(default = "default_pref_training_language")]
        training_language: String,
        #[serde(default = "default_pref_font_family")]
        font_family: String,
        #[serde(default = "default_pref_font_size")]
        font_size: u32,
        #[serde(default = "default_pref_sound_theme")]
        sound_theme: String,
        #[serde(default = "default_pref_sound_enabled")]
        sound_enabled: bool,
    }

    fn default_pref_training_language() -> String {
        "arabic".to_string()
    }
    fn default_pref_font_family() -> String {
        "Cairo".to_string()
    }
    fn default_pref_font_size() -> u32 {
        24
    }
    fn default_pref_sound_theme() -> String {
        "mechanical".to_string()
    }
    fn default_pref_sound_enabled() -> bool {
        true
    }

    let raw = StrictUserPreferencesInput::deserialize(deserializer)?;
    Ok(UserPreferences {
        training_language: raw.training_language,
        font_family: raw.font_family,
        font_size: raw.font_size,
        sound_theme: raw.sound_theme,
        sound_enabled: raw.sound_enabled,
    })
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(tag = "action", content = "payload", deny_unknown_fields)]
pub enum IpcRequest {
    GetStore,
    CreateUser {
        name: String,
        #[serde(default = "default_level")]
        level: String,
        #[serde(default = "default_target_wpm")]
        target_wpm: u32,
        #[serde(default = "default_language")]
        language: String,
    },
    SwitchUser {
        name: String,
    },
    DeleteUser {
        name: String,
    },
    UpdatePreferences {
        username: String,
        #[serde(deserialize_with = "deserialize_strict_preferences")]
        preferences: UserPreferences,
    },
    UpdateAppSettings {
        #[serde(default)]
        theme: Option<String>,
        #[serde(default)]
        ui_language: Option<String>,
        #[serde(default)]
        font_ar: Option<String>,
        #[serde(default)]
        font_en: Option<String>,
        #[serde(default)]
        sound_theme: Option<String>,
        #[serde(default)]
        pace_racer_visible: Option<bool>,
        #[serde(default)]
        auto_next: Option<bool>,
        #[serde(default)]
        show_sample_dictations: Option<bool>,
        #[serde(default)]
        dictation_speed: Option<f64>,
    },
    SaveCustomArticle {
        id: String,
        #[serde(default)]
        category: String,
        title: String,
        text: String,
        #[serde(default, rename = "createdAt", alias = "created_at")]
        created_at: String,
    },
    DeleteCustomArticle {
        id: String,
    },
    MigrateCustomArticles {
        articles: Vec<CustomArticle>,
    },
    UpdateWeakKeys {
        username: String,
        mistakes: BTreeMap<String, u32>,
        #[serde(default)]
        merge: bool,
    },
    UpdateWordsWarHighScore {
        username: String,
        tier: String,
        score: u32,
    },
    SaveSessionResult {
        #[serde(default)]
        target_user: Option<String>,
        #[serde(default)]
        exercise_type: Option<ExerciseType>,
        #[serde(default)]
        lesson_id: Option<u32>,
        #[serde(default)]
        lesson_title: Option<String>,
        #[serde(default)]
        language: Option<String>,
        #[serde(default)]
        date_iso: Option<String>,
        wpm: f64,
        net_wpm: f64,
        accuracy: f64,
        errors: usize,
        duration_seconds: f64,
        is_test: bool,
    },
}

fn default_level() -> String {
    "مبتدئ".to_string()
}
fn default_target_wpm() -> u32 {
    30
}
fn default_language() -> String {
    "arabic".to_string()
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(tag = "status", content = "data")]
pub enum IpcResponse {
    Ok(serde_json::Value),
    Error(String),
}

pub fn format_save_status_json(last_error: Option<&str>) -> String {
    match last_error {
        Some(err) => serde_json::json!({
            "ok": false,
            "error": err
        })
        .to_string(),
        None => serde_json::json!({
            "ok": true,
            "error": serde_json::Value::Null
        })
        .to_string(),
    }
}

use crate::storage::current_timestamp_iso;

const MAX_CUSTOM_ARTICLES: usize = 500;
const MAX_WEAK_KEYS_PER_PROFILE: usize = 200;

fn find_user_mut<'a>(
    store: &'a mut ProfileStore,
    username: &str,
) -> Result<&'a mut UserProfile, String> {
    let trimmed = username.trim();
    if trimmed.is_empty() || trimmed.chars().count() > 32 {
        return Err("Invalid username".to_string());
    }
    store
        .profiles
        .iter_mut()
        .find(|p| p.name == trimmed)
        .ok_or_else(|| format!("User '{}' not found", trimmed))
}

fn normalize_custom_article(article: CustomArticle) -> Result<CustomArticle, String> {
    let id = article.id.trim();
    if id.is_empty() || id.chars().count() > 64 || id.chars().any(|c| c.is_control()) {
        return Err("Invalid article id".to_string());
    }
    let title = article.title.trim();
    let title_len = title.chars().count();
    if !(2..=200).contains(&title_len) {
        return Err("Article title must be between 2 and 200 characters".to_string());
    }
    let text = article.text.trim();
    let text_len = text.chars().count();
    if text_len == 0 || text_len > 100_000 {
        return Err("Article text must be between 1 and 100000 characters".to_string());
    }
    let category = article.category.trim();
    if category.chars().count() > 64 || category.chars().any(|c| c.is_control()) {
        return Err("Invalid article category".to_string());
    }
    Ok(CustomArticle {
        id: id.to_string(),
        category: category.to_string(),
        title: title.to_string(),
        text: text.to_string(),
        created_at: article.created_at.trim().chars().take(64).collect(),
    })
}

fn enforce_weak_keys_cap(map: &mut BTreeMap<String, u32>) {
    while map.len() > MAX_WEAK_KEYS_PER_PROFILE {
        if let Some(lowest_key) = map
            .iter()
            .min_by_key(|&(_, count)| *count)
            .map(|(k, _)| k.clone())
        {
            map.remove(&lowest_key);
        } else {
            break;
        }
    }
}

pub fn handle_ipc_message(store: &mut ProfileStore, req: IpcRequest) -> IpcResponse {
    match req {
        IpcRequest::GetStore => match serde_json::to_value(&store) {
            Ok(v) => IpcResponse::Ok(v),
            Err(e) => IpcResponse::Error(e.to_string()),
        },
        IpcRequest::CreateUser {
            name,
            level,
            target_wpm,
            language,
        } => match store.add_user(&name, &level, target_wpm, &language) {
            Ok(_) => {
                store.switch_user(&name);
                match serde_json::to_value(&store) {
                    Ok(v) => IpcResponse::Ok(v),
                    Err(e) => IpcResponse::Error(e.to_string()),
                }
            }
            Err(e) => IpcResponse::Error(e.to_string()),
        },
        IpcRequest::SwitchUser { name } => {
            if store.switch_user(&name) {
                match serde_json::to_value(&store) {
                    Ok(v) => IpcResponse::Ok(v),
                    Err(e) => IpcResponse::Error(e.to_string()),
                }
            } else {
                IpcResponse::Error("المستخدم غير موجود".to_string())
            }
        }
        IpcRequest::DeleteUser { name } => match store.delete_user(&name) {
            Ok(_) => match serde_json::to_value(&store) {
                Ok(v) => IpcResponse::Ok(v),
                Err(e) => IpcResponse::Error(e.to_string()),
            },
            Err(e) => IpcResponse::Error(e.to_string()),
        },
        IpcRequest::UpdatePreferences { username, preferences } => {
            let validated_prefs = match preferences.validate_and_normalize() {
                Ok(p) => p,
                Err(err) => return IpcResponse::Error(err),
            };
            match find_user_mut(store, &username) {
                Ok(profile) => {
                    let saved_name = profile.name.clone();
                    profile.preferences = Some(validated_prefs);
                    IpcResponse::Ok(serde_json::json!({
                        "status": "updated",
                        "username": saved_name
                    }))
                }
                Err(err) => IpcResponse::Error(err),
            }
        }
        IpcRequest::UpdateAppSettings {
            theme,
            ui_language,
            font_ar,
            font_en,
            sound_theme,
            pace_racer_visible,
            auto_next,
            show_sample_dictations,
            dictation_speed,
        } => {
            let patch = AppSettings {
                theme,
                ui_language,
                font_ar,
                font_en,
                sound_theme,
                pace_racer_visible,
                auto_next,
                show_sample_dictations,
                dictation_speed,
            };
            match store.app_settings.validate_and_merge(patch) {
                Ok(()) => IpcResponse::Ok(serde_json::json!({
                    "status": "updated",
                    "app_settings": store.app_settings
                })),
                Err(err) => IpcResponse::Error(err),
            }
        }
        IpcRequest::SaveCustomArticle {
            id,
            category,
            title,
            text,
            created_at,
        } => {
            let article = match normalize_custom_article(CustomArticle {
                id,
                category,
                title,
                text,
                created_at,
            }) {
                Ok(a) => a,
                Err(err) => return IpcResponse::Error(err),
            };
            let saved_id = article.id.clone();
            if let Some(existing) = store.custom_articles.iter_mut().find(|a| a.id == saved_id) {
                *existing = article;
            } else {
                if store.custom_articles.len() >= MAX_CUSTOM_ARTICLES {
                    return IpcResponse::Error("Maximum custom articles limit reached".to_string());
                }
                store.custom_articles.insert(0, article);
            }
            IpcResponse::Ok(serde_json::json!({
                "status": "saved",
                "id": saved_id,
                "total": store.custom_articles.len()
            }))
        }
        IpcRequest::DeleteCustomArticle { id } => {
            let trimmed = id.trim();
            if trimmed.is_empty() || trimmed.chars().count() > 64 {
                return IpcResponse::Error("Invalid article id".to_string());
            }
            let before = store.custom_articles.len();
            store.custom_articles.retain(|a| a.id != trimmed);
            IpcResponse::Ok(serde_json::json!({
                "status": "deleted",
                "id": trimmed,
                "removed": before != store.custom_articles.len(),
                "total": store.custom_articles.len()
            }))
        }
        IpcRequest::MigrateCustomArticles { articles } => {
            let mut added = 0usize;
            for raw in articles {
                if store.custom_articles.len() >= MAX_CUSTOM_ARTICLES {
                    break;
                }
                if let Ok(norm) = normalize_custom_article(raw)
                    && !store.custom_articles.iter().any(|a| a.id == norm.id)
                {
                    store.custom_articles.push(norm);
                    added += 1;
                }
            }
            IpcResponse::Ok(serde_json::json!({
                "status": "migrated",
                "added": added,
                "total": store.custom_articles.len()
            }))
        }
        IpcRequest::UpdateWeakKeys {
            username,
            mistakes,
            merge,
        } => {
            let mut validated = BTreeMap::new();
            for (k, count) in mistakes {
                if k.is_empty() || k.chars().count() > 16 || k.chars().any(|c| c.is_control()) {
                    return IpcResponse::Error("Invalid weak key entry".to_string());
                }
                if count > 0 {
                    validated.insert(k, count);
                }
            }
            match find_user_mut(store, &username) {
                Ok(profile) => {
                    if merge {
                        for (k, count) in validated {
                            profile
                                .weak_keys
                                .entry(k)
                                .and_modify(|c| *c = c.saturating_add(count))
                                .or_insert(count);
                        }
                    } else {
                        profile.weak_keys = validated;
                    }
                    enforce_weak_keys_cap(&mut profile.weak_keys);
                    IpcResponse::Ok(serde_json::json!({
                        "status": "updated",
                        "count": profile.weak_keys.len()
                    }))
                }
                Err(err) => IpcResponse::Error(err),
            }
        }
        IpcRequest::UpdateWordsWarHighScore {
            username,
            tier,
            score,
        } => {
            let norm_tier = tier.trim().to_ascii_lowercase();
            if !matches!(norm_tier.as_str(), "beginner" | "intermediate" | "pro") {
                return IpcResponse::Error(format!("Unsupported Words War tier: {}", tier));
            }
            match find_user_mut(store, &username) {
                Ok(profile) => {
                    let best = profile
                        .words_war_high_scores
                        .entry(norm_tier.clone())
                        .and_modify(|prev| {
                            if score > *prev {
                                *prev = score;
                            }
                        })
                        .or_insert(score);
                    IpcResponse::Ok(serde_json::json!({
                        "status": "updated",
                        "tier": norm_tier,
                        "high_score": *best
                    }))
                }
                Err(err) => IpcResponse::Error(err),
            }
        }
        IpcRequest::SaveSessionResult {
            target_user,
            exercise_type,
            lesson_id,
            lesson_title,
            language,
            date_iso,
            wpm,
            net_wpm,
            accuracy,
            errors,
            duration_seconds,
            is_test,
        } => {
            let (num, stored_id) = match lesson_id {
                Some(id) => (id, Some(id)),
                None => (0, None),
            };
            let date = date_iso.unwrap_or_else(current_timestamp_iso);
            let title = lesson_title;
            let norm_lang = language.and_then(|l| {
                let trimmed = l.trim().to_ascii_lowercase();
                if trimmed.is_empty() {
                    None
                } else {
                    Some(trimmed)
                }
            });
            if let Some(ExerciseType::Lesson { exercise: Some(ex), .. }) = &exercise_type
                && !(1..=5).contains(ex)
            {
                return IpcResponse::Error(format!(
                    "Invalid lesson exercise index: {} (expected 1..=5)",
                    ex
                ));
            }
            let resolved_exercise_type = exercise_type.unwrap_or(if is_test {
                ExerciseType::Test { number: num }
            } else {
                ExerciseType::Lesson {
                    number: num,
                    exercise: None,
                }
            });
            let record = SessionRecord {
                exercise_type: resolved_exercise_type,
                date_iso: date.clone(),
                timestamp: Some(date),
                lesson_id: stored_id,
                lesson_title: title,
                language: norm_lang,
                duration_secs: duration_seconds,
                gross_wpm: wpm,
                net_wpm,
                accuracy,
                error_count: errors,
            };
            if let Err(err) = store.try_record_user_session(target_user.as_deref(), record) {
                return IpcResponse::Error(err);
            }
            IpcResponse::Ok(serde_json::json!({
                "saved": true,
                "active_user": store.active_user,
                "total_records": store.get_active_profile().map(|p| p.history.len()).unwrap_or(0)
            }))
        }
    }
}

use std::fs::OpenOptions;
use std::io::Write;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicUsize, Ordering};
use std::sync::mpsc::{self, RecvTimeoutError, Sender};
use std::sync::{Arc, Mutex};
use std::thread::{self, JoinHandle};
use std::time::Duration;

pub fn append_log_entry(data_dir: &Path, message: &str) {
    let _ = std::fs::create_dir_all(data_dir);
    let log_path = data_dir.join("typing-tutor.log");
    if let Ok(mut f) = OpenOptions::new().create(true).append(true).open(log_path) {
        let ts = current_timestamp_iso();
        let _ = writeln!(f, "[{}] {}", ts, message);
    }
}

enum PersistenceCommand {
    Save(Box<ProfileStore>),
    Flush(Sender<()>),
    Shutdown,
}

/// Asynchronous background persistence worker that offloads `ProfileStore::save_atomic`
/// from the UI thread and coalesces rapid sequential updates into atomic disk writes.
pub struct ProfilePersistenceWorker {
    tx: Option<Sender<PersistenceCommand>>,
    handle: Option<JoinHandle<()>>,
    save_count: Arc<AtomicUsize>,
    last_save_error: Arc<Mutex<Option<String>>>,
}

impl ProfilePersistenceWorker {
    pub fn spawn(target_path: PathBuf) -> Self {
        let (tx, rx) = mpsc::channel::<PersistenceCommand>();
        let save_count = Arc::new(AtomicUsize::new(0));
        let last_save_error = Arc::new(Mutex::new(None));

        let save_count_bg = Arc::clone(&save_count);
        let last_save_error_bg = Arc::clone(&last_save_error);

        let handle = thread::spawn(move || {
            let data_dir = target_path
                .parent()
                .map(|p| p.to_path_buf())
                .unwrap_or_else(|| PathBuf::from("."));

            while let Ok(cmd) = rx.recv() {
                match cmd {
                    PersistenceCommand::Save(mut latest_store) => {
                        let mut pending_flushes = Vec::new();
                        let mut should_shutdown = false;

                        // Short coalesce window (15ms) so rapid bursts of saves are coalesced
                        // into a single atomic disk write, while Flush/Shutdown wakes immediately.
                        loop {
                            match rx.recv_timeout(Duration::from_millis(15)) {
                                Ok(PersistenceCommand::Save(newer)) => {
                                    latest_store = newer;
                                }
                                Ok(PersistenceCommand::Flush(ack)) => {
                                    pending_flushes.push(ack);
                                    while let Ok(next_cmd) = rx.try_recv() {
                                        match next_cmd {
                                            PersistenceCommand::Save(newer) => latest_store = newer,
                                            PersistenceCommand::Flush(ack2) => pending_flushes.push(ack2),
                                            PersistenceCommand::Shutdown => {
                                                should_shutdown = true;
                                                break;
                                            }
                                        }
                                    }
                                    break;
                                }
                                Ok(PersistenceCommand::Shutdown) => {
                                    should_shutdown = true;
                                    break;
                                }
                                Err(RecvTimeoutError::Timeout) | Err(RecvTimeoutError::Disconnected) => {
                                    break;
                                }
                            }
                        }

                        match latest_store.save_atomic(&target_path) {
                            Ok(()) => {
                                save_count_bg.fetch_add(1, Ordering::SeqCst);
                                if let Ok(mut guard) = last_save_error_bg.lock() {
                                    *guard = None;
                                }
                            }
                            Err(e) => {
                                let msg = format!(
                                    "Failed to save profile store atomically in background worker: {}",
                                    e
                                );
                                eprintln!("{}", msg);
                                append_log_entry(&data_dir, &msg);
                                if let Ok(mut guard) = last_save_error_bg.lock() {
                                    *guard = Some(msg);
                                }
                            }
                        }

                        for ack in pending_flushes {
                            let _ = ack.send(());
                        }
                        if should_shutdown {
                            break;
                        }
                    }
                    PersistenceCommand::Flush(ack) => {
                        let _ = ack.send(());
                    }
                    PersistenceCommand::Shutdown => break,
                }
            }
        });

        Self {
            tx: Some(tx),
            handle: Some(handle),
            save_count,
            last_save_error,
        }
    }

    pub fn enqueue_save(&self, store: ProfileStore) {
        if let Some(ref tx) = self.tx {
            let _ = tx.send(PersistenceCommand::Save(Box::new(store)));
        }
    }

    pub fn flush(&self) {
        if let Some(ref tx) = self.tx {
            let (ack_tx, ack_rx) = mpsc::channel();
            if tx.send(PersistenceCommand::Flush(ack_tx)).is_ok() {
                let _ = ack_rx.recv();
            }
        }
    }

    pub fn save_count(&self) -> usize {
        self.save_count.load(Ordering::SeqCst)
    }

    pub fn last_save_error(&self) -> Option<String> {
        self.last_save_error
            .lock()
            .ok()
            .and_then(|guard| guard.clone())
    }

    pub fn last_save_error_handle(&self) -> Arc<Mutex<Option<String>>> {
        Arc::clone(&self.last_save_error)
    }
}

impl Drop for ProfilePersistenceWorker {
    fn drop(&mut self) {
        if let Some(tx) = self.tx.take() {
            let _ = tx.send(PersistenceCommand::Shutdown);
        }
        if let Some(handle) = self.handle.take() {
            let _ = handle.join();
        }
    }
}

#[derive(Clone)]
pub enum ProfilePersistenceMode {
    Sync { profiles_path: PathBuf },
    Worker(Arc<ProfilePersistenceWorker>),
}

#[derive(Clone)]
pub struct UnifiedApiState {
    pub dictation_store: Arc<Mutex<Option<DictationStore>>>,
    pub profile_store: Arc<Mutex<ProfileStore>>,
    pub profiles_path: PathBuf,
    pub allow_save: bool,
    pub blocked_reason: &'static str,
    pub blocked_logged: Arc<AtomicBool>,
    pub last_save_error: Arc<Mutex<Option<String>>>,
    pub persistence: ProfilePersistenceMode,
}

fn json_api_response(
    status: wry::http::StatusCode,
    body: String,
) -> wry::http::Response<Cow<'static, [u8]>> {
    wry::http::Response::builder()
        .status(status)
        .header("Content-Type", "application/json; charset=utf-8")
        .body(Cow::Owned(body.into_bytes()))
        .unwrap()
}

/// Unified HTTP/IPC request router shared between desktop WebView2 (`app://`) and browser mode.
pub fn handle_unified_api_request(
    req: &wry::http::Request<Vec<u8>>,
    state: &UnifiedApiState,
) -> Option<wry::http::Response<Cow<'static, [u8]>>> {
    let path = req.uri().path();
    if !path.starts_with("/api/") {
        return None;
    }
    let method = req.method().as_str();

    if path == "/api/save-status" {
        if method != "GET" {
            return Some(json_api_response(
                wry::http::StatusCode::METHOD_NOT_ALLOWED,
                format_save_status_json(Some("Method not allowed")),
            ));
        }
        let last_err = state.last_save_error.lock().ok().and_then(|g| g.clone());
        return Some(json_api_response(
            wry::http::StatusCode::OK,
            format_save_status_json(last_err.as_deref()),
        ));
    }

    if path == "/api/profile" {
        if method != "GET" {
            return Some(json_api_response(
                wry::http::StatusCode::METHOD_NOT_ALLOWED,
                format_save_status_json(Some("Method not allowed")),
            ));
        }
        if let Ok(store) = state.profile_store.lock() {
            let json = serde_json::to_string(&*store).unwrap_or_else(|_| "{}".to_string());
            return Some(json_api_response(wry::http::StatusCode::OK, json));
        }
        return Some(json_api_response(
            wry::http::StatusCode::INTERNAL_SERVER_ERROR,
            format_save_status_json(Some("Profile store lock poisoned")),
        ));
    }

    if path == "/api/curriculum" {
        if method != "GET" {
            return Some(json_api_response(
                wry::http::StatusCode::METHOD_NOT_ALLOWED,
                format_save_status_json(Some("Method not allowed")),
            ));
        }
        match crate::ui::assets_embed::build_curriculum_bundle_json(cfg!(debug_assertions)) {
            Ok(json) => return Some(json_api_response(wry::http::StatusCode::OK, json)),
            Err(err) => {
                return Some(json_api_response(
                    wry::http::StatusCode::INTERNAL_SERVER_ERROR,
                    format_save_status_json(Some(&err)),
                ));
            }
        }
    }

    if path == "/api/ipc" {
        if method != "POST" {
            return Some(json_api_response(
                wry::http::StatusCode::METHOD_NOT_ALLOWED,
                format_save_status_json(Some("Method not allowed")),
            ));
        }
        let data_dir = state
            .profiles_path
            .parent()
            .unwrap_or_else(|| Path::new("."));
        let ipc_req = match serde_json::from_slice::<IpcRequest>(req.body()) {
            Ok(r) => r,
            Err(err) => {
                let msg = format!("Invalid IPC JSON: {}", err);
                return Some(json_api_response(
                    wry::http::StatusCode::BAD_REQUEST,
                    format_save_status_json(Some(&msg)),
                ));
            }
        };

        let Ok(mut store) = state.profile_store.lock() else {
            return Some(json_api_response(
                wry::http::StatusCode::INTERNAL_SERVER_ERROR,
                format_save_status_json(Some("Profile store lock poisoned")),
            ));
        };

        let res = handle_ipc_message(&mut store, ipc_req);
        if let IpcResponse::Error(ref err) = res {
            eprintln!("Error handling IPC message: {}", err);
            return Some(json_api_response(
                wry::http::StatusCode::OK,
                format_save_status_json(Some(err)),
            ));
        }

        if !state.allow_save {
            let msg = format!(
                "Warning: Profile saving blocked for this session because {}. User data preserved.",
                state.blocked_reason
            );
            if !state.blocked_logged.swap(true, Ordering::SeqCst) {
                eprintln!("{}", msg);
                append_log_entry(data_dir, &msg);
            }
            if let Ok(mut guard) = state.last_save_error.lock() {
                *guard = Some(msg.clone());
            }
            return Some(json_api_response(
                wry::http::StatusCode::INTERNAL_SERVER_ERROR,
                format_save_status_json(Some(&msg)),
            ));
        }

        match &state.persistence {
            ProfilePersistenceMode::Sync { profiles_path } => {
                match store.save_atomic(profiles_path) {
                    Ok(()) => {
                        if let Ok(mut guard) = state.last_save_error.lock() {
                            *guard = None;
                        }
                    }
                    Err(e) => {
                        let msg = format!("Failed to save profile store atomically: {}", e);
                        eprintln!("{}", msg);
                        append_log_entry(data_dir, &msg);
                        if let Ok(mut guard) = state.last_save_error.lock() {
                            *guard = Some(msg.clone());
                        }
                        return Some(json_api_response(
                            wry::http::StatusCode::INTERNAL_SERVER_ERROR,
                            format_save_status_json(Some(&msg)),
                        ));
                    }
                }
            }
            ProfilePersistenceMode::Worker(worker) => {
                worker.enqueue_save(store.clone());
            }
        }

        let json = serde_json::to_string(&res).unwrap_or_else(|_| "{\"ok\":true}".to_string());
        return Some(json_api_response(wry::http::StatusCode::OK, json));
    }

    let mut guard = state.dictation_store.lock();
    let store_arg = match guard {
        Ok(ref mut opt) => match opt.as_mut() {
            Some(s) => Ok(s),
            None => Err("Dictation store failed to initialize"),
        },
        Err(_) => Err("Dictation store lock poisoned"),
    };
    crate::ui::window::handle_dictation_route(req, store_arg)
}
