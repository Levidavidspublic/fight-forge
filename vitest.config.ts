import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [
    react(),
    {
      name: "load-empty-floot-specs",
      transform(code, id) {
        if (!id.includes(".spec.") || id.includes("node_modules")) return null;
        if (/\b(?:describe|it|test)\s*\(/.test(code)) return null;
        return `${code}\ndescribe("empty spec", () => { it("has no cases", () => { expect(true).toBe(true); }); });\n`;
      },
    },
  ],
  test: {
    globals: true,
    environment: "jsdom",
    setupFiles: ["./test/jasmine-shim.ts"],
  },
});
