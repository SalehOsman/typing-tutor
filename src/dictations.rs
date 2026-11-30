use serde::{Deserialize, Serialize};
use std::fs::{self, File, OpenOptions};
use std::io::{self, Write};
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicU64, Ordering};
use std::time::{SystemTime, UNIX_EPOCH};

pub const MAX_AUDIO_BYTES: u64 = 20 * 1024 * 1024; // 20 MB

static ID_COUNTER: AtomicU64 = AtomicU64::new(1);

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DictationEntry {
    pub id: String,
    pub title: String,
    pub text: String,
    pub language: String,
    pub file_name: String,
    pub mime: String,
    pub size_bytes: u64,
    pub created_at: String,
    #[serde(default)]
    pub legacy_id: Option<String>,
}

#[derive(Debug)]
pub enum DictationError {
    TooLarge,
    UnsupportedAudio,
    InvalidInput(String),
    ReadOnly,
    Io(std::io::Error),
}

impl std::fmt::Display for DictationError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            DictationError::TooLarge => write!(f, "Audio file exceeds maximum size of 20MB"),
            DictationError::UnsupportedAudio => write!(
                f,
                "Unsupported audio format. Supported formats: WAV, MP3, OGG, WebM"
            ),
            DictationError::InvalidInput(msg) => write!(f, "Invalid input: {}", msg),
            DictationError::ReadOnly => write!(
                f,
                "Dictation library is temporarily read-only due to startup I/O or quarantine failure. Please restart the application."
            ),
            DictationError::Io(err) => write!(f, "I/O error: {}", err),
        }
    }
}

impl std::error::Error for DictationError {}

impl From<std::io::Error> for DictationError {
    fn from(err: std::io::Error) -> Self {
        DictationError::Io(err)
    }
}

fn detect_audio_format(bytes: &[u8]) -> Option<(&'static str, &'static str)> {
    if bytes.len() >= 12 && &bytes[0..4] == b"RIFF" && &bytes[8..12] == b"WAVE" {
        return Some(("audio/wav", "wav"));
    }
    if bytes.len() >= 3 && &bytes[0..3] == b"ID3" {
        return Some(("audio/mpeg", "mp3"));
    }
    if bytes.len() >= 2 && bytes[0] == 0xFF && (bytes[1] & 0xE0) == 0xE0 {
        return Some(("audio/mpeg", "mp3"));
    }
    if bytes.len() >= 4 && &bytes[0..4] == b"OggS" {
        return Some(("audio/ogg", "ogg"));
    }
    if bytes.len() >= 4 && &bytes[0..4] == &[0x1A, 0x45, 0xDF, 0xA3] {
        return Some(("audio/webm", "webm"));
    }
    None
}

fn is_valid_id(id: &str) -> bool {
    !id.is_empty() && id.chars().all(|c| c.is_ascii_lowercase() || c.is_ascii_digit() || c == '_')
}

fn is_valid_file_name(file_name: &str) -> bool {
    let mut parts = file_name.split('.');
    let base = match parts.next() {
        Some(b) => b,
        None => return false,
    };
    let ext = match parts.next() {
        Some(e) => e,
        None => return false,
    };
    if parts.next().is_some() {
        return false;
    }
    if !is_valid_id(base) {
        return false;
    }
    matches!(ext, "wav" | "mp3" | "ogg" | "webm")
}

fn sweep_stale_temp_files(dir: &Path) {
    if let Ok(entries) = fs::read_dir(dir) {
        for entry in entries.flatten() {
            let file_name = entry.file_name().to_string_lossy().to_string();
            if file_name.starts_with(".index.json.tmp.") || (file_name.starts_with('.') && file_name.contains(".tmp.")) {
                let _ = fs::remove_file(entry.path());
            }
        }
    }
}

pub struct DictationStore {
    dir: PathBuf,
    entries: Vec<DictationEntry>,
    read_only: bool,
}

impl DictationStore {
    pub fn is_read_only(&self) -> bool {
        self.read_only
    }

    pub fn open(dir: &Path) -> std::io::Result<Self> {
        fs::create_dir_all(dir)?;
        sweep_stale_temp_files(dir);

        let index_path = dir.join("index.json");
        if !index_path.exists() {
            return Ok(Self {
                dir: dir.to_path_buf(),
                entries: Vec::new(),
                read_only: false,
            });
        }

        let content = match fs::read_to_string(&index_path) {
            Ok(c) => c,
            Err(e) if e.kind() == io::ErrorKind::NotFound => {
                return Ok(Self {
                    dir: dir.to_path_buf(),
                    entries: Vec::new(),
                    read_only: false,
                });
            }
            Err(e) => {
                // Non-quarantining read-only fallback on transient read I/O error
                eprintln!(
                    "Warning: Failed to read dictation index.json (I/O error: {}). Opening store empty and read-only.",
                    e
                );
                return Ok(Self {
                    dir: dir.to_path_buf(),
                    entries: Vec::new(),
                    read_only: true,
                });
            }
        };

        match serde_json::from_str::<Vec<DictationEntry>>(&content) {
            Ok(loaded_entries) => {
                let mut valid_entries = Vec::with_capacity(loaded_entries.len());
                for entry in loaded_entries {
                    if is_valid_id(&entry.id) && is_valid_file_name(&entry.file_name) {
                        valid_entries.push(entry);
                    } else {
                        eprintln!(
                            "Warning: Dropping invalid dictation entry from index: id='{}', file_name='{}'",
                            entry.id, entry.file_name
                        );
                    }
                }
                Ok(Self {
                    dir: dir.to_path_buf(),
                    entries: valid_entries,
                    read_only: false,
                })
            }
            Err(_) => {
                let quarantine_success = Self::quarantine_corrupted_index(dir, &index_path);
                if quarantine_success {
                    Ok(Self {
                        dir: dir.to_path_buf(),
                        entries: Vec::new(),
                        read_only: false,
                    })
                } else {
                    eprintln!(
                        "Warning: Failed to quarantine corrupted index.json. Opening store empty and read-only."
                    );
                    Ok(Self {
                        dir: dir.to_path_buf(),
                        entries: Vec::new(),
                        read_only: true,
                    })
                }
            }
        }
    }

    fn quarantine_corrupted_index(dir: &Path, index_path: &Path) -> bool {
        let timestamp = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap_or_default()
            .as_secs();
        let mut target = dir.join(format!("index.json.corrupted.{}", timestamp));
        let mut suffix = 1;
        while target.exists() {
            target = dir.join(format!("index.json.corrupted.{}.{}", timestamp, suffix));
            suffix += 1;
        }
        crate::storage::rename_with_retry(index_path, &target).is_ok()
    }

    fn save_index_atomic(&self) -> io::Result<()> {
        let index_path = self.dir.join("index.json");
        let pid = std::process::id();
        let nanos = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap_or_default()
            .as_nanos();
        let temp_path = self.dir.join(format!(".index.json.tmp.{}.{}", pid, nanos));

        let data = serde_json::to_string_pretty(&self.entries)
            .map_err(|e| io::Error::new(io::ErrorKind::InvalidData, e))?;

        {
            let mut file = OpenOptions::new()
                .write(true)
                .create_new(true)
                .open(&temp_path)?;
            file.write_all(data.as_bytes())?;
            file.sync_all()?;
        }

        if let Err(e) = crate::storage::rename_with_retry(&temp_path, &index_path) {
            let _ = fs::remove_file(&temp_path);
            return Err(e);
        }

        Ok(())
    }

    pub fn add(
        &mut self,
        title: &str,
        text: &str,
        language: &str,
        bytes: &[u8],
    ) -> Result<DictationEntry, DictationError> {
        self.add_with_legacy_id(title, text, language, bytes, None)
    }

    pub fn add_with_legacy_id(
        &mut self,
        title: &str,
        text: &str,
        language: &str,
        bytes: &[u8],
        legacy_id: Option<String>,
    ) -> Result<DictationEntry, DictationError> {
        if self.read_only {
            return Err(DictationError::ReadOnly);
        }

        // Migration deduplication: if entry with same legacy_id exists, return it
        if let Some(ref leg_id) = legacy_id {
            if let Some(existing) = self
                .entries
                .iter()
                .find(|e| e.legacy_id.as_deref() == Some(leg_id.as_str()))
            {
                return Ok(existing.clone());
            }
        }

        if bytes.len() as u64 > MAX_AUDIO_BYTES {
            return Err(DictationError::TooLarge);
        }

        let (mime, ext) = detect_audio_format(bytes).ok_or(DictationError::UnsupportedAudio)?;

        let title_trimmed = title.trim();
        if title_trimmed.chars().count() < 2 {
            return Err(DictationError::InvalidInput(
                "Title must be at least 2 characters".into(),
            ));
        }

        let text_trimmed = text.trim();
        if text_trimmed.chars().count() < 10 {
            return Err(DictationError::InvalidInput(
                "Text must be at least 10 characters".into(),
            ));
        }

        let lang_lower = language.trim().to_lowercase();
        if lang_lower != "arabic" && lang_lower != "english" {
            return Err(DictationError::InvalidInput(
                "Language must be arabic or english".into(),
            ));
        }

        let now_millis = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap_or_default()
            .as_millis();
        let counter = ID_COUNTER.fetch_add(1, Ordering::SeqCst);
        let id = format!("dict_{}_{}", now_millis, counter);
        let file_name = format!("{}.{}", id, ext);

        // Atomically write audio file to disk
        let audio_path = self.dir.join(&file_name);
        let temp_audio_path = self.dir.join(format!(".{}.tmp.{}", file_name, counter));

        {
            let mut file = match File::create(&temp_audio_path) {
                Ok(f) => f,
                Err(e) => return Err(DictationError::Io(e)),
            };
            if let Err(e) = file.write_all(bytes) {
                let _ = fs::remove_file(&temp_audio_path);
                return Err(DictationError::Io(e));
            }
            if let Err(e) = file.sync_all() {
                let _ = fs::remove_file(&temp_audio_path);
                return Err(DictationError::Io(e));
            }
        }

        if let Err(e) = crate::storage::rename_with_retry(&temp_audio_path, &audio_path) {
            let _ = fs::remove_file(&temp_audio_path);
            return Err(DictationError::Io(e));
        }

        let entry = DictationEntry {
            id,
            title: title_trimmed.to_string(),
            text: text_trimmed.to_string(),
            language: lang_lower,
            file_name,
            mime: mime.to_string(),
            size_bytes: bytes.len() as u64,
            created_at: crate::storage::current_timestamp_iso(),
            legacy_id,
        };

        // Insert newest first
        self.entries.insert(0, entry.clone());

        if let Err(e) = self.save_index_atomic() {
            // Revert changes on index save failure
            self.entries.remove(0);
            let _ = fs::remove_file(&audio_path);
            return Err(DictationError::Io(e));
        }

        Ok(entry)
    }

    pub fn list(&self) -> Vec<DictationEntry> {
        self.entries.clone()
    }

    pub fn audio_path(&self, id: &str) -> Option<PathBuf> {
        let entry = self.entries.iter().find(|e| e.id == id)?;
        let path = self.dir.join(&entry.file_name);
        if path.is_file() {
            Some(path)
        } else {
            None
        }
    }

    pub fn delete(&mut self, id: &str) -> io::Result<bool> {
        if self.read_only {
            return Err(io::Error::new(
                io::ErrorKind::PermissionDenied,
                "Dictation library is temporarily read-only due to startup I/O or quarantine failure. Please restart the application.",
            ));
        }

        let pos = match self.entries.iter().position(|e| e.id == id) {
            Some(p) => p,
            None => return Ok(false),
        };

        let entry = self.entries.remove(pos);

        // Save index first before deleting audio file
        if let Err(e) = self.save_index_atomic() {
            // Re-insert entry on index save error; audio file was NEVER deleted
            self.entries.insert(pos, entry);
            return Err(e);
        }

        let audio_path = self.dir.join(&entry.file_name);
        let _ = fs::remove_file(&audio_path);

        Ok(true)
    }
}
