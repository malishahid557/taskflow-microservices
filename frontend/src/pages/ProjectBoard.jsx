import React, { useEffect, useState, useCallback } from "react";
import { useParams } from "react-router-dom";
import { Plus, MoreHorizontal, Settings, Users } from "lucide-react";
import api from "../lib/api";
import TaskModal from "../components/TaskModal";
import useAuthStore from "../lib/authStore";

const COLUMNS = [
  { id: "todo",       label: "To Do",       color: "#94a3b8" },
  { id: "inprogress", label: "In Progress",  color: "#7c6af7" },
  { id: "review",     label: "Review",       color: "#f59e0b" },
  { id: "done",       label: "Done",         color: "#10b981" },
];

const PRIORITY_DOT = { low: "#6ee7b7", medium: "#fbbf24", high: "#f97316", urgent: "#ef4444" };

function TaskCard({ task, users, onClick }) {
  const assignee = users.find(u => u.id === task.assignee_id);
  return (
    <div onClick={onClick}
      className="bg-surface-2 border border-border rounded-xl p-3 cursor-pointer hover:border-accent/40 hover:bg-surface-3 transition-all group animate-fade-in">
      <div className="flex items-start justify-between gap-2 mb-2">
        <span className="text-sm text-gray-200 font-medium leading-snug group-hover:text-white transition-colors">
          {task.title}
        </span>
        <div className="w-2 h-2 rounded-full flex-shrink-0 mt-1" style={{ backgroundColor: PRIORITY_DOT[task.priority] }} />
      </div>
      {task.description && (
        <p className="text-xs text-gray-600 line-clamp-2 mb-2">{task.description}</p>
      )}
      {task.tags?.length > 0 && (
        <div className="flex flex-wrap gap-1 mb-2">
          {task.tags.slice(0, 3).map((tag, i) => (
            <span key={i} className="px-1.5 py-0.5 bg-accent/10 text-accent text-xs rounded font-mono">{tag}</span>
          ))}
        </div>
      )}
      <div className="flex items-center justify-between mt-1">
        <span className="text-xs text-gray-600 font-mono capitalize">{task.priority}</span>
        {assignee && (
          <div className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold text-white"
            style={{ backgroundColor: assignee.avatarColor || "#6366f1" }}
            title={assignee.name}>
            {assignee.name?.[0]?.toUpperCase()}
          </div>
        )}
      </div>
    </div>
  );
}

function NewTaskInline({ columnId, projectId, onCreated, onCancel }) {
  const [title, setTitle] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (!title.trim()) return;
    setLoading(true);
    try {
      const res = await api.post("/tasks", { projectId, title, status: columnId });
      onCreated(res.data);
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={submit} className="bg-surface-2 border border-accent/40 rounded-xl p-3 animate-fade-in">
      <input autoFocus className="input text-sm mb-2 bg-surface-3" placeholder="Task title..."
        value={title} onChange={(e) => setTitle(e.target.value)}
        onKeyDown={(e) => e.key === "Escape" && onCancel()} />
      <div className="flex gap-2">
        <button type="submit" className="btn-primary text-xs py-1.5 px-3" disabled={loading || !title.trim()}>
          {loading ? "..." : "Add"}
        </button>
        <button type="button" onClick={onCancel} className="btn-ghost text-xs py-1.5 px-3">Cancel</button>
      </div>
    </form>
  );
}

export default function ProjectBoard() {
  const { projectId } = useParams();
  const { user } = useAuthStore();
  const [project, setProject] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedTaskId, setSelectedTaskId] = useState(null);
  const [addingTo, setAddingTo] = useState(null);
  const [dragging, setDragging] = useState(null);
  const [dragOver, setDragOver] = useState(null);

  useEffect(() => {
    Promise.all([
      api.get(`/projects/${projectId}`),
      api.get(`/tasks?projectId=${projectId}`),
      api.get("/users"),
    ]).then(([pRes, tRes, uRes]) => {
      setProject(pRes.data);
      setTasks(tRes.data);
      setUsers(uRes.data);
      setLoading(false);
    });
  }, [projectId]);

  const byStatus = (status) => tasks.filter(t => t.status === status).sort((a, b) => a.position - b.position);

  const handleTaskCreated = (task) => {
    setTasks(prev => [...prev, task]);
    setAddingTo(null);
  };

  const handleTaskUpdated = (updated) => {
    setTasks(prev => prev.map(t => t.id === updated.id ? { ...t, ...updated } : t));
  };

  const handleTaskDeleted = (id) => {
    setTasks(prev => prev.filter(t => t.id !== id));
  };

  // Drag and drop
  const handleDragStart = (e, task) => {
    setDragging(task);
    e.dataTransfer.effectAllowed = "move";
  };

  const handleDragOver = (e, colId) => {
    e.preventDefault();
    setDragOver(colId);
  };

  const handleDrop = async (e, newStatus) => {
    e.preventDefault();
    if (!dragging || dragging.status === newStatus) {
      setDragging(null);
      setDragOver(null);
      return;
    }
    const updated = { ...dragging, status: newStatus };
    setTasks(prev => prev.map(t => t.id === dragging.id ? updated : t));
    try {
      await api.put(`/tasks/${dragging.id}`, { status: newStatus });
    } catch {}
    setDragging(null);
    setDragOver(null);
  };

  if (loading) return (
    <div className="flex-1 flex items-center justify-center">
      <div className="text-gray-500">Loading board...</div>
    </div>
  );

  if (!project) return (
    <div className="flex-1 flex items-center justify-center">
      <div className="text-gray-500">Project not found</div>
    </div>
  );

  return (
    <div className="flex-1 flex flex-col min-h-0">
      {/* Header */}
      <div className="flex items-center gap-4 px-6 py-4 border-b border-border flex-shrink-0">
        <div className="w-9 h-9 rounded-xl flex items-center justify-center text-lg" style={{ backgroundColor: project.color + "20" }}>
          {project.icon}
        </div>
        <div>
          <h1 className="font-display font-bold text-white">{project.name}</h1>
          {project.description && <p className="text-xs text-gray-500">{project.description}</p>}
        </div>
        <div className="ml-auto flex items-center gap-2">
          <div className="flex -space-x-2">
            {(project.members || []).slice(0, 4).map((m) => {
              const u = users.find(u => u.id === m.user_id);
              return u ? (
                <div key={m.user_id} className="w-7 h-7 rounded-full border-2 border-surface-1 flex items-center justify-center text-xs font-bold text-white"
                  style={{ backgroundColor: u.avatarColor || "#6366f1" }} title={u.name}>
                  {u.name?.[0]?.toUpperCase()}
                </div>
              ) : null;
            })}
          </div>
          <span className="text-xs text-gray-500 ml-1">{tasks.length} tasks</span>
        </div>
      </div>

      {/* Board */}
      <div className="flex-1 overflow-x-auto p-6">
        <div className="flex gap-4 h-full min-w-max">
          {COLUMNS.map((col) => {
            const colTasks = byStatus(col.id);
            const isOver = dragOver === col.id;
            return (
              <div key={col.id} className={`w-72 flex flex-col rounded-2xl transition-all duration-150 ${isOver ? "bg-surface-3/60" : "bg-surface-1/40"}`}
                onDragOver={(e) => handleDragOver(e, col.id)}
                onDragLeave={() => setDragOver(null)}
                onDrop={(e) => handleDrop(e, col.id)}>

                {/* Column header */}
                <div className="flex items-center gap-2.5 px-4 py-3 flex-shrink-0">
                  <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: col.color }} />
                  <span className="font-medium text-sm text-gray-300">{col.label}</span>
                  <span className="ml-auto bg-surface-3 text-gray-500 text-xs px-2 py-0.5 rounded-full font-mono">
                    {colTasks.length}
                  </span>
                </div>

                {/* Tasks */}
                <div className="flex-1 overflow-y-auto px-3 pb-3 space-y-2 min-h-[120px]">
                  {colTasks.map((task) => (
                    <div key={task.id} draggable onDragStart={(e) => handleDragStart(e, task)}
                      className={`transition-opacity ${dragging?.id === task.id ? "opacity-40" : ""}`}>
                      <TaskCard task={task} users={users} onClick={() => setSelectedTaskId(task.id)} />
                    </div>
                  ))}

                  {addingTo === col.id && (
                    <NewTaskInline columnId={col.id} projectId={projectId}
                      onCreated={handleTaskCreated} onCancel={() => setAddingTo(null)} />
                  )}
                </div>

                {/* Add button */}
                {addingTo !== col.id && (
                  <button onClick={() => setAddingTo(col.id)}
                    className="flex items-center gap-2 mx-3 mb-3 px-3 py-2 rounded-xl text-gray-600 hover:text-gray-300 hover:bg-surface-3 transition-all text-sm">
                    <Plus size={14} />
                    Add task
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {selectedTaskId && (
        <TaskModal taskId={selectedTaskId} projectId={projectId}
          onClose={() => setSelectedTaskId(null)}
          onUpdated={handleTaskUpdated}
          onDeleted={handleTaskDeleted} />
      )}
    </div>
  );
}
