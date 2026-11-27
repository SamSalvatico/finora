import { defineConfig } from "@playwright/test";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
const directory = mkdtempSync(join(tmpdir(), "financial-life-browser-"));
export default defineConfig({
  testDir: "tests/browser",
  fullyParallel: false,
  workers: 1,
  timeout: 30000,
  use: {
    baseURL: "http://127.0.0.1:3100",
    viewport: { width: 1440, height: 1000 },
    trace: "retain-on-failure",
  },
  webServer: {
    command: "npm run build && npm start",
    url: "http://127.0.0.1:3100/api/health",
    reuseExistingServer: false,
    env: { PORT: "3100", FINANCIAL_LIFE_DB: join(directory, "test.sqlite"), VITE_STALE_AFTER_DAYS: "3" },
    timeout: 30000,
  },
});
