# ⚡ TaskFlow — Microservices Project Manager

A fully functional task management app built with a microservices architecture in Node.js. Designed as a learning platform for Docker and microservices patterns.

## 🏗️ Architecture

```
┌────────────────────────────────────────────────────────┐
│                     BROWSER                            │
│           React + Vite  (port 3000)                    │
└───────────────────────┬────────────────────────────────┘
                        │ HTTP
┌───────────────────────▼────────────────────────────────┐
│                   API GATEWAY                          │
│           Express.js   (port 4000)                     │
│   JWT validation · Rate limiting · Routing             │
└────────┬──────────────┬──────────────┬─────────────────┘
         │              │              │
┌────────▼──────┐ ┌─────▼────────┐ ┌──▼────────────┐
│ User Service  │ │Proj. Service │ │ Task Service  │
│   port 4001   │ │  port 4002   │ │   port 4003   │
│  SQLite WASM  │ │ SQLite WASM  │ │  SQLite WASM  │
│               │ │              │ │               │
│ • Register    │ │ • Projects   │ │ • Tasks       │
│ • Login / JWT │ │ • Members    │ │ • Comments    │
│ • User list   │ │ • CRUD       │ │ • Kanban drag │
└───────────────┘ └──────────────┘ └───────────────┘
```

Each service has its own isolated SQLite database persisted to a Docker volume.

---

## 🚀 Quick Start

**Prerequisites:** Docker Desktop (or Docker Engine + Compose)

```bash
# Clone / unzip the project then:
cd taskflow

# Start everything (builds images + runs all 5 containers)
docker compose up --build

# Open the app
open http://localhost:3000
```

Register an account and you're in. Create projects, add tasks, drag cards across the kanban board.

---

## 📋 Service URLs

| Service          | URL                                  |
|-----------------|--------------------------------------|
| Frontend         | http://localhost:3000                |
| API Gateway      | http://localhost:4000                |
| User Service     | http://localhost:4001                |
| Project Service  | http://localhost:4002                |
| Task Service     | http://localhost:4003                |
| Health (all)     | http://localhost:4000/api/health/all |

---

## 🐳 Docker Commands

```bash
# Start in background
docker compose up -d --build

# Logs (all services)
docker compose logs -f

# Logs (one service)
docker compose logs -f task-service

# Stop
docker compose down

# Stop + wipe all data
docker compose down -v

# Rebuild one service after code change
docker compose up --build user-service
```

---

## 🧪 Running Tests

With the stack running (`docker compose up -d`):

```bash
node scripts/test-e2e.js
```

Tests the full request flow through the gateway end-to-end:
- Health checks on all 4 services
- Auth: register, login, duplicate detection, bad credentials
- Users: get profile, list users
- Projects: create, list, get, update, delete, access control
- Tasks: create, list, filter by status/assignee, update, stats
- Comments: add, verify, delete
- Bulk update (simulates kanban drag-drop)

---

## 🛠️ Local Dev (without Docker)

Requires Node 18+.

```bash
# Terminal 1
cd services/user-service && npm install && npm run dev

# Terminal 2
cd services/project-service && npm install && npm run dev

# Terminal 3
cd services/task-service && npm install && npm run dev

# Terminal 4
cd gateway && npm install && npm run dev

# Terminal 5
cd frontend && npm install && npm run dev
```

The Vite dev server proxies `/api/*` → `localhost:4000` automatically.

---

## 📁 Project Structure

```
taskflow/
├── docker-compose.yml
├── scripts/
│   ├── start.sh           # convenience wrapper
│   └── test-e2e.js        # integration test suite
│
├── gateway/               # API Gateway — JWT auth + routing
│   ├── src/index.js
│   ├── .env
│   └── Dockerfile
│
├── services/
│   ├── user-service/      # Register, login, JWT, user list
│   ├── project-service/   # Projects + member management
│   └── task-service/      # Tasks, comments, kanban
│       └── src/
│           ├── index.js
│           └── SqliteDb.js   # WASM SQLite persistence wrapper
│
├── shared/
│   └── SqliteDb.js        # Source copy of the DB wrapper
│
└── frontend/              # React 18 + Vite + Tailwind
    ├── src/
    │   ├── pages/         # Dashboard, ProjectBoard, MyTasks, ServicesHealth
    │   ├── components/    # Sidebar, TaskModal, NewProjectModal
    │   └── lib/           # axios client, zustand auth store
    ├── nginx.conf         # SPA routing + API proxy
    └── Dockerfile         # Multi-stage: node build → nginx serve
```

---

## 🔌 API Reference

All routes below `/api/auth/` require `Authorization: Bearer <token>`.

### Auth
| Method | Path | Body | Description |
|--------|------|------|-------------|
| POST | `/api/auth/register` | `{name, email, password}` | Register, returns JWT |
| POST | `/api/auth/login`    | `{email, password}`      | Login, returns JWT |

### Users
| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/users/me`  | Current user profile |
| PUT | `/api/users/me`  | Update name |
| GET | `/api/users`     | List all users |
| GET | `/api/users/:id` | Get user by id |

### Projects
| Method | Path | Description |
|--------|------|-------------|
| GET    | `/api/projects`         | My projects |
| POST   | `/api/projects`         | Create project |
| GET    | `/api/projects/:id`     | Get project |
| PUT    | `/api/projects/:id`     | Update project |
| DELETE | `/api/projects/:id`     | Delete project |
| POST   | `/api/projects/:id/members` | Add member `{memberId, role}` |

### Tasks
| Method | Path | Description |
|--------|------|-------------|
| GET    | `/api/tasks?projectId=&status=&assigneeId=` | List tasks (filterable) |
| POST   | `/api/tasks`            | Create task |
| GET    | `/api/tasks/:id`        | Get task + comments |
| PUT    | `/api/tasks/:id`        | Update task |
| DELETE | `/api/tasks/:id`        | Delete task |
| PATCH  | `/api/tasks/bulk/status`| Bulk update `{updates:[{id,status,position}]}` |
| GET    | `/api/tasks/stats/:projectId` | Status counts |
| POST   | `/api/tasks/:id/comments`     | Add comment |
| DELETE | `/api/tasks/:taskId/comments/:commentId` | Delete comment |

---

## 🔐 Environment Variables

### gateway/.env
```
PORT=4000
JWT_SECRET=change-me-in-production
USER_SERVICE_URL=http://user-service:4001
PROJECT_SERVICE_URL=http://project-service:4002
TASK_SERVICE_URL=http://task-service:4003
```

### services/*/.env
```
PORT=4001          # (4002, 4003 for other services)
JWT_SECRET=...     # Must match gateway (user-service only)
DB_PATH=/app/data/users.db
```

---

## 🏗️ How It Works

**API Gateway** is the single entry point. It validates JWTs and proxies requests to the correct service. Services never talk to each other directly — they only receive forwarded HTTP requests with user identity in headers (`x-user-id`, `x-user-name`).

**SQLite WASM** — Each service uses `@sqlite.org/sqlite-wasm` (pure WebAssembly, no native compilation needed). A thin `SqliteDb.js` wrapper handles in-memory operations and auto-flushes the database to disk every 500ms. Databases are stored in named Docker volumes so data persists across container restarts.

**Frontend** is a React SPA bundled with Vite, served via Nginx. In production (Docker), Nginx also proxies `/api/*` to the gateway container. In dev, Vite's proxy does the same.
Practice change
