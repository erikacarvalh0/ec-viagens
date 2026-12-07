import { defineConfig } from "@playwright/test";

import { E2E_AUTH_SECRET } from "./e2e/auth-secret";

const database = new URL(process.env.DATABASE_URL ?? "postgresql://invalid/invalid");
if (!["localhost", "127.0.0.1"].includes(database.hostname) || database.pathname !== "/ec_viagens_e2e" || !["postgresql:", "postgres:"].includes(database.protocol)) {
  throw new Error("Playwright requires an isolated local ec_viagens_e2e database.");
}

export default defineConfig({
  testDir: "./e2e",
  workers: 1,
  use: { baseURL: "http://127.0.0.1:3100" },
  webServer: [{
    command: "node e2e/asaas-mock.mjs",
    url: "http://127.0.0.1:3101/health",
    reuseExistingServer: false,
  }, {
    command: "npm run dev -- --hostname 127.0.0.1 --port 3100",
    url: "http://127.0.0.1:3100/login",
    reuseExistingServer: false,
    timeout: 120000,
    env: {
      AUTH_SECRET: E2E_AUTH_SECRET,
      AUTH_TRUST_HOST: "true",
      // Overrides a developer .env AUTH_URL (e.g. localhost:3000), which would break OAuth redirects.
      AUTH_URL: "http://127.0.0.1:3100",
      // Invitation links are built from it.
      NEXT_PUBLIC_APP_URL: "http://127.0.0.1:3100",
      // Toasts go away after 2 s; slow test machines need longer to read them.
      NEXT_PUBLIC_TOAST_MS: "10000",
      // Placeholder OAuth client: renders the Google button; tests never complete OAuth.
      AUTH_GOOGLE_ID: "e2e-google-client-id",
      AUTH_GOOGLE_SECRET: "e2e-google-client-secret",
      PHOTOS_ENABLED: "true",
      ASAAS_E2E_MOCK: "true",
      ASAAS_ENVIRONMENT: "sandbox",
      ASAAS_API_KEY: "e2e-asaas-key",
      ASAAS_WEBHOOK_TOKEN: "e2e-webhook-token",
      // E-mails go to the mock server, which records them.
      EMAIL_E2E_MOCK: "true",
      RESEND_API_KEY: "e2e-resend-key",
      EMAIL_FROM: "vamos juntas <e2e@example.test>",
    },
  }],
});
