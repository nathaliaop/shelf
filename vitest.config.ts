import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: {
    include: ["tests/unit/**/*.test.ts"],
    environment: "node",
    // Screens are covered in a real browser, by tests/e2e.
    coverage: { include: ["src/{domain,data,i18n,server,services,store}/**/*.ts", "src/app/api/**/*.ts", "src/artifact/artifactRemote.ts"], reporter: ["text"] },
  },
});
