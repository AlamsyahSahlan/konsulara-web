import { fileURLToPath } from "node:url";

import { defineConfig } from "vitest/config";

const srcDir = fileURLToPath(new URL("./src", import.meta.url));
const serverOnlyStub = fileURLToPath(new URL("./node_modules/server-only/empty.js", import.meta.url));

export default defineConfig({
  resolve: {
    alias: [
      // Modul server-only melempar error di luar Next; di tes cukup stub kosong.
      { find: /^server-only$/, replacement: serverOnlyStub },
      { find: /^@\//, replacement: `${srcDir}/` },
    ],
  },
  test: {
    env: { ANALYSIS_STORAGE: "server-memory-demo" },
    include: ["tests/unit/**/*.test.{ts,tsx}"],
    environment: "node",
  },
});
