use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;
use std::fs;
use std::path::{Path, PathBuf};

#[derive(Debug, Clone, PartialEq)]
pub enum LoadStatus {
    LoadedValid,
    NotFound,
    RecoveredFromBakOnly,
    Corrupted {
        quarantined_as: PathBuf,
        recovered_from_bak: bool,
    },
    QuarantineFailed {
        error: String,
        recovered_from_bak: bool,
    },
    TransientIoError {
        error: String,
        recovered_from_bak: bool,
    },
}

fn sweep_stale_temp_files(dir: &Path, file_name: &str) {
    if let Ok(entries) = fs::read_dir(dir) {
        let tmp_prefix = format!(".{}.tmp.", file_name);
        let bak_tmp_prefix = format!(".{}.bak.tmp.", file_name);
        for entry in entries.filter_map(|e| e.ok()) {
            let name = entry.file_name();
            let name_str = name.to_string_lossy();
            if name_str.starts_with(&tmp_prefix) || name_str.starts_with(&bak_tmp_prefix) {
                let _ = fs::remove_file(entry.path());
            }
        }
    }
}

fn read_valid_store<P: AsRef<Path>>(path: P) -> Option<ProfileStore> {
    let content = fs::read_to_string(path).ok()?;
    let store = serde_json::from_str::<ProfileStore>(&content).ok()?;
    if !store.profiles.is_empty() {
        Some(store)
    } else {
        None
    }
}

pub const CURRENT_PROFILE_SCHEMA_VERSION: u32 = 1;

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(tag = "type")]
pub enum ExerciseType {
    Lesson {
        number: u32,
        #[serde(default, skip_serializing_if = "Option::is_none")]
        exercise: Option<u32>,
    },
    Test {
        number: u32,
    },
    Article {
        #[serde(default)]
        category: String,
        #[serde(default)]
        filename: String,
        #[serde(default)]
        title: Option<String>,
    },
    Dictation {
        id: String,
    },
    WordsWarGame {
        score: u32,
        level: u32,
    },
    WeakKeys {
        #[serde(default)]
        target_keys: Vec<String>,
    },
    #[serde(other)]
    Other,
}

#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct SessionRecord {
    pub exercise_type: ExerciseType,
    pub date_iso: String,
    #[serde(default)]
    pub timestamp: Option<String>,
    #[serde(default)]
    pub lesson_id: Option<u32>,
    #[serde(default)]
    pub lesson_title: Option<String>,
    #[serde(default)]
    pub language: Option<String>,
    pub duration_secs: f64,
    pub gross_wpm: f64,
    pub net_wpm: f64,
    pub accuracy: f64,
    pub error_count: usize,
}

impl<'de> Deserialize<'de> for SessionRecord {
    fn deserialize<D>(deserializer: D) -> Result<Self, D::Error>
    where
        D: serde::Deserializer<'de>,
    {
        #[derive(Deserialize)]
        struct RawRecord {
            exercise_type: ExerciseType,
            #[serde(default)]
            date_iso: Option<String>,
            #[serde(default)]
            timestamp: Option<String>,
            #[serde(default)]
            lesson_id: Option<u32>,
            #[serde(default)]
            lesson_title: Option<String>,
            #[serde(default)]
            language: Option<String>,
            duration_secs: f64,
            gross_wpm: f64,
            net_wpm: f64,
            accuracy: f64,
            error_count: usize,
        }

        let raw = RawRecord::deserialize(deserializer)?;
        use serde::de::Error;
        let date_iso = match (raw.date_iso, raw.timestamp.as_ref()) {
            (Some(d), _) => d,
            (None, Some(t)) => t.clone(),
            (None, None) => return Err(D::Error::missing_field("date_iso")),
        };
        let timestamp = raw.timestamp;

        Ok(SessionRecord {
            exercise_type: raw.exercise_type,
            date_iso,
            timestamp,
            lesson_id: raw.lesson_id,
            lesson_title: raw.lesson_title,
            language: raw.language,
            duration_secs: raw.duration_secs,
            gross_wpm: raw.gross_wpm,
            net_wpm: raw.net_wpm,
            accuracy: raw.accuracy,
            error_count: raw.error_count,
        })
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct OverallStats {
    pub total_sessions: usize,
    pub total_time_secs: f64,
    pub average_gross_wpm: f64,
    pub average_net_wpm: f64,
    pub average_accuracy: f64,
    pub best_net_wpm: f64,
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

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct UserPreferences {
    #[serde(default = "default_pref_training_language")]
    pub training_language: String,
    #[serde(default = "default_pref_font_family")]
    pub font_family: String,
    #[serde(default = "default_pref_font_size")]
    pub font_size: u32,
    #[serde(default = "default_pref_sound_theme")]
    pub sound_theme: String,
    #[serde(default = "default_pref_sound_enabled")]
    pub sound_enabled: bool,
}

impl Default for UserPreferences {
    fn default() -> Self {
        Self {
            training_language: default_pref_training_language(),
            font_family: default_pref_font_family(),
            font_size: default_pref_font_size(),
            sound_theme: default_pref_sound_theme(),
            sound_enabled: default_pref_sound_enabled(),
        }
    }
}

pub fn validate_font_name(raw: &str) -> Result<String, String> {
    let font = raw.trim();
    let font_len = font.chars().count();
    if font_len == 0 || font_len > 64 {
        return Err("font_family must be between 1 and 64 characters".to_string());
    }
    if font
        .chars()
        .any(|c| c.is_control() || matches!(c, ';' | '{' | '}' | '<' | '>' | '"' | '\''))
    {
        return Err("font_family contains forbidden characters".to_string());
    }
    Ok(font.to_string())
}

pub fn validate_sound_theme_name(raw: &str) -> Result<String, String> {
    let theme = raw.trim().to_ascii_lowercase();
    if !matches!(theme.as_str(), "mechanical" | "typewriter" | "soft" | "mute") {
        return Err(format!("Unsupported sound_theme: {}", raw));
    }
    Ok(theme)
}

impl UserPreferences {
    pub fn validate_and_normalize(mut self) -> Result<Self, String> {
        let lang = self.training_language.trim().to_ascii_lowercase();
        if lang != "arabic" && lang != "english" {
            return Err(format!("Unsupported training_language: {}", self.training_language));
        }
        self.training_language = lang;
        self.sound_theme = validate_sound_theme_name(&self.sound_theme)?;
        self.font_family = validate_font_name(&self.font_family)?;
        self.font_size = self.font_size.clamp(16, 42);
        Ok(self)
    }
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct CustomArticle {
    pub id: String,
    #[serde(default)]
    pub category: String,
    pub title: String,
    pub text: String,
    #[serde(default, rename = "createdAt", alias = "created_at")]
    pub created_at: String,
}

#[derive(Debug, Clone, PartialEq, Default, Serialize, Deserialize)]
pub struct AppSettings {
    #[serde(default)]
    pub theme: Option<String>,
    #[serde(default)]
    pub ui_language: Option<String>,
    #[serde(default)]
    pub font_ar: Option<String>,
    #[serde(default)]
    pub font_en: Option<String>,
    #[serde(default)]
    pub sound_theme: Option<String>,
    #[serde(default)]
    pub pace_racer_visible: Option<bool>,
    #[serde(default)]
    pub auto_next: Option<bool>,
    #[serde(default)]
    pub show_sample_dictations: Option<bool>,
    #[serde(default)]
    pub dictation_speed: Option<f64>,
}

impl AppSettings {
    pub fn validate_and_merge(&mut self, patch: AppSettings) -> Result<(), String> {
        if let Some(ref theme) = patch.theme {
            let norm = theme.trim().to_ascii_lowercase();
            if norm != "light" && norm != "dark" {
                return Err(format!("Unsupported theme: {}", theme));
            }
            self.theme = Some(norm);
        }
        if let Some(ref lang) = patch.ui_language {
            let norm = lang.trim().to_ascii_lowercase();
            if norm != "ar" && norm != "en" {
                return Err(format!("Unsupported ui_language: {}", lang));
            }
            self.ui_language = Some(norm);
        }
        if let Some(ref font) = patch.font_ar {
            self.font_ar = Some(validate_font_name(font)?);
        }
        if let Some(ref font) = patch.font_en {
            self.font_en = Some(validate_font_name(font)?);
        }
        if let Some(ref st) = patch.sound_theme {
            self.sound_theme = Some(validate_sound_theme_name(st)?);
        }
        if let Some(v) = patch.pace_racer_visible {
            self.pace_racer_visible = Some(v);
        }
        if let Some(v) = patch.auto_next {
            self.auto_next = Some(v);
        }
        if let Some(v) = patch.show_sample_dictations {
            self.show_sample_dictations = Some(v);
        }
        if let Some(spd) = patch.dictation_speed {
            if !spd.is_finite() {
                return Err("Unsupported dictation_speed".to_string());
            }
            let allowed = [1.0, 0.9, 0.8, 0.75];
            let matched = allowed
                .iter()
                .copied()
                .find(|&a| (spd - a).abs() < 1e-6)
                .ok_or_else(|| format!("Unsupported dictation_speed: {}", spd))?;
            self.dictation_speed = Some(matched);
        }
        Ok(())
    }
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct UserProfile {
    pub name: String,
    pub language: String,
    pub level: String,
    pub target_wpm: u32,
    pub completed_lessons: Vec<u32>,
    #[serde(default)]
    pub completed_lessons_by_language: BTreeMap<String, Vec<u32>>,
    pub history: Vec<SessionRecord>,
    #[serde(default)]
    pub preferences: Option<UserPreferences>,
    #[serde(default)]
    pub is_default: bool,
    #[serde(default)]
    pub weak_keys: BTreeMap<String, u32>,
    #[serde(default)]
    pub words_war_high_scores: BTreeMap<String, u32>,
}

impl UserProfile {
    pub fn new(name: &str, language: &str, level: &str, target_wpm: u32) -> Self {
        Self {
            name: name.to_string(),
            language: language.to_string(),
            level: level.to_string(),
            target_wpm,
            completed_lessons: Vec::new(),
            completed_lessons_by_language: BTreeMap::new(),
            history: Vec::new(),
            preferences: None,
            is_default: false,
            weak_keys: BTreeMap::new(),
            words_war_high_scores: BTreeMap::new(),
        }
    }

    fn normalized_primary_language(&self) -> String {
        let p = self.language.trim().to_ascii_lowercase();
        if p.is_empty() {
            "arabic".to_string()
        } else {
            p
        }
    }

    fn compute_completed_map(&self) -> BTreeMap<String, Vec<u32>> {
        let primary_lang = self.normalized_primary_language();
        let mut masks: BTreeMap<(String, u32), u8> = BTreeMap::new();
        for rec in &self.history {
            let ExerciseType::Lesson { number, exercise } = rec.exercise_type else {
                continue;
            };
            let is_real_lesson = number > 0 || rec.lesson_id == Some(0);
            let passed = rec.accuracy.is_finite() && rec.accuracy >= 95.0;
            if !is_real_lesson || !passed {
                continue;
            }
            let rec_lang = rec
                .language
                .as_deref()
                .map(|s| s.trim().to_ascii_lowercase())
                .filter(|s| !s.is_empty())
                .unwrap_or_else(|| primary_lang.clone());

            let mask = masks.entry((rec_lang, number)).or_insert(0);
            match exercise {
                Some(ex) if (1..=5).contains(&ex) => *mask |= 1u8 << (ex - 1),
                None if number < 19 => *mask |= 0b11111,
                _ => {}
            }
        }

        let mut per_lang: BTreeMap<String, Vec<u32>> = BTreeMap::new();
        for ((lang, num), mask) in masks {
            if mask == 0b11111 {
                per_lang.entry(lang).or_default().push(num);
            }
        }
        per_lang
    }

    pub fn migrate_from_v0(&mut self) {
        let primary_lang = self.normalized_primary_language();
        if self.history.is_empty() {
            self.completed_lessons.retain(|&n| n < 19);
            self.completed_lessons.sort_unstable();
            self.completed_lessons.dedup();
            for list in self.completed_lessons_by_language.values_mut() {
                list.retain(|&n| n < 19);
                list.sort_unstable();
                list.dedup();
            }
            if !self.completed_lessons.is_empty()
                && !self.completed_lessons_by_language.contains_key(&primary_lang)
            {
                self.completed_lessons_by_language
                    .insert(primary_lang, self.completed_lessons.clone());
            }
        } else {
            self.completed_lessons_by_language = self.compute_completed_map();
            self.completed_lessons = self
                .completed_lessons_by_language
                .get(&primary_lang)
                .cloned()
                .unwrap_or_default();
        }
    }

    pub fn add_record(&mut self, record: SessionRecord) {
        let affected_lang = if let ExerciseType::Lesson { number, .. } = record.exercise_type {
            let primary_lang = self.normalized_primary_language();
            let lang_key = record
                .language
                .as_deref()
                .map(|s| s.trim().to_ascii_lowercase())
                .filter(|s| !s.is_empty())
                .unwrap_or_else(|| primary_lang.clone());
            Some((lang_key, number))
        } else {
            None
        };
        self.history.push(record);

        if let Some((lang_key, number)) = affected_lang {
            let derived = self.compute_completed_map();
            if derived
                .get(&lang_key)
                .is_some_and(|list| list.contains(&number))
            {
                let lang_list = self
                    .completed_lessons_by_language
                    .entry(lang_key.clone())
                    .or_default();
                if !lang_list.contains(&number) {
                    lang_list.push(number);
                    lang_list.sort_unstable();
                }

                if lang_key == self.normalized_primary_language()
                    && !self.completed_lessons.contains(&number)
                {
                    self.completed_lessons.push(number);
                    self.completed_lessons.sort_unstable();
                }
            }
        }
    }

    pub fn completed_lessons_for(&self, language: &str) -> Vec<u32> {
        let norm_lang = language.trim().to_ascii_lowercase();
        if let Some(list) = self.completed_lessons_by_language.get(&norm_lang) {
            return list.clone();
        }
        self.compute_completed_map()
            .remove(&norm_lang)
            .unwrap_or_default()
    }

    pub fn is_lesson_completed(&self, language: &str, number: u32) -> bool {
        self.completed_lessons_for(language).contains(&number)
    }

    pub fn calculate_overall_stats(&self) -> OverallStats {
        let total = self.history.len();
        if total == 0 {
            return OverallStats {
                total_sessions: 0,
                total_time_secs: 0.0,
                average_gross_wpm: 0.0,
                average_net_wpm: 0.0,
                average_accuracy: 100.0,
                best_net_wpm: 0.0,
            };
        }

        let mut sum_gross = 0.0;
        let mut sum_net = 0.0;
        let mut sum_acc = 0.0;
        let mut sum_time = 0.0;
        let mut best_net: f64 = 0.0;

        for r in &self.history {
            sum_gross += r.gross_wpm;
            sum_net += r.net_wpm;
            sum_acc += r.accuracy;
            sum_time += r.duration_secs;
            if r.net_wpm > best_net {
                best_net = r.net_wpm;
            }
        }

        OverallStats {
            total_sessions: total,
            total_time_secs: sum_time,
            average_gross_wpm: sum_gross / total as f64,
            average_net_wpm: sum_net / total as f64,
            average_accuracy: sum_acc / total as f64,
            best_net_wpm: best_net,
        }
    }

    pub fn save_to_file<P: AsRef<Path>>(&self, path: P) -> std::io::Result<()> {
        let json = serde_json::to_string_pretty(self).map_err(std::io::Error::other)?;
        if let Some(parent) = path.as_ref().parent() {
            fs::create_dir_all(parent)?;
        }
        fs::write(path, json)
    }

    pub fn load_from_file<P: AsRef<Path>>(path: P) -> std::io::Result<Self> {
        let content = fs::read_to_string(path)?;
        let profile = serde_json::from_str(&content)
            .map_err(|e| std::io::Error::new(std::io::ErrorKind::InvalidData, e))?;
        Ok(profile)
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ProfileStore {
    #[serde(default)]
    pub schema_version: u32,
    pub active_user: String,
    pub profiles: Vec<UserProfile>,
    #[serde(default)]
    pub custom_articles: Vec<CustomArticle>,
    #[serde(default)]
    pub app_settings: AppSettings,
}

impl ProfileStore {
    pub fn new() -> Self {
        let mut default_profile = UserProfile::new("المتدرب", "arabic", "مبتدئ", 30);
        default_profile.is_default = true;
        Self {
            schema_version: CURRENT_PROFILE_SCHEMA_VERSION,
            active_user: default_profile.name.clone(),
            profiles: vec![default_profile],
            custom_articles: Vec::new(),
            app_settings: AppSettings::default(),
        }
    }

    /// Migrates v0 profile histories to schema v1 (5-exercise model + legacy Lesson 19 scrub).
    pub fn migrate_if_needed(&mut self) -> bool {
        if self.schema_version >= CURRENT_PROFILE_SCHEMA_VERSION {
            return false;
        }
        for profile in &mut self.profiles {
            profile.migrate_from_v0();
        }
        self.schema_version = CURRENT_PROFILE_SCHEMA_VERSION;
        true
    }

    pub fn load_or_create<P: AsRef<Path>>(path: P) -> Self {
        let path_ref = path.as_ref();
        let store = Self::load_or_default(path_ref);
        let _ = store.save_atomic(path_ref);
        store
    }

    pub fn load_or_default_with_status<P: AsRef<Path>>(path: P) -> (Self, LoadStatus) {
        let (mut store, status) = Self::load_or_default_with_status_raw(path);
        store.migrate_if_needed();
        (store, status)
    }

    /// Loads a ProfileStore from the given path along with the outcome status.
    /// If reading profiles.json fails due to an I/O error (e.g. file lock or permissions),
    /// the file is NOT quarantined (bytes may be valid) and TransientIoError is reported.
    /// If the file is read but invalid JSON or has empty profiles, it is quarantined to
    /// profiles.json.corrupted.<unix_seconds> and restored from .bak if valid.
    fn load_or_default_with_status_raw<P: AsRef<Path>>(path: P) -> (Self, LoadStatus) {
        let path_ref = path.as_ref();
        let parent = path_ref.parent().unwrap_or(Path::new("."));
        let file_name = path_ref
            .file_name()
            .and_then(|n| n.to_str())
            .unwrap_or("profiles.json");
        let bak_path = parent.join(format!("{}.bak", file_name));

        // Sweep stale temporary files left behind by crashed processes
        sweep_stale_temp_files(parent, file_name);

        if !path_ref.exists() {
            // First check if a valid .bak exists
            if let Some(bak_store) = read_valid_store(&bak_path) {
                return (bak_store, LoadStatus::RecoveredFromBakOnly);
            }

            // Check legacy profile.json in same parent folder if present
            let legacy_path = parent.join("profile.json");
            if legacy_path.exists()
                && let Ok(single_profile) = UserProfile::load_from_file(&legacy_path)
            {
                let mut store = ProfileStore {
                    schema_version: 0,
                    active_user: single_profile.name.clone(),
                    profiles: vec![single_profile],
                    custom_articles: Vec::new(),
                    app_settings: AppSettings::default(),
                };
                store.migrate_if_needed();
                if store.save_atomic(path_ref).is_ok() {
                    let _ = crate::storage::rename_with_retry(
                        &legacy_path,
                        &parent.join("profile.json.bak"),
                    );
                }
                return (store, LoadStatus::NotFound);
            }
            return (Self::new(), LoadStatus::NotFound);
        }

        match fs::read_to_string(path_ref) {
            Ok(content) => match serde_json::from_str::<ProfileStore>(&content) {
                Ok(store) if !store.profiles.is_empty() => (store, LoadStatus::LoadedValid),
                _ => {
                    let unix_secs = std::time::SystemTime::now()
                        .duration_since(std::time::UNIX_EPOCH)
                        .map(|d| d.as_secs())
                        .unwrap_or(0);
                    let mut quarantine_path =
                        parent.join(format!("{}.corrupted.{}", file_name, unix_secs));
                    let mut suffix = 1;
                    while quarantine_path.exists() {
                        quarantine_path =
                            parent.join(format!("{}.corrupted.{}.{}", file_name, unix_secs, suffix));
                        suffix += 1;
                    }
                    let rename_res = crate::storage::rename_with_retry(path_ref, &quarantine_path);

                    match rename_res {
                        Ok(()) => {
                            if let Some(bak_store) = read_valid_store(&bak_path) {
                                (
                                    bak_store,
                                    LoadStatus::Corrupted {
                                        quarantined_as: quarantine_path,
                                        recovered_from_bak: true,
                                    },
                                )
                            } else {
                                (
                                    Self::new(),
                                    LoadStatus::Corrupted {
                                        quarantined_as: quarantine_path,
                                        recovered_from_bak: false,
                                    },
                                )
                            }
                        }
                        Err(e) => {
                            let err_msg = e.to_string();
                            if let Some(bak_store) = read_valid_store(&bak_path) {
                                (
                                    bak_store,
                                    LoadStatus::QuarantineFailed {
                                        error: err_msg,
                                        recovered_from_bak: true,
                                    },
                                )
                            } else {
                                (
                                    Self::new(),
                                    LoadStatus::QuarantineFailed {
                                        error: err_msg,
                                        recovered_from_bak: false,
                                    },
                                )
                            }
                        }
                    }
                }
            },
            Err(e) => {
                let err_msg = e.to_string();
                if let Some(bak_store) = read_valid_store(&bak_path) {
                    (
                        bak_store,
                        LoadStatus::TransientIoError {
                            error: err_msg,
                            recovered_from_bak: true,
                        },
                    )
                } else {
                    (
                        Self::new(),
                        LoadStatus::TransientIoError {
                            error: err_msg,
                            recovered_from_bak: false,
                        },
                    )
                }
            }
        }
    }

    /// Loads a ProfileStore from the given path, or migrates a same-folder legacy profile.json.
    /// If neither exists, returns a fresh default ProfileStore in-memory without saving it to disk.
    pub fn load_or_default<P: AsRef<Path>>(path: P) -> Self {
        Self::load_or_default_with_status(path).0
    }

    pub fn save_atomic<P: AsRef<Path>>(&self, path: P) -> std::io::Result<()> {
        let path_ref = path.as_ref();
        let parent = path_ref.parent().unwrap_or(Path::new("."));
        fs::create_dir_all(parent)?;

        let json = serde_json::to_string_pretty(self).map_err(std::io::Error::other)?;

        let file_name = path_ref
            .file_name()
            .and_then(|n| n.to_str())
            .unwrap_or("profiles.json");

        let pid = std::process::id();
        let nanos = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .map(|d| d.as_nanos())
            .unwrap_or(12345);

        let tmp_path = parent.join(format!(".{}.tmp.{}.{}", file_name, pid, nanos));

        // Write and sync_all temp file
        {
            use std::io::Write;
            let mut file = match fs::File::create(&tmp_path) {
                Ok(f) => f,
                Err(e) => {
                    let _ = fs::remove_file(&tmp_path);
                    return Err(e);
                }
            };
            if let Err(e) = file.write_all(json.as_bytes()) {
                drop(file);
                let _ = fs::remove_file(&tmp_path);
                return Err(e);
            }
            if let Err(e) = file.sync_all() {
                drop(file);
                let _ = fs::remove_file(&tmp_path);
                return Err(e);
            }
        }

        // Before replacing, if path currently holds a valid store, copy it to <file_name>.bak
        // Write backup via temp file + atomic rename so a crash never leaves a half-written .bak
        // Failure to write .bak must NOT block the real save (log to stderr and continue)
        if read_valid_store(path_ref).is_some() {
            let bak_path = parent.join(format!("{}.bak", file_name));
            let bak_tmp = parent.join(format!(".{}.bak.tmp.{}.{}", file_name, pid, nanos));
            let backup_res = (|| -> std::io::Result<()> {
                fs::copy(path_ref, &bak_tmp)?;
                crate::storage::rename_with_retry(&bak_tmp, &bak_path)?;
                Ok(())
            })();
            if let Err(e) = backup_res {
                let _ = fs::remove_file(&bak_tmp);
                eprintln!(
                    "Warning: failed to create profile backup {}: {}",
                    bak_path.display(),
                    e
                );
            }
        }

        // Atomically replace destination (never delete destination first)
        if let Err(e) = crate::storage::rename_with_retry(&tmp_path, path_ref) {
            let _ = fs::remove_file(&tmp_path);
            return Err(e);
        }

        Ok(())
    }

    pub fn get_active_profile(&self) -> Option<&UserProfile> {
        self.profiles.iter().find(|p| p.name == self.active_user)
    }

    pub fn get_active_profile_mut(&mut self) -> Option<&mut UserProfile> {
        let active = &self.active_user;
        self.profiles.iter_mut().find(|p| &p.name == active)
    }

    pub fn switch_user(&mut self, name: &str) -> bool {
        if self.profiles.iter().any(|p| p.name == name) {
            self.active_user = name.to_string();
            true
        } else {
            false
        }
    }

    pub fn add_user(
        &mut self,
        name: &str,
        level: &str,
        target_wpm: u32,
        language: &str,
    ) -> Result<(), &'static str> {
        let trimmed = name.trim();
        if trimmed.is_empty() {
            return Err("اسم المتدرب لا يمكن أن يكون فارغاً");
        }
        if trimmed.chars().count() > 32 {
            return Err("اسم المتدرب طويل جداً (الحد الأقصى 32 حرفاً)");
        }
        let trimmed_lower = trimmed.to_lowercase();
        if self
            .profiles
            .iter()
            .any(|p| p.name.to_lowercase() == trimmed_lower)
        {
            return Err("اسم المتدرب موجود بالفعل");
        }

        let new_profile = UserProfile::new(
            trimmed,
            if language.is_empty() { "arabic" } else { language },
            if level.is_empty() { "مبتدئ" } else { level },
            if target_wpm == 0 { 30 } else { target_wpm },
        );
        self.profiles.push(new_profile);
        Ok(())
    }

    pub fn delete_user(&mut self, name: &str) -> Result<(), &'static str> {
        if self.profiles.len() <= 1 {
            return Err("لا يمكن حذف المستخدم الأخير");
        }
        let pos = self
            .profiles
            .iter()
            .position(|p| p.name == name)
            .ok_or("المستخدم غير موجود")?;

        self.profiles.remove(pos);

        if self.active_user == name {
            self.active_user = self.profiles[0].name.clone();
        }
        Ok(())
    }

    pub fn try_record_user_session(
        &mut self,
        target_user: Option<&str>,
        mut record: SessionRecord,
    ) -> Result<(), String> {
        // Metric sanitization (RFC 8259 compliance)
        if !record.gross_wpm.is_finite() || record.gross_wpm < 0.0 {
            record.gross_wpm = 0.0;
        }
        if !record.net_wpm.is_finite() || record.net_wpm < 0.0 {
            record.net_wpm = 0.0;
        }
        if !record.accuracy.is_finite() || record.accuracy < 0.0 {
            record.accuracy = 0.0;
        } else if record.accuracy > 100.0 {
            record.accuracy = 100.0;
        }
        if !record.duration_secs.is_finite() || record.duration_secs < 0.0 {
            record.duration_secs = 0.0;
        }

        if let Some(t_user) = target_user {
            if let Some(profile) = self.profiles.iter_mut().find(|p| p.name == t_user) {
                profile.add_record(record);
                return Ok(());
            }
            return Err(format!("Unknown target_user '{}'", t_user));
        }

        if let Some(active) = self.get_active_profile_mut() {
            active.add_record(record);
            Ok(())
        } else {
            Err("No active profile found".to_string())
        }
    }

    pub fn record_user_session(&mut self, target_user: Option<&str>, record: SessionRecord) {
        let _ = self.try_record_user_session(target_user, record);
    }

    pub fn record_active_session(&mut self, record: SessionRecord) {
        self.record_user_session(None, record);
    }
}

impl Default for ProfileStore {
    fn default() -> Self {
        Self::new()
    }
}
