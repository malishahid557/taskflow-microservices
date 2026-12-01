import React, { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { LayoutDashboard, FolderKanban, CheckSquare, Settings, LogOut, Plus, ChevronDown, Activity } from "lucide-react";
import useAuthStore from "../lib/authStore";

export default function Sidebar({ projects, onNewProject }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuthStore();
  const [projectsOpen, setProjectsOpen] = useState(true);

  const nav = [
    { to: "/", icon: LayoutDashboard, label: "Dashboard" },
    { to: "/my-tasks", icon: CheckSquare, label: "My Tasks" },
    { to: "/health", icon: Activity, label: "Services" },
  ];

  const isActive = (path) => location.pathname === path;

  return (
    <aside className="w-60 flex-shrink-0 bg-surface-1 border-r border-border flex flex-col h-screen sticky top-0">
      {/* Logo */}
      <div className="h-14 flex items-center gap-2.5 px-4 border-b border-border">
        <div className="w-7 h-7 rounded-lg bg-accent flex items-center justify-center text-sm">⚡</div>
        <span className="font-display font-bold text-white text-lg">TaskFlow</span>
      </div>

      <nav className="flex-1 overflow-y-auto p-3 space-y-0.5">
        {nav.map(({ to, icon: Icon, label }) => (
          <Link key={to} to={to}
            className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition-all ${
              isActive(to)
                ? "bg-accent/15 text-accent"
                : "text-gray-400 hover:text-gray-200 hover:bg-surface-3"
            }`}>
            <Icon size={16} />
            {label}
          </Link>
        ))}

        {/* Projects */}
        <div className="pt-4 pb-1">
          <button onClick={() => setProjectsOpen((v) => !v)}
            className="w-full flex items-center justify-between px-3 py-1 text-xs font-semibold text-gray-600 uppercase tracking-wider hover:text-gray-400 transition-colors">
            <span>Projects</span>
            <ChevronDown size={12} className={`transition-transform ${projectsOpen ? "" : "-rotate-90"}`} />
          </button>
        </div>

        {projectsOpen && (
          <>
            {(projects || []).map((p) => (
              <Link key={p.id} to={`/projects/${p.id}`}
                className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm transition-all ${
                  location.pathname.startsWith(`/projects/${p.id}`)
                    ? "bg-surface-3 text-gray-200"
                    : "text-gray-500 hover:text-gray-200 hover:bg-surface-2"
                }`}>
                <span className="w-5 h-5 rounded flex items-center justify-center text-xs flex-shrink-0"
                  style={{ backgroundColor: p.color + "25" }}>
                  {p.icon}
                </span>
                <span className="truncate">{p.name}</span>
              </Link>
            ))}
            <button onClick={onNewProject}
              className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm text-gray-600 hover:text-gray-300 hover:bg-surface-2 transition-all w-full">
              <Plus size={14} />
              New Project
            </button>
          </>
        )}
      </nav>

      {/* User */}
      <div className="p-3 border-t border-border">
        <div className="flex items-center gap-2.5 px-2 py-2">
          <div className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold text-white flex-shrink-0"
            style={{ backgroundColor: user?.avatarColor || "#6366f1" }}>
            {user?.name?.[0]?.toUpperCase()}
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-sm font-medium text-gray-200 truncate">{user?.name}</div>
            <div className="text-xs text-gray-600 truncate">{user?.email}</div>
          </div>
          <button onClick={() => { logout(); navigate("/login"); }}
            className="text-gray-600 hover:text-red-400 transition-colors p-1 rounded">
            <LogOut size={14} />
          </button>
        </div>
      </div>
    </aside>
  );
}
