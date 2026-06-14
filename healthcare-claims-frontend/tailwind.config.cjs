/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        bg: {
          primary: "#0A0B0E",
          secondary: "#111318",
          tertiary: "#1A1D24",
          elevated: "#1F2330",
        },
        border: {
          subtle: "#1E2130",
          default: "#252A38",
          strong: "#363D52",
        },
        text: {
          primary: "#E8EAF0",
          secondary: "#8B92A8",
          tertiary: "#545B72",
        },
        accent: {
          primary: "#4F8EF7",
          hover: "#6BA3F9",
          subtle: "#1A2847",
        },
        success: { DEFAULT: "#34C97B", subtle: "#0D2E1E" },
        warning: { DEFAULT: "#F5A623", subtle: "#2B1F0A" },
        danger: { DEFAULT: "#F05252", subtle: "#2A0F0F" },
      },
      fontFamily: {
        display: ['"DM Serif Display"', "serif"],
        sans: ["Geist", "sans-serif"],
        mono: ['"JetBrains Mono"', "monospace"],
      },
      animation: {
        "fade-up": "fadeUp 0.4s ease forwards",
        "fade-in": "fadeIn 0.3s ease forwards",
        "pulse-slow": "pulse 3s ease-in-out infinite",
        "shimmer": "shimmer 1.5s infinite",
        "scan": "scan 2s ease-in-out infinite",
      },
      keyframes: {
        fadeUp: {
          "0%": { opacity: "0", transform: "translateY(12px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        fadeIn: {
          "0%": { opacity: "0" },
          "100%": { opacity: "1" },
        },
        shimmer: {
          "0%": { backgroundPosition: "-200% 0" },
          "100%": { backgroundPosition: "200% 0" },
        },
        scan: {
          "0%, 100%": { transform: "translateY(0)" },
          "50%": { transform: "translateY(100%)" },
        },
      },
    },
  },
  plugins: [],
};
