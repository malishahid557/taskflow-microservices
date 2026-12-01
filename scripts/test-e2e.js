#!/usr/bin/env node
/**
 * TaskFlow E2E Integration Tests
 * Usage: node scripts/test-e2e.js
 * Requires the full stack to be running (docker compose up or local dev)
 */

const GATEWAY = process.env.GATEWAY_URL || "http://localhost:4000";
let passed = 0, failed = 0;

async function req(method, path, body, token) {
  const headers = { "Content-Type": "application/json" };
  if (token) headers["Authorization"] = `Bearer ${token}`;
  const res = await fetch(`${GATEWAY}${path}`, {
    method, headers, body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let data; try { data = JSON.parse(text); } catch { data = { _raw: text }; }
  return { status: res.status, data };
}

function assert(label, condition, detail = "") {
  if (condition) { console.log(`  ✅ ${label}`); passed++; }
  else           { console.log(`  ❌ ${label}${detail ? " — " + detail : ""}`); failed++; }
}

async function testHealth() {
  console.log("\n🏥 Health Checks");
  const gw = await req("GET", "/health");
  assert("Gateway health", gw.status === 200 && gw.data.status === "ok");
  const all = await req("GET", "/api/health/all");
  assert("Health aggregation endpoint", all.status === 200);
  assert("User service up",    all.data.services?.find(s => s.name === "user-service")?.status === "ok",    "user-service down");
  assert("Project service up", all.data.services?.find(s => s.name === "project-service")?.status === "ok", "project-service down");
  assert("Task service up",    all.data.services?.find(s => s.name === "task-service")?.status === "ok",    "task-service down");
}

async function testAuth() {
  console.log("\n🔐 Auth");
  const email = `e2e_${Date.now()}@test.com`;
  const reg = await req("POST", "/api/auth/register", { name: "E2E Tester", email, password: "testpass123" });
  assert("Register 201",           reg.status === 201);
  assert("Register returns token", !!reg.data.token);
  assert("Register returns user",  reg.data.user?.name === "E2E Tester");
  const dup = await req("POST", "/api/auth/register", { name: "Dup", email, password: "testpass123" });
  assert("Duplicate email 409",    dup.status === 409);
  const login = await req("POST", "/api/auth/login", { email, password: "testpass123" });
  assert("Login 200",              login.status === 200);
  assert("Login returns token",    !!login.data.token);
  const bad = await req("POST", "/api/auth/login", { email, password: "wrong" });
  assert("Wrong password 401",     bad.status === 401);
  const noToken = await req("GET", "/api/users/me");
  assert("Protected route 401 without token", noToken.status === 401);
  return { token: reg.data.token, userId: reg.data.user.id };
}

async function testUsers(token) {
  console.log("\n👤 Users");
  const me = await req("GET", "/api/users/me", null, token);
  assert("GET /me 200",     me.status === 200);
  assert("Me has name",     !!me.data.name);
  const list = await req("GET", "/api/users", null, token);
  assert("List users 200",  list.status === 200);
  assert("Users is array",  Array.isArray(list.data));
}

async function testProjects(token, userId) {
  console.log("\n📁 Projects");
  const create = await req("POST", "/api/projects", { name: "E2E Project", description: "Test", color: "#6366f1", icon: "🧪" }, token);
  assert("Create project 201",   create.status === 201);
  assert("Project has id",       !!create.data.id);
  assert("Project has members",  Array.isArray(create.data.members));
  const projectId = create.data.id;
  const list = await req("GET", "/api/projects", null, token);
  assert("Project in list",      list.data?.some(p => p.id === projectId));
  const single = await req("GET", `/api/projects/${projectId}`, null, token);
  assert("Get project 200",      single.status === 200);
  const update = await req("PUT", `/api/projects/${projectId}`, { name: "E2E Updated" }, token);
  assert("Update project",       update.status === 200 && update.data.name === "E2E Updated");
  return projectId;
}

async function testTasks(token, projectId, userId) {
  console.log("\n✅ Tasks");
  const t1 = await req("POST", "/api/tasks", { projectId, title: "Fix bug", priority: "urgent", status: "todo", tags: ["bug"] }, token);
  assert("Create task 201",       t1.status === 201);
  assert("Tags is array",         Array.isArray(t1.data.tags));
  const t2 = await req("POST", "/api/tasks", { projectId, title: "Write tests", priority: "medium", status: "inprogress" }, token);
  assert("Create 2nd task 201",   t2.status === 201);
  const t3 = await req("POST", "/api/tasks", { projectId, title: "Deploy", priority: "low", status: "done", assigneeId: userId }, token);
  assert("Create 3rd task 201",   t3.status === 201);
  const list = await req("GET", `/api/tasks?projectId=${projectId}`, null, token);
  assert("List 3 tasks",          list.data?.length === 3);
  const filtered = await req("GET", `/api/tasks?projectId=${projectId}&status=todo`, null, token);
  assert("Filter by status",      filtered.data?.length === 1);
  const assignedTo = await req("GET", `/api/tasks?assigneeId=${userId}`, null, token);
  assert("Filter by assignee",    assignedTo.data?.length >= 1);
  const update = await req("PUT", `/api/tasks/${t1.data.id}`, { status: "inprogress", assigneeId: userId }, token);
  assert("Update task",           update.status === 200 && update.data.status === "inprogress");
  const stats = await req("GET", `/api/tasks/stats/${projectId}`, null, token);
  assert("Stats is array",        Array.isArray(stats.data));
  return { taskId: t1.data.id, t2Id: t2.data.id };
}

async function testComments(token, taskId) {
  console.log("\n💬 Comments");
  const c1 = await req("POST", `/api/tasks/${taskId}/comments`, { content: "Investigating" }, token);
  assert("Add comment 201",     c1.status === 201);
  assert("Comment has content", c1.data.content === "Investigating");
  const c2 = await req("POST", `/api/tasks/${taskId}/comments`, { content: "Fixed!" }, token);
  assert("Add 2nd comment 201", c2.status === 201);
  const task = await req("GET", `/api/tasks/${taskId}`, null, token);
  assert("Task shows 2 comments", task.data.comments?.length === 2);
  const del = await req("DELETE", `/api/tasks/${taskId}/comments/${c1.data.id}`, null, token);
  assert("Delete comment 200",  del.status === 200);
  const after = await req("GET", `/api/tasks/${taskId}`, null, token);
  assert("1 comment remains",   after.data.comments?.length === 1);
}

async function testBulkAndDelete(token, projectId, taskId, t2Id) {
  console.log("\n🔄 Bulk & Delete");
  const bulk = await req("PATCH", "/api/tasks/bulk/status", { updates: [
    { id: taskId, status: "review", position: 1000 },
    { id: t2Id,   status: "done",   position: 2000 },
  ]}, token);
  assert("Bulk update 200",      bulk.status === 200 && bulk.data.count === 2);
  const t = await req("GET", `/api/tasks/${taskId}`, null, token);
  assert("Status moved to review", t.data.status === "review");
  await req("DELETE", `/api/tasks/${t2Id}`, null, token);
  const notFound = await req("GET", `/api/tasks/${t2Id}`, null, token);
  assert("Deleted task 404",     notFound.status === 404);
  const delProj = await req("DELETE", `/api/projects/${projectId}`, null, token);
  assert("Delete project 200",   delProj.status === 200);
}

async function main() {
  console.log("⚡ TaskFlow E2E Integration Tests");
  console.log(`   Gateway: ${GATEWAY}`);
  try {
    await testHealth();
    const { token, userId } = await testAuth();
    await testUsers(token);
    const projectId = await testProjects(token, userId);
    const { taskId, t2Id } = await testTasks(token, projectId, userId);
    await testComments(token, taskId);
    await testBulkAndDelete(token, projectId, taskId, t2Id);
  } catch (err) {
    console.error("\n💥 Test crashed:", err.message);
    failed++;
  }
  console.log(`\n${"─".repeat(40)}`);
  console.log(`Results: ${passed} passed, ${failed} failed`);
  if (failed === 0) { console.log("🎉 All tests passed!\n"); }
  else { console.log("⚠️  Some tests failed.\n"); process.exit(1); }
}

main();
