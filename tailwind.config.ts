import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/app/**/*.{ts,tsx,mdx}",
    "./src/components/**/*.{ts,tsx,mdx}",
    "./src/lib/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        abyss: "var(--bg-abyss)",
        canvas: "#F5F7FC",
        panel: "#FFFFFF",
        tinted: "#EAF1FF",
        ink: "#0F172A",
        cta: "#0B0F19",
        success: "#10B981",
        sapphire: {
          surface: "var(--bg-sapphire-surface)",
          elevated: "var(--bg-sapphire-elevated)",
        },
        royal: "var(--accent-royal)",
        glow: "var(--accent-cyan-glow)",
        ivory: "var(--text-ivory)",
        muted: "var(--text-muted)",
        faint: "var(--text-faint)",
        ember: "var(--accent-ember)",
        gold: "var(--accent-gold)",
      },
      fontFamily: {
        display: ["var(--font-display)", "ui-sans-serif", "system-ui", "sans-serif"],
        sans: ["var(--font-sans)", "ui-sans-serif", "system-ui", "sans-serif"],
      },
      borderRadius: {
        neu: "24px",
        "neu-lg": "28px",
      },
      boxShadow: {
        deep: "0 10px 30px rgba(15, 23, 42, 0.06)",
        "deep-sm": "0 4px 16px rgba(15, 23, 42, 0.05)",
        inset: "inset 0 1px 0 rgba(255, 255, 255, 0.8)",
        glow: "0 8px 24px rgba(37, 99, 235, 0.14)",
        float: "0 10px 30px rgba(15, 23, 42, 0.10)",
        sapphire: "0 10px 24px rgba(11, 15, 25, 0.16)",
      },
      transitionTimingFunction: {
        silk: "cubic-bezier(0.22, 1, 0.36, 1)",
      },
      keyframes: {
        "slow-drift": {
          "0%, 100%": { transform: "translate3d(0,0,0) scale(1)" },
          "50%": { transform: "translate3d(10px,-14px,0) scale(1.06)" },
        },
        "ember-flicker": {
          "0%, 100%": { opacity: "0.85", transform: "scale(1)" },
          "50%": { opacity: "1", transform: "scale(1.06)" },
        },
        "sheen-pass": {
          "0%": { transform: "translateX(-120%) skewX(-18deg)", opacity: "0" },
          "20%": { opacity: "0.4" },
          "100%": { transform: "translateX(220%) skewX(-18deg)", opacity: "0" },
        },
        "dot-pulse": {
          "0%, 100%": { opacity: "0.4", transform: "scale(0.9)" },
          "50%": { opacity: "1", transform: "scale(1)" },
        },
      },
      animation: {
        "slow-drift": "slow-drift 16s ease-in-out infinite",
        "ember-flicker": "ember-flicker 2.8s ease-in-out infinite",
        "sheen-pass": "sheen-pass 1.1s ease-out",
        "dot-pulse": "dot-pulse 2.4s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};

export default config;
