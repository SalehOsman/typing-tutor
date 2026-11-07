use arabictyping::assets::loader::AssetRegistry;
use arabictyping::engine::session::TypingSession;
use std::env;
use std::time::Duration;

fn main() {
    let args: Vec<String> = env::args().collect();

    let mut lesson_num = 1;
    let mut level = "beginner".to_string();
    let mut lang = "arabic".to_string();
    let mut dry_run = false;

    let mut i = 1;
    while i < args.len() {
        match args[i].as_str() {
            "--lesson" => {
                if i + 1 < args.len() {
                    lesson_num = args[i + 1].parse().unwrap_or(1);
                    i += 1;
                }
            }
            "--level" => {
                if i + 1 < args.len() {
                    level = args[i + 1].clone();
                    i += 1;
                }
            }
            "--lang" => {
                if i + 1 < args.len() {
                    lang = args[i + 1].clone();
                    i += 1;
                }
            }
            "--dry-run" => {
                dry_run = true;
            }
            _ => {}
        }
        i += 1;
    }

    println!("============================================================");
    println!("          مدرب الطباعة (Arabic Typing Tutor)                ");
    println!("============================================================");
    println!("اللغة: {} | المستوى: {} | الدرس: {}", lang, level, lesson_num);

    let registry = AssetRegistry::new("assets");
    let lesson = match registry.get_lesson(&lang, &level, lesson_num) {
        Some(l) => l,
        None => {
            eprintln!("خطأ: لم يتم العثور على الدرس المطلوب.");
            std::process::exit(1);
        }
    };

    println!("\nنص التمرين:");
    for line in lesson.lines.iter().take(3) {
        println!("  {}", line);
    }
    if lesson.lines.len() > 3 {
        println!("  ... [المزيد من الأسطر]");
    }

    let drill_text = if !lesson.lines.is_empty() {
        &lesson.lines[0]
    } else {
        &lesson.raw_text
    };

    let mut session = TypingSession::new(drill_text);

    if dry_run {
        println!("\n[وضع المحاكاة المؤتمت Dry-Run]");
        // Simulate typing the line cleanly
        for ch in drill_text.chars() {
            session.process_input(ch);
        }
        session.set_simulated_duration(Duration::from_secs(12));
    }

    let metrics = session.calculate_metrics();
    println!("\n=================== ملخص النتائج (Summary) ===================");
    println!("  الوقت المنقضي:       {:.2} ثانية", metrics.elapsed_secs);
    println!("  إجمالي الضربات:      {}", metrics.total_keystrokes);
    println!("  الضربات الصحيحة:     {}", metrics.correct_keystrokes);
    println!("  الأخطاء:             {}", metrics.error_keystrokes);
    println!("  دقة الطباعة:         {:.1}%", metrics.accuracy);
    println!("  السرعة الإجمالية:    {:.1} كلمة/دقيقة (Gross WPM)", metrics.gross_wpm);
    println!("  السرعة الصافية:      {:.1} كلمة/دقيقة (Net WPM)", metrics.net_wpm);
    println!("  نسبة الإنجاز:        {:.1}%", metrics.completion_pct);
    println!("  التقييم:             {}", metrics.rating);
    println!("============================================================\n");
}
