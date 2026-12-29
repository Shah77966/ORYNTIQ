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

  test('entry quiz, guided tracks, lesson study, topic tests, roadmap and public sharing', async ({
    page,
    browser,
  }) => {
    test.setTimeout(120_000);
    const errors = collectPageErrors(page);
    const email = uniqueEmail('journey');
    const name = 'Journey Learner';

    await signUpViaUi(page, { name, email });
    await expect(page.getByText('0 / 28', { exact: true })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Browse tracks' })).toBeVisible();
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
    await expect(page.locator('a[href="/topics/ai-literacy"]').first()).toBeVisible();

    await page.goto('/entry-quiz');
    await expect(page.getByRole('heading', { name: 'You scored 0%', level: 2 })).toBeVisible();
    await expect(page.getByText('Recommended next:')).toBeVisible();

    await page.goto('/topics');
    await expect(page.getByRole('heading', { name: 'Topics', level: 1 })).toBeVisible();
    await expect(page.getByText('Showing 28 of 28 topics')).toBeVisible();
    await page.fill('#topic-search', 'convolution');
    await expect(page.locator('a[href="/topics/cnns"]').first()).toBeVisible();
    await page.getByRole('button', { name: 'Clear filters' }).first().click();
    await page.getByRole('button', { name: 'Agents & Tools' }).click();
    await expect(page.getByText('Showing 5 of 28 topics')).toBeVisible();
    await page.getByRole('button', { name: 'Clear filters' }).first().click();
    await expect(page.getByText('Showing 28 of 28 topics')).toBeVisible();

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
    await expect
      .poll(async () => {
        const result = await query(
          `SELECT tp."lastMode", tp."lastSection", tp."lastVisualStep"
           FROM "TopicProgress" tp
           JOIN "Topic" t ON t.id = tp."topicId"
           WHERE tp."userId" = $1 AND t.slug = $2`,
          [userId, 'transformers'],
        );
        const row = result.rows[0];
        return row
          ? `${row.lastMode}:${row.lastSection}:${row.lastVisualStep}`
          : null;
      }, { timeout: 10000 })
      .toBe('visual:visual-mode:1');

    await page.goto('/dashboard');
    const continueCard = page.locator('section[aria-labelledby="continue-lesson-title"]');
    await expect(
      continueCard.getByRole('heading', { name: transformersTitle, level: 2 }),
    ).toBeVisible();
    await expect(continueCard.getByText('Visual mode, step 2', { exact: true })).toBeVisible();
    await continueCard.getByRole('link', { name: 'Continue lesson' }).click();
    await page.waitForURL(/\/topics\/transformers\?resume=1$/);
    await expect(page.getByText('Step 2 of 3')).toBeVisible();

    await page.getByRole('tab', { name: 'Read lesson' }).click();
    await expect(page.getByRole('tab', { name: 'Read lesson' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    await page
      .locator('nav[aria-label="On this page"]')
      .getByRole('link', { name: 'Common mistakes' })
      .click();
    await expect
      .poll(async () => {
        const result = await query(
          `SELECT tp."lastMode", tp."lastSection"
           FROM "TopicProgress" tp
           JOIN "Topic" t ON t.id = tp."topicId"
           WHERE tp."userId" = $1 AND t.slug = $2`,
          [userId, 'transformers'],
        );
        const row = result.rows[0];
        return row ? `${row.lastMode}:${row.lastSection}` : null;
      }, { timeout: 10000 })
      .toBe('read:common-mistakes');

    await page.goto('/topics/transformers');
    const resumeBanner = page.locator('section[aria-label="Resume lesson"]');
    await expect(resumeBanner).toBeVisible();
    await expect(resumeBanner.getByText('You left off at Common mistakes')).toBeVisible();
    await resumeBanner.getByRole('button', { name: 'Continue lesson' }).click();
    await expect
      .poll(() =>
        page.locator('#common-mistakes').evaluate((element) => {
          const rect = element.getBoundingClientRect();
          return rect.top >= 0 && rect.top < window.innerHeight;
        }),
      )
      .toBe(true);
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
    await expect(page.getByText('2 / 28', { exact: true })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Browse tracks' })).toBeVisible();

    const literacyTitle = await getTopicTitle('ai-literacy');
    expect(literacyTitle).toBeTruthy();
    await page.goto('/tracks');
    await expect(page.getByRole('heading', { name: 'Guided tracks', level: 1 })).toBeVisible();
    await expect(page.getByText('1 of 6 lessons complete')).toBeVisible();
    await expect(
      page.getByRole('link', { name: 'Continue track: Start from zero' }),
    ).toBeVisible();
    await page.getByRole('link', { name: 'View all lessons: Start from zero' }).click();
    await expect(page.getByRole('heading', { name: 'Start from zero', level: 1 })).toBeVisible();
    await expect(page.getByText('1 of 6 lessons complete (17%)')).toBeVisible();
    const trackLessonOrder = await page
      .locator('section[aria-labelledby="track-lessons-title"] ol > li')
      .evaluateAll((items) =>
        items.map((item) =>
          item.querySelector('a[href^="/topics/"]')?.getAttribute('href') ?? null,
        ),
      );
    expect(trackLessonOrder).toEqual([
      '/topics/ai-literacy',
      '/topics/computer-basics',
      '/topics/math-basics',
      '/topics/python',
      '/topics/traditional-ai',
      '/topics/machine-learning',
    ]);
    await page.getByRole('link', { name: `Open lesson: ${literacyTitle}` }).click();
    await expect(page.getByRole('heading', { name: literacyTitle, level: 1 })).toBeVisible();
    await expect(page.getByText('Lesson 1 of 28', { exact: true })).toBeVisible();
    const lessonOutline = page.locator('nav[aria-label="On this page"]');
    await expect(lessonOutline).toBeVisible();
    await expect(lessonOutline.getByRole('link', { name: 'Glossary' })).toBeVisible();
    await expect(page.getByRole('link', { name: /Previous lesson/ })).toHaveCount(0);
    const bookmarkButton = page.getByRole('button', { name: 'Bookmark', exact: true });
    await expect(bookmarkButton).toHaveAttribute('aria-pressed', 'false');
    await bookmarkButton.click();
    await expect(page.getByRole('button', { name: 'Bookmarked', exact: true })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(page.getByText('No note yet', { exact: true })).toBeVisible();
    const noteText = 'AI is a tool for thinking, not a replacement for thinking.';
    await page.getByLabel('Write a note').fill(noteText);
    await expect(page.getByText('Unsaved changes', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Save note' }).click();
    await expect(page.getByText('Note saved', { exact: true })).toBeVisible();
    await page.reload();
    await expect(
      page.getByRole('button', { name: 'Bookmarked', exact: true }),
    ).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByLabel('Write a note')).toHaveValue(noteText);
    const nextLessonLink = page.locator(
      'nav[aria-label="Lesson navigation"] a[href="/topics/computer-basics"]',
    );
    await expect(nextLessonLink).toBeVisible();
    await expect
      .poll(() => page.locator('figure [role="img"]').count(), { timeout: 20000 })
      .toBeGreaterThanOrEqual(4);
    await expect(page.locator('figure [role="note"]')).toHaveCount(0);
    await nextLessonLink.click();
    await expect(
      page.getByRole('heading', { name: 'Computer and Web Basics for AI', level: 1 }),
    ).toBeVisible();
    await expect(
      page.locator('nav[aria-label="Lesson navigation"] a[href="/topics/ai-literacy"]'),
    ).toBeVisible();
    await expect(
      page.locator('nav[aria-label="Lesson navigation"] a[href="/topics/math-basics"]'),
    ).toBeVisible();

    await page.goto('/dashboard');
    const savedLessons = page.locator('section[aria-labelledby="saved-lessons-title"]');
    await expect(savedLessons.getByRole('link', { name: literacyTitle })).toBeVisible();
    await expect(savedLessons.getByText('Has note', { exact: true })).toBeVisible();

    await page.goto('/topics/traditional-ai');
    const refresher = page.locator('section[aria-labelledby="quick-refresher"]');
    await expect(refresher).toBeVisible();
    await expect(refresher.getByRole('heading', { name: 'Quick refresher' })).toBeVisible();
    await expect(refresher.getByText('1 of 1 passed', { exact: true })).toBeVisible();
    await expect(refresher.getByText('Passed', { exact: true })).toBeVisible();
    await expect(
      refresher.getByRole('link', { name: `Review prerequisite: ${await getTopicTitle('math-basics')}` }),
    ).toBeVisible();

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
