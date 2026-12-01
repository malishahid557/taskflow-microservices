/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["'DM Sans'", "sans-serif"],
        mono: ["'JetBrains Mono'", "monospace"],
        display: ["'Syne'", "sans-serif"],
      },
      colors: {
        surface: {
          0: "#0a0a0f",
          1: "#111118",
          2: "#18181f",
          3: "#1e1e28",
          4: "#252530",
        },
        border: "#2a2a38",
        accent: {
          DEFAULT: "#7c6af7",
          hover: "#9183f9",
          muted: "#3d3670",
        },
        emerald: { 500: "#10b981" },
      },
    },
  },
  plugins: [],
};
