import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { dirname, extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { createUser, db, DEMO_EMAIL, DEMO_PASSWORD, transaction } from "./db.js";
import { EXTRA_CERT_POOL, RANKS, SCAN_POOL, VESSEL_POOL } from "./catalog.js";
import {
  clearFailures,
  hashPassword,
  hashToken,
  isThrottled,
  newSessionToken,
  parseCookies,
  recordFailure,
  SESSION_COOKIE,
  SESSION_TTL_MS,
  sessionCookie,
  verifyAgainstDummy,
  verifyPassword,
} from "./auth.js";

const PORT = Number(process.env.PORT) || 3001;
const DIST = join(dirname(fileURLToPath(import.meta.url)), "..", "dist");
const SHOW_DEMO = process.env.SEED_DEMO !== "0";

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

// ---------- row mappers ----------
const toAlert = (r) => ({ ...r, read: !!r.read });
const toVoyage = (r) => ({ ...r, active: !!r.active });
const toProfile = (r) => ({
  fullName: r.full_name,
  rank: r.rank,
  seafarerId: r.seafarer_id,
  dateOfBirth: r.date_of_birth,
  nationality: r.nationality,
  homeAddress: r.home_address,
  nextOfKin: r.next_of_kin,
  cocNumber: r.coc_number,
  issuingState: r.issuing_state,
  watchkeeping: r.watchkeeping,
  email: r.email,
  phone: r.phone,
  homePort: r.home_port,
  language: r.language,
  pushNotifications: !!r.push_notifications,
  twoFactor: !!r.two_factor,
  agencyName: r.agency_name,
  agencyEmail: r.agency_email,
  avatarUrl: r.avatar_url,
});

const PROFILE_COLUMNS = {
  fullName: "full_name",
  rank: "rank",
  dateOfBirth: "date_of_birth",
  nationality: "nationality",
  homeAddress: "home_address",
  nextOfKin: "next_of_kin",
  email: "email",
  phone: "phone",
  homePort: "home_port",
  language: "language",
  pushNotifications: "push_notifications",
  twoFactor: "two_factor",
};

const today = () =>
  new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });

const getProfile = (uid) => toProfile(db.prepare("SELECT * FROM profile WHERE user_id = ?").get(uid));
const getUser = (uid) => db.prepare("SELECT id, email FROM users WHERE id = ?").get(uid);

// ---------- sessions ----------
function startSession(res, userId) {
  const token = newSessionToken();
  db.prepare("INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)").run(
    hashToken(token), userId, Date.now() + SESSION_TTL_MS,
  );
  res.setHeader("Set-Cookie", sessionCookie(token, SESSION_TTL_MS));
}

function sessionUserId(req) {
  const token = parseCookies(req.headers.cookie)[SESSION_COOKIE];
  if (!token) return null;
  const row = db.prepare("SELECT user_id, expires_at FROM sessions WHERE token_hash = ?").get(hashToken(token));
  if (!row) return null;
  if (row.expires_at < Date.now()) {
    db.prepare("DELETE FROM sessions WHERE token_hash = ?").run(hashToken(token));
    return null;
  }
  return row.user_id;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
function readCredentials(body) {
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";
  if (!EMAIL_RE.test(email) || email.length > 254) throw new HttpError(400, "Enter a valid email address");
  if (!password) throw new HttpError(400, "Enter your password");
  return { email, password };
}

// ---------- routes ----------
// Handlers get { params, body, uid, req, res }. Routes are private unless marked public.
const routes = [
  ["GET", "/api/health", () => ({ ok: true }), { public: true }],

  // Auth
  ["GET", "/api/auth/config", () => ({ demo: SHOW_DEMO ? { email: DEMO_EMAIL, password: DEMO_PASSWORD } : null }), { public: true }],
  ["GET", "/api/auth/me", ({ req }) => {
    const uid = sessionUserId(req);
    if (!uid) throw new HttpError(401, "Not signed in");
    return { user: getUser(uid) };
  }, { public: true }],
  ["POST", "/api/auth/signup", ({ body, res }) => {
    const { email, password } = readCredentials(body);
    const fullName = typeof body.fullName === "string" ? body.fullName.trim() : "";
    if (!fullName || fullName.length > 100) throw new HttpError(400, "Enter your full name");
    if (password.length < 8) throw new HttpError(400, "Password must be at least 8 characters");
    if (password.length > 200) throw new HttpError(400, "Password is too long");
    const taken = () => new HttpError(409, "An account with this email already exists");
    if (db.prepare("SELECT 1 FROM users WHERE email = ?").get(email)) throw taken();
    let uid;
    try {
      uid = transaction(() => createUser({ email, passwordHash: hashPassword(password), fullName }));
    } catch (e) {
      if (String(e.message).includes("UNIQUE")) throw taken();
      throw e;
    }
    startSession(res, uid);
    return { user: getUser(uid) };
  }, { public: true }],
  ["POST", "/api/auth/login", ({ body, req, res }) => {
    const { email, password } = readCredentials(body);
    const key = `${email}|${req.socket.remoteAddress}`;
    if (isThrottled(key)) throw new HttpError(429, "Too many failed attempts. Try again in 15 minutes.");
    const user = db.prepare("SELECT id, password_hash FROM users WHERE email = ?").get(email);
    const ok = user ? verifyPassword(password, user.password_hash) : (verifyAgainstDummy(password), false);
    if (!ok) {
      recordFailure(key);
      throw new HttpError(401, "Incorrect email or password");
    }
    clearFailures(key);
    db.prepare("DELETE FROM sessions WHERE user_id = ? AND expires_at < ?").run(user.id, Date.now());
    startSession(res, user.id);
    return { user: getUser(user.id) };
  }, { public: true }],
  ["POST", "/api/auth/logout", ({ req, res }) => {
    const token = parseCookies(req.headers.cookie)[SESSION_COOKIE];
    if (token) db.prepare("DELETE FROM sessions WHERE token_hash = ?").run(hashToken(token));
    res.setHeader("Set-Cookie", sessionCookie("", 0));
    return { ok: true };
  }, { public: true }],

  // Profile
  ["GET", "/api/profile", ({ uid }) => getProfile(uid)],
  ["PATCH", "/api/profile", ({ uid, body }) => {
    const sets = [];
    const vals = [];
    for (const [key, col] of Object.entries(PROFILE_COLUMNS)) {
      if (!(key in body)) continue;
      let v = body[key];
      if (key === "rank" && !RANKS.includes(v)) throw new HttpError(400, `Unknown rank: ${v}`);
      if (typeof v === "boolean") v = v ? 1 : 0;
      else if (typeof v !== "string" || v.length > 200) throw new HttpError(400, `Invalid value for ${key}`);
      sets.push(`${col} = ?`);
      vals.push(v);
    }
    if (!sets.length) throw new HttpError(400, "No updatable fields supplied");
    db.prepare(`UPDATE profile SET ${sets.join(", ")} WHERE user_id = ?`).run(...vals, uid);
    if ("rank" in body) {
      db.prepare("INSERT INTO alerts (user_id, type, title, body, time, read) VALUES (?, 'success', ?, ?, 'Just now', 0)").run(
        uid, "Rank Updated", `Your rank has been updated to ${body.rank}.`,
      );
    }
    return getProfile(uid);
  }],

  // Documents
  ["GET", "/api/documents", ({ uid }) => db.prepare("SELECT * FROM documents WHERE user_id = ? ORDER BY id DESC").all(uid)],
  ["POST", "/api/documents/scan", ({ uid }) => {
    // Simulated OCR: return a document not already on file.
    const have = new Set(db.prepare("SELECT name FROM documents WHERE user_id = ?").all(uid).map((d) => d.name));
    const candidates = SCAN_POOL.filter((d) => !have.has(d.name));
    if (!candidates.length) throw new HttpError(409, "No new documents detected");
    return candidates[Math.floor(Math.random() * candidates.length)];
  }],
  ["POST", "/api/documents", ({ uid, body }) => {
    const { name, expires = null, status = "valid", label = "Valid" } = body;
    if (!name || typeof name !== "string") throw new HttpError(400, "name is required");
    if (!["valid", "warning", "expired"].includes(status)) throw new HttpError(400, "Invalid status");
    try {
      const { lastInsertRowid } = db
        .prepare("INSERT INTO documents (user_id, name, expires, status, label) VALUES (?, ?, ?, ?, ?)")
        .run(uid, name, expires, status, label);
      return db.prepare("SELECT * FROM documents WHERE id = ?").get(lastInsertRowid);
    } catch (e) {
      if (String(e.message).includes("UNIQUE")) throw new HttpError(409, "Document already on file");
      throw e;
    }
  }],
  ["DELETE", "/api/documents/:id", ({ uid, params }) => {
    const { changes } = db.prepare("DELETE FROM documents WHERE id = ? AND user_id = ?").run(params.id, uid);
    if (!changes) throw new HttpError(404, "Document not found");
    return { ok: true };
  }],

  // Voyages
  ["GET", "/api/vessels", () => VESSEL_POOL],
  ["GET", "/api/voyages", ({ uid }) =>
    db.prepare("SELECT * FROM voyages WHERE user_id = ? ORDER BY id DESC").all(uid).map(toVoyage)],
  ["POST", "/api/voyages", ({ uid, body }) => {
    const vessel = VESSEL_POOL.find((v) => v.vessel === body.vessel);
    if (!vessel) throw new HttpError(400, "Unknown vessel");
    const days = Number.isInteger(body.days) && body.days > 0 ? body.days : 30 + Math.floor(Math.random() * 150);
    const { lastInsertRowid } = db
      .prepare("INSERT INTO voyages (user_id, vessel, type, embark, disembark, rank, days, active) VALUES (?, ?, ?, ?, ?, ?, ?, 0)")
      .run(uid, vessel.vessel, vessel.type, today(), "Ongoing", getProfile(uid).rank, days);
    return toVoyage(db.prepare("SELECT * FROM voyages WHERE id = ?").get(lastInsertRowid));
  }],
  ["DELETE", "/api/voyages/:id", ({ uid, params }) => {
    const { changes } = db.prepare("DELETE FROM voyages WHERE id = ? AND user_id = ?").run(params.id, uid);
    if (!changes) throw new HttpError(404, "Voyage not found");
    return { ok: true };
  }],

  // Certificates
  ["GET", "/api/certificates", ({ uid }) => {
    const certs = db.prepare("SELECT * FROM certificates WHERE user_id = ? ORDER BY id ASC").all(uid);
    const have = new Set(certs.map((c) => c.name));
    return { certificates: certs, canAddMore: EXTRA_CERT_POOL.some((c) => !have.has(c.name)) };
  }],
  ["POST", "/api/certificates", ({ uid }) => {
    const have = new Set(db.prepare("SELECT name FROM certificates WHERE user_id = ?").all(uid).map((c) => c.name));
    const next = EXTRA_CERT_POOL.find((c) => !have.has(c.name));
    if (!next) throw new HttpError(409, "No more certificates available to add");
    const { lastInsertRowid } = db
      .prepare("INSERT INTO certificates (user_id, name, code, status, expiry) VALUES (?, ?, ?, ?, ?)")
      .run(uid, next.name, next.code, next.status, next.expiry);
    return db.prepare("SELECT * FROM certificates WHERE id = ?").get(lastInsertRowid);
  }],

  // Alerts
  ["GET", "/api/alerts", ({ uid }) =>
    db.prepare("SELECT * FROM alerts WHERE user_id = ? ORDER BY id DESC").all(uid).map(toAlert)],
  ["POST", "/api/alerts/read-all", ({ uid }) => {
    db.prepare("UPDATE alerts SET read = 1 WHERE user_id = ?").run(uid);
    return { ok: true };
  }],
  ["PATCH", "/api/alerts/:id", ({ uid, params, body }) => {
    const { changes } = db
      .prepare("UPDATE alerts SET read = ? WHERE id = ? AND user_id = ?")
      .run(body.read === false ? 0 : 1, params.id, uid);
    if (!changes) throw new HttpError(404, "Alert not found");
    return toAlert(db.prepare("SELECT * FROM alerts WHERE id = ?").get(params.id));
  }],
  ["DELETE", "/api/alerts/:id", ({ uid, params }) => {
    const { changes } = db.prepare("DELETE FROM alerts WHERE id = ? AND user_id = ?").run(params.id, uid);
    if (!changes) throw new HttpError(404, "Alert not found");
    return { ok: true };
  }],
].map(([method, path, handler, opts = {}]) => {
  const keys = [];
  const re = new RegExp(
    "^" + path.replace(/:(\w+)/g, (_, k) => (keys.push(k), "([^/]+)")) + "/?$",
  );
  return { method, re, keys, handler, public: !!opts.public };
});

// ---------- http plumbing ----------
async function readJson(req) {
  let raw = "";
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > 1e6) throw new HttpError(413, "Body too large");
  }
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error();
    return parsed;
  } catch {
    throw new HttpError(400, "Invalid JSON body");
  }
}

function send(res, status, data) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
  res.end(JSON.stringify(data));
}

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".css": "text/css",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
};

// Serve the built frontend (npm run build) so one process can run the whole app.
async function serveStatic(pathname, res) {
  const safe = normalize(pathname).replace(/^(\.\.[/\\])+/, "");
  let file = join(DIST, safe);
  if (!file.startsWith(DIST)) return false;
  try {
    if (!(await stat(file)).isFile()) throw new Error();
  } catch {
    file = join(DIST, "index.html"); // SPA fallback
  }
  try {
    const data = await readFile(file);
    res.writeHead(200, { "Content-Type": MIME[extname(file)] || "application/octet-stream" });
    res.end(data);
    return true;
  } catch {
    return false;
  }
}

const MUTATING = new Set(["POST", "PATCH", "PUT", "DELETE"]);

const server = createServer(async (req, res) => {
  const { pathname } = new URL(req.url, "http://localhost");
  try {
    if (pathname.startsWith("/api/")) {
      // CSRF guard: browsers won't send this custom header cross-site without a CORS preflight,
      // which this server never approves.
      if (MUTATING.has(req.method) && req.headers["x-requested-with"] !== "SeafarerVault") {
        throw new HttpError(403, "Missing X-Requested-With header");
      }
      let pathMatched = false;
      for (const r of routes) {
        const m = r.re.exec(pathname);
        if (!m) continue;
        pathMatched = true;
        if (r.method !== req.method) continue;
        const uid = r.public ? null : sessionUserId(req);
        if (!r.public && !uid) throw new HttpError(401, "Not signed in");
        const params = Object.fromEntries(r.keys.map((k, i) => [k, decodeURIComponent(m[i + 1])]));
        const body = ["POST", "PATCH", "PUT"].includes(req.method) ? await readJson(req) : {};
        const status = req.method === "POST" && !pathname.startsWith("/api/auth/") ? 201 : 200;
        return send(res, status, await r.handler({ params, body, uid, req, res }));
      }
      throw new HttpError(pathMatched ? 405 : 404, pathMatched ? "Method not allowed" : "Not found");
    }
    if (req.method === "GET" && (await serveStatic(pathname, res))) return;
    throw new HttpError(404, "Not found");
  } catch (e) {
    const status = e instanceof HttpError ? e.status : 500;
    if (status === 500) console.error(e);
    send(res, status, { error: status === 500 ? "Internal server error" : e.message });
  }
});

server.listen(PORT, () => {
  console.log(`Seafarer Vault API listening on http://localhost:${PORT}`);
});
