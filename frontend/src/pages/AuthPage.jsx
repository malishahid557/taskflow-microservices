import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import useAuthStore from "../lib/authStore";

export default function AuthPage() {
  const [mode, setMode] = useState("login");
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const { login, register, loading, error, clearError } = useAuthStore();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    clearError();
    let ok;
    if (mode === "login") ok = await login(form.email, form.password);
    else ok = await register(form.name, form.email, form.password);
    if (ok) navigate("/");
  };

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  return (
    <div className="min-h-screen bg-surface-0 flex items-center justify-center p-4">
      {/* Background grid */}
      <div className="fixed inset-0 opacity-[0.03]"
        style={{ backgroundImage: "linear-gradient(#7c6af7 1px,transparent 1px),linear-gradient(90deg,#7c6af7 1px,transparent 1px)", backgroundSize: "48px 48px" }} />

      <div className="w-full max-w-sm relative animate-fade-in">
        {/* Logo */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center gap-2 mb-3">
            <div className="w-9 h-9 rounded-xl bg-accent flex items-center justify-center text-lg">⚡</div>
            <span className="text-2xl font-display font-bold text-white">TaskFlow</span>
          </div>
          <p className="text-gray-500 text-sm">Microservices-powered project management</p>
        </div>

        <div className="card p-6">
          {/* Toggle */}
          <div className="flex bg-surface-2 rounded-lg p-1 mb-6">
            {["login", "register"].map((m) => (
              <button key={m} onClick={() => setMode(m)}
                className={`flex-1 py-1.5 text-sm font-medium rounded-md transition-all capitalize ${
                  mode === m ? "bg-surface-4 text-white shadow" : "text-gray-500 hover:text-gray-300"
                }`}>
                {m === "login" ? "Sign In" : "Create Account"}
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === "register" && (
              <div>
                <label className="block text-xs text-gray-500 mb-1.5 font-medium">Full Name</label>
                <input className="input" placeholder="Alex Johnson" value={form.name} onChange={set("name")} required />
              </div>
            )}
            <div>
              <label className="block text-xs text-gray-500 mb-1.5 font-medium">Email</label>
              <input className="input" type="email" placeholder="you@example.com" value={form.email} onChange={set("email")} required />
            </div>
            <div>
              <label className="block text-xs text-gray-500 mb-1.5 font-medium">Password</label>
              <input className="input" type="password" placeholder="••••••••" value={form.password} onChange={set("password")} required minLength={6} />
            </div>

            {error && (
              <div className="bg-red-500/10 border border-red-500/30 rounded-lg px-3 py-2 text-red-400 text-sm">
                {error}
              </div>
            )}

            <button type="submit" className="btn-primary w-full py-2.5 mt-2" disabled={loading}>
              {loading ? "Please wait..." : mode === "login" ? "Sign In" : "Create Account"}
            </button>
          </form>
        </div>

        <p className="text-center text-xs text-gray-600 mt-4">
          4 microservices · Docker ready · Kubernetes-friendly
        </p>
      </div>
    </div>
  );
}
