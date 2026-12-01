require("dotenv").config();
const express = require("express");
const { v4: uuidv4 } = require("uuid");
const cors = require("cors");
const helmet = require("helmet");
const morgan = require("morgan");
const SqliteDb = require("./SqliteDb");

const app = express();
const PORT = process.env.PORT || 4002;
const DB_PATH = process.env.DB_PATH || "./data/projects.db";

app.use(helmet()); app.use(cors()); app.use(morgan("combined")); app.use(express.json());

let db = null;
let dbReady = false;

app.get("/health", (req, res) => {
  if (!dbReady) return res.status(503).json({ status: "starting", service: "project-service" });
  res.json({ status: "ok", service: "project-service" });
});

function requireReady(req, res, next) {
  if (!dbReady) return res.status(503).json({ error: "Service starting" });
  next();
}

app.get("/api/projects", requireReady, (req, res) => {
  const userId = req.headers["x-user-id"];
  const projects = db.query(
    "SELECT DISTINCT p.* FROM projects p LEFT JOIN project_members pm ON p.id = pm.project_id WHERE p.owner_id = ? OR pm.user_id = ? ORDER BY p.created_at DESC",
    [userId, userId]
  );
  const result = projects.map(p => {
    const members = db.query("SELECT user_id, role FROM project_members WHERE project_id = ?", [p.id]);
    return { ...p, ownerId: p.owner_id, members };
  });
  res.json(result);
});

app.get("/api/projects/:id", requireReady, (req, res) => {
  const userId = req.headers["x-user-id"];
  const project = db.queryOne("SELECT * FROM projects WHERE id = ?", [req.params.id]);
  if (!project) return res.status(404).json({ error: "Project not found" });
  const members = db.query("SELECT user_id, role FROM project_members WHERE project_id = ?", [req.params.id]);
  const isMember = project.owner_id === userId || members.some(m => m.user_id === userId);
  if (!isMember) return res.status(403).json({ error: "Access denied" });
  res.json({ ...project, ownerId: project.owner_id, members });
});

app.post("/api/projects", requireReady, (req, res) => {
  const userId = req.headers["x-user-id"];
  const { name, description, color, icon } = req.body;
  if (!name) return res.status(400).json({ error: "name required" });
  const id = uuidv4();
  db.run("INSERT INTO projects (id, name, description, color, icon, owner_id) VALUES (?, ?, ?, ?, ?, ?)",
    [id, name, description || "", color || "#6366f1", icon || "📋", userId]);
  db.run("INSERT INTO project_members (project_id, user_id, role) VALUES (?, ?, 'owner')", [id, userId]);
  const project = db.queryOne("SELECT * FROM projects WHERE id = ?", [id]);
  res.status(201).json({ ...project, ownerId: project.owner_id, members: [{ user_id: userId, role: "owner" }] });
});

app.put("/api/projects/:id", requireReady, (req, res) => {
  const userId = req.headers["x-user-id"];
  const project = db.queryOne("SELECT * FROM projects WHERE id = ?", [req.params.id]);
  if (!project) return res.status(404).json({ error: "Project not found" });
  if (project.owner_id !== userId) return res.status(403).json({ error: "Only owner can edit" });
  const { name, description, color, icon, status } = req.body;
  if (name !== undefined)        db.run("UPDATE projects SET name = ? WHERE id = ?", [name, req.params.id]);
  if (description !== undefined) db.run("UPDATE projects SET description = ? WHERE id = ?", [description, req.params.id]);
  if (color !== undefined)       db.run("UPDATE projects SET color = ? WHERE id = ?", [color, req.params.id]);
  if (icon !== undefined)        db.run("UPDATE projects SET icon = ? WHERE id = ?", [icon, req.params.id]);
  if (status !== undefined)      db.run("UPDATE projects SET status = ? WHERE id = ?", [status, req.params.id]);
  db.run("UPDATE projects SET updated_at = datetime('now') WHERE id = ?", [req.params.id]);
  const updated = db.queryOne("SELECT * FROM projects WHERE id = ?", [req.params.id]);
  const members = db.query("SELECT user_id, role FROM project_members WHERE project_id = ?", [req.params.id]);
  res.json({ ...updated, ownerId: updated.owner_id, members });
});

app.delete("/api/projects/:id", requireReady, (req, res) => {
  const userId = req.headers["x-user-id"];
  const project = db.queryOne("SELECT * FROM projects WHERE id = ?", [req.params.id]);
  if (!project) return res.status(404).json({ error: "Project not found" });
  if (project.owner_id !== userId) return res.status(403).json({ error: "Only owner can delete" });
  db.run("DELETE FROM project_members WHERE project_id = ?", [req.params.id]);
  db.run("DELETE FROM projects WHERE id = ?", [req.params.id]);
  res.json({ message: "Project deleted" });
});

app.post("/api/projects/:id/members", requireReady, (req, res) => {
  const userId = req.headers["x-user-id"];
  const project = db.queryOne("SELECT * FROM projects WHERE id = ?", [req.params.id]);
  if (!project) return res.status(404).json({ error: "Project not found" });
  if (project.owner_id !== userId) return res.status(403).json({ error: "Only owner can add members" });
  const { memberId, role } = req.body;
  if (!memberId) return res.status(400).json({ error: "memberId required" });
  const existing = db.queryOne("SELECT * FROM project_members WHERE project_id = ? AND user_id = ?", [req.params.id, memberId]);
  if (existing) return res.status(409).json({ error: "User already a member" });
  db.run("INSERT INTO project_members (project_id, user_id, role) VALUES (?, ?, ?)", [req.params.id, memberId, role || "member"]);
  res.status(201).json({ message: "Member added" });
});

async function init() {
  app.listen(PORT, () => console.log(`📁 Project Service starting on port ${PORT}...`));
  db = await SqliteDb.open(DB_PATH);
  db.exec(`
    CREATE TABLE IF NOT EXISTS projects (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      description TEXT DEFAULT '',
      color TEXT NOT NULL DEFAULT '#6366f1',
      icon TEXT NOT NULL DEFAULT '📋',
      owner_id TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'active',
      created_at DATETIME DEFAULT (datetime('now')),
      updated_at DATETIME DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS project_members (
      project_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'member',
      joined_at DATETIME DEFAULT (datetime('now')),
      PRIMARY KEY (project_id, user_id)
    );
    CREATE INDEX IF NOT EXISTS idx_projects_owner ON projects(owner_id);
    CREATE INDEX IF NOT EXISTS idx_members_user ON project_members(user_id);
  `);
  dbReady = true;
  console.log(`📁 Project Service ready on port ${PORT}`);
}

process.on("SIGTERM", () => { db && db.close(); process.exit(0); });
process.on("SIGINT",  () => { db && db.close(); process.exit(0); });

init().catch(err => { console.error("Failed to init:", err); process.exit(1); });
