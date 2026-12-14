import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { hashPassword } from "./auth.js";

const here = dirname(fileURLToPath(import.meta.url));
const DB_PATH = process.env.DB_PATH || join(here, "data", "vault.db");
mkdirSync(dirname(DB_PATH), { recursive: true });

export const db = new DatabaseSync(DB_PATH);
db.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;");

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS profile (
  user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  rank TEXT NOT NULL,
  seafarer_id TEXT NOT NULL,
  date_of_birth TEXT NOT NULL DEFAULT '',
  nationality TEXT NOT NULL DEFAULT '',
  home_address TEXT NOT NULL DEFAULT '',
  next_of_kin TEXT NOT NULL DEFAULT '',
  coc_number TEXT NOT NULL DEFAULT '',
  issuing_state TEXT NOT NULL DEFAULT '',
  watchkeeping TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  home_port TEXT NOT NULL DEFAULT '',
  language TEXT NOT NULL DEFAULT 'English',
  push_notifications INTEGER NOT NULL DEFAULT 1,
  two_factor INTEGER NOT NULL DEFAULT 0,
  agency_name TEXT NOT NULL DEFAULT '',
  agency_email TEXT NOT NULL DEFAULT '',
  avatar_url TEXT NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS documents (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  expires TEXT,
  status TEXT NOT NULL,
  label TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (user_id, name)
);
CREATE TABLE IF NOT EXISTS voyages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  vessel TEXT NOT NULL,
  type TEXT NOT NULL,
  embark TEXT NOT NULL,
  disembark TEXT NOT NULL,
  rank TEXT NOT NULL,
  days INTEGER NOT NULL,
  active INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS certificates (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  code TEXT NOT NULL,
  status TEXT NOT NULL,
  expiry TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (user_id, name)
);
CREATE TABLE IF NOT EXISTS alerts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  time TEXT NOT NULL,
  read INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_documents_user ON documents(user_id);
CREATE INDEX IF NOT EXISTS idx_voyages_user ON voyages(user_id);
CREATE INDEX IF NOT EXISTS idx_certificates_user ON certificates(user_id);
CREATE INDEX IF NOT EXISTS idx_alerts_user ON alerts(user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
`);

export function transaction(fn) {
  db.exec("BEGIN");
  try {
    const out = fn();
    db.exec("COMMIT");
    return out;
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
}

const randomId = () => `SV-${new Date().getFullYear()}-${Math.floor(10000 + Math.random() * 90000)}`;

/** Creates a user with an empty vault. Caller must hold a transaction. */
export function createUser({ email, passwordHash, fullName }) {
  const { lastInsertRowid: userId } = db
    .prepare("INSERT INTO users (email, password_hash) VALUES (?, ?)")
    .run(email, passwordHash);
  db.prepare("INSERT INTO profile (user_id, full_name, rank, seafarer_id, email) VALUES (?, ?, ?, ?, ?)").run(
    userId, fullName, "Ordinary Seaman", randomId(), email,
  );
  db.prepare("INSERT INTO alerts (user_id, type, title, body, time) VALUES (?, 'info', ?, ?, 'Just now')").run(
    userId,
    "Welcome to Seafarer Vault",
    "Scan your first document from the dashboard and log your voyages under Sea Time.",
  );
  return Number(userId);
}

// Demo account with the original sample data, so the app has something to show.
export const DEMO_EMAIL = "demo@seafarervault.app";
export const DEMO_PASSWORD = "anchor-demo";

function seedDemo() {
  if (db.prepare("SELECT 1 FROM users WHERE email = ?").get(DEMO_EMAIL)) return;

  transaction(() => {
    const { lastInsertRowid } = db
      .prepare("INSERT INTO users (email, password_hash) VALUES (?, ?)")
      .run(DEMO_EMAIL, hashPassword(DEMO_PASSWORD));
    const uid = Number(lastInsertRowid);

    db.prepare(`INSERT INTO profile (user_id, full_name, rank, seafarer_id, date_of_birth, nationality, home_address,
      next_of_kin, coc_number, issuing_state, watchkeeping, email, phone, home_port, language,
      push_notifications, two_factor, agency_name, agency_email, avatar_url)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 1, ?, ?, ?)`).run(
      uid, "Thura Aung", "Chief Mate", "MMR-2019-CM-04821", "12 March 1992", "Myanmar", "Yangon, Myanmar",
      "Ma Khin Hnin (+95 9 876 543)", "MMR-COC-2021-4821", "Myanmar", "STCW II/1 — OOW",
      "thura.aung@seafarer.com", "+95 9 123 456 789", "Yangon, Myanmar", "English",
      "Pacific Maritime Agency", "contract@pacific-maritime.com",
      "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=160&h=160&fit=crop&auto=format",
    );

    const doc = db.prepare("INSERT INTO documents (user_id, name, expires, status, label) VALUES (?, ?, ?, ?, ?)");
    // Inserted oldest-first so newest-first ordering matches the original UI.
    [
      ["Passport", null, "valid", "Valid"],
      ["Seafarer Discharge Book", null, "valid", "Valid"],
      ["Medical Fitness (ENG1)", "28 Sep 2026", "warning", "Expires in 60–90 Days"],
      ["STCW Basic Safety", "15 Mar 2026", "valid", "Valid"],
    ].forEach((r) => doc.run(uid, ...r));

    const voy = db.prepare(
      "INSERT INTO voyages (user_id, vessel, type, embark, disembark, rank, days, active) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
    );
    voy.run(uid, "M/V Pacific Pioneer", "Container", "15 Oct 2025", "15 Mar 2026", "Chief Mate", 152, 0);
    voy.run(uid, "M/V Morning Star", "Tanker", "01 Apr 2026", "28 Sep 2026", "Chief Mate", 180, 1);

    const cert = db.prepare("INSERT INTO certificates (user_id, name, code, status, expiry) VALUES (?, ?, ?, ?, ?)");
    [
      ["STCW Basic Safety Training", "VI/1", "valid", "15 Mar 2026"],
      ["Medical Fitness (ENG1)", "MED", "warning", "28 Sep 2026"],
      ["Proficiency in Survival Craft", "VI/2-1", "valid", "10 Jan 2027"],
      ["Advanced Fire Fighting", "VI/3", "valid", "22 Jun 2027"],
      ["GOC (GMDSS)", "IV/2", "valid", "05 Nov 2026"],
    ].forEach((r) => cert.run(uid, ...r));

    const alert = db.prepare("INSERT INTO alerts (user_id, type, title, body, time, read) VALUES (?, ?, ?, ?, ?, ?)");
    [
      ["success", "Passport Verified", "Your passport scan was successfully verified. Valid until 2030.", "1w ago", 1],
      ["info", "PDOS Reminder", "Pre-Departure Orientation Seminar certificate should be renewed before your next embarkation.", "5d ago", 1],
      ["success", "Sea Time Log Updated", "Your current voyage on M/V Morning Star has been automatically updated to 180 days total.", "3d ago", 1],
      ["info", "New Contract Offer", "A manning agency has sent a new Chief Mate contract for M/V Arctic Dawn. Review the offer in your inbox.", "2d ago", 0],
      ["warning", "Medical Fitness (ENG1) Due Soon", "ENG1 medical expires 28 Sep 2026 — within the 90-day warning window. Schedule your appointment now.", "1d ago", 0],
      ["critical", "STCW Basic Safety — Expiring", "Your STCW Basic Safety certificate expires in 15 Mar 2026. Renew immediately to avoid contract disruption.", "2h ago", 0],
    ].forEach((r) => alert.run(uid, ...r));
  });
}

if (process.env.SEED_DEMO !== "0") seedDemo();
