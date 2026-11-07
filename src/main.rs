#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() -> Result<(), Box<dyn std::error::Error>> {
    arabictyping::ui::window::run_desktop_app()?;
    Ok(())
}
