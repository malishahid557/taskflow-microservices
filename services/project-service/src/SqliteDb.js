/**
 * SqliteDb — A synchronous-style wrapper around @sqlite.org/sqlite-wasm
 * that persists to disk after every write operation.
 *
 * Usage:
 *   const db = await SqliteDb.open('/app/data/mydb.db');
 *   db.exec('CREATE TABLE IF NOT EXISTS ...');
 *   const rows = db.query('SELECT * FROM t WHERE id = ?', [id]);
 *   const one  = db.queryOne('SELECT * FROM t WHERE id = ?', [id]);
 *   db.run('INSERT INTO t VALUES(?,?)', [id, name]);
 */

const fs = require("fs");
const path = require("path");

class SqliteDb {
  constructor(sqlite3, db, filePath) {
    this._s3 = sqlite3;
    this._db = db;
    this._path = filePath;
    this._dirty = false;
    // Auto-flush every 500ms if dirty
    this._flushTimer = setInterval(() => {
      if (this._dirty) this._persist();
    }, 500);
  }

  static async open(filePath) {
    const { default: sqlite3InitModule } = require("@sqlite.org/sqlite-wasm");
    const sqlite3 = await sqlite3InitModule({ print: () => {}, printErr: () => {} });

    fs.mkdirSync(path.dirname(filePath), { recursive: true });

    let db;
    if (fs.existsSync(filePath)) {
      // Load existing DB from disk
      const bytes = fs.readFileSync(filePath);
      db = new sqlite3.oo1.DB(":memory:");
      const capi = sqlite3.capi, wasm = sqlite3.wasm;
      const pData = wasm.alloc(bytes.length);
      wasm.heap8u().set(bytes, pData);
      const rc = capi.sqlite3_deserialize(
        db.pointer, "main", pData, bytes.length, bytes.length,
        capi.SQLITE_DESERIALIZE_FREEONCLOSE
      );
      if (rc !== 0) throw new Error(`sqlite3_deserialize failed: rc=${rc}`);
    } else {
      db = new sqlite3.oo1.DB(":memory:");
    }

    return new SqliteDb(sqlite3, db, filePath);
  }

  _persist() {
    try {
      const capi = this._s3.capi, wasm = this._s3.wasm;
      const pSize = wasm.allocPtr();
      const pData = capi.sqlite3_serialize(this._db.pointer, "main", pSize, 0);
      const sz = wasm.peekPtr(pSize);
      wasm.dealloc(pSize);
      if (pData && sz > 0) {
        const bytes = wasm.heap8u().slice(pData, pData + sz);
        capi.sqlite3_free(pData);
        const tmp = this._path + ".tmp";
        fs.writeFileSync(tmp, Buffer.from(bytes));
        fs.renameSync(tmp, this._path); // atomic
      }
      this._dirty = false;
    } catch (e) {
      console.error("[SqliteDb] persist error:", e.message);
    }
  }

  /** Execute DDL or DML with no return value */
  exec(sql) {
    this._db.exec(sql);
    this._dirty = true;
    return this;
  }

  /** Run a parameterized statement (INSERT/UPDATE/DELETE) */
  run(sql, params = []) {
    const stmt = this._db.prepare(sql);
    try {
      if (params.length) stmt.bind(params);
      stmt.step();
    } finally {
      stmt.finalize();
    }
    this._dirty = true;
    return this;
  }

  /** Return all matching rows as objects */
  query(sql, params = []) {
    const rows = [];
    this._db.exec(sql, {
      bind: params.length ? params : undefined,
      rowMode: "object",
      resultRows: rows,
    });
    return rows;
  }

  /** Return first matching row as object, or null */
  queryOne(sql, params = []) {
    const rows = this.query(sql, params);
    return rows[0] ?? null;
  }

  /** Return a single scalar value */
  scalar(sql, params = []) {
    const rows = [];
    this._db.exec(sql, {
      bind: params.length ? params : undefined,
      rowMode: "array",
      resultRows: rows,
    });
    return rows[0]?.[0] ?? null;
  }

  /** Run multiple statements in a transaction */
  transaction(fn) {
    this._db.transaction(() => fn(this));
    this._dirty = true;
  }

  /** Force flush to disk */
  flush() {
    this._persist();
  }

  close() {
    clearInterval(this._flushTimer);
    if (this._dirty) this._persist();
    this._db.close();
  }
}

module.exports = SqliteDb;
