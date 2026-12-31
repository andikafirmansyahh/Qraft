import { defineConfig } from "vite";
import tailwind from "@tailwindcss/vite";
export default defineConfig({
  plugins: [tailwind()],
  build: {
    rolldownOptions: {
      onLog(level, log, handler) {
        if (
          log.code === "MODULE_LEVEL_DIRECTIVE" &&
          log.message.includes("use client")
        )
          return;
        handler(level, log);
      },
    },
  },
  worker: { format: "es" },
});
