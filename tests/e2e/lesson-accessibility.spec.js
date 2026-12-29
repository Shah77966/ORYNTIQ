import { test, expect } from '@playwright/test';
import {
  closeDb,
  collectPageErrors,
  getTopicTitle,
  signUpViaUi,
  uniqueEmail,
} from './helpers.js';

test.describe('lesson accessibility', () => {
  test.afterAll(async () => {
    await closeDb();
  });

  test('supports keyboard tabs and chunked read-aloud controls', async ({ page }) => {
    test.setTimeout(60_000);
    const errors = collectPageErrors(page);

    await page.addInitScript(() => {
      const state = {
        utterances: [],
        actions: [],
        current: null,
        paused: false,
      };
      class MockUtterance {
        constructor(text) {
          this.text = text;
          this.lang = '';
          this.rate = 1;
          this.onend = null;
          this.onerror = null;
        }
      }
      const synth = {
        get speaking() {
          return Boolean(state.current);
        },
        get paused() {
          return state.paused;
        },
        speak(utterance) {
          state.current = utterance;
          state.utterances.push(utterance.text);
          state.actions.push('speak');
        },
        cancel() {
          state.current = null;
          state.paused = false;
          state.actions.push('cancel');
        },
        pause() {
          state.paused = true;
          state.actions.push('pause');
        },
        resume() {
          state.paused = false;
          state.actions.push('resume');
        },
      };
      Object.defineProperty(window, 'speechSynthesis', {
        value: synth,
        configurable: true,
      });
      Object.defineProperty(window, 'SpeechSynthesisUtterance', {
        value: MockUtterance,
        configurable: true,
      });
      window.__speechState = state;
      window.__finishSpeechChunk = () => {
        const utterance = state.current;
        if (!utterance) return false;
        state.current = null;
        utterance.onend?.();
        return true;
      };
    });

    await signUpViaUi(page, { name: 'Accessible Learner', email: uniqueEmail('a11y') });
    await page.goto('/topics/ai-literacy');
    const lessonTitle = await getTopicTitle('ai-literacy');
    await expect(page.getByRole('heading', { name: lessonTitle, level: 1 })).toBeVisible();

    const readTab = page.getByRole('tab', { name: 'Read lesson' });
    const visualTab = page.getByRole('tab', { name: 'Visual mode' });
    await expect(readTab).toHaveAttribute('aria-selected', 'true');
    await expect(readTab).toHaveAttribute('tabindex', '0');
    await expect(visualTab).toHaveAttribute('aria-selected', 'false');
    await expect(visualTab).toHaveAttribute('tabindex', '-1');

    const readTabId = await readTab.getAttribute('id');
    const visualTabId = await visualTab.getAttribute('id');
    const readPanelId = await readTab.getAttribute('aria-controls');
    const visualPanelId = await visualTab.getAttribute('aria-controls');
    const readPanel = page.locator(`#${readPanelId}`);
    const visualPanel = page.locator(`#${visualPanelId}`);
    await expect(readPanel).toHaveAttribute('aria-labelledby', readTabId);
    await expect(visualPanel).toHaveAttribute('aria-labelledby', visualTabId);
    await expect(readPanel).toBeVisible();
    await expect(visualPanel).toBeHidden();

    await readTab.focus();
    await page.keyboard.press('ArrowRight');
    await expect(visualTab).toBeFocused();
    await expect(visualTab).toHaveAttribute('aria-selected', 'true');
    await expect(visualTab).toHaveAttribute('tabindex', '0');
    await expect(readTab).toHaveAttribute('aria-selected', 'false');
    await expect(readTab).toHaveAttribute('tabindex', '-1');
    await expect(visualPanel).toBeVisible();
    await expect(readPanel).toBeHidden();

    await page.keyboard.press('ArrowLeft');
    await expect(readTab).toBeFocused();
    await expect(readTab).toHaveAttribute('aria-selected', 'true');
    await expect(visualTab).toHaveAttribute('aria-selected', 'false');
    await page.keyboard.press('End');
    await expect(visualTab).toBeFocused();
    await expect(visualTab).toHaveAttribute('aria-selected', 'true');
    await page.keyboard.press('Home');
    await expect(readTab).toBeFocused();
    await expect(readTab).toHaveAttribute('aria-selected', 'true');
    await expect(readPanel).toBeVisible();

    await page.getByRole('button', { name: 'Read aloud' }).click();
    const speakingStatus = page.getByText(/^Reading part 1 of \d+$/);
    await expect(speakingStatus).toBeVisible();
    const totalLabel = await speakingStatus.textContent();
    const totalChunks = Number(totalLabel.match(/of (\d+)/)[1]);
    expect(totalChunks).toBeGreaterThan(1);

    await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Stop' })).toBeVisible();
    const firstSpeech = await page.evaluate(() => ({
      count: window.__speechState.utterances.length,
      text: window.__speechState.utterances[0],
    }));
    expect(firstSpeech.count).toBe(1);
    expect(firstSpeech.text).toContain('AI Literacy');

    await page.getByRole('button', { name: 'Pause' }).click();
    await expect(page.getByText(new RegExp(`^Paused at part 1 of ${totalChunks}$`))).toBeVisible();
    expect(await page.evaluate(() => window.__speechState.paused)).toBe(true);
    await page.getByRole('button', { name: 'Resume' }).click();
    await expect(speakingStatus).toBeVisible();
    expect(await page.evaluate(() => window.__speechState.paused)).toBe(false);

    expect(await page.evaluate(() => window.__finishSpeechChunk())).toBe(true);
    await expect(
      page.getByText(new RegExp(`^Reading part 2 of ${totalChunks}$`)),
    ).toBeVisible();
    expect(await page.evaluate(() => window.__speechState.utterances.length)).toBe(2);

    await page.getByRole('button', { name: 'Stop' }).click();
    await expect(page.getByRole('button', { name: 'Read aloud' })).toBeVisible();
    expect(
      await page.evaluate(() => ({
        current: window.__speechState.current,
        cancelled: window.__speechState.actions.includes('cancel'),
      })),
    ).toEqual({ current: null, cancelled: true });

    await page.getByRole('button', { name: 'Read aloud' }).click();
    await expect(speakingStatus).toBeVisible();
    await page.evaluate(() => {
      let guard = 0;
      while (window.__speechState.current && guard < 500) {
        window.__finishSpeechChunk();
        guard += 1;
      }
    });
    await expect(page.getByRole('button', { name: 'Read aloud' })).toBeVisible();

    const spokenChunks = await page.evaluate(() => window.__speechState.utterances);
    for (const chunk of spokenChunks) {
      expect(chunk.length).toBeGreaterThan(0);
      expect(chunk.length).toBeLessThanOrEqual(220);
    }
    expect(errors).toEqual([]);
  });
});
