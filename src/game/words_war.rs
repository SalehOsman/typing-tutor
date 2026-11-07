use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct FallingWord {
    pub id: u64,
    pub word: String,
    pub chars: Vec<char>,
    pub typed_count: usize,
    pub x: f32,
    pub y: f32,
    pub speed: f32,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ExplosionEvent {
    pub x: f32,
    pub y: f32,
    pub remaining_time_secs: f32,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum GameInputResult {
    NoMatch,
    CharMatched { char_idx: usize, total: usize },
    WordDestroyed { score_gained: u32 },
    LockedToDifferentWord,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct WordsWarGame {
    pub lives: u32,
    pub score: u32,
    pub level: u32,
    words: Vec<FallingWord>,
    explosions: Vec<ExplosionEvent>,
    locked_word_id: Option<u64>,
    next_id: u64,
    is_game_over: bool,
}

impl WordsWarGame {
    pub fn new(initial_lives: u32) -> Self {
        Self {
            lives: initial_lives,
            score: 0,
            level: 1,
            words: Vec::new(),
            explosions: Vec::new(),
            locked_word_id: None,
            next_id: 1,
            is_game_over: false,
        }
    }

    pub fn is_game_over(&self) -> bool {
        self.is_game_over
    }

    pub fn is_locked(&self) -> bool {
        self.locked_word_id.is_some()
    }

    pub fn words(&self) -> &[FallingWord] {
        &self.words
    }

    pub fn explosions(&self) -> &[ExplosionEvent] {
        &self.explosions
    }

    pub fn spawn_word(&mut self, text: &str, x: f32, y: f32, speed: f32) {
        let id = self.next_id;
        self.next_id += 1;
        self.words.push(FallingWord {
            id,
            word: text.to_string(),
            chars: text.chars().collect(),
            typed_count: 0,
            x,
            y,
            speed,
        });
    }

    pub fn process_key(&mut self, ch: char) -> GameInputResult {
        if self.is_game_over {
            return GameInputResult::NoMatch;
        }

        // 1. If currently locked to a word
        if let Some(target_id) = self.locked_word_id {
            if let Some(pos) = self.words.iter().position(|w| w.id == target_id) {
                let expected = self.words[pos].chars[self.words[pos].typed_count];
                if ch == expected {
                    self.words[pos].typed_count += 1;
                    let typed = self.words[pos].typed_count;
                    let total = self.words[pos].chars.len();

                    if typed >= total {
                        // Word destroyed!
                        let removed = self.words.remove(pos);
                        self.locked_word_id = None;
                        let gained = (total as u32) * 10 * self.level;
                        self.score += gained;

                        // Level progression every 200 points
                        self.level = 1 + (self.score / 200);

                        self.explosions.push(ExplosionEvent {
                            x: removed.x,
                            y: removed.y,
                            remaining_time_secs: 0.5,
                        });

                        GameInputResult::WordDestroyed { score_gained: gained }
                    } else {
                        GameInputResult::CharMatched {
                            char_idx: typed,
                            total,
                        }
                    }
                } else {
                    GameInputResult::NoMatch
                }
            } else {
                self.locked_word_id = None;
                GameInputResult::NoMatch
            }
        } else {
            // 2. Find matching candidate word: lowest (highest y) matching first char
            let mut candidate_idx = None;
            let mut highest_y = -1.0;

            for (idx, w) in self.words.iter().enumerate() {
                if let Some(&first_ch) = w.chars.first() {
                    if first_ch == ch && w.y > highest_y {
                        highest_y = w.y;
                        candidate_idx = Some(idx);
                    }
                }
            }

            if let Some(idx) = candidate_idx {
                self.locked_word_id = Some(self.words[idx].id);
                self.words[idx].typed_count = 1;
                let total = self.words[idx].chars.len();

                if total == 1 {
                    let removed = self.words.remove(idx);
                    self.locked_word_id = None;
                    let gained = 10 * self.level;
                    self.score += gained;
                    self.explosions.push(ExplosionEvent {
                        x: removed.x,
                        y: removed.y,
                        remaining_time_secs: 0.5,
                    });
                    GameInputResult::WordDestroyed { score_gained: gained }
                } else {
                    GameInputResult::CharMatched {
                        char_idx: 1,
                        total,
                    }
                }
            } else {
                GameInputResult::NoMatch
            }
        }
    }

    pub fn unlock(&mut self) {
        if let Some(id) = self.locked_word_id {
            if let Some(w) = self.words.iter_mut().find(|w| w.id == id) {
                w.typed_count = 0;
            }
        }
        self.locked_word_id = None;
    }

    pub fn tick(&mut self, dt_secs: f32) -> u32 {
        if self.is_game_over {
            return 0;
        }

        // Update explosions
        self.explosions.retain_mut(|e| {
            e.remaining_time_secs -= dt_secs;
            e.remaining_time_secs > 0.0
        });

        // Move words down
        let mut hit_ground_count = 0;
        let mut remaining = Vec::new();

        for mut w in self.words.drain(..) {
            w.y += w.speed * dt_secs;
            if w.y >= 100.0 {
                // Hits bottom
                hit_ground_count += 1;
                if Some(w.id) == self.locked_word_id {
                    self.locked_word_id = None;
                }
            } else {
                remaining.push(w);
            }
        }
        self.words = remaining;

        if hit_ground_count > 0 {
            if self.lives <= hit_ground_count {
                self.lives = 0;
                self.is_game_over = true;
            } else {
                self.lives -= hit_ground_count;
            }
        }

        hit_ground_count
    }
}
