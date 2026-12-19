import { defineConfig } from "vitest/config";
import path from "node:path";

// Performance check against a LOCAL database only: npm run test:perf
export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
      "server-only": path.resolve(__dirname, "tests/stubs/server-only.ts"),
    },
  },
  test: { include: ["tests/perf/**/*.test.ts"], testTimeout: 300_000, hookTimeout: 300_000 },
});
