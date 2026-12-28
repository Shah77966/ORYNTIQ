import { expect } from '@playwright/test';
import pg from 'pg';
import {
  E2E_ADMIN_EMAIL,
  E2E_ADMIN_PASSWORD,
  E2E_BASE_URL,
  E2E_SMTP_HTTP_URL,
  buildE2eEnv,
} from '../../scripts/e2e-env.mjs';

const { Pool } = pg;

export const ADMIN_EMAIL = E2E_ADMIN_EMAIL;
export const ADMIN_PASSWORD = E2E_ADMIN_PASSWORD;
export const BASE_URL = E2E_BASE_URL;
export const LEARNER_PASSWORD = 'E2e-Learner-Pass-123';

let pool = null;

function getPool() {
  if (!pool) {
    const url = new URL(buildE2eEnv().DATABASE_URL);
    url.searchParams.delete('schema');
    pool = new Pool({ connectionString: url.toString() });
  }
  return pool;
}

export async function query(text, params = []) {
  return getPool().query(text, params);
}

export async function closeDb() {
  if (pool) {
    await pool.end();
    pool = null;
  }
}

export function uniqueEmail(prefix = 'learner') {
  const random = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now()}-${random}@example.com`;
}

export function collectPageErrors(page) {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  return errors;
}

export async function findUserId(email) {
  const result = await query('SELECT id FROM "User" WHERE email = $1', [email]);
  return result.rows[0]?.id ?? null;
}

export async function getTopicTitle(slug) {
  const result = await query('SELECT title FROM "Topic" WHERE slug = $1', [slug]);
  return result.rows[0]?.title ?? null;
}

export async function getAnswersForQuestions(ids) {
  const result = await query(
    'SELECT id, answer FROM "QuizQuestion" WHERE id = ANY($1::text[])',
    [ids],
  );
  return new Map(result.rows.map((row) => [row.id, row.answer]));
}

export async function signUpViaUi(page, { name, email, password = LEARNER_PASSWORD }) {
  await page.goto('/signup');
  await expect(page.getByRole('heading', { name: 'Create your account', level: 1 })).toBeVisible();
  await page.fill('#signup-name', name);
  await page.fill('#signup-email', email);
  await page.fill('#signup-password', password);
  await page.fill('#signup-confirm', password);
  await page.locator('form button[type="submit"]').click();
  await page.waitForURL((url) => url.pathname === '/dashboard', { timeout: 20000 });
  const firstName = name.trim().split(/\s+/)[0];
  await expect(
    page.getByRole('heading', { name: `Welcome, ${firstName}`, level: 1 }),
  ).toBeVisible();
}

export async function signInViaUi(page, email, password) {
  await page.goto('/signin');
  await expect(page.getByRole('heading', { name: 'Welcome back', level: 1 })).toBeVisible();
  await page.fill('#signin-email', email);
  await page.fill('#signin-password', password);
  await page.locator('form button[type="submit"]').click();
  await page.waitForURL((url) => url.pathname === '/dashboard', { timeout: 20000 });
}

export async function signOutViaUi(page) {
  await page.getByRole('button', { name: 'Sign out' }).first().click();
  await page.waitForURL((url) => url.pathname === '/', { timeout: 20000 });
}

export async function clearSmtpMessages() {
  const response = await fetch(`${E2E_SMTP_HTTP_URL}/messages`, { method: 'DELETE' });
  if (!response.ok) {
    throw new Error(`Could not clear SMTP capture: ${response.status}`);
  }
}

export async function getSmtpMessages() {
  const response = await fetch(`${E2E_SMTP_HTTP_URL}/messages`);
  if (!response.ok) {
    throw new Error(`Could not read SMTP capture: ${response.status}`);
  }
  const data = await response.json();
  return data.messages ?? [];
}

export async function waitForResetLink(email, timeoutMs = 10000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const messages = await getSmtpMessages();
    const message = messages.find(
      (item) =>
        item.subject.includes('Reset your AI Learning Map password') &&
        (item.to.includes(email) ||
          (item.envelopeTo ?? []).some((address) => address.toLowerCase() === email.toLowerCase())),
    );
    if (message) {
      const body = `${message.text}\n${message.html}`;
      const match = body.match(
        /https?:\/\/[^\s"'<>]*\/reset-password\?token=[A-Za-z0-9_-]+/,
      );
      if (match) return { link: match[0], message };
    }
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  throw new Error(`No password reset email arrived for ${email}.`);
}

export function tokenFromResetLink(link) {
  return new URL(link).searchParams.get('token');
}

export async function expectHeadingText(page, text, level = 1) {
  await expect(page.getByRole('heading', { level, name: text })).toBeVisible();
}
