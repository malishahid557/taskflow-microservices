import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Plus, CheckSquare, Clock, AlertCircle, TrendingUp } from "lucide-react";
import api from "../lib/api";
import useAuthStore from "../lib/authStore";
import { format, isAfter, parseISO } from "date-fns";

const PRIORITY_COLORS = { low: "#6ee7b7", medium: "#fbbf24", high: "#f97316", urgent: "#ef4444" };
const STATUS_COLORS   = { todo: "#94a3b8", inprogress: "#7c6af7", review: "#f59e0b", done: "#10b981" };

function StatCard({ label, value, icon: Icon, color }) {
  return (
    <div className="card p-4 flex items-center gap-4">
      <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ backgroundColor: color + "20" }}>
        <Icon size={18} style={{ color }} />
      </div>
      <div>
        <div className="text-2xl font-display font-bold text-white">{value}</div>
        <div className="text-xs text-gray-500">{label}</div>
      </div>
    </div>
  );
}

export default function Dashboard() {
  const { user } = useAuthStore();
  const [projects, setProjects] = useState([]);
  const [myTasks, setMyTasks] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      api.get("/projects"),
      api.get(`/tasks?assigneeId=${user?.id}`),
    ]).then(([pRes, tRes]) => {
      setProjects(pRes.data);
      setMyTasks(tRes.data);
      setLoading(false);
    });
  }, []);

  const stats = {
    total: myTasks.length,
    inProgress: myTasks.filter(t => t.status === "inprogress").length,
    overdue: myTasks.filter(t => t.due_date && t.status !== "done" && isAfter(new Date(), parseISO(t.due_date))).length,
    done: myTasks.filter(t => t.status === "done").length,
  };

  if (loading) return (
    <div className="flex-1 flex items-center justify-center">
      <div className="text-gray-500">Loading...</div>
    </div>
  );

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="p-6 max-w-5xl">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-2xl font-display font-bold text-white mb-1">
            Good {new Date().getHours() < 12 ? "morning" : new Date().getHours() < 17 ? "afternoon" : "evening"}, {user?.name?.split(" ")[0]} 👋
          </h1>
          <p className="text-gray-500 text-sm">Here's what's happening across your projects.</p>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          <StatCard label="Total Tasks" value={stats.total} icon={CheckSquare} color="#7c6af7" />
          <StatCard label="In Progress" value={stats.inProgress} icon={TrendingUp} color="#3b82f6" />
          <StatCard label="Overdue" value={stats.overdue} icon={AlertCircle} color="#ef4444" />
          <StatCard label="Completed" value={stats.done} icon={CheckSquare} color="#10b981" />
        </div>

        {/* Projects */}
        <div className="mb-8">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display font-bold text-white">Projects</h2>
          </div>
          {projects.length === 0 ? (
            <div className="card p-8 text-center">
              <p className="text-gray-500 text-sm">No projects yet. Create one in the sidebar!</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {projects.map((p) => (
                <Link key={p.id} to={`/projects/${p.id}`} className="card p-4 hover:border-accent/40 transition-all group">
                  <div className="flex items-center gap-3 mb-3">
                    <div className="w-9 h-9 rounded-lg flex items-center justify-center text-lg"
                      style={{ backgroundColor: p.color + "20" }}>
                      {p.icon}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="font-medium text-gray-200 truncate group-hover:text-white transition-colors">{p.name}</div>
                      <div className="text-xs text-gray-600">{p.members?.length || 0} member{p.members?.length !== 1 ? "s" : ""}</div>
                    </div>
                  </div>
                  {p.description && <p className="text-xs text-gray-500 truncate">{p.description}</p>}
                  <div className="mt-3 h-1 bg-surface-3 rounded-full overflow-hidden">
                    <div className="h-full rounded-full bg-accent/60" style={{ width: "45%" }} />
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>

        {/* Recent Tasks */}
        {myTasks.length > 0 && (
          <div>
            <h2 className="font-display font-bold text-white mb-4">My Recent Tasks</h2>
            <div className="card divide-y divide-border">
              {myTasks.slice(0, 8).map((t) => (
                <div key={t.id} className="flex items-center gap-3 px-4 py-3">
                  <div className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: STATUS_COLORS[t.status] }} />
                  <span className="flex-1 text-sm text-gray-300 truncate">{t.title}</span>
                  <span className="tag text-xs px-2 py-0.5 rounded" style={{ color: PRIORITY_COLORS[t.priority], backgroundColor: PRIORITY_COLORS[t.priority] + "15" }}>
                    {t.priority}
                  </span>
                  {t.due_date && (
                    <span className="text-xs text-gray-600 font-mono">{format(parseISO(t.due_date), "MMM d")}</span>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
