import { describe, expect, it } from 'vitest';
import { TOPIC_SEQUENCE, isKnownTopic } from '../../src/lib/curriculum.js';
import {
  TRACKS,
  computeTrackProgress,
  getTrack,
  getTrackTopicSlugs,
} from '../../src/lib/tracks.js';

describe('guided tracks', () => {
  it('defines unique tracks whose lessons are known and not repeated', () => {
    const ids = TRACKS.map((track) => track.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(TRACKS.length).toBeGreaterThanOrEqual(3);
    for (const track of TRACKS) {
      expect(track.title.length).toBeGreaterThan(3);
      expect(track.description.length).toBeGreaterThan(20);
      expect(track.outcomes.length).toBeGreaterThan(0);
      expect(track.topics.length).toBeGreaterThan(0);
      expect(new Set(track.topics).size).toBe(track.topics.length);
      for (const slug of track.topics) {
        expect(isKnownTopic(slug)).toBe(true);
      }
    }
  });

  it('includes the new beginner on-ramp topics in the curriculum', () => {
    expect(isKnownTopic('ai-literacy')).toBe(true);
    expect(isKnownTopic('computer-basics')).toBe(true);
    expect(TOPIC_SEQUENCE.indexOf('ai-literacy')).toBe(0);
    expect(TOPIC_SEQUENCE.indexOf('computer-basics')).toBe(1);
  });

  it('finds a track by id and returns null for an unknown id', () => {
    expect(getTrack('start-from-zero')?.title).toBe('Start from zero');
    expect(getTrack('does-not-exist')).toBeNull();
  });

  it('filters track topics to published lessons while preserving order', () => {
    const start = getTrack('start-from-zero');
    expect(getTrackTopicSlugs(start, ['math-basics', 'ai-literacy'])).toEqual([
      'ai-literacy',
      'math-basics',
    ]);
    expect(getTrackTopicSlugs(start)).toEqual(start.topics);
    expect(getTrackTopicSlugs(null)).toEqual([]);
  });

  it('computes progress for a new learner', () => {
    const start = getTrack('start-from-zero');
    const progress = computeTrackProgress(start, {
      completedSlugs: [],
      publishedSlugs: TOPIC_SEQUENCE,
    });
    expect(progress).toEqual({
      completedCount: 0,
      total: start.topics.length,
      percent: 0,
      done: false,
      nextSlug: 'ai-literacy',
    });
  });

  it('computes partial and complete progress', () => {
    const start = getTrack('start-from-zero');
    const partial = computeTrackProgress(start, {
      completedSlugs: new Set(['ai-literacy', 'computer-basics']),
      publishedSlugs: TOPIC_SEQUENCE,
    });
    expect(partial.completedCount).toBe(2);
    expect(partial.percent).toBe(33);
    expect(partial.done).toBe(false);
    expect(partial.nextSlug).toBe('math-basics');

    const done = computeTrackProgress(start, {
      completedSlugs: start.topics,
      publishedSlugs: TOPIC_SEQUENCE,
    });
    expect(done.completedCount).toBe(start.topics.length);
    expect(done.percent).toBe(100);
    expect(done.done).toBe(true);
    expect(done.nextSlug).toBeNull();
  });

  it('ignores unpublished lessons and unknown completions', () => {
    const start = getTrack('start-from-zero');
    const progress = computeTrackProgress(start, {
      completedSlugs: ['math-basics', 'not-a-topic'],
      publishedSlugs: ['ai-literacy', 'math-basics'],
    });
    expect(progress.total).toBe(2);
    expect(progress.completedCount).toBe(1);
    expect(progress.percent).toBe(50);
    expect(progress.nextSlug).toBe('ai-literacy');
  });

  it('handles an empty track safely', () => {
    expect(computeTrackProgress({ topics: [] })).toEqual({
      completedCount: 0,
      total: 0,
      percent: 0,
      done: false,
      nextSlug: null,
    });
  });
});
