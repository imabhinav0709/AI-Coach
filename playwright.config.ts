import { defineConfig } from "@playwright/test";
const webkit = process.env.STUDIO_BROWSER === "webkit";
export default defineConfig({
  testDir: "./tests/browser",
  testMatch: webkit ? "**/webkit.spec.ts" : "**/jam.spec.ts",
  workers: 1,
  timeout: 60000,
  use: {
    baseURL: "http://127.0.0.1:3101",
    browserName: webkit ? "webkit" : "chromium",
    channel: webkit ? undefined : "chrome",
    launchOptions: webkit
      ? {}
      : {
          args: [
            "--use-fake-device-for-media-stream",
            "--use-fake-ui-for-media-stream",
          ],
        },
  },
  webServer: [
    {
      command:
        process.platform === "win32"
          ? ".venv\\Scripts\\python.exe tests/browser_backend.py"
          : ".venv/bin/python tests/browser_backend.py",
      url: "http://127.0.0.1:8101/docs",
    },
    {
      command: "npm run dev -- --hostname 127.0.0.1 --port 3101",
      url: "http://127.0.0.1:3101",
      env: {
        API_ORIGIN: "http://127.0.0.1:8101",
        NEXT_TELEMETRY_DISABLED: "1",
      },
      timeout: 90000,
    },
  ],
});
