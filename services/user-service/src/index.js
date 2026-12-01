require("dotenv").config();
const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { v4: uuidv4 } = require("uuid");
const cors = require("cors");
const helmet = require("helmet");
const morgan = require("morgan");
const SqliteDb = require("./SqliteDb");

const app = express();
const PORT = process.env.PORT || 4001;
const DB_PATH = process.env.DB_PATH || "./data/users.db";

app.use(helmet());
app.use(cors());
app.use(morgan("combined"));
app.use(express.json());

const AVATAR_COLORS = ["#6366f1","#8b5cf6","#ec4899","#ef4444","#f97316","#eab308","#22c55e","#14b8a6","#3b82f6"];

let db = null;
let dbReady = false;

// Health — returns 503 until DB is initialized (so healthcheck waits properly)
app.get("/health", (req, res) => {
  if (!dbReady) return res.status(503).json({ status: "starting", service: "user-service" });
  res.json({ status: "ok", service: "user-service", db: "sqlite-wasm" });
});

app.post("/api/auth/register", async (req, res) => {
  if (!dbReady) return res.status(503).json({ error: "Service starting" });
  try {
    const { name, email, password } = req.body;
    if (!name || !email || !password)
      return res.status(400).json({ error: "name, email, and password required" });
    if (password.length < 6)
      return res.status(400).json({ error: "Password must be at least 6 characters" });
    const existing = db.queryOne("SELECT id FROM users WHERE email = ?", [email]);
    if (existing) return res.status(409).json({ error: "Email already registered" });
    const id = uuidv4();
    const passwordHash = await bcrypt.hash(password, 10);
    const avatarColor = AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)];
    db.run("INSERT INTO users (id, name, email, password_hash, avatar_color) VALUES (?, ?, ?, ?, ?)",
      [id, name, email, passwordHash, avatarColor]);
    const token = jwt.sign({ userId: id, email, name }, process.env.JWT_SECRET, { expiresIn: "7d" });
    res.status(201).json({ token, user: { id, name, email, avatarColor, role: "member" } });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

app.post("/api/auth/login", async (req, res) => {
  if (!dbReady) return res.status(503).json({ error: "Service starting" });
  try {
    const { email, password } = req.body;
    if (!email || !password)
      return res.status(400).json({ error: "email and password required" });
    const user = db.queryOne("SELECT * FROM users WHERE email = ?", [email]);
    if (!user) return res.status(401).json({ error: "Invalid credentials" });
    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) return res.status(401).json({ error: "Invalid credentials" });
    const token = jwt.sign({ userId: user.id, email: user.email, name: user.name }, process.env.JWT_SECRET, { expiresIn: "7d" });
    res.json({ token, user: { id: user.id, name: user.name, email: user.email, avatarColor: user.avatar_color, role: user.role } });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

app.get("/api/users/me", (req, res) => {
  if (!dbReady) return res.status(503).json({ error: "Service starting" });
  const userId = req.headers["x-user-id"];
  const user = db.queryOne("SELECT id, name, email, avatar_color, role, created_at FROM users WHERE id = ?", [userId]);
  if (!user) return res.status(404).json({ error: "User not found" });
  res.json({ id: user.id, name: user.name, email: user.email, avatarColor: user.avatar_color, role: user.role, createdAt: user.created_at });
});

app.get("/api/users", (req, res) => {
  if (!dbReady) return res.status(503).json({ error: "Service starting" });
  const users = db.query("SELECT id, name, email, avatar_color, role FROM users");
  res.json(users.map(u => ({ id: u.id, name: u.name, email: u.email, avatarColor: u.avatar_color, role: u.role })));
});

app.get("/api/users/:id", (req, res) => {
  if (!dbReady) return res.status(503).json({ error: "Service starting" });
  const user = db.queryOne("SELECT id, name, email, avatar_color, role FROM users WHERE id = ?", [req.params.id]);
  if (!user) return res.status(404).json({ error: "User not found" });
  res.json({ id: user.id, name: user.name, email: user.email, avatarColor: user.avatar_color, role: user.role });
});

app.put("/api/users/me", (req, res) => {
  if (!dbReady) return res.status(503).json({ error: "Service starting" });
  const userId = req.headers["x-user-id"];
  const { name } = req.body;
  if (!name) return res.status(400).json({ error: "name required" });
  db.run("UPDATE users SET name = ?, updated_at = datetime('now') WHERE id = ?", [name, userId]);
  const user = db.queryOne("SELECT id, name, email, avatar_color, role FROM users WHERE id = ?", [userId]);
  res.json({ id: user.id, name: user.name, email: user.email, avatarColor: user.avatar_color, role: user.role });
});

async function init() {
  // Start HTTP server immediately so healthcheck port is open
  app.listen(PORT, () => console.log(`👤 User Service starting on port ${PORT}...`));
  // Then init DB (WASM takes a few seconds)
  db = await SqliteDb.open(DB_PATH);
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      avatar_color TEXT NOT NULL DEFAULT '#6366f1',
      role TEXT NOT NULL DEFAULT 'member',
      created_at DATETIME DEFAULT (datetime('now')),
      updated_at DATETIME DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
  `);
  dbReady = true;
  console.log(`👤 User Service ready on port ${PORT}`);
}

process.on("SIGTERM", () => { db && db.close(); process.exit(0); });
process.on("SIGINT",  () => { db && db.close(); process.exit(0); });

init().catch(err => { console.error("Failed to init:", err); process.exit(1); });
