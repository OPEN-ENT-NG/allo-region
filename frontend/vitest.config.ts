import tsconfigPaths from "vite-tsconfig-paths";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [tsconfigPaths()],
  test: {
    watch: false,
    globals: true,
    environment: "jsdom",
    include: ["src/**/*.{test,spec}.{js,mjs,cjs,ts,mts,cts,jsx,tsx}"],
    setupFiles: ["./src/mocks/setup.ts"],
    reporters: ["default"],
    coverage: {
      reportsDirectory: "./coverage/alloregion",
      provider: "v8",
    },
    server: {
      deps: {
        inline: ["@edifice.io/react"],
      },
    },
  },
});
