import { defineConfig } from '@playwright/test';

const port = process.env.OPENTAVERNS_E2E_PORT ?? '3102';
if (!/^[1-9]\d{3,4}$/.test(port) || Number(port) < 1024 || Number(port) > 65535) {
  throw Error('The browser test port must be an unprivileged loopback port (1024 to 65535).');
}
const baseURL = `http://127.0.0.1:${port}`;

const rawBrowser = process.env.OPENTAVERNS_BROWSER;
const browserName = rawBrowser === 'firefox' || rawBrowser === 'webkit' ? rawBrowser : 'chromium';
const useEdgeChannel = browserName === 'chromium' && !rawBrowser && !process.env.OPENTAVERNS_BROWSER_PATH && process.env.OPENTAVERNS_USE_CHROMIUM !== '1';

export default defineConfig({
  testDir: './tests/e2e',
  timeout: 120000,
  workers: 1,
  use: {
    baseURL,
    browserName,
    channel: useEdgeChannel ? 'msedge' : undefined,
    launchOptions: browserName === 'chromium' && process.env.OPENTAVERNS_BROWSER_PATH ? { executablePath: process.env.OPENTAVERNS_BROWSER_PATH } : undefined,
    headless: true,
  },
});
