use crate::model::profile::{ExerciseType, ProfileStore, SessionRecord, UserPreferences};
use serde::{Deserialize, Deserializer, Serialize};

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
            let trimmed_user = username.trim();
            if trimmed_user.is_empty() || trimmed_user.chars().count() > 32 {
                return IpcResponse::Error("Invalid username".to_string());
            }
            let validated_prefs = match preferences.validate_and_normalize() {
                Ok(p) => p,
                Err(err) => return IpcResponse::Error(err),
            };
            if let Some(profile) = store.profiles.iter_mut().find(|p| p.name == trimmed_user) {
                profile.preferences = Some(validated_prefs);
                IpcResponse::Ok(serde_json::json!({
                    "status": "updated",
                    "username": trimmed_user
                }))
            } else {
                IpcResponse::Error(format!("User '{}' not found", trimmed_user))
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
            let resolved_exercise_type = exercise_type.unwrap_or(if is_test {
                ExerciseType::Test { number: num }
            } else {
                ExerciseType::Lesson { number: num }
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
    Save(ProfileStore),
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
            let _ = tx.send(PersistenceCommand::Save(store));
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
