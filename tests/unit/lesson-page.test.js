import { describe, expect, it } from 'vitest';
import { buildPrerequisiteCards, getLessonPosition } from '../../src/lib/lesson-page.js';

const topics = [
  { slug: 'ai-literacy', title: 'AI Literacy' },
  { slug: 'computer-basics', title: 'Computer Basics' },
  { slug: 'math-basics', title: 'Math Basics' },
];

describe('lesson page helpers', () => {
  it('finds the first lesson with no previous lesson', () => {
    expect(getLessonPosition(topics, 'ai-literacy')).toEqual({
      index: 0,
      position: 1,
      total: 3,
      previousTopic: null,
      nextTopic: topics[1],
    });
  });

  it('finds the previous and next lessons for a middle lesson', () => {
    expect(getLessonPosition(topics, 'computer-basics')).toEqual({
      index: 1,
      position: 2,
      total: 3,
      previousTopic: topics[0],
      nextTopic: topics[2],
    });
  });

  it('finds the last lesson with no next lesson', () => {
    expect(getLessonPosition(topics, 'math-basics')).toEqual({
      index: 2,
      position: 3,
      total: 3,
      previousTopic: topics[1],
      nextTopic: null,
    });
  });

  it('handles a topic that is not in the published list', () => {
    expect(getLessonPosition(topics, 'draft-topic')).toEqual({
      index: -1,
      position: null,
      total: 3,
      previousTopic: null,
      nextTopic: null,
    });
  });

  it('handles an empty topic list', () => {
    expect(getLessonPosition([], 'ai-literacy')).toEqual({
      index: -1,
      position: null,
      total: 0,
      previousTopic: null,
      nextTopic: null,
    });
  });

  it('marks prerequisites as completed and counts them', () => {
    const prerequisites = [
      { slug: 'math-basics', title: 'Math Basics' },
      { slug: 'python', title: 'Python' },
    ];
    expect(buildPrerequisiteCards(prerequisites, new Set(['math-basics']))).toEqual({
      cards: [
        { slug: 'math-basics', title: 'Math Basics', completed: true },
        { slug: 'python', title: 'Python', completed: false },
      ],
      completedCount: 1,
    });
  });

  it('accepts an array of completed slugs and handles no prerequisites', () => {
    expect(
      buildPrerequisiteCards([{ slug: 'python', title: 'Python' }], ['python']),
    ).toEqual({
      cards: [{ slug: 'python', title: 'Python', completed: true }],
      completedCount: 1,
    });
    expect(buildPrerequisiteCards([], new Set())).toEqual({ cards: [], completedCount: 0 });
  });
});
