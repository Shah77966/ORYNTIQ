import fs from 'node:fs';
import { test, expect } from '@playwright/test';
import {
  ADMIN_EMAIL,
  ADMIN_PASSWORD,
  BASE_URL,
  LEARNER_PASSWORD,
  closeDb,
  collectPageErrors,
  findUserId,
  signInViaUi,
  uniqueEmail,
} from './helpers.js';

test.describe('admin access control and learner management', () => {
  test.afterAll(async () => {
    await closeDb();
  });

  test('guards admin routes, disables a learner, replays CSV export and content list', async ({
    page,
    browser,
    request,
  }) => {
    const errors = collectPageErrors(page);
    const learnerEmail = uniqueEmail('admin-target');
    const learnerName = 'Target Learner';

    const signup = await request.post('/api/auth/signup', {
      data: { name: learnerName, email: learnerEmail, password: LEARNER_PASSWORD },
    });
    expect(signup.status()).toBe(201);
    const learnerId = await findUserId(learnerEmail);
    expect(learnerId).toBeTruthy();

    await page.goto('/admin');
    await page.waitForURL((url) => url.pathname === '/signin', { timeout: 20000 });

    const anonymousExport = await request.get('/api/admin/export?type=learners');
    expect(anonymousExport.status()).toBe(401);

    const learnerContext = await browser.newContext({ baseURL: BASE_URL });
    const learnerPage = await learnerContext.newPage();
    await signInViaUi(learnerPage, learnerEmail, LEARNER_PASSWORD);
    await expect(
      learnerPage.getByRole('heading', { name: 'Welcome, Target', level: 1 }),
    ).toBeVisible();

    await learnerPage.goto('/admin');
    await learnerPage.waitForURL((url) => url.pathname === '/dashboard', { timeout: 20000 });
    await learnerPage.goto(`/admin/learners/${learnerId}`);
    await learnerPage.waitForURL((url) => url.pathname === '/dashboard', { timeout: 20000 });

    const learnerApi = await learnerPage.evaluate(async () => {
      const exportResponse = await fetch('/api/admin/export?type=learners');
      const patchResponse = await fetch('/api/admin/content/math-basics', {
        method: 'PUT',
        headers: { 'content-type': 'application/json' },
        body: '{}',
      });
      const disableResponse = await fetch(location.origin + '/api/admin/learners/unknown/disable', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ disabled: true }),
      });
      return {
        exportStatus: exportResponse.status,
        exportBody: await exportResponse.json(),
        patchStatus: patchResponse.status,
        disableStatus: disableResponse.status,
      };
    });
    expect(learnerApi.exportStatus).toBe(403);
    expect(learnerApi.exportBody?.error?.code).toBe('FORBIDDEN');
    expect(learnerApi.patchStatus).toBe(403);
    expect(learnerApi.disableStatus).toBe(403);

    const adminContext = await browser.newContext({ baseURL: BASE_URL });
    const adminPage = await adminContext.newPage();
    const adminErrors = collectPageErrors(adminPage);
    await signInViaUi(adminPage, ADMIN_EMAIL, ADMIN_PASSWORD);

    await adminPage.goto('/admin');
    await expect(
      adminPage.getByRole('heading', { name: 'Admin overview', level: 1 }),
    ).toBeVisible();
    const stats = await adminPage.evaluate(() => {
      const wrap = document.querySelector('[aria-label="Platform totals"]');
      if (!wrap) return {};
      return Object.fromEntries(
        [...wrap.children].map((child) => [
          (child.children[0]?.textContent ?? '').trim(),
          (child.children[1]?.textContent ?? '').trim(),
        ]),
      );
    });
    expect(stats['Published lessons']).toBe('28');
    expect(stats['Draft lessons']).toBe('0');

    await adminPage.goto('/admin/learners');
    await expect(adminPage.getByRole('heading', { name: 'Learners', level: 1 })).toBeVisible();
    await expect(adminPage.getByText(learnerEmail)).toBeVisible();

    await adminPage.goto(`/admin/learners/${learnerId}`);
    await expect(
      adminPage.getByRole('heading', { name: learnerName, level: 1 }),
    ).toBeVisible();
    await expect(adminPage.locator('.badge', { hasText: 'Active' }).first()).toBeVisible();

    adminPage.once('dialog', (dialog) => dialog.accept());
    await adminPage.getByRole('button', { name: 'Disable account' }).click();
    await expect(
      adminPage.getByRole('button', { name: 'Re-enable account' }),
    ).toBeVisible();
    await expect(adminPage.locator('.badge', { hasText: 'Disabled' }).first()).toBeVisible();
    await expect(adminPage.getByText('This account is disabled')).toBeVisible();

    await learnerPage.goto('/dashboard');
    await learnerPage.waitForURL((url) => url.pathname === '/signin', { timeout: 20000 });
    await learnerPage.fill('#signin-email', learnerEmail);
    await learnerPage.fill('#signin-password', LEARNER_PASSWORD);
    await learnerPage.locator('form button[type="submit"]').click();
    await expect(learnerPage.locator('.alert-error')).toBeVisible();
    await expect(learnerPage.locator('.alert-error')).toContainText('Email or password is incorrect');
    expect(new URL(learnerPage.url()).pathname).toBe('/signin');

    await adminPage.getByRole('button', { name: 'Re-enable account' }).click();
    await expect(adminPage.getByRole('button', { name: 'Disable account' })).toBeVisible();
    await expect(adminPage.locator('.badge', { hasText: 'Active' }).first()).toBeVisible();

    await learnerPage.fill('#signin-email', learnerEmail);
    await learnerPage.fill('#signin-password', LEARNER_PASSWORD);
    await learnerPage.locator('form button[type="submit"]').click();
    await learnerPage.waitForURL((url) => url.pathname === '/dashboard', { timeout: 20000 });
    await expect(
      learnerPage.getByRole('heading', { name: 'Welcome, Target', level: 1 }),
    ).toBeVisible();

    await adminPage.goto('/admin');
    const [download] = await Promise.all([
      adminPage.waitForEvent('download'),
      adminPage.getByRole('link', { name: /Learners CSV/ }).click(),
    ]);
    expect(download.suggestedFilename()).toMatch(/^learners-\d{4}-\d{2}-\d{2}\.csv$/);
    const downloadPath = await download.path();
    const csv = fs.readFileSync(downloadPath, 'utf8');
    expect(csv.charCodeAt(0)).toBe(0xfeff);
    expect(csv).toContain(learnerEmail);
    expect(csv).toContain('Completed topics');

    await adminPage.goto('/admin/content');
    await expect(adminPage.getByRole('heading', { name: 'Content', level: 1 })).toBeVisible();
    await expect(
      adminPage.locator('section[aria-labelledby="admin-content-list-title"] tbody tr'),
    ).toHaveCount(28);

    expect(errors).toEqual([]);
    expect(adminErrors).toEqual([]);
    await adminContext.close();
    await learnerContext.close();
  });
});
