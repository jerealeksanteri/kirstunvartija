use std::sync::{Mutex, MutexGuard, PoisonError};

use kirstunvartija_db::{Database, OpenError, OpenErrorKind, Statement, Value, file_name, reopen};
use tauri::{AppHandle, Manager, State};

#[derive(Default)]
struct Db(Mutex<Option<Database>>);

impl Db {
  fn lock(&self) -> MutexGuard<'_, Option<Database>> {
    // A panic drops the transaction, which rolls it back, so the database is still usable.
    self.0.lock().unwrap_or_else(PoisonError::into_inner)
  }
}

const NOT_OPEN: &str = "the database is not open";

// The commands are async so that a slow disk does not freeze the window.
#[tauri::command(async)]
fn db_open(app: AppHandle, db: State<'_, Db>, create: bool) -> Result<String, OpenError> {
  let folder = app.path().app_local_data_dir().map_err(|e| OpenError {
    kind: OpenErrorKind::Failed,
    path: String::new(),
    detail: e.to_string(),
  })?;
  let path = folder.join(file_name(cfg!(debug_assertions) || tauri::is_dev()));
  reopen(&mut db.lock(), &path, create)?;
  Ok(path.display().to_string())
}

#[tauri::command(async)]
fn db_select(db: State<'_, Db>, sql: String, params: Vec<Value>) -> Result<Vec<serde_json::Map<String, Value>>, String> {
  db.lock().as_ref().ok_or(NOT_OPEN)?.select(&sql, &params)
}

#[tauri::command(async)]
fn db_batch(db: State<'_, Db>, statements: Vec<Statement>) -> Result<(), String> {
  db.lock().as_mut().ok_or(NOT_OPEN)?.batch(&statements)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
  tauri::Builder::default()
    // Save dialogs for "Lataa QR" and "Vie asetukset"; the chosen path is added to the fs scope.
    .plugin(tauri_plugin_dialog::init())
    .plugin(tauri_plugin_fs::init())
    // "Testaa linkki" opens in the system browser.
    .plugin(tauri_plugin_opener::init())
    // The SQLite file; the app's own commands need no capability.
    .manage(Db::default())
    .invoke_handler(tauri::generate_handler![db_open, db_select, db_batch])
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
    .expect("error while running tauri application");
}
