const { defineConfig } = require('@playwright/test');

module.exports = defineConfig({
  testDir: './tests',
  workers: 1,
  timeout: 45000,
  use: {
    baseURL: 'http://127.0.0.1:8896',
    contextOptions: { reducedMotion: 'reduce' },
    launchOptions: { executablePath: process.env.CHROMIUM_PATH || undefined },
  },
  webServer: {
    env: {
      RESUMEIQ_DATA_DIR: require('node:fs').mkdtempSync(
        require('node:path').join(require('node:os').tmpdir(), 'resumeiq-ui-'),
      ),
    },
    command: 'python -m uvicorn app:app --host 127.0.0.1 --port 8896',
    url: 'http://127.0.0.1:8896/',
    timeout: 90000,
  },
});
