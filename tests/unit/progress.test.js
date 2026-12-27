import { describe, expect, it } from 'vitest';
import {
  computeStreak,
  computeWeakAreas,
  formatStudyTime,
  pickNextTopic,
  summarizeAreaScores,
  utcDay,
} from '../../src/lib/progress.js';

describe('utcDay', () => {
  it('formats a UTC date as YYYY-MM-DD', () => {
    expect(utcDay(new Date('2026-12-26T00:05:00Z'))).toBe('2026-12-26');
    expect(utcDay(new Date('2026-01-01T23:59:59Z'))).toBe('2026-01-01');
  });

  it('uses UTC, not local time', () => {
    expect(utcDay(new Date('2026-03-01T00:30:00+05:00'))).toBe('2026-02-28');
  });

  it('throws on invalid dates', () => {
    expect(() => utcDay(new Date('not a date'))).toThrow(TypeError);
  });
});

describe('computeStreak', () => {
  const today = new Date('2026-12-26T10:00:00Z');

  it('counts consecutive days ending today', () => {
    expect(computeStreak(['2026-12-24', '2026-12-25', '2026-12-26'], today)).toBe(3);
  });

  it('counts consecutive days ending yesterday when today has no activity yet', () => {
    expect(computeStreak(['2026-12-23', '2026-12-24', '2026-12-25'], today)).toBe(3);
  });

  it('stops at a gap', () => {
    expect(computeStreak(['2026-12-20', '2026-12-24', '2026-12-25', '2026-12-26'], today)).toBe(3);
  });

  it('returns 0 when the last activity was before yesterday', () => {
    expect(computeStreak(['2026-12-24'], today)).toBe(0);
    expect(computeStreak([], today)).toBe(0);
    expect(computeStreak(undefined, today)).toBe(0);
  });

  it('ignores duplicates and malformed day strings', () => {
    expect(
      computeStreak(['2026-12-26', '2026-12-26', 'nope', null, 7, '2026-12-25'], today),
    ).toBe(2);
  });

  it('handles month and year boundaries', () => {
    expect(computeStreak(['2025-12-30', '2025-12-31', '2026-01-01'], new Date('2026-01-01T08:00:00Z'))).toBe(3);
    expect(computeStreak(['2026-02-27', '2026-02-28', '2026-03-01'], new Date('2026-03-01T08:00:00Z'))).toBe(3);
  });
});

describe('summarizeAreaScores', () => {
  it('averages best scores per area in area order', () => {
    const result = summarizeAreaScores([
      { area: 'classic-ai', bestScore: 90 },
      { area: 'foundations', bestScore: 70 },
      { area: 'foundations', bestScore: 80 },
      { area: 'foundations', bestScore: 100 },
    ]);
    expect(result).toEqual([
      { area: 'foundations', name: 'Foundations', average: 83.3, topics: 3 },
      { area: 'classic-ai', name: 'Classic AI & ML', average: 90, topics: 1 },
    ]);
  });

  it('ignores unknown areas, missing scores and invalid rows', () => {
    const result = summarizeAreaScores([
      null,
      { area: 'unknown', bestScore: 40 },
      { area: 'llms', bestScore: null },
      { area: 'llms' },
      { area: 'foundations', bestScore: 60 },
    ]);
    expect(result).toEqual([{ area: 'foundations', name: 'Foundations', average: 60, topics: 1 }]);
  });

  it('returns an empty list for empty or invalid input', () => {
    expect(summarizeAreaScores()).toEqual([]);
    expect(summarizeAreaScores([])).toEqual([]);
  });
});

describe('computeWeakAreas', () => {
  it('uses test averages below 80 percent when tests exist', () => {
    const result = computeWeakAreas({
      topicScores: [
        { area: 'foundations', bestScore: 100 },
        { area: 'foundations', bestScore: 50 },
        { area: 'classic-ai', bestScore: 80 },
        { area: 'llms', bestScore: 40 },
      ],
      entryWeakAreas: ['classic-ai'],
    });
    expect(result.source).toBe('tests');
    expect(result.areas).toEqual(['foundations', 'llms']);
    expect(result.breakdown).toEqual([
      { area: 'foundations', name: 'Foundations', average: 75, topics: 2 },
      { area: 'llms', name: 'LLMs & Prompting', average: 40, topics: 1 },
    ]);
  });

  it('treats an average of exactly 80 percent as not weak', () => {
    const result = computeWeakAreas({
      topicScores: [
        { area: 'classic-ai', bestScore: 80 },
        { area: 'classic-ai', bestScore: 80 },
      ],
    });
    expect(result.source).toBe('tests');
    expect(result.areas).toEqual([]);
  });

  it('falls back to entry quiz weak areas until any topic test exists', () => {
    const result = computeWeakAreas({
      topicScores: [{ area: 'foundations', bestScore: null }],
      entryWeakAreas: ['llms', 'classic-ai', 'llms', 'bogus'],
    });
    expect(result.source).toBe('entry-quiz');
    expect(result.areas).toEqual(['classic-ai', 'llms']);
    expect(result.breakdown.map((item) => item.average)).toEqual([null, null]);
  });

  it('reports none when neither source has weak areas', () => {
    expect(computeWeakAreas({})).toEqual({ source: 'none', areas: [], breakdown: [] });
    expect(computeWeakAreas({ entryWeakAreas: [] })).toEqual({
      source: 'none',
      areas: [],
      breakdown: [],
    });
  });
});

describe('pickNextTopic', () => {
  const publishedTopics = [
    { slug: 'machine-learning' },
    { slug: 'python' },
    { slug: 'math-basics' },
    { slug: 'unknown-extra' },
  ];

  it('prefers the entry quiz recommendation when it is published and not completed', () => {
    expect(
      pickNextTopic({
        publishedTopics,
        completedSlugs: [],
        recommendedSlug: 'python',
      }),
    ).toEqual({ slug: 'python', reason: 'entry-quiz' });
  });

  it('skips a completed recommendation and returns the earliest unpassed topic', () => {
    expect(
      pickNextTopic({
        publishedTopics,
        completedSlugs: ['math-basics', 'machine-learning'],
        recommendedSlug: 'math-basics',
      }),
    ).toEqual({ slug: 'python', reason: 'next-unpassed' });
  });

  it('falls back to the first topic when there is no recommendation', () => {
    expect(pickNextTopic({ publishedTopics, completedSlugs: [] })).toEqual({
      slug: 'math-basics',
      reason: 'first-topic',
    });
  });

  it('ignores recommendations that are not published', () => {
    expect(
      pickNextTopic({
        publishedTopics,
        completedSlugs: [],
        recommendedSlug: 'ghost-topic',
      }),
    ).toEqual({ slug: 'math-basics', reason: 'next-unpassed' });
  });

  it('returns null when every topic is completed', () => {
    expect(
      pickNextTopic({
        publishedTopics,
        completedSlugs: new Set(['math-basics', 'python', 'machine-learning', 'unknown-extra']),
        recommendedSlug: 'python',
      }),
    ).toBeNull();
    expect(pickNextTopic({ publishedTopics: [], completedSlugs: [] })).toBeNull();
  });
});

describe('formatStudyTime', () => {
  it('formats seconds, minutes and hours', () => {
    expect(formatStudyTime(0)).toBe('0s');
    expect(formatStudyTime(-10)).toBe('0s');
    expect(formatStudyTime(null)).toBe('0s');
    expect(formatStudyTime(45)).toBe('45s');
    expect(formatStudyTime(60)).toBe('1m');
    expect(formatStudyTime(59 * 60 + 59)).toBe('59m');
    expect(formatStudyTime(3600)).toBe('1h');
    expect(formatStudyTime(3660)).toBe('1h 1m');
    expect(formatStudyTime(7500)).toBe('2h 5m');
  });
});
