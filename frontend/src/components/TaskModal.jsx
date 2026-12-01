import React, { useState, useEffect } from "react";
import { X, Trash2, Send, Calendar, Tag, User, AlertCircle } from "lucide-react";
import api from "../lib/api";
import useAuthStore from "../lib/authStore";
import { format } from "date-fns";

const PRIORITIES = ["low", "medium", "high", "urgent"];
const STATUSES = ["todo", "inprogress", "review", "done"];
const STATUS_LABELS = { todo: "To Do", inprogress: "In Progress", review: "Review", done: "Done" };

export default function TaskModal({ taskId, projectId, onClose, onUpdated, onDeleted }) {
  const { user } = useAuthStore();
  const [task, setTask] = useState(null);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [comment, setComment] = useState("");
  const [editTitle, setEditTitle] = useState(false);
  const [titleVal, setTitleVal] = useState("");

  useEffect(() => {
    Promise.all([
      api.get(`/tasks/${taskId}`),
      api.get("/users"),
    ]).then(([tRes, uRes]) => {
      setTask(tRes.data);
      setTitleVal(tRes.data.title);
      setUsers(uRes.data);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, [taskId]);

  const update = async (patch) => {
    try {
      const res = await api.put(`/tasks/${taskId}`, patch);
      setTask(prev => ({ ...prev, ...res.data }));
      onUpdated?.(res.data);
    } catch {}
  };

  const deleteTask = async () => {
    if (!confirm("Delete this task?")) return;
    await api.delete(`/tasks/${taskId}`);
    onDeleted?.(taskId);
    onClose();
  };

  const sendComment = async (e) => {
    e.preventDefault();
    if (!comment.trim()) return;
    const res = await api.post(`/tasks/${taskId}/comments`, { content: comment });
    setTask(prev => ({ ...prev, comments: [...(prev.comments || []), res.data] }));
    setComment("");
  };

  const deleteComment = async (cId) => {
    await api.delete(`/tasks/${taskId}/comments/${cId}`);
    setTask(prev => ({ ...prev, comments: prev.comments.filter(c => c.id !== cId) }));
  };

  const saveTitle = () => {
    if (titleVal.trim() && titleVal !== task.title) update({ title: titleVal });
    setEditTitle(false);
  };

  if (loading) return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50">
      <div className="card p-8 text-gray-400">Loading task...</div>
    </div>
  );

  if (!task) return null;

  const assignee = users.find(u => u.id === task.assignee_id);

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="card w-full max-w-2xl max-h-[90vh] flex flex-col animate-fade-in">
        {/* Header */}
        <div className="flex items-start gap-3 p-5 border-b border-border">
          <div className="flex-1">
            {editTitle ? (
              <input autoFocus className="input text-base font-semibold w-full" value={titleVal}
                onChange={(e) => setTitleVal(e.target.value)}
                onBlur={saveTitle} onKeyDown={(e) => e.key === "Enter" && saveTitle()} />
            ) : (
              <h2 className="text-base font-semibold text-white cursor-text hover:text-accent transition-colors"
                onClick={() => setEditTitle(true)}>
                {task.title}
              </h2>
            )}
            <div className="flex items-center gap-2 mt-1 text-xs text-gray-600 font-mono">
              <span>Created {format(new Date(task.created_at), "MMM d, yyyy")}</span>
            </div>
          </div>
          <div className="flex items-center gap-1">
            <button onClick={deleteTask} className="p-2 rounded-lg text-gray-600 hover:text-red-400 hover:bg-red-400/10 transition-all">
              <Trash2 size={15} />
            </button>
            <button onClick={onClose} className="p-2 rounded-lg text-gray-600 hover:text-gray-200 hover:bg-surface-3 transition-all">
              <X size={15} />
            </button>
          </div>
        </div>

        <div className="flex flex-1 overflow-hidden">
          {/* Main */}
          <div className="flex-1 overflow-y-auto p-5 space-y-5">
            {/* Description */}
            <div>
              <label className="block text-xs text-gray-600 mb-2 font-medium uppercase tracking-wide">Description</label>
              <textarea className="input resize-none h-28 text-sm" placeholder="Add a description..."
                defaultValue={task.description}
                onBlur={(e) => { if (e.target.value !== task.description) update({ description: e.target.value }); }} />
            </div>

            {/* Comments */}
            <div>
              <label className="block text-xs text-gray-600 mb-3 font-medium uppercase tracking-wide">
                Comments ({task.comments?.length || 0})
              </label>
              <div className="space-y-3 mb-3">
                {(task.comments || []).map((c) => (
                  <div key={c.id} className="flex gap-3 group">
                    <div className="w-7 h-7 rounded-full bg-accent/30 flex items-center justify-center text-xs font-bold flex-shrink-0 text-accent">
                      {c.author_name?.[0]?.toUpperCase()}
                    </div>
                    <div className="flex-1 bg-surface-2 rounded-lg p-3">
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-xs font-medium text-gray-300">{c.author_name}</span>
                        <div className="flex items-center gap-2">
                          <span className="text-xs text-gray-600">{format(new Date(c.created_at), "MMM d, HH:mm")}</span>
                          {c.author_id === user?.id && (
                            <button onClick={() => deleteComment(c.id)} className="opacity-0 group-hover:opacity-100 text-gray-600 hover:text-red-400 transition-all">
                              <X size={11} />
                            </button>
                          )}
                        </div>
                      </div>
                      <p className="text-sm text-gray-300">{c.content}</p>
                    </div>
                  </div>
                ))}
              </div>
              <form onSubmit={sendComment} className="flex gap-2">
                <input className="input flex-1 text-sm" placeholder="Add a comment..." value={comment} onChange={(e) => setComment(e.target.value)} />
                <button type="submit" className="btn-primary px-3" disabled={!comment.trim()}>
                  <Send size={14} />
                </button>
              </form>
            </div>
          </div>

          {/* Sidebar */}
          <div className="w-52 flex-shrink-0 border-l border-border p-4 space-y-4 overflow-y-auto">
            {/* Status */}
            <div>
              <label className="block text-xs text-gray-600 mb-2 font-medium">Status</label>
              <select className="input text-xs py-1.5" value={task.status}
                onChange={(e) => update({ status: e.target.value })}>
                {STATUSES.map(s => <option key={s} value={s}>{STATUS_LABELS[s]}</option>)}
              </select>
            </div>

            {/* Priority */}
            <div>
              <label className="block text-xs text-gray-600 mb-2 font-medium">Priority</label>
              <select className="input text-xs py-1.5" value={task.priority}
                onChange={(e) => update({ priority: e.target.value })}>
                {PRIORITIES.map(p => <option key={p} value={p} className="capitalize">{p.charAt(0).toUpperCase() + p.slice(1)}</option>)}
              </select>
            </div>

            {/* Assignee */}
            <div>
              <label className="block text-xs text-gray-600 mb-2 font-medium">Assignee</label>
              <select className="input text-xs py-1.5" value={task.assignee_id || ""}
                onChange={(e) => update({ assigneeId: e.target.value || null })}>
                <option value="">Unassigned</option>
                {users.map(u => <option key={u.id} value={u.id}>{u.name}</option>)}
              </select>
            </div>

            {/* Due Date */}
            <div>
              <label className="block text-xs text-gray-600 mb-2 font-medium">Due Date</label>
              <input type="date" className="input text-xs py-1.5" value={task.due_date || ""}
                onChange={(e) => update({ dueDate: e.target.value || null })} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
