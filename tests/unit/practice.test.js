import { describe, expect, it } from 'vitest';
import {
  PRACTICE_INTERVALS_DAYS,
  WRONG_REVIEW_MINUTES,
  formatReviewDelay,
  prioritizePracticeQuestions,
  scheduleReview,
} from '../../src/lib/practice.js';

const NOW = new Date('2026-12-29T12:00:00.000Z');

describe('practice scheduling helpers', () => {
  it('schedules wrong answers to return after 10 minutes', () => {
    const schedule = scheduleReview(null, false, NOW);
    expect(schedule.intervalIndex).toBe(-1);
    expect(schedule.dueAt).toEqual(new Date(NOW.getTime() + WRONG_REVIEW_MINUTES * 60 * 1000));
    expect(schedule.intervalDays).toBeNull();
    expect(schedule.delayMinutes).toBe(10);
  });

  it('moves correct answers through 1, 3, 7, 14 and 30 day intervals', () => {
    let review = null;
    const expectedDueDays = [];
    const dayMs = 24 * 60 * 60 * 1000;

    for (const intervalDays of PRACTICE_INTERVALS_DAYS) {
      const schedule = scheduleReview(review, true, NOW);
      expect(schedule.intervalDays).toBe(intervalDays);
      expect(schedule.dueAt).toEqual(new Date(NOW.getTime() + intervalDays * dayMs));
      expectedDueDays.push(schedule.intervalIndex);
      review = schedule;
    }

    expect(expectedDueDays).toEqual([0, 1, 2, 3, 4]);
    expect(scheduleReview(review, true, NOW)).toMatchObject({
      intervalIndex: 4,
      intervalDays: 30,
    });
  });

  it('resets a wrong answer back to the start of the schedule', () => {
    const schedule = scheduleReview({ intervalIndex: 3 }, false, NOW);
    expect(schedule.intervalIndex).toBe(-1);
    expect(schedule.dueAt).toEqual(new Date(NOW.getTime() + 10 * 60 * 1000));
    expect(scheduleReview(schedule, true, NOW)).toMatchObject({
      intervalIndex: 0,
      intervalDays: 1,
    });
  });

  it('formats upcoming review delays for people', () => {
    expect(formatReviewDelay(NOW, NOW)).toBe('now');
    expect(formatReviewDelay(new Date(NOW.getTime() + 60 * 1000), NOW)).toBe('in 1 minute');
    expect(formatReviewDelay(new Date(NOW.getTime() + 10 * 60 * 1000), NOW)).toBe(
      'in 10 minutes',
    );
    expect(formatReviewDelay(new Date(NOW.getTime() + 2 * 60 * 60 * 1000), NOW)).toBe(
      'in 2 hours',
    );
    expect(formatReviewDelay(new Date(NOW.getTime() + 24 * 60 * 60 * 1000), NOW)).toBe(
      'in 1 day',
    );
    expect(formatReviewDelay(new Date(NOW.getTime() + 30 * 24 * 60 * 60 * 1000), NOW)).toBe(
      'in 30 days',
    );
  });

  it('prioritizes questions from started topics, then curriculum order', () => {
    const questions = [
      { id: 'a', topicId: 't2', stableId: 'q2', topic: { sortOrder: 2 } },
      { id: 'b', topicId: 't1', stableId: 'q1', topic: { sortOrder: 1 } },
      { id: 'c', topicId: 't3', stableId: 'q3', topic: { sortOrder: 3 } },
      { id: 'd', topicId: 't2', stableId: 'q1', topic: { sortOrder: 2 } },
      { id: 'e', topicId: 't4', stableId: 'q4', topic: { sortOrder: 4 } },
    ];

    expect(
      prioritizePracticeQuestions(questions, ['t4', 't2']).map((item) => item.id),
    ).toEqual(['e', 'd', 'a', 'b', 'c']);
  });
});
