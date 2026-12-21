import { defineConfig } from '@playwright/test';

// Screenshot tests of the playground (pnpm test:visual). Baselines are per platform (fonts and
// anti-aliasing differ): update them with `pnpm test:visual --update-snapshots` after a change
// you meant, and look at each new image before committing it.
const port = 5180;

export default defineConfig({
  testDir: 'tests/visual',
  snapshotPathTemplate: '{testDir}/__screenshots__/{testFilePath}/{arg}-{platform}{ext}',
  fullyParallel: true,
  reporter: [['list']],
  use: { baseURL: `http://localhost:${port}`, locale: 'ko-KR', timezoneId: 'Asia/Seoul', colorScheme: 'light' },
  expect: { toHaveScreenshot: { maxDiffPixels: 0, threshold: 0.05, animations: 'disabled' } },
  webServer: {
    command: `pnpm --filter playground exec vite --port ${port} --strictPort --host 127.0.0.1`,
    url: `http://localhost:${port}`,
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
});
