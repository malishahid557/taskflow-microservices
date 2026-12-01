import React, { useEffect, useState } from "react";
import { Filter, Search } from "lucide-react";
import api from "../lib/api";
import useAuthStore from "../lib/authStore";
import TaskModal from "../components/TaskModal";
import { format, parseISO, isAfter } from "date-fns";

const PRIORITY_COLORS = { low: "#6ee7b7", medium: "#fbbf24", high: "#f97316", urgent: "#ef4444" };
const STATUS_LABELS = { todo: "To Do", inprogress: "In Progress", review: "Review", done: "Done" };
const STATUS_COLORS = { todo: "#94a3b8", inprogress: "#7c6af7", review: "#f59e0b", done: "#10b981" };

export default function MyTasks() {
  const { user } = useAuthStore();
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedTaskId, setSelectedTaskId] = useState(null);
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState("all");
  const [filterPriority, setFilterPriority] = useState("all");

  useEffect(() => {
    api.get(`/tasks?assigneeId=${user?.id}`).then((res) => {
      setTasks(res.data);
      setLoading(false);
    });
  }, []);

  const filtered = tasks.filter((t) => {
    if (search && !t.title.toLowerCase().includes(search.toLowerCase())) return false;
    if (filterStatus !== "all" && t.status !== filterStatus) return false;
    if (filterPriority !== "all" && t.priority !== filterPriority) return false;
    return true;
  });

  const handleUpdated = (updated) => {
    setTasks(prev => prev.map(t => t.id === updated.id ? { ...t, ...updated } : t));
  };

  const handleDeleted = (id) => setTasks(prev => prev.filter(t => t.id !== id));

  if (loading) return <div className="flex-1 flex items-center justify-center text-gray-500">Loading...</div>;

  return (
    <div className="flex-1 overflow-y-auto p-6">
      <div className="max-w-4xl">
        <div className="mb-6">
          <h1 className="text-2xl font-display font-bold text-white mb-1">My Tasks</h1>
          <p className="text-gray-500 text-sm">All tasks assigned to you across projects.</p>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap gap-3 mb-6">
          <div className="relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-600" />
            <input className="input pl-8 py-1.5 text-sm w-48" placeholder="Search tasks..."
              value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <select className="input text-sm py-1.5 w-36" value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}>
            <option value="all">All Status</option>
            {Object.entries(STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
          <select className="input text-sm py-1.5 w-36" value={filterPriority} onChange={(e) => setFilterPriority(e.target.value)}>
            <option value="all">All Priority</option>
            {["low","medium","high","urgent"].map(p => <option key={p} value={p} className="capitalize">{p.charAt(0).toUpperCase()+p.slice(1)}</option>)}
          </select>
          <span className="text-xs text-gray-600 self-center ml-auto">{filtered.length} tasks</span>
        </div>

        {/* Task list */}
        {filtered.length === 0 ? (
          <div className="card p-12 text-center text-gray-500">
            {tasks.length === 0 ? "No tasks assigned to you yet." : "No tasks match your filters."}
          </div>
        ) : (
          <div className="card divide-y divide-border">
            {filtered.map((t) => {
              const overdue = t.due_date && t.status !== "done" && isAfter(new Date(), parseISO(t.due_date));
              return (
                <div key={t.id} onClick={() => setSelectedTaskId(t.id)}
                  className="flex items-center gap-4 px-5 py-3.5 hover:bg-surface-2 cursor-pointer transition-all group">
                  <div className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: STATUS_COLORS[t.status] }} />
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium text-gray-200 group-hover:text-white truncate">{t.title}</div>
                    {t.description && <div className="text-xs text-gray-600 truncate mt-0.5">{t.description}</div>}
                  </div>
                  <div className="flex items-center gap-3 flex-shrink-0">
                    <span className="text-xs px-2 py-0.5 rounded-md font-medium"
                      style={{ color: STATUS_COLORS[t.status], backgroundColor: STATUS_COLORS[t.status] + "15" }}>
                      {STATUS_LABELS[t.status]}
                    </span>
                    <span className="text-xs px-2 py-0.5 rounded-md font-medium capitalize"
                      style={{ color: PRIORITY_COLORS[t.priority], backgroundColor: PRIORITY_COLORS[t.priority] + "15" }}>
                      {t.priority}
                    </span>
                    {t.due_date && (
                      <span className={`text-xs font-mono ${overdue ? "text-red-400" : "text-gray-600"}`}>
                        {overdue ? "⚠ " : ""}{format(parseISO(t.due_date), "MMM d")}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {selectedTaskId && (
        <TaskModal taskId={selectedTaskId}
          onClose={() => setSelectedTaskId(null)}
          onUpdated={handleUpdated}
          onDeleted={handleDeleted} />
      )}
    </div>
  );
}
