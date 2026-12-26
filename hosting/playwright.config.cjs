const { defineConfig } = require("@playwright/test");
module.exports = defineConfig({
  testDir: ".",
  testMatch: "browser.spec.cjs",
  workers: 1,
  timeout: 90000,
  use: {
    baseURL: "http://127.0.0.1:8897",
    contextOptions: { reducedMotion: "reduce" },
    launchOptions: { executablePath: process.env.CHROMIUM_PATH || undefined },
  },
  webServer: {
    command:
      "python -m http.server 8897 --bind 127.0.0.1 --directory ../browser-dist",
    url: "http://127.0.0.1:8897/",
    timeout: 30000,
  },
});
