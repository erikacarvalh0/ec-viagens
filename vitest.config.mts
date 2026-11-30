import { fileURLToPath, URL } from "node:url";

import { defineConfig } from "vitest/config";

export default defineConfig({
  // tsconfig keeps JSX as "preserve" for Next.js; component tests need the automatic runtime.
  esbuild: { jsx: "automatic" },
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  test: {
    environment: "node",
    env: { PHOTOS_ENABLED: "true" },
    clearMocks: true,
    restoreMocks: true,
    include: ["src/**/*.test.ts"],
  },
});
