/** @type {import('tailwindcss').Config} */
export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{js,jsx,ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // Academic navy + amber accent - deliberately not the generic
        // AI-cream/terracotta or near-black/acid-green defaults.
        navy: {
          50: "#eef2f8",
          100: "#d7e0ee",
          200: "#b0c1dd",
          300: "#87a1c9",
          400: "#5c7fb0",
          500: "#3f6293",
          600: "#2f4d76",
          700: "#243c5c",
          800: "#1a2c44",
          900: "#101c2c",
          950: "#0a121c",
        },
        amber: {
          50: "#fdf8ed",
          100: "#faecc7",
          200: "#f4d78d",
          300: "#edbd52",
          400: "#e6a52b",
          500: "#d8891a",
          600: "#b96a14",
          700: "#944e15",
          800: "#793e17",
          900: "#663417",
        },
        surface: {
          light: "#f7f8fb",
          dark: "#0d1420",
        },
      },
      fontFamily: {
        display: ["'Fraunces'", "Georgia", "serif"],
        sans: ["'Inter'", "system-ui", "sans-serif"],
        mono: ["'JetBrains Mono'", "monospace"],
      },
      boxShadow: {
        card: "0 1px 2px rgba(16,28,44,0.06), 0 1px 12px rgba(16,28,44,0.05)",
      },
      borderRadius: {
        xl2: "0.875rem",
      },
    },
  },
  plugins: [],
};
