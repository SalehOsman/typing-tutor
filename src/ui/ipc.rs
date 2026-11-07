use crate::model::profile::{ExerciseType, ProfileStore, SessionRecord};
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(tag = "action", content = "payload")]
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
    SaveSessionResult {
        #[serde(default)]
        lesson_id: Option<u32>,
        #[serde(default)]
        lesson_title: Option<String>,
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
        IpcRequest::SaveSessionResult {
            lesson_id,
            lesson_title,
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
            let record = SessionRecord {
                exercise_type: if is_test {
                    ExerciseType::Test { number: num }
                } else {
                    ExerciseType::Lesson { number: num }
                },
                date_iso: date.clone(),
                timestamp: Some(date),
                lesson_id: stored_id,
                lesson_title: title,
                duration_secs: duration_seconds,
                gross_wpm: wpm,
                net_wpm,
                accuracy,
                error_count: errors,
            };
            store.record_active_session(record);
            IpcResponse::Ok(serde_json::json!({
                "saved": true,
                "active_user": store.active_user,
                "total_records": store.get_active_profile().map(|p| p.history.len()).unwrap_or(0)
            }))
        }
    }
}
