import React, { useState } from "react";
import { X } from "lucide-react";
import api from "../lib/api";

const COLORS = ["#6366f1","#8b5cf6","#ec4899","#ef4444","#f97316","#eab308","#22c55e","#14b8a6","#3b82f6","#06b6d4"];
const ICONS = ["📋","🚀","⚡","🎯","💡","🔥","🌟","🛠️","📊","🎨","🔬","📱"];

export default function NewProjectModal({ onClose, onCreated }) {
  const [form, setForm] = useState({ name: "", description: "", color: "#6366f1", icon: "📋" });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await api.post("/projects", form);
      onCreated(res.data);
      onClose();
    } catch (err) {
      setError(err.response?.data?.error || "Failed to create project");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="card w-full max-w-md animate-fade-in">
        <div className="flex items-center justify-between p-5 border-b border-border">
          <h2 className="font-display font-bold text-white text-lg">New Project</h2>
          <button onClick={onClose} className="text-gray-500 hover:text-gray-200 transition-colors">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div>
            <label className="block text-xs text-gray-500 mb-1.5 font-medium">Project Name</label>
            <input className="input" placeholder="My Awesome Project" value={form.name} onChange={set("name")} required />
          </div>
          <div>
            <label className="block text-xs text-gray-500 mb-1.5 font-medium">Description</label>
            <textarea className="input resize-none h-20" placeholder="What's this project about?" value={form.description} onChange={set("description")} />
          </div>

          <div>
            <label className="block text-xs text-gray-500 mb-2 font-medium">Icon</label>
            <div className="flex flex-wrap gap-2">
              {ICONS.map((icon) => (
                <button key={icon} type="button" onClick={() => setForm((f) => ({ ...f, icon }))}
                  className={`w-9 h-9 rounded-lg text-lg flex items-center justify-center transition-all ${
                    form.icon === icon ? "bg-accent/20 ring-1 ring-accent" : "bg-surface-2 hover:bg-surface-3"
                  }`}>
                  {icon}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs text-gray-500 mb-2 font-medium">Color</label>
            <div className="flex flex-wrap gap-2">
              {COLORS.map((color) => (
                <button key={color} type="button" onClick={() => setForm((f) => ({ ...f, color }))}
                  className={`w-7 h-7 rounded-full transition-all ${form.color === color ? "ring-2 ring-offset-2 ring-offset-surface-2 ring-white scale-110" : "hover:scale-105"}`}
                  style={{ backgroundColor: color }} />
              ))}
            </div>
          </div>

          {error && <p className="text-red-400 text-sm">{error}</p>}

          <div className="flex gap-3 pt-2">
            <button type="button" onClick={onClose} className="btn-ghost flex-1">Cancel</button>
            <button type="submit" className="btn-primary flex-1" disabled={loading}>
              {loading ? "Creating..." : "Create Project"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
