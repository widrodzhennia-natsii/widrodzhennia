use serde::Serialize;
use std::fs;
use std::path::{Path, PathBuf};
use tauri::Manager;

#[derive(Serialize)]
pub struct SafeCacheReport {
  pub scanned_dirs: Vec<String>,
  pub cleared_entries: usize,
}

const SAFE_CACHE_WHITELIST: &[&str] = &[
  "Cache",
  "cache",
  "Code Cache",
  "GPUCache",
  "ShaderCache",
  "WebKitCache",
  "mediacache",
];

const PROTECTED_STORAGE_NAMES: &[&str] = &[
  "IndexedDB",
  "LocalStorage",
  "Local Storage",
  "Databases",
  "Cookies",
  "Session Storage",
  "dexie",
];

fn is_protected_path(path: &Path) -> bool {
  path.components().any(|comp| {
    let text = comp.as_os_str().to_string_lossy();
    PROTECTED_STORAGE_NAMES
      .iter()
      .any(|protected| text.eq_ignore_ascii_case(protected))
  })
}

fn collect_safe_cache_targets(base_dir: &Path, out: &mut Vec<PathBuf>) {
  if !base_dir.exists() || !base_dir.is_dir() || is_protected_path(base_dir) {
    return;
  }

  for name in SAFE_CACHE_WHITELIST {
    let candidate = base_dir.join(name);
    if candidate.exists() && candidate.is_dir() && !is_protected_path(&candidate) {
      out.push(candidate);
    }
  }
}

#[tauri::command]
fn scan_safe_webview_cache(app: tauri::AppHandle) -> SafeCacheReport {
  let mut targets = Vec::new();
  if let Ok(cache_dir) = app.path().app_cache_dir() {
    collect_safe_cache_targets(&cache_dir, &mut targets);
    if targets.is_empty() && cache_dir.exists() && !is_protected_path(&cache_dir) {
      targets.push(cache_dir);
    }
  }
  if let Ok(data_dir) = app.path().app_local_data_dir() {
    collect_safe_cache_targets(&data_dir, &mut targets);
  }

  SafeCacheReport {
    scanned_dirs: targets
      .iter()
      .map(|p| p.to_string_lossy().into_owned())
      .collect(),
    cleared_entries: 0,
  }
}

#[tauri::command]
fn clear_safe_webview_cache(app: tauri::AppHandle) -> Result<SafeCacheReport, String> {
  let report = scan_safe_webview_cache(app);
  let mut cleared_entries = 0usize;

  for dir_str in &report.scanned_dirs {
    let dir_path = PathBuf::from(dir_str);
    if is_protected_path(&dir_path) || !dir_path.exists() {
      continue;
    }
    if let Ok(entries) = fs::read_dir(&dir_path) {
      for entry in entries.flatten() {
        let p = entry.path();
        if is_protected_path(&p) {
          continue;
        }
        let removed = if p.is_dir() {
          fs::remove_dir_all(&p).is_ok()
        } else {
          fs::remove_file(&p).is_ok()
        };
        if removed {
          cleared_entries += 1;
        }
      }
    }
  }

  Ok(SafeCacheReport {
    scanned_dirs: report.scanned_dirs,
    cleared_entries,
  })
}

fn configure_linux_webkit_workarounds() {
  #[cfg(target_os = "linux")]
  {
    // Prevent blank white screens and GPU/DMABUF driver crashes on Linux WebKitGTK.
    unsafe {
      if std::env::var_os("WEBKIT_DISABLE_COMPOSITING_MODE").is_none() {
        std::env::set_var("WEBKIT_DISABLE_COMPOSITING_MODE", "1");
      }
      if std::env::var_os("WEBKIT_DISABLE_DMABUF_RENDERER").is_none() {
        std::env::set_var("WEBKIT_DISABLE_DMABUF_RENDERER", "1");
      }
      if std::env::var_os("GDK_BACKEND").is_none() {
        std::env::set_var("GDK_BACKEND", "x11");
      }
    }
  }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
  configure_linux_webkit_workarounds();

  tauri::Builder::default()
    .plugin(tauri_plugin_fs::init())
    .plugin(tauri_plugin_dialog::init())
    .plugin(tauri_plugin_os::init())
    .plugin(tauri_plugin_shell::init())
    .invoke_handler(tauri::generate_handler![
      scan_safe_webview_cache,
      clear_safe_webview_cache
    ])
    .setup(|app| {
      if cfg!(debug_assertions) {
        app.handle().plugin(
          tauri_plugin_log::Builder::default()
            .level(log::LevelFilter::Info)
            .build(),
        )?;
      }
      Ok(())
    })
    .run(tauri::generate_context!())
    .expect("error while building tauri application");
}
