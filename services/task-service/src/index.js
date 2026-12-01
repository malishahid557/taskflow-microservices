require("dotenv").config();
const express = require("express");
const { v4: uuidv4 } = require("uuid");
const cors = require("cors");
const helmet = require("helmet");
const morgan = require("morgan");
const SqliteDb = require("./SqliteDb");

const app = express();
const PORT = process.env.PORT || 4003;
const DB_PATH = process.env.DB_PATH || "./data/tasks.db";

app.use(helmet()); app.use(cors()); app.use(morgan("combined")); app.use(express.json());

let db = null;
let dbReady = false;

app.get("/health", (req, res) => {
  if (!dbReady) return res.status(503).json({ status: "starting", service: "task-service" });
  res.json({ status: "ok", service: "task-service" });
});

function requireReady(req, res, next) {
  if (!dbReady) return res.status(503).json({ error: "Service starting" });
  next();
}

app.get("/api/tasks", requireReady, (req, res) => {
  const { projectId, status, assigneeId } = req.query;
  let sql = "SELECT * FROM tasks WHERE 1=1";
  const params = [];
  if (projectId)  { sql += " AND project_id = ?";  params.push(projectId); }
  if (status)     { sql += " AND status = ?";       params.push(status); }
  if (assigneeId) { sql += " AND assignee_id = ?";  params.push(assigneeId); }
  sql += " ORDER BY position ASC, created_at DESC";
  const tasks = db.query(sql, params);
  res.json(tasks.map(t => ({ ...t, tags: JSON.parse(t.tags || "[]") })));
});

app.get("/api/tasks/stats/:projectId", requireReady, (req, res) => {
  const stats = db.query("SELECT status, COUNT(*) as count FROM tasks WHERE project_id = ? GROUP BY status", [req.params.projectId]);
  res.json(stats);
});

app.get("/api/tasks/:id", requireReady, (req, res) => {
  const task = db.queryOne("SELECT * FROM tasks WHERE id = ?", [req.params.id]);
  if (!task) return res.status(404).json({ error: "Task not found" });
  const comments = db.query("SELECT * FROM comments WHERE task_id = ? ORDER BY created_at ASC", [req.params.id]);
  res.json({ ...task, tags: JSON.parse(task.tags || "[]"), comments });
});

app.post("/api/tasks", requireReady, (req, res) => {
  const userId = req.headers["x-user-id"];
  const { projectId, title, description, priority, assigneeId, dueDate, tags, status } = req.body;
  if (!projectId || !title) return res.status(400).json({ error: "projectId and title required" });
  const id = uuidv4();
  const posRow = db.queryOne("SELECT MAX(position) as mp FROM tasks WHERE project_id = ? AND status = ?", [projectId, status || "todo"]);
  const position = ((posRow && posRow.mp) || 0) + 1000;
  db.run(
    "INSERT INTO tasks (id, project_id, title, description, status, priority, assignee_id, reporter_id, due_date, tags, position) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
    [id, projectId, title, description || "", status || "todo", priority || "medium",
     assigneeId || null, userId, dueDate || null, JSON.stringify(tags || []), position]
  );
  const task = db.queryOne("SELECT * FROM tasks WHERE id = ?", [id]);
  res.status(201).json({ ...task, tags: JSON.parse(task.tags || "[]") });
});

app.put("/api/tasks/:id", requireReady, (req, res) => {
  const task = db.queryOne("SELECT * FROM tasks WHERE id = ?", [req.params.id]);
  if (!task) return res.status(404).json({ error: "Task not found" });
  const { title, description, status, priority, assigneeId, dueDate, tags, position } = req.body;
  if (title !== undefined)       db.run("UPDATE tasks SET title = ? WHERE id = ?", [title, req.params.id]);
  if (description !== undefined) db.run("UPDATE tasks SET description = ? WHERE id = ?", [description, req.params.id]);
  if (status !== undefined)      db.run("UPDATE tasks SET status = ? WHERE id = ?", [status, req.params.id]);
  if (priority !== undefined)    db.run("UPDATE tasks SET priority = ? WHERE id = ?", [priority, req.params.id]);
  if (assigneeId !== undefined)  db.run("UPDATE tasks SET assignee_id = ? WHERE id = ?", [assigneeId || null, req.params.id]);
  if (dueDate !== undefined)     db.run("UPDATE tasks SET due_date = ? WHERE id = ?", [dueDate || null, req.params.id]);
  if (tags !== undefined)        db.run("UPDATE tasks SET tags = ? WHERE id = ?", [JSON.stringify(tags), req.params.id]);
  if (position !== undefined)    db.run("UPDATE tasks SET position = ? WHERE id = ?", [position, req.params.id]);
  db.run("UPDATE tasks SET updated_at = datetime('now') WHERE id = ?", [req.params.id]);
  const updated = db.queryOne("SELECT * FROM tasks WHERE id = ?", [req.params.id]);
  res.json({ ...updated, tags: JSON.parse(updated.tags || "[]") });
});

app.delete("/api/tasks/:id", requireReady, (req, res) => {
  const task = db.queryOne("SELECT * FROM tasks WHERE id = ?", [req.params.id]);
  if (!task) return res.status(404).json({ error: "Task not found" });
  db.run("DELETE FROM comments WHERE task_id = ?", [req.params.id]);
  db.run("DELETE FROM tasks WHERE id = ?", [req.params.id]);
  res.json({ message: "Task deleted" });
});

app.patch("/api/tasks/bulk/status", requireReady, (req, res) => {
  const { updates } = req.body;
  if (!Array.isArray(updates)) return res.status(400).json({ error: "updates array required" });
  db.transaction(d => {
    for (const u of updates)
      d.run("UPDATE tasks SET status = ?, position = ?, updated_at = datetime('now') WHERE id = ?", [u.status, u.position, u.id]);
  });
  res.json({ message: "Updated", count: updates.length });
});

app.post("/api/tasks/:id/comments", requireReady, (req, res) => {
  const userId = req.headers["x-user-id"];
  const userName = req.headers["x-user-name"] || "Unknown";
  const { content } = req.body;
  if (!content) return res.status(400).json({ error: "content required" });
  const task = db.queryOne("SELECT id FROM tasks WHERE id = ?", [req.params.id]);
  if (!task) return res.status(404).json({ error: "Task not found" });
  const id = uuidv4();
  db.run("INSERT INTO comments (id, task_id, author_id, author_name, content) VALUES (?, ?, ?, ?, ?)",
    [id, req.params.id, userId, userName, content]);
  const comment = db.queryOne("SELECT * FROM comments WHERE id = ?", [id]);
  res.status(201).json(comment);
});

app.delete("/api/tasks/:taskId/comments/:commentId", requireReady, (req, res) => {
  const userId = req.headers["x-user-id"];
  const comment = db.queryOne("SELECT * FROM comments WHERE id = ?", [req.params.commentId]);
  if (!comment) return res.status(404).json({ error: "Comment not found" });
  if (comment.author_id !== userId) return res.status(403).json({ error: "Cannot delete others' comments" });
  db.run("DELETE FROM comments WHERE id = ?", [req.params.commentId]);
  res.json({ message: "Comment deleted" });
});

async function init() {
  app.listen(PORT, () => console.log(`✅ Task Service starting on port ${PORT}...`));
  db = await SqliteDb.open(DB_PATH);
  db.exec(`
    CREATE TABLE IF NOT EXISTS tasks (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL,
      title TEXT NOT NULL,
      description TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'todo',
      priority TEXT NOT NULL DEFAULT 'medium',
      assignee_id TEXT,
      reporter_id TEXT NOT NULL,
      due_date TEXT,
      tags TEXT DEFAULT '[]',
      position INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT (datetime('now')),
      updated_at DATETIME DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS comments (
      id TEXT PRIMARY KEY,
      task_id TEXT NOT NULL,
      author_id TEXT NOT NULL,
      author_name TEXT NOT NULL,
      content TEXT NOT NULL,
      created_at DATETIME DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_tasks_project  ON tasks(project_id);
    CREATE INDEX IF NOT EXISTS idx_tasks_assignee ON tasks(assignee_id);
    CREATE INDEX IF NOT EXISTS idx_comments_task  ON comments(task_id);
  `);
  dbReady = true;
  console.log(`✅ Task Service ready on port ${PORT}`);
}

process.on("SIGTERM", () => { db && db.close(); process.exit(0); });
process.on("SIGINT",  () => { db && db.close(); process.exit(0); });

init().catch(err => { console.error("Failed to init:", err); process.exit(1); });
