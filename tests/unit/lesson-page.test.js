import { describe, expect, it } from 'vitest';
import {
  MAX_VISUAL_STEPS,
  READ_SECTIONS,
  VISUAL_SECTION_ID,
  buildPrerequisiteCards,
  clampVisualStep,
  describeLessonResume,
  getLessonPosition,
} from '../../src/lib/lesson-page.js';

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

describe('lesson resume helpers', () => {
  it('clamps visual steps to the allowed range and step count', () => {
    expect(clampVisualStep(-4)).toBe(0);
    expect(clampVisualStep(999)).toBe(MAX_VISUAL_STEPS);
    expect(clampVisualStep(4, 3)).toBe(2);
    expect(clampVisualStep(2, 0)).toBe(0);
    expect(clampVisualStep('nope')).toBe(0);
  });

  it('returns null when there is no saved position or a valid mode', () => {
    expect(describeLessonResume(null)).toBeNull();
    expect(describeLessonResume({ lastMode: 'read', lastSection: 'diagram' })).toBeNull();
    expect(
      describeLessonResume({
        lastMode: 'other',
        lastSection: 'diagram',
        lastPositionAt: new Date(),
      }),
    ).toBeNull();
    expect(
      describeLessonResume({
        lastMode: 'read',
        lastSection: 'missing',
        lastPositionAt: new Date(),
      }),
    ).toBeNull();
  });

  it('describes a saved read section and keeps the visual step', () => {
    expect(
      describeLessonResume({
        lastMode: 'read',
        lastSection: 'common-mistakes',
        lastVisualStep: 2,
        lastPositionAt: new Date(),
      }),
    ).toEqual({
      mode: 'read',
      section: 'common-mistakes',
      visualStep: 2,
      label: 'Common mistakes',
      percent: Math.round((7 / READ_SECTIONS.length) * 100),
    });
  });

  it('describes a saved visual step with and without the total step count', () => {
    const savedAt = new Date();
    expect(
      describeLessonResume(
        {
          lastMode: 'visual',
          lastSection: VISUAL_SECTION_ID,
          lastVisualStep: 1,
          lastPositionAt: savedAt,
        },
        { visualTotal: 3 },
      ),
    ).toEqual({
      mode: 'visual',
      section: VISUAL_SECTION_ID,
      visualStep: 1,
      label: 'Visual mode, step 2 of 3',
      percent: 67,
    });

    expect(
      describeLessonResume({
        lastMode: 'visual',
        lastVisualStep: 7,
        lastPositionAt: savedAt,
      }),
    ).toEqual({
      mode: 'visual',
      section: VISUAL_SECTION_ID,
      visualStep: 7,
      label: 'Visual mode, step 8',
      percent: null,
    });
  });

  it('clamps a saved visual step to the lesson total', () => {
    expect(
      describeLessonResume(
        {
          lastMode: 'visual',
          lastVisualStep: 20,
          lastPositionAt: new Date(),
        },
        { visualTotal: 3 },
      ),
    ).toMatchObject({
      visualStep: 2,
      label: 'Visual mode, step 3 of 3',
      percent: 100,
    });
  });
});
