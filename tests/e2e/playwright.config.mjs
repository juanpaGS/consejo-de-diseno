// Pruebas de extremo a extremo del laboratorio (Playwright + axe). No son dependencias del repositorio:
// el flujo e2e.yml las instala solo en el CI. En local, si quieres:
//   npm i --no-save @playwright/test@1 @axe-core/playwright@4 && npx playwright install chromium
//   npx playwright test -c tests/e2e
import { defineConfig } from "@playwright/test";

const PUERTO = 8124;
export default defineConfig({
  testDir: ".",
  testMatch: /.*\.spec\.mjs$/,
  timeout: 30_000,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["html", { open: "never", outputFolder: "informe" }]] : "list",
  expect: { toHaveScreenshot: { maxDiffPixelRatio: 0.02, animations: "disabled" } },
  snapshotPathTemplate: "{testDir}/capturas/{arg}{ext}",
  use: { baseURL: `http://localhost:${PUERTO}`, viewport: { width: 1280, height: 800 }, colorScheme: "light", reducedMotion: "reduce" },
  webServer: { command: `python3 herramientas/servidor.py --puerto ${PUERTO}`, cwd: "../..", url: `http://localhost:${PUERTO}/laboratorio/`, reuseExistingServer: !process.env.CI },
});
