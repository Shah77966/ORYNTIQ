import 'dotenv/config';

export const E2E_PORT = 3100;
export const E2E_BASE_URL = `http://localhost:${E2E_PORT}`;
export const E2E_ADMIN_EMAIL = 'admin-e2e@example.com';
export const E2E_ADMIN_PASSWORD = 'E2e-Admin-Pass-123';
export const E2E_ADMIN_NAME = 'E2E Admin';
export const E2E_SMTP_PORT = 2525;
export const E2E_SMTP_HTTP_PORT = 2526;
export const E2E_SMTP_HTTP_URL = `http://127.0.0.1:${E2E_SMTP_HTTP_PORT}`;
export const E2E_TEST_DATABASE_URL =
  process.env.TEST_DATABASE_URL ||
  'postgresql://ai_learning:devpassword@localhost:5432/ai_learning_test?schema=public';

export function buildE2eEnv(base = process.env) {
  return {
    ...base,
    NODE_ENV: 'production',
    DATABASE_URL: E2E_TEST_DATABASE_URL,
    APP_URL: E2E_BASE_URL,
    AUTH_SECRET:
      base.AUTH_SECRET && base.AUTH_SECRET.length >= 32
        ? base.AUTH_SECRET
        : 'e2e-only-secret-do-not-use-in-production-0123456789',
    AUTH_TRUST_HOST: 'true',
    COOKIE_SECURE: 'false',
    HSTS: 'false',
    ADMIN_EMAIL: E2E_ADMIN_EMAIL,
    ADMIN_PASSWORD: E2E_ADMIN_PASSWORD,
    ADMIN_NAME: E2E_ADMIN_NAME,
    SMTP_HOST: '127.0.0.1',
    SMTP_PORT: String(E2E_SMTP_PORT),
    SMTP_SECURE: 'false',
    SMTP_USER: '',
    SMTP_PASS: '',
    SMTP_FROM: 'AI Learning Map <no-reply@e2e.local>',
    E2E_SMTP_HTTP_PORT: String(E2E_SMTP_HTTP_PORT),
  };
}
