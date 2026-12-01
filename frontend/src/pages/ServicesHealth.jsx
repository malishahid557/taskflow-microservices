import React, { useEffect, useState } from "react";
import { RefreshCw, CheckCircle, XCircle, AlertCircle, Server, Activity } from "lucide-react";
import api from "../lib/api";

const SERVICE_INFO = {
  "user-service":    { port: 4001, emoji: "👤", desc: "Auth & user management · SQLite" },
  "project-service": { port: 4002, emoji: "📁", desc: "Projects & memberships · SQLite" },
  "task-service":    { port: 4003, emoji: "✅", desc: "Tasks, comments & kanban · SQLite" },
};

function ServiceCard({ service }) {
  const info = SERVICE_INFO[service.name] || {};
  const ok = service.status === "ok";
  return (
    <div className={`card p-5 transition-all ${ok ? "border-emerald-500/20" : "border-red-500/30"}`}>
      <div className="flex items-start justify-between mb-4">
        <div className="flex items-center gap-3">
          <div className={`w-10 h-10 rounded-xl flex items-center justify-center text-xl ${ok ? "bg-emerald-500/10" : "bg-red-500/10"}`}>
            {info.emoji || "🔧"}
          </div>
          <div>
            <div className="font-medium text-white font-mono text-sm">{service.name}</div>
            <div className="text-xs text-gray-600 mt-0.5">{info.desc}</div>
          </div>
        </div>
        <div className={`flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full ${
          ok ? "bg-emerald-500/10 text-emerald-400" : "bg-red-500/10 text-red-400"
        }`}>
          {ok ? <CheckCircle size={12} /> : <XCircle size={12} />}
          {ok ? "Healthy" : "Down"}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3 text-xs">
        <div className="bg-surface-2 rounded-lg p-2.5">
          <div className="text-gray-600 mb-1">Port</div>
          <div className="font-mono text-gray-300">{info.port || "—"}</div>
        </div>
        <div className="bg-surface-2 rounded-lg p-2.5">
          <div className="text-gray-600 mb-1">Database</div>
          <div className="font-mono text-gray-300">{service.data?.db || "SQLite"}</div>
        </div>
      </div>
    </div>
  );
}

export default function ServicesHealth() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [lastChecked, setLastChecked] = useState(null);

  const fetchHealth = async () => {
    setLoading(true);
    try {
      const res = await api.get("/health/all");
      setData(res.data);
      setLastChecked(new Date());
    } catch (e) {
      setData({ gateway: "down", services: [] });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchHealth(); }, []);

  const allHealthy = data?.services?.every(s => s.status === "ok");

  return (
    <div className="flex-1 overflow-y-auto p-6">
      <div className="max-w-3xl">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-display font-bold text-white mb-1">Service Health</h1>
            <p className="text-gray-500 text-sm">Monitor all microservices in real-time.</p>
          </div>
          <button onClick={fetchHealth} disabled={loading}
            className="btn-ghost flex items-center gap-2 text-sm">
            <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
            Refresh
          </button>
        </div>

        {/* Overall status */}
        <div className={`card p-4 mb-6 flex items-center gap-4 ${allHealthy ? "border-emerald-500/30" : "border-yellow-500/30"}`}>
          <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${allHealthy ? "bg-emerald-500/10" : "bg-yellow-500/10"}`}>
            <Activity size={22} className={allHealthy ? "text-emerald-400" : "text-yellow-400"} />
          </div>
          <div>
            <div className="font-display font-bold text-white">
              {loading ? "Checking..." : allHealthy ? "All Systems Operational" : "Some Services Down"}
            </div>
            <div className="text-xs text-gray-500">
              {lastChecked ? `Last checked at ${lastChecked.toLocaleTimeString()}` : "Checking..."}
              {" · "}API Gateway: <span className={data?.gateway === "ok" ? "text-emerald-400" : "text-red-400"}>
                {data?.gateway || "unknown"}
              </span>
            </div>
          </div>
        </div>

        {/* Architecture info */}
        <div className="card p-4 mb-6 bg-surface-2/50">
          <div className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">Architecture</div>
          <div className="flex items-center gap-2 text-sm text-gray-400 font-mono overflow-x-auto">
            <span className="bg-surface-3 px-2 py-1 rounded text-accent">Frontend :3000</span>
            <span className="text-gray-600">→</span>
            <span className="bg-surface-3 px-2 py-1 rounded">Gateway :4000</span>
            <span className="text-gray-600">→</span>
            <span className="bg-surface-3 px-2 py-1 rounded">User :4001</span>
            <span className="text-gray-600">+</span>
            <span className="bg-surface-3 px-2 py-1 rounded">Projects :4002</span>
            <span className="text-gray-600">+</span>
            <span className="bg-surface-3 px-2 py-1 rounded">Tasks :4003</span>
          </div>
        </div>

        {/* Services */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {(data?.services || []).map((s) => <ServiceCard key={s.name} service={s} />)}
          {!data && loading && [1,2,3].map(i => (
            <div key={i} className="card p-5 animate-pulse">
              <div className="h-4 bg-surface-3 rounded w-3/4 mb-3" />
              <div className="h-3 bg-surface-3 rounded w-1/2" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
