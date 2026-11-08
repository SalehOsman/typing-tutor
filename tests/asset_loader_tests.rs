use typing_tutor::assets::loader::AssetRegistry;

#[test]
fn test_load_arabic_beginner_lesson_1() {
    let registry = AssetRegistry::new("assets");
    let lesson = registry
        .get_lesson("arabic", "beginner", 1)
        .expect("Lesson 1 Arabic Beginner should exist");

    assert_eq!(lesson.language, "arabic");
    assert_eq!(lesson.level, "beginner");
    assert_eq!(lesson.lesson_number, 1);
    assert!(!lesson.lines.is_empty());
    assert!(lesson.lines[0].contains("ب"));
    assert!(lesson.lines[0].contains("ت"));
    assert!(lesson.raw_text.contains('\n') || lesson.lines.len() == 1);
}

#[test]
fn test_load_all_beginner_lessons_exist() {
    let registry = AssetRegistry::new("assets");
    for num in 0..=19 {
        let less = registry
            .get_lesson("arabic", "beginner", num)
            .unwrap_or_else(|| panic!("Arabic beginner lesson {} missing", num));
        assert_eq!(less.lesson_number, num);
    }
    for num in 0..=19 {
        let less = registry
            .get_lesson("english", "beginner", num)
            .unwrap_or_else(|| panic!("English beginner lesson {} missing", num));
        assert_eq!(less.lesson_number, num);
    }
}

#[test]
fn test_load_beginner_level_tests() {
    let registry = AssetRegistry::new("assets");
    let ar_test = registry
        .get_test("arabic", "beginner", 1)
        .expect("Arabic beginner test missing");
    assert_eq!(ar_test.language, "arabic");
    assert!(ar_test.raw_text.chars().count() >= 300);

    let en_test = registry
        .get_test("english", "beginner", 1)
        .expect("English beginner test missing");
    assert_eq!(en_test.language, "english");
    assert!(en_test.raw_text.chars().count() >= 300);
}

#[test]
fn test_load_articles_categories() {
    let registry = AssetRegistry::new("assets");
    let articles = registry.get_articles("arabic", Some("history"));
    assert!(!articles.is_empty(), "Arabic history articles should exist");
    assert!(articles.len() >= 10);
}
