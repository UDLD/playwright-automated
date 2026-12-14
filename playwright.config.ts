import { environment } from './config/environment';
import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  timeout: 90_000,
  globalTimeout: 5 * 60_000,
  expect: { timeout: 15_000 },
  workers: 1,
  retries: 0, // 登录真实账号不自动重试，避免重复提交。
  forbidOnly: Boolean(process.env.CI),
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: environment.url,
    navigationTimeout: 45_000,
    actionTimeout: 15_000,
    // 登录流程不录制 Trace，避免保存表单中的密码。
    trace: 'off',
    screenshot: 'only-on-failure',
    video: 'off',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
});
