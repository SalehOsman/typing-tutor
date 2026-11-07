use arabictyping::engine::keyboard::{Finger, Hand, KeyboardLayout};

#[test]
fn test_arabic_home_row_mapping() {
    let layout = KeyboardLayout::default_arabic();

    // ك (Right Pinky)
    let guide_kaf = layout.lookup_char('ك').expect("ك should be mapped");
    assert_eq!(guide_kaf.hand, Hand::Right);
    assert_eq!(guide_kaf.finger, Finger::Pinky);
    assert!(!guide_kaf.requires_shift);

    // م (Right Ring)
    let guide_meem = layout.lookup_char('م').expect("م should be mapped");
    assert_eq!(guide_meem.hand, Hand::Right);
    assert_eq!(guide_meem.finger, Finger::Ring);

    // ن (Right Middle)
    let guide_noon = layout.lookup_char('ن').expect("ن should be mapped");
    assert_eq!(guide_noon.hand, Hand::Right);
    assert_eq!(guide_noon.finger, Finger::Middle);

    // ت (Right Index)
    let guide_taa = layout.lookup_char('ت').expect("ت should be mapped");
    assert_eq!(guide_taa.hand, Hand::Right);
    assert_eq!(guide_taa.finger, Finger::Index);

    // ش (Left Pinky)
    let guide_sheen = layout.lookup_char('ش').expect("ش should be mapped");
    assert_eq!(guide_sheen.hand, Hand::Left);
    assert_eq!(guide_sheen.finger, Finger::Pinky);

    // س (Left Ring)
    let guide_seen = layout.lookup_char('س').expect("س should be mapped");
    assert_eq!(guide_seen.hand, Hand::Left);
    assert_eq!(guide_seen.finger, Finger::Ring);

    // ي (Left Middle)
    let guide_yaa = layout.lookup_char('ي').expect("ي should be mapped");
    assert_eq!(guide_yaa.hand, Hand::Left);
    assert_eq!(guide_yaa.finger, Finger::Middle);

    // ب (Left Index)
    let guide_baa = layout.lookup_char('ب').expect("ب should be mapped");
    assert_eq!(guide_baa.hand, Hand::Left);
    assert_eq!(guide_baa.finger, Finger::Index);
}

#[test]
fn test_shift_keys_mapping() {
    let layout = KeyboardLayout::default_arabic();

    // أ (Alef with Hamza on top) requires Shift + H (Right Index)
    let guide_alef_hamza = layout.lookup_char('أ').expect("أ should be mapped");
    assert_eq!(guide_alef_hamza.hand, Hand::Right);
    assert_eq!(guide_alef_hamza.finger, Finger::Index);
    assert!(guide_alef_hamza.requires_shift);

    // إ (Alef with Hamza below) requires Shift + Y (Right Index)
    let guide_alef_kasra = layout.lookup_char('إ').expect("إ should be mapped");
    assert_eq!(guide_alef_kasra.hand, Hand::Right);
    assert_eq!(guide_alef_kasra.finger, Finger::Index);
    assert!(guide_alef_kasra.requires_shift);
}

#[test]
fn test_space_mapping() {
    let layout = KeyboardLayout::default_arabic();
    let guide_space = layout.lookup_char(' ').expect("Space should be mapped");
    assert_eq!(guide_space.finger, Finger::Thumb);
}

#[test]
fn test_english_qwerty_mapping() {
    let layout = KeyboardLayout::default_english();

    let guide_f = layout.lookup_char('f').expect("f should be mapped");
    assert_eq!(guide_f.hand, Hand::Left);
    assert_eq!(guide_f.finger, Finger::Index);

    let guide_j = layout.lookup_char('j').expect("j should be mapped");
    assert_eq!(guide_j.hand, Hand::Right);
    assert_eq!(guide_j.finger, Finger::Index);
}
