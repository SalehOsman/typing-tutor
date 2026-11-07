use serde::{Deserialize, Serialize};
use std::collections::HashMap;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub enum Hand {
    Left,
    Right,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub enum Finger {
    Pinky,   // خنصر
    Ring,    // بنصر
    Middle,  // وسطى
    Index,   // سبابة
    Thumb,   // إبهام
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct KeyGuide {
    pub hand: Hand,
    pub finger: Finger,
    pub physical_key: String,
    pub requires_shift: bool,
    pub bitmap_id: String,
}

#[derive(Debug, Clone)]
pub struct KeyboardLayout {
    pub name: String,
    char_map: HashMap<char, KeyGuide>,
}

impl KeyboardLayout {
    pub fn default_arabic() -> Self {
        let mut map = HashMap::new();

        // Helper closure to insert mappings
        let mut add = |ch: char, key: &str, hand: Hand, finger: Finger, shift: bool, bmp: &str| {
            map.insert(
                ch,
                KeyGuide {
                    hand,
                    finger,
                    physical_key: key.to_string(),
                    requires_shift: shift,
                    bitmap_id: bmp.to_string(),
                },
            );
        };

        // Spacebar
        add(' ', "Space", Hand::Right, Finger::Thumb, false, "tutres_IDB_R1.bmp");
        add('\u{00A0}', "Space", Hand::Right, Finger::Thumb, false, "tutres_IDB_R1.bmp");

        // --- Arabic Home Row ---
        // Left Hand
        add('ش', "KeyA", Hand::Left, Finger::Pinky, false, "tutres_IDB_L5.bmp");
        add('س', "KeyS", Hand::Left, Finger::Ring, false, "tutres_IDB_L4.bmp");
        add('ي', "KeyD", Hand::Left, Finger::Middle, false, "tutres_IDB_L3.bmp");
        add('ب', "KeyF", Hand::Left, Finger::Index, false, "tutres_IDB_L2.bmp");
        add('ل', "KeyG", Hand::Left, Finger::Index, false, "tutres_IDB_L2.bmp");

        // Right Hand
        add('ا', "KeyH", Hand::Right, Finger::Index, false, "tutres_IDB_R2.bmp");
        add('ت', "KeyJ", Hand::Right, Finger::Index, false, "tutres_IDB_R2.bmp");
        add('ن', "KeyK", Hand::Right, Finger::Middle, false, "tutres_IDB_R3.bmp");
        add('م', "KeyL", Hand::Right, Finger::Ring, false, "tutres_IDB_R4.bmp");
        add('ك', "Semicolon", Hand::Right, Finger::Pinky, false, "tutres_IDB_R5.bmp");
        add('ط', "Quote", Hand::Right, Finger::Pinky, false, "tutres_IDB_R5.bmp");

        // --- Top Row ---
        // Left Hand
        add('ض', "KeyQ", Hand::Left, Finger::Pinky, false, "tutres_IDB_L5.bmp");
        add('ص', "KeyW", Hand::Left, Finger::Ring, false, "tutres_IDB_L4.bmp");
        add('ث', "KeyE", Hand::Left, Finger::Middle, false, "tutres_IDB_L3.bmp");
        add('ق', "KeyR", Hand::Left, Finger::Index, false, "tutres_IDB_L2.bmp");
        add('ف', "KeyT", Hand::Left, Finger::Index, false, "tutres_IDB_L2.bmp");

        // Right Hand
        add('غ', "KeyY", Hand::Right, Finger::Index, false, "tutres_IDB_R2.bmp");
        add('ع', "KeyU", Hand::Right, Finger::Index, false, "tutres_IDB_R2.bmp");
        add('ه', "KeyI", Hand::Right, Finger::Middle, false, "tutres_IDB_R3.bmp");
        add('خ', "KeyO", Hand::Right, Finger::Ring, false, "tutres_IDB_R4.bmp");
        add('ح', "KeyP", Hand::Right, Finger::Pinky, false, "tutres_IDB_R5.bmp");
        add('ج', "BracketLeft", Hand::Right, Finger::Pinky, false, "tutres_IDB_R5.bmp");
        add('د', "BracketRight", Hand::Right, Finger::Pinky, false, "tutres_IDB_R5.bmp");

        // --- Bottom Row ---
        // Left Hand
        add('ئ', "KeyZ", Hand::Left, Finger::Pinky, false, "tutres_IDB_L5.bmp");
        add('ء', "KeyX", Hand::Left, Finger::Ring, false, "tutres_IDB_L4.bmp");
        add('ؤ', "KeyC", Hand::Left, Finger::Middle, false, "tutres_IDB_L3.bmp");
        add('ر', "KeyV", Hand::Left, Finger::Index, false, "tutres_IDB_L2.bmp");
        // Ligature Unicode codepoints
        add('\u{FEFB}', "KeyB", Hand::Left, Finger::Index, false, "tutres_IDB_L2.bmp"); // isolated Lam-Alef
        add('\u{FEF7}', "KeyG", Hand::Left, Finger::Index, true, "tutres_IDB_LU2.bmp");  // isolated Lam-Alef with Hamza above

        // Right Hand Bottom Row
        add('ى', "KeyN", Hand::Right, Finger::Index, false, "tutres_IDB_R2.bmp");
        add('ة', "KeyM", Hand::Right, Finger::Index, false, "tutres_IDB_R2.bmp");
        add('و', "Comma", Hand::Right, Finger::Middle, false, "tutres_IDB_R3.bmp");
        add('ز', "Period", Hand::Right, Finger::Ring, false, "tutres_IDB_R4.bmp");
        add('ظ', "Slash", Hand::Right, Finger::Pinky, false, "tutres_IDB_R5.bmp");

        // --- Shift (العالي) Mappings ---
        add('ِ', "KeyA", Hand::Left, Finger::Pinky, true, "tutres_IDB_LU5.bmp");
        add('ٍ', "KeyS", Hand::Left, Finger::Ring, true, "tutres_IDB_LU4.bmp");
        add(']', "KeyD", Hand::Left, Finger::Middle, true, "tutres_IDB_LU3.bmp");
        add('[', "KeyF", Hand::Left, Finger::Index, true, "tutres_IDB_LU2.bmp");

        add('أ', "KeyH", Hand::Right, Finger::Index, true, "tutres_IDB_RU2.bmp");
        add('ـ', "KeyJ", Hand::Right, Finger::Index, true, "tutres_IDB_RU2.bmp");
        add('،', "KeyK", Hand::Right, Finger::Middle, true, "tutres_IDB_RU3.bmp");
        add('/', "KeyL", Hand::Right, Finger::Ring, true, "tutres_IDB_RU4.bmp");
        add(':', "Semicolon", Hand::Right, Finger::Pinky, true, "tutres_IDB_RU5.bmp");
        add('"', "Quote", Hand::Right, Finger::Pinky, true, "tutres_IDB_RU5.bmp");

        add('إ', "KeyY", Hand::Right, Finger::Index, true, "tutres_IDB_RU2.bmp");
        add('ُ', "KeyE", Hand::Left, Finger::Middle, true, "tutres_IDB_LU3.bmp");
        add('َ', "KeyQ", Hand::Left, Finger::Pinky, true, "tutres_IDB_LU5.bmp");
        add('ً', "KeyW", Hand::Left, Finger::Ring, true, "tutres_IDB_LU4.bmp");
        add('ْ', "KeyX", Hand::Left, Finger::Ring, true, "tutres_IDB_LU4.bmp");
        add('ّ', "Backquote", Hand::Left, Finger::Pinky, true, "tutres_IDB_LU5.bmp");
        add('~', "Backquote", Hand::Left, Finger::Pinky, true, "tutres_IDB_LU5.bmp");
        add('ذ', "Backquote", Hand::Left, Finger::Pinky, false, "tutres_IDB_L5.bmp");

        Self {
            name: "Arabic IBM 101/102".to_string(),
            char_map: map,
        }
    }

    pub fn default_english() -> Self {
        let mut map = HashMap::new();
        let mut add = |ch: char, key: &str, hand: Hand, finger: Finger, shift: bool, bmp: &str| {
            map.insert(
                ch,
                KeyGuide {
                    hand,
                    finger,
                    physical_key: key.to_string(),
                    requires_shift: shift,
                    bitmap_id: bmp.to_string(),
                },
            );
        };

        // Home row
        add('a', "KeyA", Hand::Left, Finger::Pinky, false, "tutres_IDB_L5.bmp");
        add('s', "KeyS", Hand::Left, Finger::Ring, false, "tutres_IDB_L4.bmp");
        add('d', "KeyD", Hand::Left, Finger::Middle, false, "tutres_IDB_L3.bmp");
        add('f', "KeyF", Hand::Left, Finger::Index, false, "tutres_IDB_L2.bmp");
        add('g', "KeyG", Hand::Left, Finger::Index, false, "tutres_IDB_L2.bmp");

        add('h', "KeyH", Hand::Right, Finger::Index, false, "tutres_IDB_R2.bmp");
        add('j', "KeyJ", Hand::Right, Finger::Index, false, "tutres_IDB_R2.bmp");
        add('k', "KeyK", Hand::Right, Finger::Middle, false, "tutres_IDB_R3.bmp");
        add('l', "KeyL", Hand::Right, Finger::Ring, false, "tutres_IDB_R4.bmp");
        add(';', "Semicolon", Hand::Right, Finger::Pinky, false, "tutres_IDB_R5.bmp");
        add('\'', "Quote", Hand::Right, Finger::Pinky, false, "tutres_IDB_R5.bmp");
        add(' ', "Space", Hand::Right, Finger::Thumb, false, "tutres_IDB_R1.bmp");

        // Uppercase
        let letters = [
            ('a', 'A', "KeyA", Hand::Left, Finger::Pinky, "tutres_IDB_LU5.bmp"),
            ('s', 'S', "KeyS", Hand::Left, Finger::Ring, "tutres_IDB_LU4.bmp"),
            ('d', 'D', "KeyD", Hand::Left, Finger::Middle, "tutres_IDB_LU3.bmp"),
            ('f', 'F', "KeyF", Hand::Left, Finger::Index, "tutres_IDB_LU2.bmp"),
            ('g', 'G', "KeyG", Hand::Left, Finger::Index, "tutres_IDB_LU2.bmp"),
            ('h', 'H', "KeyH", Hand::Right, Finger::Index, "tutres_IDB_RU2.bmp"),
            ('j', 'J', "KeyJ", Hand::Right, Finger::Index, "tutres_IDB_RU2.bmp"),
            ('k', 'K', "KeyK", Hand::Right, Finger::Middle, "tutres_IDB_RU3.bmp"),
            ('l', 'L', "KeyL", Hand::Right, Finger::Ring, "tutres_IDB_RU4.bmp"),
        ];
        for (_lower, upper, key, hand, finger, bmp) in letters {
            add(upper, key, hand, finger, true, bmp);
        }

        Self {
            name: "English QWERTY".to_string(),
            char_map: map,
        }
    }

    pub fn lookup_char(&self, ch: char) -> Option<&KeyGuide> {
        self.char_map.get(&ch)
    }
}
