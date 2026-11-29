import { defineConfig } from "vite";

export default defineConfig(({ mode }) => ({
  base: "./",
  define: { __TEST_SERVER__: JSON.stringify(mode === "testserver") },
}));
