// Durable SQLite storage for Mindspace. One file, WAL journal, incremental writes,
// automatic daily backups, and recovery from the newest backup if the file is damaged.
const { DatabaseSync } = require('node:sqlite');
const fs = require('fs');
const path = require('path');

const KEEP_BACKUPS = 14;

class Store {
  constructor(dir, legacyJson) {
    this.dir = dir;
    this.file = path.join(dir, 'mindspace.db');
    this.backupDir = path.join(dir, 'backups');
    fs.mkdirSync(this.backupDir, { recursive: true });
    this.db = this.open();
    this.migrateLegacy(legacyJson);
    this.backup();
  }

  open() {
    const tryOpen = () => {
      const db = new DatabaseSync(this.file);
      try {
        db.exec('PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; PRAGMA foreign_keys=ON;');
        if (db.prepare('PRAGMA quick_check').get().quick_check !== 'ok') throw new Error('corrupt');
      } catch (e) { db.close(); throw e; } // release the file handle so Windows lets us move it
      db.exec(`
        CREATE TABLE IF NOT EXISTS items(
          id TEXT PRIMARY KEY, type TEXT NOT NULL, created INTEGER NOT NULL, updated INTEGER NOT NULL,
          pinned INTEGER NOT NULL DEFAULT 0, data TEXT NOT NULL);
        CREATE INDEX IF NOT EXISTS items_created ON items(created DESC);
        CREATE INDEX IF NOT EXISTS items_type ON items(type);
        CREATE TABLE IF NOT EXISTS spaces(id TEXT PRIMARY KEY, name TEXT NOT NULL, rule TEXT NOT NULL, pos INTEGER NOT NULL);
        CREATE TABLE IF NOT EXISTS deleted(id TEXT PRIMARY KEY, ts INTEGER NOT NULL);
        CREATE TABLE IF NOT EXISTS meta(key TEXT PRIMARY KEY, value TEXT);`);
      return db;
    };
    try { return tryOpen(); } catch (err) {
      // Damaged file: keep it for inspection, then restore the newest backup (if any).
      if (fs.existsSync(this.file)) fs.renameSync(this.file, `${this.file}.damaged-${Date.now()}`);
      for (const ext of ['-wal', '-shm']) try { fs.rmSync(this.file + ext, { force: true }); } catch {}
      const newest = this.backups()[0];
      if (newest) fs.copyFileSync(path.join(this.backupDir, newest), this.file);
      return tryOpen();
    }
  }

  migrateLegacy(legacyJson) {
    if (!legacyJson || !fs.existsSync(legacyJson)) return;
    if (this.db.prepare('SELECT COUNT(*) n FROM items').get().n > 0) return;
    try {
      const old = JSON.parse(fs.readFileSync(legacyJson, 'utf8'));
      this.write({ upsert: old.items || [], remove: [], spaces: old.spaces || [], deleted: old.deleted || {}, theme: old.theme });
      fs.renameSync(legacyJson, legacyJson + '.migrated');
    } catch { /* leave the legacy file untouched if it cannot be read */ }
  }

  load() {
    const items = this.db.prepare('SELECT data FROM items ORDER BY created DESC').all().map((r) => JSON.parse(r.data));
    const spaces = this.db.prepare('SELECT id,name,rule FROM spaces ORDER BY pos').all().map((r) => ({ ...r }));
    const deleted = Object.fromEntries(this.db.prepare('SELECT id,ts FROM deleted').all().map((r) => [r.id, r.ts]));
    const theme = this.db.prepare("SELECT value FROM meta WHERE key='theme'").get()?.value || 'light';
    return { items, spaces, deleted, theme };
  }

  // Applies only what changed, atomically: either the whole change lands or none of it.
  write({ upsert = [], remove = [], spaces, deleted, theme }) {
    const db = this.db;
    db.exec('BEGIN IMMEDIATE');
    try {
      const up = db.prepare(`INSERT INTO items(id,type,created,updated,pinned,data) VALUES(?,?,?,?,?,?)
        ON CONFLICT(id) DO UPDATE SET type=excluded.type, created=excluded.created, updated=excluded.updated, pinned=excluded.pinned, data=excluded.data`);
      for (const it of upsert) up.run(it.id, it.type, it.created, it.updated || it.created, it.pinned ? 1 : 0, JSON.stringify(it));
      const del = db.prepare('DELETE FROM items WHERE id=?');
      for (const id of remove) del.run(id);
      if (deleted) {
        const tomb = db.prepare('INSERT INTO deleted(id,ts) VALUES(?,?) ON CONFLICT(id) DO UPDATE SET ts=MAX(ts,excluded.ts)');
        for (const [id, ts] of Object.entries(deleted)) tomb.run(id, ts);
      }
      if (spaces) {
        db.exec('DELETE FROM spaces');
        const sp = db.prepare('INSERT INTO spaces(id,name,rule,pos) VALUES(?,?,?,?)');
        spaces.forEach((s, i) => sp.run(s.id, s.name, s.rule, i));
      }
      if (theme) db.prepare("INSERT INTO meta(key,value) VALUES('theme',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").run(theme);
      db.exec('COMMIT');
    } catch (e) { db.exec('ROLLBACK'); throw e; }
  }

  backups() { return fs.readdirSync(this.backupDir).filter((f) => /^mindspace-.*\.db$/.test(f)).sort().reverse(); }

  // One consistent snapshot per day (VACUUM INTO is safe while the app is running).
  backup() {
    try {
      const name = `mindspace-${new Date().toISOString().slice(0, 10)}.db`;
      const target = path.join(this.backupDir, name);
      if (this.db.prepare('SELECT COUNT(*) n FROM items').get().n > 0) {
        // Refresh today's snapshot (written aside, then swapped in, so a crash never leaves a half-written backup).
        const tmp = target + '.tmp'; fs.rmSync(tmp, { force: true });
        this.db.exec(`VACUUM INTO '${tmp.replace(/'/g, "''")}'`);
        fs.renameSync(tmp, target);
      }
      this.backups().slice(KEEP_BACKUPS).forEach((f) => fs.rmSync(path.join(this.backupDir, f), { force: true }));
    } catch { /* a failed backup must never block the app */ }
  }

  close() { this.backup(); try { this.db.exec('PRAGMA wal_checkpoint(TRUNCATE)'); this.db.close(); } catch {} }
}

module.exports = { Store };
