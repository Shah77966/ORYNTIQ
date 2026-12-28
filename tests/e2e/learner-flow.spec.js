import { test, expect } from '@playwright/test';
import {
  BASE_URL,
  closeDb,
  collectPageErrors,
  findUserId,
  getAnswersForQuestions,
  getTopicTitle,
  query,
  signUpViaUi,
  uniqueEmail,
} from './helpers.js';

test.describe('learner journey', () => {
  test.afterAll(async () => {
    await closeDb();
  });

  test('entry quiz, lesson study, topic tests, roadmap and public sharing', async ({
    page,
    browser,
  }) => {
    test.setTimeout(120_000);
    const errors = collectPageErrors(page);
    const email = uniqueEmail('journey');
    const name = 'Journey Learner';

    await signUpViaUi(page, { name, email });
    await expect(page.getByText('0 / 26', { exact: true })).toBeVisible();
    const userId = await findUserId(email);
    expect(userId).toBeTruthy();

    await page.goto('/entry-quiz');
    await expect(page.getByRole('heading', { name: 'Entry quiz', level: 1 })).toBeVisible();
    await page.getByRole('button', { name: 'Start entry quiz' }).click();

    for (let questionNumber = 1; questionNumber <= 16; questionNumber += 1) {
      await expect(page.getByText(`Question ${questionNumber} of 16`)).toBeVisible();
      await page.getByText("I don't know this one", { exact: true }).click();
      if (questionNumber < 16) {
        await page.getByRole('button', { name: 'Next question' }).click();
      }
    }
    await page.getByRole('button', { name: 'Submit answers' }).click();
    await expect(page.getByRole('heading', { name: 'Your starting map', level: 2 })).toBeVisible({
      timeout: 15000,
    });
    await expect(page.getByText('Recommended starting topic:')).toBeVisible();
    await expect(page.locator('a[href="/topics/math-basics"]').first()).toBeVisible();

    await page.goto('/entry-quiz');
    await expect(page.getByRole('heading', { name: 'You scored 0%', level: 2 })).toBeVisible();
    await expect(page.getByText('Recommended next:')).toBeVisible();

    await page.goto('/topics');
    await expect(page.getByRole('heading', { name: 'Topics', level: 1 })).toBeVisible();
    await expect(page.getByText('Showing 26 of 26 topics')).toBeVisible();
    await page.fill('#topic-search', 'convolution');
    await expect(page.locator('a[href="/topics/cnns"]').first()).toBeVisible();
    await page.getByRole('button', { name: 'Clear filters' }).first().click();
    await page.getByRole('button', { name: 'Agents & Tools' }).click();
    await expect(page.getByText('Showing 5 of 26 topics')).toBeVisible();
    await page.getByRole('button', { name: 'Clear filters' }).first().click();
    await expect(page.getByText('Showing 26 of 26 topics')).toBeVisible();

    const transformersTitle = await getTopicTitle('transformers');
    expect(transformersTitle).toBeTruthy();
    await page.goto('/topics/transformers');
    await expect(
      page.getByRole('heading', { name: transformersTitle, level: 1 }),
    ).toBeVisible();
    await expect
      .poll(() => page.locator('figure [role="img"]').count(), { timeout: 20000 })
      .toBeGreaterThanOrEqual(4);
    await expect(page.locator('figure [role="note"]')).toHaveCount(0);
    await page.getByRole('tab', { name: 'Visual mode' }).click();
    await expect(page.getByText('Step 1 of 3')).toBeVisible();
    await page.getByRole('button', { name: 'Next', exact: true }).click();
    await expect(page.getByText('Step 2 of 3')).toBeVisible();
    await page.waitForTimeout(1200);

    await page.goto('/topics');
    await expect(page.getByRole('heading', { name: 'Topics', level: 1 })).toBeVisible();
    await expect
      .poll(
        async () => {
          const result = await query(
            'SELECT COALESCE(SUM(seconds), 0)::int AS total FROM "StudyActivity" WHERE "userId" = $1',
            [userId],
          );
          return result.rows[0]?.total ?? 0;
        },
        { timeout: 10000, intervals: [250, 500, 1000] },
      )
      .toBeGreaterThanOrEqual(1);
    const progressRow = await query(
      `SELECT tp."viewedAt"
       FROM "TopicProgress" tp
       JOIN "Topic" t ON t.id = tp."topicId"
       WHERE tp."userId" = $1 AND t.slug = $2`,
      [userId, 'transformers'],
    );
    expect(progressRow.rows[0]?.viewedAt).toBeTruthy();

    async function passTopicTest(slug) {
      const title = await getTopicTitle(slug);
      await page.goto(`/topics/${slug}/test`);
      await expect(page.getByRole('heading', { name: `${title} test`, level: 1 })).toBeVisible();
      await page.getByRole('button', { name: 'Start test' }).click();
      const form = page.locator('form[aria-label$=" test"]');
      await expect(form).toBeVisible({ timeout: 15000 });
      await expect
        .poll(async () => {
          const names = await page
            .locator('form input[type="radio"]')
            .evaluateAll((inputs) =>
              [...new Set(inputs.map((input) => input.name.replace(/^test-/, '')))].filter(
                Boolean,
              ),
            );
          return names.length;
        })
        .toBe(5);
      const questionIds = await page
        .locator('form input[type="radio"]')
        .evaluateAll((inputs) => [
          ...new Set(inputs.map((input) => input.name.replace(/^test-/, ''))),
        ]);
      const answers = await getAnswersForQuestions(questionIds);
      for (const questionId of questionIds) {
        await page
          .locator(`input[name="test-${questionId}"]`)
          .nth(answers.get(questionId))
          .check({ force: true });
      }
      await expect(page.getByText('5 of 5 answered')).toBeVisible();
      await page.getByRole('button', { name: 'Submit answers' }).click();
      await expect(page.getByRole('heading', { name: 'You passed', level: 2 })).toBeVisible({
        timeout: 15000,
      });
      await expect(page.getByText(/Best score: 100%/)).toBeVisible();
    }

    await passTopicTest('math-basics');
    await passTopicTest('transformers');

    await page.goto('/dashboard');
    await expect(page.getByText('2 / 26', { exact: true })).toBeVisible();

    await page.goto('/roadmaps');
    await expect(page.getByRole('heading', { name: 'Roadmaps', level: 1 })).toBeVisible();
    const selectedGoal = await page
      .locator('input[name="goal"]:checked')
      .getAttribute('value');
    expect(selectedGoal).toBe('first-steps');
    await page.getByRole('button', { name: 'Build my roadmap' }).click();
    await page.waitForURL((url) => /^\/roadmaps\/[a-z0-9]+$/.test(url.pathname), {
      timeout: 20000,
    });
    const roadmapId = new URL(page.url()).pathname.split('/').pop();
    await expect(page.getByRole('heading', { name: 'First steps in AI', level: 1 })).toBeVisible();
    await expect(page.getByText(/1 of 4 lessons complete/)).toBeVisible();
    const lessonOrder = await page
      .locator('section[aria-labelledby="roadmap-lessons-title"] ol > li')
      .evaluateAll((items) =>
        items.map((item) =>
          item.querySelector('a[href^="/topics/"]')?.getAttribute('href') ?? null,
        ),
      );
    expect(lessonOrder).toEqual([
      '/topics/math-basics',
      '/topics/python',
      '/topics/traditional-ai',
      '/topics/machine-learning',
    ]);

    const privateGuestContext = await browser.newContext({ baseURL: BASE_URL });
    const privateGuestPage = await privateGuestContext.newPage();
    await privateGuestPage.goto(`/roadmaps/${roadmapId}`);
    await privateGuestPage.waitForURL((url) => url.pathname === '/signin', { timeout: 20000 });
    expect(new URL(privateGuestPage.url()).searchParams.get('next')).toBe(
      `/roadmaps/${roadmapId}`,
    );
    await privateGuestContext.close();

    const [shareResponse] = await Promise.all([
      page.waitForResponse(
        (response) =>
          response.url().includes(`/api/roadmaps/${roadmapId}`) &&
          response.request().method() === 'PATCH',
      ),
      page.locator('label', { hasText: 'Share with a public link' }).click(),
    ]);
    expect(shareResponse.status()).toBe(200);
    await expect(page.locator('label', { hasText: 'Share with a public link' }).locator('input')).toBeChecked();
    await expect(page.getByText(`/roadmaps/${roadmapId}`).first()).toBeVisible();

    const publicContext = await browser.newContext({ baseURL: BASE_URL });
    const publicPage = await publicContext.newPage();
    await publicPage.goto(`/roadmaps/${roadmapId}`);
    await expect(
      publicPage.getByRole('heading', { name: 'First steps in AI', level: 1 }),
    ).toBeVisible();
    await expect(publicPage.getByText('Shared with you')).toBeVisible();
    await expect(
      publicPage.getByText('This roadmap was shared as a public link.'),
    ).toBeVisible();
    await expect(publicPage.getByRole('button', { name: 'Delete roadmap' })).toHaveCount(0);
    await publicContext.close();

    await page.reload();
    await expect(page.getByRole('heading', { name: 'First steps in AI', level: 1 })).toBeVisible();
    await expect(page.getByText('Shared with you')).toHaveCount(0);
    expect(errors).toEqual([]);
  });
});
