import { create } from "zustand";
import api from "../lib/api";

const useAuthStore = create((set) => ({
  user: (() => {
    try { return JSON.parse(localStorage.getItem("tf_user")); } catch { return null; }
  })(),
  token: localStorage.getItem("tf_token"),
  loading: false,
  error: null,

  login: async (email, password) => {
    set({ loading: true, error: null });
    try {
      const res = await api.post("/auth/login", { email, password });
      localStorage.setItem("tf_token", res.data.token);
      localStorage.setItem("tf_user", JSON.stringify(res.data.user));
      set({ user: res.data.user, token: res.data.token, loading: false });
      return true;
    } catch (err) {
      set({ error: err.response?.data?.error || "Login failed", loading: false });
      return false;
    }
  },

  register: async (name, email, password) => {
    set({ loading: true, error: null });
    try {
      const res = await api.post("/auth/register", { name, email, password });
      localStorage.setItem("tf_token", res.data.token);
      localStorage.setItem("tf_user", JSON.stringify(res.data.user));
      set({ user: res.data.user, token: res.data.token, loading: false });
      return true;
    } catch (err) {
      set({ error: err.response?.data?.error || "Registration failed", loading: false });
      return false;
    }
  },

  logout: () => {
    localStorage.removeItem("tf_token");
    localStorage.removeItem("tf_user");
    set({ user: null, token: null });
  },

  clearError: () => set({ error: null }),
}));

export default useAuthStore;
