import { test, expect } from '@playwright/test';
import {
  closeDb,
  collectPageErrors,
  findUserId,
  getAnswersForQuestions,
  getTopicTitle,
  query,
  signUpViaUi,
  uniqueEmail,
} from './helpers.js';

test.describe('practice mode', () => {
  test.afterAll(async () => {
    await closeDb();
  });

  test('schedules wrong answers soon, serves due reviews and advances correct cards', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    const errors = collectPageErrors(page);
    const email = uniqueEmail('practice');

    await signUpViaUi(page, { name: 'Practice Learner', email });
    const userId = await findUserId(email);
    expect(userId).toBeTruthy();
    await expect(page.getByRole('link', { name: 'Practice', exact: true }).first()).toBeVisible();

    const practiceCard = page.locator('section[aria-labelledby="practice-cta-title"]');
    await expect(practiceCard).toBeVisible();
    await practiceCard.getByRole('link', { name: 'Start practice' }).click();
    await page.waitForURL(/\/practice$/);
    await expect(page.getByRole('heading', { name: 'Practice', level: 1 })).toBeVisible();

    const questionForm = page.locator('form[aria-label="Practice question"]');
    await expect(questionForm).toBeVisible();
    await expect(questionForm.getByText('New question', { exact: true })).toBeVisible();
    const firstQuestionId = await questionForm.getAttribute('data-question-id');
    expect(firstQuestionId).toBeTruthy();

    const firstAnswerResult = await query(
      'SELECT answer FROM "QuizQuestion" WHERE id = $1',
      [firstQuestionId],
    );
    const firstAnswer = firstAnswerResult.rows[0]?.answer;
    expect(Number.isInteger(firstAnswer)).toBe(true);
    const wrongChoice = firstAnswer === 0 ? 1 : 0;

    await questionForm.getByRole('radio').nth(wrongChoice).check();
    await page.getByRole('button', { name: 'Check answer' }).click();
    await expect(
      page.getByRole('heading', { name: 'Not quite yet', level: 2 }),
    ).toBeVisible();
    await expect(page.getByText(/Next review in 10 minutes\./)).toBeVisible();
    await expect(page.getByText('Correct answer', { exact: true })).toBeVisible();
    await expect(page.getByText('Your answer', { exact: true })).toBeVisible();

    const wrongReviewResult = await query(
      `SELECT "intervalIndex", "wrongCount", "correctCount",
              EXTRACT(EPOCH FROM ("dueAt" - (NOW() AT TIME ZONE 'UTC')))::float AS "dueInSeconds"
       FROM "PracticeReview"
       WHERE "userId" = $1 AND "questionId" = $2`,
      [userId, firstQuestionId],
    );
    const wrongReview = wrongReviewResult.rows[0];
    expect(wrongReview).toBeTruthy();
    expect(wrongReview.intervalIndex).toBe(-1);
    expect(wrongReview.wrongCount).toBe(1);
    expect(wrongReview.correctCount).toBe(0);
    expect(wrongReview.dueInSeconds).toBeGreaterThan(8 * 60);
    expect(wrongReview.dueInSeconds).toBeLessThan(12 * 60);

    await page.getByRole('button', { name: 'Next question' }).click();
    await expect(
      page.getByRole('heading', { name: 'Not quite yet', level: 2 }),
    ).toHaveCount(0);
    await expect(questionForm).toBeVisible();
    const secondQuestionId = await questionForm.getAttribute('data-question-id');
    expect(secondQuestionId).toBeTruthy();
    expect(secondQuestionId).not.toBe(firstQuestionId);

    const secondAnswerResult = await query(
      'SELECT answer FROM "QuizQuestion" WHERE id = $1',
      [secondQuestionId],
    );
    const secondAnswer = secondAnswerResult.rows[0]?.answer;
    await questionForm.getByRole('radio').nth(secondAnswer).check();
    await page.getByRole('button', { name: 'Check answer' }).click();
    await expect(page.getByRole('heading', { name: 'Correct', level: 2 })).toBeVisible();
    await expect(page.getByText(/Next review in 1 day\./)).toBeVisible();

    const correctReviewResult = await query(
      `SELECT "intervalIndex", "wrongCount", "correctCount",
              EXTRACT(EPOCH FROM ("dueAt" - (NOW() AT TIME ZONE 'UTC')))::float AS "dueInSeconds"
       FROM "PracticeReview"
       WHERE "userId" = $1 AND "questionId" = $2`,
      [userId, secondQuestionId],
    );
    const correctReview = correctReviewResult.rows[0];
    expect(correctReview).toBeTruthy();
    expect(correctReview.intervalIndex).toBe(0);
    expect(correctReview.correctCount).toBe(1);
    expect(correctReview.wrongCount).toBe(0);
    expect(correctReview.dueInSeconds).toBeGreaterThan(23 * 60 * 60);
    expect(correctReview.dueInSeconds).toBeLessThan(25 * 60 * 60);

    await query(
      `UPDATE "PracticeReview"
       SET "dueAt" = NOW() - INTERVAL '1 minute'
       WHERE "userId" = $1 AND "questionId" = $2`,
      [userId, firstQuestionId],
    );

    await page.goto('/dashboard');
    await expect(practiceCard).toBeVisible();
    await expect(practiceCard.getByText('1 due', { exact: true })).toBeVisible();
    await practiceCard.getByRole('link', { name: 'Start practice' }).click();
    await page.waitForURL(/\/practice$/);

    await expect(questionForm).toBeVisible();
    await expect(questionForm).toHaveAttribute('data-question-id', firstQuestionId);
    await expect(questionForm.getByText('Due review', { exact: true })).toBeVisible();
    await expect(questionForm.getByText('1 due now', { exact: true })).toBeVisible();
    await questionForm.getByRole('radio').nth(firstAnswer).check();
    await page.getByRole('button', { name: 'Check answer' }).click();
    await expect(page.getByRole('heading', { name: 'Correct', level: 2 })).toBeVisible();
    await expect(page.getByText(/Next review in 1 day\./)).toBeVisible();

    const recoveredReviewResult = await query(
      `SELECT "intervalIndex", "wrongCount", "correctCount"
       FROM "PracticeReview"
       WHERE "userId" = $1 AND "questionId" = $2`,
      [userId, firstQuestionId],
    );
    const recoveredReview = recoveredReviewResult.rows[0];
    expect(recoveredReview.intervalIndex).toBe(0);
    expect(recoveredReview.wrongCount).toBe(1);
    expect(recoveredReview.correctCount).toBe(1);

    const literacyTitle = await getTopicTitle('ai-literacy');
    await page.goto('/topics/ai-literacy/test');
    await expect(
      page.getByRole('heading', { name: `${literacyTitle} test`, level: 1 }),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Start test' }).click();
    const testForm = page.locator('form[aria-label$=" test"]');
    await expect(testForm).toBeVisible({ timeout: 15000 });
    await expect
      .poll(async () => {
        const names = await testForm
          .locator('input[type="radio"]')
          .evaluateAll((inputs) =>
            [...new Set(inputs.map((input) => input.name.replace(/^test-/, '')))].filter(
              Boolean,
            ),
          );
        return names.length;
      })
      .toBe(5);
    const testQuestionIds = await testForm
      .locator('input[type="radio"]')
      .evaluateAll((inputs) => [
        ...new Set(inputs.map((input) => input.name.replace(/^test-/, ''))),
      ]);
    const testAnswers = await getAnswersForQuestions(testQuestionIds);
    const wrongTestIds = testQuestionIds.slice(0, 2);
    const priorReviewResult = await query(
      `SELECT "questionId", "wrongCount", "correctCount"
       FROM "PracticeReview"
       WHERE "userId" = $1 AND "questionId" = ANY($2::text[])`,
      [userId, wrongTestIds],
    );
    const priorReviews = new Map(
      priorReviewResult.rows.map((row) => [row.questionId, row]),
    );
    for (const questionId of testQuestionIds) {
      const answer = testAnswers.get(questionId);
      const choice = wrongTestIds.includes(questionId) ? (answer === 0 ? 1 : 0) : answer;
      await testForm
        .locator(`input[name="test-${questionId}"]`)
        .nth(choice)
        .check({ force: true });
    }
    await page.getByRole('button', { name: 'Submit answers' }).click();
    await expect(
      page.getByRole('heading', { name: 'Not passed yet', level: 2 }),
    ).toBeVisible({ timeout: 15000 });

    const seededReviews = await query(
      `SELECT "questionId", "intervalIndex", "wrongCount", "correctCount",
              EXTRACT(EPOCH FROM ("dueAt" - (NOW() AT TIME ZONE 'UTC')))::float AS "dueInSeconds"
       FROM "PracticeReview"
       WHERE "userId" = $1 AND "questionId" = ANY($2::text[])
       ORDER BY "questionId"`,
      [userId, wrongTestIds],
    );
    expect(seededReviews.rowCount).toBe(2);
    for (const review of seededReviews.rows) {
      const prior = priorReviews.get(review.questionId) ?? {
        wrongCount: 0,
        correctCount: 0,
      };
      expect(review.intervalIndex).toBe(-1);
      expect(review.wrongCount).toBe(prior.wrongCount + 1);
      expect(review.correctCount).toBe(prior.correctCount);
      expect(review.dueInSeconds).toBeGreaterThan(8 * 60);
      expect(review.dueInSeconds).toBeLessThan(12 * 60);
    }

    expect(errors).toEqual([]);
  });
});
