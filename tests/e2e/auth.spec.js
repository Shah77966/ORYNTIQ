import { test, expect } from '@playwright/test';
import {
  BASE_URL,
  LEARNER_PASSWORD,
  clearSmtpMessages,
  closeDb,
  collectPageErrors,
  signInViaUi,
  signOutViaUi,
  signUpViaUi,
  uniqueEmail,
  waitForResetLink,
} from './helpers.js';

test.afterAll(async () => {
  await closeDb();
});

test.describe('authentication and password reset', () => {
  test('signs up, signs out, rejects a bad password and signs back in', async ({ page }) => {
    const errors = collectPageErrors(page);
    const email = uniqueEmail('auth');
    const name = 'Avery Auth';

    await signUpViaUi(page, { name, email });
    await expect(page.getByText('0 / 28', { exact: true })).toBeVisible();

    await signOutViaUi(page);
    await page.goto('/signin');

    await page.fill('#signin-email', email);
    await page.fill('#signin-password', 'Wrong-Password-123');
    await page.locator('form button[type="submit"]').click();
    await expect(page.locator('.alert-error')).toBeVisible();
    await expect(page.locator('.alert-error')).toContainText('Email or password is incorrect');
    expect(new URL(page.url()).pathname).toBe('/signin');

    await page.fill('#signin-email', email);
    await page.fill('#signin-password', LEARNER_PASSWORD);
    await page.locator('form button[type="submit"]').click();
    await page.waitForURL((url) => url.pathname === '/dashboard', { timeout: 20000 });
    await expect(page.getByRole('heading', { name: 'Welcome, Avery', level: 1 })).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('redirects guests away from protected pages', async ({ page }) => {
    for (const protectedPath of ['/dashboard', '/admin', '/topics/math-basics']) {
      await page.goto(protectedPath);
      await page.waitForURL((url) => url.pathname === '/signin', { timeout: 20000 });
      expect(new URL(page.url()).pathname).toBe('/signin');
    }
    await expect(page.getByRole('heading', { name: 'Welcome back', level: 1 })).toBeVisible();
  });

  test('resets a password through the emailed link and burns the token', async ({
    page,
    browser,
    request,
  }) => {
    const email = uniqueEmail('reset');
    const oldPassword = LEARNER_PASSWORD;
    const newPassword = 'Brand-New-Pass-456';
    const name = 'Riley Reset';

    const signup = await request.post('/api/auth/signup', {
      data: { name, email, password: oldPassword },
    });
    expect(signup.status()).toBe(201);

    await clearSmtpMessages();

    await page.goto('/forgot-password');
    await expect(
      page.getByRole('heading', { name: 'Forgot your password?', level: 1 }),
    ).toBeVisible();
    await page.fill('#forgot-email', email);
    await page.getByRole('button', { name: 'Send reset link' }).click();
    await expect(page.getByRole('heading', { name: 'Check your email', level: 1 })).toBeVisible();

    const { link } = await waitForResetLink(email);
    expect(link).toContain('/reset-password?token=');

    const resetContext = await browser.newContext({ baseURL: BASE_URL });
    const resetPage = await resetContext.newPage();
    await resetPage.goto(link);
    await expect(
      resetPage.getByRole('heading', { name: 'Choose a new password', level: 1 }),
    ).toBeVisible();
    await resetPage.fill('#reset-password', newPassword);
    await resetPage.fill('#reset-confirm', newPassword);
    await resetPage.getByRole('button', { name: 'Save new password' }).click();
    await expect(
      resetPage.getByRole('heading', { name: 'Password updated', level: 1 }),
    ).toBeVisible();
    await resetPage.getByRole('link', { name: 'Sign in' }).click();
    await resetPage.waitForURL((url) => url.pathname === '/signin');
    await expect(resetPage.getByText('Your password was updated')).toBeVisible();

    const reusedContext = await browser.newContext({ baseURL: BASE_URL });
    const reusedPage = await reusedContext.newPage();
    await reusedPage.goto(link);
    await expect(
      reusedPage.getByRole('heading', { name: 'Choose a new password', level: 1 }),
    ).toBeVisible();
    await reusedPage.fill('#reset-password', newPassword);
    await reusedPage.fill('#reset-confirm', newPassword);
    await reusedPage.getByRole('button', { name: 'Save new password' }).click();
    await expect(
      reusedPage.getByRole('heading', { name: 'This reset link does not work', level: 1 }),
    ).toBeVisible();
    await reusedContext.close();
    await resetContext.close();

    await page.goto('/signin');
    await page.fill('#signin-email', email);
    await page.fill('#signin-password', oldPassword);
    await page.locator('form button[type="submit"]').click();
    await expect(page.locator('.alert-error')).toBeVisible();
    expect(new URL(page.url()).pathname).toBe('/signin');

    await signInViaUi(page, email, newPassword);
    await expect(page.getByRole('heading', { name: 'Welcome, Riley', level: 1 })).toBeVisible();

    const secondContext = await browser.newContext({ baseURL: BASE_URL });
    const secondPage = await secondContext.newPage();
    await secondPage.goto('/forgot-password');
    await secondPage.fill('#forgot-email', 'missing-user@example.com');
    await secondPage.getByRole('button', { name: 'Send reset link' }).click();
    await expect(
      secondPage.getByRole('heading', { name: 'Check your email', level: 1 }),
    ).toBeVisible();
    await secondContext.close();
  });
});
