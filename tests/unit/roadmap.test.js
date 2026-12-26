import { describe, expect, it } from 'vitest';
import {
  RoadmapError,
  buildRoadmapOrder,
  collectRequiredTopics,
  computeRoadmapProgress,
  findCycle,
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
