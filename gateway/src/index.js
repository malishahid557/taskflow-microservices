require("dotenv").config();
const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const morgan = require("morgan");
const rateLimit = require("express-rate-limit");
const { createProxyMiddleware } = require("http-proxy-middleware");
const jwt = require("jsonwebtoken");
const axios = require("axios");

const app = express();
const PORT = process.env.PORT || 4000;

// ─── Middleware ────────────────────────────────────────────────
// NOTE: Do NOT add express.json() here — the gateway is a pure proxy.
// Parsing the body would consume it before http-proxy-middleware can forward it.
app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors({ origin: "*", credentials: true }));
app.use(morgan("combined"));

const limiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 500 });
app.use(limiter);

// ─── Auth Middleware ───────────────────────────────────────────
const authenticate = (req, res, next) => {
  const authHeader = req.headers["authorization"];
  const token = authHeader && authHeader.split(" ")[1];
  if (!token) return res.status(401).json({ error: "No token provided" });
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.headers["x-user-id"]    = decoded.userId;
    req.headers["x-user-email"] = decoded.email;
    req.headers["x-user-name"]  = decoded.name;
    next();
  } catch {
    return res.status(401).json({ error: "Invalid token" });
  }
};

// ─── Health ────────────────────────────────────────────────────
app.get("/health", (req, res) => res.json({ status: "ok", service: "gateway" }));

app.get("/api/health/all", async (req, res) => {
  const services = [
    { name: "user-service",    url: process.env.USER_SERVICE_URL },
    { name: "project-service", url: process.env.PROJECT_SERVICE_URL },
    { name: "task-service",    url: process.env.TASK_SERVICE_URL },
  ];
  const results = await Promise.all(
    services.map(async (s) => {
      try {
        const r = await axios.get(`${s.url}/health`, { timeout: 3000 });
        return { name: s.name, status: "ok", data: r.data };
      } catch {
        return { name: s.name, status: "down" };
      }
    })
  );
  res.json({ gateway: "ok", services: results });
});

// ─── Proxy factory ─────────────────────────────────────────────
const makeProxy = (target) =>
  createProxyMiddleware({
    target,
    changeOrigin: true,
    proxyTimeout: 30000,
    timeout: 30000,
    on: {
      error: (err, req, res) => {
        console.error(`[proxy error] ${err.message}`);
        if (!res.headersSent) {
          res.status(502).json({ error: "Service unavailable", details: err.message });
        }
      },
    },
  });

// ─── Routes ────────────────────────────────────────────────────
// Public auth routes — no JWT needed
app.use("/api/auth",     makeProxy(process.env.USER_SERVICE_URL));

// Protected routes — JWT validated, user identity forwarded in headers
app.use("/api/users",    authenticate, makeProxy(process.env.USER_SERVICE_URL));
app.use("/api/projects", authenticate, makeProxy(process.env.PROJECT_SERVICE_URL));
app.use("/api/tasks",    authenticate, makeProxy(process.env.TASK_SERVICE_URL));

// ─── Start ─────────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`🚀 API Gateway running on port ${PORT}`);
  console.log(`  → User Service:    ${process.env.USER_SERVICE_URL}`);
  console.log(`  → Project Service: ${process.env.PROJECT_SERVICE_URL}`);
  console.log(`  → Task Service:    ${process.env.TASK_SERVICE_URL}`);
});
