import { defineConfig, devices } from '@playwright/test';

const API = 'http://localhost:3334';
const PROXY_SECRET = 'segredo-so-para-os-testes-no-navegador';

export default defineConfig({
  testDir: 'e2e',
  workers: 1,
  timeout: 60_000,
  use: { ...devices['Pixel 7'], viewport: { width: 375, height: 812 }, baseURL: 'http://localhost:3002' },
  webServer: [
    {
      command: 'pnpm build && node scripts/e2e-server.js',
      cwd: '../api',
      url: `${API}/health`,
      timeout: 120_000,
      env: {
        DATABASE_URL: process.env.E2E_DATABASE_URL ?? 'postgres://tombo:tombo@localhost:5432/tombo_e2e',
        REDIS_URL: process.env.REDIS_URL ?? 'redis://localhost:6379',
        JWT_SECRET: 'segredo-so-para-os-testes-no-navegador',
        PORT: '3334',
        DEMO_MODE: 'true',
        JOBS_ENABLED: 'false',
        TRUST_PROXY: '0',
        PROXY_SECRET,
      },
    },
    {
      command: 'pnpm build && pnpm exec next start --port 3002',
      url: 'http://localhost:3002',
      timeout: 180_000,
      env: { API_URL: API, PROXY_SECRET },
    },
  ],
});
