import { describe, expect, it } from 'vitest';
import {
  RoadmapError,
  buildRoadmapOrder,
  buildRoadmapPlan,
  collectRequiredTopics,
  computeRoadmapProgress,
  findCycle,
  findPublishedDependents,
  validatePrerequisiteGraph,
} from '../../src/lib/roadmap.js';

const topics = [
  { slug: 'a', prerequisites: [], order: 0 },
  { slug: 'b', prerequisites: ['a'], order: 1 },
  { slug: 'c', prerequisites: ['a', 'b'], order: 2 },
  { slug: 'd', prerequisites: [], order: 3 },
  { slug: 'e', prerequisites: ['c', 'd'], order: 4 },
];

describe('validatePrerequisiteGraph', () => {
  it('accepts a valid graph', () => {
    expect(validatePrerequisiteGraph(topics)).toBe(true);
  });

  it('rejects self prerequisites', () => {
    expect(() =>
      validatePrerequisiteGraph([{ slug: 'a', prerequisites: ['a'], order: 0 }]),
    ).toThrowError(RoadmapError);
    try {
      validatePrerequisiteGraph([{ slug: 'a', prerequisites: ['a'], order: 0 }]);
    } catch (error) {
      expect(error.code).toBe('CYCLE');
    }
  });

  it('rejects unknown prerequisites', () => {
    try {
      validatePrerequisiteGraph([{ slug: 'a', prerequisites: ['ghost'], order: 0 }]);
      throw new Error('should have thrown');
    } catch (error) {
      expect(error).toBeInstanceOf(RoadmapError);
      expect(error.code).toBe('UNKNOWN_PREREQUISITE');
    }
  });

  it('rejects indirect cycles', () => {
    const cyclic = [
      { slug: 'a', prerequisites: ['c'], order: 0 },
      { slug: 'b', prerequisites: ['a'], order: 1 },
      { slug: 'c', prerequisites: ['b'], order: 2 },
    ];
    try {
      validatePrerequisiteGraph(cyclic);
      throw new Error('should have thrown');
    } catch (error) {
      expect(error).toBeInstanceOf(RoadmapError);
      expect(error.code).toBe('CYCLE');
    }
    const cycle = findCycle(cyclic);
    expect(cycle).toEqual(expect.arrayContaining(['a', 'b', 'c']));
    expect(new Set(cycle).size).toBe(3);
  });
});

describe('collectRequiredTopics', () => {
  it('closes over transitive prerequisites', () => {
    const needed = collectRequiredTopics(topics, ['e']);
    expect([...needed].sort()).toEqual(['a', 'b', 'c', 'd', 'e']);
  });

  it('only includes topics needed for the chosen goal', () => {
    const needed = collectRequiredTopics(topics, ['b']);
    expect([...needed].sort()).toEqual(['a', 'b']);
  });

  it('throws for unknown goal topics', () => {
    try {
      collectRequiredTopics(topics, ['nope']);
      throw new Error('should have thrown');
    } catch (error) {
      expect(error).toBeInstanceOf(RoadmapError);
      expect(error.code).toBe('UNKNOWN_TOPIC');
    }
  });
});

describe('buildRoadmapOrder', () => {
  it('orders topics so prerequisites come first', () => {
    const order = buildRoadmapOrder(topics, ['e']);
    expect(order).toEqual(['a', 'b', 'c', 'd', 'e']);
  });

  it('uses seed order as the tie breaker among ready topics', () => {
    const order = buildRoadmapOrder(topics, ['e', 'd']);
    expect(order).toEqual(['a', 'b', 'c', 'd', 'e']);
  });

  it('leaves out topics unrelated to the goal', () => {
    const order = buildRoadmapOrder(topics, ['a']);
    expect(order).toEqual(['a']);
  });

  it('throws a typed error when the graph has a cycle', () => {
    const cyclic = [
      { slug: 'x', prerequisites: ['y'], order: 0 },
      { slug: 'y', prerequisites: ['x'], order: 1 },
    ];
    try {
      buildRoadmapOrder(cyclic, ['x']);
      throw new Error('should have thrown');
    } catch (error) {
      expect(error).toBeInstanceOf(RoadmapError);
      expect(error.code).toBe('CYCLE');
    }
  });
});

describe('buildRoadmapPlan', () => {
  it('builds the closure of available goal topics and skips missing goal topics', () => {
    const plan = buildRoadmapPlan(topics, ['b', 'missing-goal']);
    expect(plan).toEqual({ ordered: ['a', 'b'], skipped: ['missing-goal'] });
  });

  it('ignores missing prerequisites while content is still being written', () => {
    const partial = [
      { slug: 'a', prerequisites: [], order: 0 },
      { slug: 'b', prerequisites: ['a', 'not-published'], order: 1 },
      { slug: 'c', prerequisites: ['b'], order: 2 },
    ];
    const plan = buildRoadmapPlan(partial, ['c']);
    expect(plan).toEqual({ ordered: ['a', 'b', 'c'], skipped: [] });
  });

  it('still includes prerequisites that are not listed in the goal', () => {
    const plan = buildRoadmapPlan(topics, ['e']);
    expect(plan).toEqual({ ordered: ['a', 'b', 'c', 'd', 'e'], skipped: [] });
  });

  it('treats a missing prerequisite of a goal topic as unavailable, not an error', () => {
    const partial = [
      { slug: 'a', prerequisites: [], order: 0 },
      { slug: 'b', prerequisites: ['a', 'ghost'], order: 1 },
    ];
    expect(buildRoadmapPlan(partial, ['a'])).toEqual({ ordered: ['a'], skipped: [] });
    expect(buildRoadmapPlan(partial, ['b'])).toEqual({ ordered: ['a', 'b'], skipped: [] });
  });

  it('throws GOAL_NOT_READY when none of the goal topics are available', () => {
    try {
      buildRoadmapPlan(topics, ['missing-one', 'missing-two']);
      throw new Error('should have thrown');
    } catch (error) {
      expect(error).toBeInstanceOf(RoadmapError);
      expect(error.code).toBe('GOAL_NOT_READY');
    }
  });

  it('throws GOAL_NOT_READY for a goal with no topics', () => {
    try {
      buildRoadmapPlan(topics, []);
      throw new Error('should have thrown');
    } catch (error) {
      expect(error).toBeInstanceOf(RoadmapError);
      expect(error.code).toBe('GOAL_NOT_READY');
    }
  });

  it('detects cycles among the available topics', () => {
    const cyclic = [
      { slug: 'a', prerequisites: ['b'], order: 0 },
      { slug: 'b', prerequisites: ['a'], order: 1 },
      { slug: 'c', prerequisites: [], order: 2 },
    ];
    try {
      buildRoadmapPlan(cyclic, ['a']);
      throw new Error('should have thrown');
    } catch (error) {
      expect(error).toBeInstanceOf(RoadmapError);
      expect(error.code).toBe('CYCLE');
    }
  });

  it('deduplicates repeated goal topics', () => {
    const plan = buildRoadmapPlan(topics, ['b', 'b']);
    expect(plan.ordered).toEqual(['a', 'b']);
  });
});

describe('computeRoadmapProgress', () => {
  const ordered = ['a', 'b', 'c', 'd'];

  it('reports zero progress for a fresh roadmap', () => {
    expect(computeRoadmapProgress(ordered, new Set())).toEqual({
      completed: 0,
      total: 4,
      percent: 0,
      nextSlug: 'a',
      done: false,
    });
  });

  it('finds the first unfinished topic as next', () => {
    expect(computeRoadmapProgress(ordered, new Set(['a', 'c']))).toEqual({
      completed: 2,
      total: 4,
      percent: 50,
      nextSlug: 'b',
      done: false,
    });
  });

  it('marks a roadmap done when every topic is complete', () => {
    expect(computeRoadmapProgress(ordered, ['a', 'b', 'c', 'd'])).toEqual({
      completed: 4,
      total: 4,
      percent: 100,
      nextSlug: null,
      done: true,
    });
  });

  it('handles an empty roadmap', () => {
    expect(computeRoadmapProgress([], [])).toEqual({
      completed: 0,
      total: 0,
      percent: 0,
      nextSlug: null,
      done: false,
    });
  });
});

describe('findPublishedDependents', () => {
  const graph = [
    { slug: 'a', title: 'Topic A', status: 'PUBLISHED', prerequisites: [] },
    { slug: 'b', title: 'Topic B', status: 'PUBLISHED', prerequisites: ['a'] },
    { slug: 'c', title: 'Topic C', status: 'PUBLISHED', prerequisites: ['b'] },
    { slug: 'd', title: 'Topic D', status: 'DRAFT', prerequisites: ['a'] },
    { slug: 'e', title: 'Topic E', status: 'PUBLISHED', prerequisites: ['d'] },
    { slug: 'f', title: 'Topic F', status: 'PUBLISHED', prerequisites: [] },
  ];

  it('finds direct and transitive published dependents', () => {
    expect(findPublishedDependents(graph, 'a').map((topic) => topic.slug)).toEqual([
      'b',
      'c',
      'e',
    ]);
  });

  it('skips draft dependents but keeps published topics behind them', () => {
    const dependents = findPublishedDependents(graph, 'a');
    expect(dependents.some((topic) => topic.slug === 'd')).toBe(false);
    expect(dependents.some((topic) => topic.slug === 'e')).toBe(true);
  });

  it('returns nothing for a leaf or unknown topic', () => {
    expect(findPublishedDependents(graph, 'c')).toEqual([]);
    expect(findPublishedDependents(graph, 'f')).toEqual([]);
    expect(findPublishedDependents(graph, 'ghost')).toEqual([]);
  });

  it('never returns the topic itself, even in a cycle', () => {
    const cyclic = [
      { slug: 'a', title: 'Topic A', status: 'PUBLISHED', prerequisites: ['b'] },
      { slug: 'b', title: 'Topic B', status: 'PUBLISHED', prerequisites: ['a'] },
    ];
    expect(findPublishedDependents(cyclic, 'a').map((topic) => topic.slug)).toEqual(['b']);
  });
});
