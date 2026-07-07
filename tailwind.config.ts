import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        primary: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))",
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        accent: {
          DEFAULT: "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))",
        },
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
        },
        ink: {
          DEFAULT: "#171A20",
          950: "#0F1216",
          900: "#12151B",
          800: "#1A1E26",
          700: "#242A35",
        },
        paper: {
          DEFAULT: "#F6F5F1",
          soft: "#EFEDE7",
        },
        hairline: "#E6E3DB",
        ember: {
          DEFAULT: "#F4581C",
          bright: "#FF6D2E",
          soft: "#FF9E2C",
          tint: "#FFF3EC",
          line: "#FFD9C4",
        },
      },
      borderRadius: {
        xl: "1rem",
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
      },
      boxShadow: {
        soft: "0 24px 80px -36px rgba(15, 23, 42, 0.4)",
      },
      backgroundImage: {
        "grid-fade":
          "linear-gradient(to right, rgba(15, 23, 42, 0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(15, 23, 42, 0.06) 1px, transparent 1px)",
      },
    },
  },
  plugins: [],
};

export default config;

