//! The SQLite file of Kirstunvartija. The schema and all logic are in TypeScript.

use std::path::Path;
use std::time::Duration;

use rusqlite::types::{Value as SqlValue, ValueRef};
use rusqlite::{Connection, ErrorCode, OpenFlags, params_from_iter};
use serde::{Deserialize, Serialize};
use serde_json::Map;
pub use serde_json::Value;

/// Takes the file for this connection and keeps it until it closes: a second window would write over newer data.
/// In exclusive mode the journal file stays after a commit, so it is cut to nothing to keep deleted names out of it.
const SETUP: &str = "
  PRAGMA locking_mode=EXCLUSIVE;
  PRAGMA journal_mode=DELETE;
  PRAGMA journal_size_limit=0;
  PRAGMA foreign_keys=ON;
  PRAGMA secure_delete=ON;
  BEGIN EXCLUSIVE;
  COMMIT;
";

/// Development keeps its data apart from the real one.
pub fn file_name(dev: bool) -> &'static str {
  if dev { "kirstunvartija-dev.db" } else { "kirstunvartija.db" }
}

#[derive(Debug, Deserialize)]
pub struct Statement {
  pub sql: String,
  #[serde(default)]
  pub params: Vec<Value>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum OpenErrorKind {
  Missing,
  Locked,
  Failed,
}

#[derive(Debug, Serialize)]
pub struct OpenError {
  pub kind: OpenErrorKind,
  pub path: String,
  pub detail: String,
}

impl OpenError {
  fn new(kind: OpenErrorKind, path: &Path, detail: impl ToString) -> Self {
    OpenError { kind, path: path.display().to_string(), detail: detail.to_string() }
  }
}

pub struct Database(Connection);

impl Database {
  /// Without `create` a missing file is an error, so that lost data never looks like a first start.
  pub fn open(path: &Path, create: bool) -> Result<Database, OpenError> {
    let failed = |detail: &dyn std::fmt::Display| OpenError::new(OpenErrorKind::Failed, path, detail);
    let mut flags = OpenFlags::SQLITE_OPEN_READ_WRITE | OpenFlags::SQLITE_OPEN_NO_MUTEX;
    if create {
      flags |= OpenFlags::SQLITE_OPEN_CREATE;
      if let Some(folder) = path.parent() {
        std::fs::create_dir_all(folder).map_err(|e| failed(&e))?;
      }
    } else if !path.try_exists().map_err(|e| failed(&e))? {
      // An unreachable file is not a missing one: that would offer to start over.
      return Err(OpenError::new(OpenErrorKind::Missing, path, "no database file"));
    }
    let setup = || -> rusqlite::Result<Connection> {
      let connection = Connection::open_with_flags(path, flags)?;
      connection.busy_timeout(Duration::from_secs(1))?;
      connection.execute_batch(SETUP)?;
      Ok(connection)
    };
    setup().map(Database).map_err(|e| match e.sqlite_error_code() {
      Some(ErrorCode::DatabaseBusy | ErrorCode::DatabaseLocked) => OpenError::new(OpenErrorKind::Locked, path, e),
      _ => failed(&e),
    })
  }

  /// Rows as objects keyed by column name. Refuses statements that write.
  pub fn select(&self, sql: &str, params: &[Value]) -> Result<Vec<Map<String, Value>>, String> {
    let mut statement = self.0.prepare(sql).map_err(text)?;
    if !statement.readonly() {
      return Err("select cannot write".into());
    }
    let columns: Vec<String> = statement.column_names().into_iter().map(String::from).collect();
    let mut rows = statement.query(params_from_iter(bind(params)?)).map_err(text)?;
    let mut result = Vec::new();
    while let Some(row) = rows.next().map_err(text)? {
      let mut object = Map::new();
      for (index, column) in columns.iter().enumerate() {
        let value = match row.get_ref(index).map_err(text)? {
          ValueRef::Null => Value::Null,
          ValueRef::Integer(n) => n.into(),
          ValueRef::Real(n) => n.into(),
          ValueRef::Text(bytes) => std::str::from_utf8(bytes).map_err(text)?.into(),
          ValueRef::Blob(_) => return Err(format!("column {column} is a blob")),
        };
        object.insert(column.clone(), value);
      }
      result.push(object);
    }
    Ok(result)
  }

  /// All the statements in one transaction: everything is written or nothing.
  pub fn batch(&mut self, statements: &[Statement]) -> Result<(), String> {
    // Returning before the commit drops the transaction, which rolls it back.
    let transaction = self.0.transaction().map_err(text)?;
    for statement in statements {
      transaction.execute(&statement.sql, params_from_iter(bind(&statement.params)?)).map_err(text)?;
    }
    transaction.commit().map_err(text)
  }
}

/// Closes the open database first, so that a retry or a reload does not meet its own lock.
pub fn reopen(slot: &mut Option<Database>, path: &Path, create: bool) -> Result<(), OpenError> {
  *slot = None;
  *slot = Some(Database::open(path, create)?);
  Ok(())
}

fn text(error: impl ToString) -> String {
  error.to_string()
}

fn bind(params: &[Value]) -> Result<Vec<SqlValue>, String> {
  params
    .iter()
    .map(|param| match param {
      Value::Null => Ok(SqlValue::Null),
      Value::Bool(b) => Ok(SqlValue::Integer(i64::from(*b))),
      Value::Number(n) => match (n.as_i64(), n.is_f64(), n.as_f64()) {
        (Some(n), _, _) => Ok(SqlValue::Integer(n)),
        (None, true, Some(n)) => Ok(SqlValue::Real(n)),
        _ => Err(format!("number out of range: {n}")),
      },
      Value::String(s) => Ok(SqlValue::Text(s.clone())),
      Value::Array(_) | Value::Object(_) => Err("a parameter cannot be an array or an object".into()),
    })
    .collect()
}

#[cfg(test)]
mod tests {
  use super::*;
  use serde_json::json;
  use tempfile::TempDir;

  fn temp_db() -> (TempDir, Database) {
    let dir = tempfile::tempdir().unwrap();
    let db = Database::open(&dir.path().join("x.db"), true).unwrap();
    (dir, db)
  }

  fn sql(sql: &str) -> Statement {
    Statement { sql: sql.into(), params: Vec::new() }
  }

  fn scalar(db: &Database, query: &str) -> Value {
    let rows = db.select(query, &[]).unwrap();
    rows[0].values().next().unwrap().clone()
  }

  fn count(db: &Database, table: &str) -> i64 {
    scalar(db, &format!("SELECT count(*) FROM {table}")).as_i64().unwrap()
  }

  fn user_version(db: &Database) -> i64 {
    scalar(db, "PRAGMA user_version").as_i64().unwrap()
  }

  #[test]
  fn a_failing_statement_undoes_the_whole_batch() {
    let (_dir, mut db) = temp_db();
    db.batch(&[sql("CREATE TABLE t (n INTEGER NOT NULL) STRICT"), sql("INSERT INTO t VALUES (1)")]).unwrap();
    let err = db.batch(&[sql("INSERT INTO t VALUES (2)"), sql("PRAGMA user_version = 7"), sql("INSERT INTO t VALUES (NULL)")]);
    assert!(err.is_err());
    assert_eq!(count(&db, "t"), 1);
    assert_eq!(user_version(&db), 0);
    db.batch(&[sql("INSERT INTO t VALUES (3)")]).unwrap(); // no transaction was left open
    assert_eq!(count(&db, "t"), 2);
  }

  #[test]
  fn looking_for_a_missing_file_does_not_create_it() {
    let dir = tempfile::tempdir().unwrap();
    let path = dir.path().join("x.db");
    assert_eq!(Database::open(&path, false).err().unwrap().kind, OpenErrorKind::Missing);
    assert!(!path.exists());
  }

  #[test]
  fn a_second_opener_is_refused_until_the_first_closes() {
    let (dir, db) = temp_db();
    let path = dir.path().join("x.db");
    assert_eq!(Database::open(&path, true).err().unwrap().kind, OpenErrorKind::Locked);
    drop(db);
    assert!(Database::open(&path, false).is_ok());
  }

  #[test]
  fn opening_again_in_the_same_app_does_not_meet_its_own_lock() {
    let (dir, db) = temp_db();
    let mut slot = Some(db);
    assert!(reopen(&mut slot, &dir.path().join("x.db"), false).is_ok());
    assert!(slot.is_some());
  }

  #[test]
  fn a_file_that_is_not_a_database_fails_and_is_left_alone() {
    let dir = tempfile::tempdir().unwrap();
    let path = dir.path().join("x.db");
    let bytes = b"not a database ".repeat(20);
    std::fs::write(&path, &bytes).unwrap();
    let err = Database::open(&path, true).err().unwrap();
    assert_eq!(err.kind, OpenErrorKind::Failed);
    assert_eq!(err.path, path.display().to_string());
    assert_eq!(std::fs::read(&path).unwrap(), bytes);
  }

  #[test]
  fn data_survives_closing_and_opening() {
    let (dir, mut db) = temp_db();
    db.batch(&[sql("CREATE TABLE t (n INTEGER) STRICT"), sql("INSERT INTO t VALUES (42)")]).unwrap();
    drop(db);
    let db = Database::open(&dir.path().join("x.db"), false).unwrap();
    assert_eq!(scalar(&db, "SELECT n FROM t"), json!(42));
  }

  #[test]
  fn protective_settings_are_on() {
    let (_dir, db) = temp_db();
    assert_eq!(scalar(&db, "PRAGMA foreign_keys"), json!(1));
    assert_eq!(scalar(&db, "PRAGMA secure_delete"), json!(1));
    // SQLite counts this one as a write even without a value, so `select` refuses it.
    let journal_mode: String = db.0.query_row("PRAGMA journal_mode", [], |row| row.get(0)).unwrap();
    assert_eq!(journal_mode, "delete");
  }

  #[test]
  fn deleted_values_do_not_stay_on_disk() {
    let (dir, mut db) = temp_db();
    let marker = "Testi Asiakas";
    let insert = Statement { sql: "INSERT INTO t VALUES (?1)".into(), params: vec![json!(marker)] };
    db.batch(&[sql("CREATE TABLE t (name TEXT) STRICT"), insert]).unwrap();
    db.batch(&[sql("DELETE FROM t")]).unwrap();
    // The database is still open, as it is in the running app and after a crash.
    for name in ["x.db", "x.db-journal"] {
      let bytes = std::fs::read(dir.path().join(name)).unwrap_or_default();
      assert!(!bytes.windows(marker.len()).any(|window| window == marker.as_bytes()), "{name} still has the deleted value");
    }
  }

  #[cfg(unix)]
  #[test]
  fn an_unreachable_file_is_not_reported_as_missing() {
    use std::os::unix::fs::PermissionsExt;
    let (dir, db) = temp_db();
    drop(db);
    let path = dir.path().join("x.db");
    let set_mode = |mode| std::fs::set_permissions(dir.path(), std::fs::Permissions::from_mode(mode)).unwrap();
    set_mode(0o000);
    let kind = Database::open(&path, false).err().map(|e| e.kind);
    set_mode(0o700); // so that the folder can be removed
    assert_eq!(kind, Some(OpenErrorKind::Failed));
  }

  #[test]
  fn select_refuses_to_write() {
    let (_dir, mut db) = temp_db();
    db.batch(&[sql("CREATE TABLE t (n INTEGER) STRICT"), sql("INSERT INTO t VALUES (1)")]).unwrap();
    assert!(db.select("DELETE FROM t", &[]).is_err());
    assert_eq!(count(&db, "t"), 1);
  }

  #[test]
  fn values_keep_their_type() {
    let (_dir, mut db) = temp_db();
    let values = vec![json!(null), json!(1_766_450_000_000_i64), json!(1.5), json!("ä")];
    db.batch(&[
      sql("CREATE TABLE t (a ANY, b ANY, c ANY, d ANY) STRICT"),
      Statement { sql: "INSERT INTO t VALUES (?1, ?2, ?3, ?4)".into(), params: values.clone() },
    ])
    .unwrap();
    let rows = db.select("SELECT a, b, c, d FROM t WHERE d = ?1", &[json!("ä")]).unwrap();
    let row: Vec<Value> = ["a", "b", "c", "d"].iter().map(|column| rows[0][*column].clone()).collect();
    assert_eq!(row, values);
    assert!(db.select("SELECT ?1", &[json!([1])]).is_err());
    assert!(db.select("SELECT ?1", &[json!({})]).is_err());
  }

  #[test]
  fn development_has_its_own_file() {
    assert_eq!(file_name(true), "kirstunvartija-dev.db");
    assert_eq!(file_name(false), "kirstunvartija.db");
  }
}
