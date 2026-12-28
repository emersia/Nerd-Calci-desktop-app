use tauri::{WebviewUrl, WebviewWindowBuilder};

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .setup(|app| {
            let mut builder = WebviewWindowBuilder::new(
                app,
                "main",
                WebviewUrl::App("index.html".into()),
            )
            .title("NerdCalci")
            .inner_size(1200.0, 820.0)
            .min_inner_size(420.0, 520.0)
            .resizable(true)
            .center();

            // Portable mode: keep all WebView2 data (sheets, settings, localStorage)
            // inside a `data/` folder right next to the running executable.
            if let Ok(exe_path) = std::env::current_exe() {
                if let Some(exe_dir) = exe_path.parent() {
                    let data_dir = exe_dir.join("data");
                    if std::fs::create_dir_all(&data_dir).is_ok() {
                        let probe = data_dir.join(".portable-write-check");
                        if std::fs::write(&probe, b"").is_ok() {
                            let _ = std::fs::remove_file(&probe);
                            builder = builder.data_directory(data_dir);
                        }
                    }
                }
            }

            builder.build()?;
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running NerdCalci");
}
