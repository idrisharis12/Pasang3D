/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        // Hani's interface-pack palette (page 2, all WCAG AA on ivory)
        ivory: "#FAF8F4",
        do: "#8F3B2B",        // 6.02:1 — primary action (rust)
        go: "#2E6B5E",        // 7.57:1 — success / final step (teal-green)
        warn: "#9A5B3D",      // 5.93:1 — caution (brown)
        info: "#1E5F5B",      // 7.54:1 — info (dark teal)
        plum: "#5C4A6E",      // 8.20:1
        taupeDecor: "#8C7B68", // 3.79:1 decorative ONLY

        oat: "#EFECE4",
        sand: "#C4B8A5",
        sage: {
          DEFAULT: "#465C4B",
          dark: "#2E4233",
          light: "#E8EFE9",
        },
        taupe: {
          DEFAULT: "#5A4F43",
          dark: "#3A322A",
          light: "#EFECE6",
        },
        clay: {
          DEFAULT: "#9A5B3D",
          dark: "#743F26",
          light: "#F8EAE3",
        },
        ink: "#181512",
      },
      boxShadow: {
        editorial: "0 8px 28px rgba(24, 21, 18, 0.08)",
        pill: "0 3px 10px rgba(24, 21, 18, 0.12)",
      },
    },
  },
  plugins: [],
};
