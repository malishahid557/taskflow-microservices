import React, { useEffect, useState } from "react";
import { Routes, Route, Navigate, useNavigate } from "react-router-dom";
import useAuthStore from "./lib/authStore";
import Sidebar from "./components/Sidebar";
import NewProjectModal from "./components/NewProjectModal";
import AuthPage from "./pages/AuthPage";
import Dashboard from "./pages/Dashboard";
import ProjectBoard from "./pages/ProjectBoard";
import MyTasks from "./pages/MyTasks";
import ServicesHealth from "./pages/ServicesHealth";
import api from "./lib/api";

function ProtectedLayout() {
  const [projects, setProjects] = useState([]);
  const [showNewProject, setShowNewProject] = useState(false);

  useEffect(() => {
    api.get("/projects").then(res => setProjects(res.data)).catch(() => {});
  }, []);

  const handleProjectCreated = (p) => setProjects(prev => [p, ...prev]);

  return (
    <div className="flex h-screen bg-surface-0 overflow-hidden">
      <Sidebar projects={projects} onNewProject={() => setShowNewProject(true)} />
      <main className="flex-1 flex flex-col overflow-hidden">
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/my-tasks" element={<MyTasks />} />
          <Route path="/health" element={<ServicesHealth />} />
          <Route path="/projects/:projectId" element={<ProjectBoard />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      {showNewProject && (
        <NewProjectModal onClose={() => setShowNewProject(false)} onCreated={handleProjectCreated} />
      )}
    </div>
  );
}

function RequireAuth({ children }) {
  const { token } = useAuthStore();
  return token ? children : <Navigate to="/login" replace />;
}

export default function App() {
  const { token } = useAuthStore();

  return (
    <Routes>
      <Route path="/login" element={token ? <Navigate to="/" replace /> : <AuthPage />} />
      <Route path="/*" element={
        <RequireAuth>
          <ProtectedLayout />
        </RequireAuth>
      } />
    </Routes>
  );
}
