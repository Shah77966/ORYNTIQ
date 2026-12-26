import { describe, expect, it } from 'vitest';
import {
  ENTRY_QUESTIONS_PER_AREA,
  PASS_PERCENT,
  TOPIC_TEST_SIZE,
  chooseTopicTestQuestions,
  gradeEntryQuiz,
  gradeTopicTest,
  percent,
  pickEntryQuestions,
  shuffle,
  toAnswerMap,
} from '../../src/lib/grading.js';

function makeRandom(values) {
  let index = 0;
  return () => {
    const value = values[index % values.length];
    index += 1;
    return value;
  };
}

function question(id, area, answer = 0) {
  return { id, area, answer };
}

describe('percent', () => {
  it('rounds to whole percents and handles zero', () => {
    expect(percent(1, 3)).toBe(33);
    expect(percent(2, 3)).toBe(67);
    expect(percent(4, 5)).toBe(80);
    expect(percent(0, 5)).toBe(0);
    expect(percent(5, 0)).toBe(0);
    expect(percent(0, 0)).toBe(0);
  });
});

describe('shuffle', () => {
  it('returns a new permutation without changing the input', () => {
    const input = [1, 2, 3, 4, 5];
    const result = shuffle(input, makeRandom([0.1, 0.4, 0.7, 0.9]));
    expect(input).toEqual([1, 2, 3, 4, 5]);
    expect(result).toHaveLength(5);
    expect([...result].sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5]);
  });

  it('clamps out-of-range random values to valid indexes', () => {
    const input = [1, 2, 3];
    const result = shuffle(input, makeRandom([1, 1, -1]));
    expect([...result].sort((a, b) => a - b)).toEqual([1, 2, 3]);
  });
});

describe('chooseTopicTestQuestions', () => {
  const questions = [
    { id: 'q1' },
    { id: 'q2' },
    { id: 'q3' },
    { id: 'q4' },
    { id: 'q5' },
    { id: 'q6' },
    { id: 'q7' },
  ];

  it('picks the default size of 5', () => {
    expect(TOPIC_TEST_SIZE).toBe(5);
    const picked = chooseTopicTestQuestions(questions, [], { random: makeRandom([0.2, 0.5]) });
    expect(picked).toHaveLength(5);
    expect(new Set(picked.map((item) => item.id)).size).toBe(5);
  });

  it('excludes the previous attempt questions when enough fresh ones exist', () => {
    const picked = chooseTopicTestQuestions(questions, ['q1', 'q2', 'q3', 'q4', 'q5'], {
      random: makeRandom([0.3, 0.6, 0.9]),
    });
    expect(picked).toHaveLength(5);
    expect(new Set(picked.slice(0, 2).map((item) => item.id))).toEqual(new Set(['q6', 'q7']));
    expect(new Set(picked.map((item) => item.id)).size).toBe(5);
  });

  it('falls back to stale questions when there are too few fresh ones', () => {
    const picked = chooseTopicTestQuestions(questions, ['q1', 'q2', 'q3', 'q4', 'q5'], {
      random: makeRandom([0.1, 0.4, 0.8]),
    });
    expect(picked).toHaveLength(5);
    const ids = picked.map((item) => item.id);
    expect(new Set(ids).size).toBe(5);
    expect(ids.filter((id) => ['q6', 'q7'].includes(id))).toHaveLength(2);
  });

  it('returns all questions when fewer than the requested size exist', () => {
    const picked = chooseTopicTestQuestions(questions.slice(0, 3), ['q1'], {
      random: makeRandom([0.5]),
    });
    expect(picked).toHaveLength(3);
    expect(new Set(picked.map((item) => item.id)).size).toBe(3);
  });

  it('returns an empty list for empty questions and does not mutate input', () => {
    const input = [{ id: 'q1' }, { id: 'q2' }];
    const before = JSON.stringify(input);
    expect(chooseTopicTestQuestions([], [], {})).toEqual([]);
    chooseTopicTestQuestions(input, [], { random: makeRandom([0.5]) });
    expect(JSON.stringify(input)).toBe(before);
  });
});

describe('pickEntryQuestions', () => {
  const questions = [
    question('a1', 'classic-ai'),
    question('a2', 'classic-ai'),
    question('b1', 'foundations'),
    question('b2', 'foundations'),
    question('b3', 'foundations'),
    question('c1', 'llms'),
    question('x1', 'not-an-area'),
  ];

  it('picks up to 2 per area in area order and skips unknown areas', () => {
    expect(ENTRY_QUESTIONS_PER_AREA).toBe(2);
    const picked = pickEntryQuestions(questions, { random: makeRandom([0.5]) });
    expect(picked).toHaveLength(5);
    const foundations = picked.filter((item) => item.area === 'foundations');
    const classic = picked.filter((item) => item.area === 'classic-ai');
    const llms = picked.filter((item) => item.area === 'llms');
    expect(foundations).toHaveLength(2);
    expect(classic).toHaveLength(2);
    expect(llms).toHaveLength(1);
    expect(picked.some((item) => item.area === 'not-an-area')).toBe(false);
    expect(picked.slice(0, 2).every((item) => item.area === 'foundations')).toBe(true);
    expect(picked.slice(2, 4).every((item) => item.area === 'classic-ai')).toBe(true);
  });

  it('never picks duplicate questions', () => {
    const picked = pickEntryQuestions(questions, { random: makeRandom([0.2, 0.8, 0.4]) });
    expect(new Set(picked.map((item) => item.id)).size).toBe(picked.length);
  });

  it('returns empty list when there are no recognized areas', () => {
    expect(pickEntryQuestions([question('x1', 'unknown')])).toEqual([]);
  });
});

describe('toAnswerMap', () => {
  it('accepts a Map directly', () => {
    const map = new Map([['q1', 2]]);
    expect(toAnswerMap(map)).toBe(map);
  });

  it('builds a map from answer arrays, turning null or unknown values into -1', () => {
    const map = toAnswerMap([
      { questionId: 'q1', choice: 3 },
      { questionId: 'q2', choice: null },
      { questionId: 'q3', choice: 1.5 },
      { questionId: 'q4' },
      { choice: 1 },
      null,
    ]);
    expect(map.get('q1')).toBe(3);
    expect(map.get('q2')).toBe(-1);
    expect(map.get('q3')).toBe(-1);
    expect(map.get('q4')).toBe(-1);
    expect(map.size).toBe(4);
  });

  it('builds a map from plain objects keyed by question id', () => {
    const map = toAnswerMap({ q1: 2, q2: null, q3: '1' });
    expect(map.get('q1')).toBe(2);
    expect(map.get('q2')).toBe(-1);
    expect(map.get('q3')).toBe(-1);
  });
});

describe('gradeTopicTest', () => {
  const testQuestions = [
    { id: 'q1', answer: 1 },
    { id: 'q2', answer: 2 },
    { id: 'q3', answer: 0 },
    { id: 'q4', answer: 3 },
    { id: 'q5', answer: 1 },
  ];

  it('passes with 5 of 5 and returns per-question results', () => {
    const graded = gradeTopicTest({
      questions: testQuestions,
      answers: new Map([
        ['q1', 1],
        ['q2', 2],
        ['q3', 0],
        ['q4', 3],
        ['q5', 1],
      ]),
    });
    expect(graded).toMatchObject({
      correctCount: 5,
      totalCount: 5,
      score: 100,
      passed: true,
    });
    expect(graded.results).toEqual([
      { questionId: 'q1', selected: 1, correct: true },
      { questionId: 'q2', selected: 2, correct: true },
      { questionId: 'q3', selected: 0, correct: true },
      { questionId: 'q4', selected: 3, correct: true },
      { questionId: 'q5', selected: 1, correct: true },
    ]);
  });

  it('passes exactly at 80 percent (4 of 5)', () => {
    const graded = gradeTopicTest({
      questions: testQuestions,
      answers: new Map([
        ['q1', 1],
        ['q2', 2],
        ['q3', 0],
        ['q4', 3],
      ]),
    });
    expect(PASS_PERCENT).toBe(80);
    expect(graded.score).toBe(80);
    expect(graded.correctCount).toBe(4);
    expect(graded.passed).toBe(true);
    expect(graded.results[4]).toEqual({ questionId: 'q5', selected: -1, correct: false });
  });

  it('fails at 60 percent (3 of 5)', () => {
    const graded = gradeTopicTest({
      questions: testQuestions,
      answers: [
        { questionId: 'q1', choice: 1 },
        { questionId: 'q2', choice: 2 },
        { questionId: 'q3', choice: 0 },
        { questionId: 'q4', choice: 0 },
      ],
    });
    expect(graded.score).toBe(60);
    expect(graded.correctCount).toBe(3);
    expect(graded.passed).toBe(false);
    expect(graded.results[3]).toEqual({ questionId: 'q4', selected: 0, correct: false });
  });

  it('treats negative, missing and out-of-range answers as wrong', () => {
    const graded = gradeTopicTest({
      questions: testQuestions,
      answers: [
        { questionId: 'q1', choice: 99 },
        { questionId: 'q2', choice: -1 },
        { questionId: 'qX', choice: 0 },
      ],
    });
    expect(graded.score).toBe(0);
    expect(graded.passed).toBe(false);
    expect(graded.results.map((item) => item.correct)).toEqual([false, false, false, false, false]);
    expect(graded.results.find((item) => item.questionId === 'q1').selected).toBe(99);
  });

  it('does not mutate the questions array', () => {
    const copy = JSON.parse(JSON.stringify(testQuestions));
    gradeTopicTest({ questions: testQuestions, answers: [] });
    expect(testQuestions).toEqual(copy);
  });
});

describe('gradeEntryQuiz', () => {
  const entryQuestions = [
    question('f1', 'foundations', 0),
    question('f2', 'foundations', 1),
    question('c1', 'classic-ai', 2),
    question('c2', 'classic-ai', 3),
  ];
  const publishedTopics = [
    { slug: 'python', area: 'foundations', title: 'Python basics' },
    { slug: 'math-basics', area: 'foundations', title: 'Math basics' },
    { slug: 'traditional-ai', area: 'classic-ai', title: 'Classic AI' },
    { slug: 'machine-learning', area: 'classic-ai', title: 'Machine learning' },
  ];

  it('computes area stats, strong and weak areas', () => {
    const graded = gradeEntryQuiz({
      questions: entryQuestions,
      answers: new Map([
        ['f1', 0],
        ['f2', 1],
        ['c1', 0],
        ['c2', 0],
      ]),
      publishedTopics,
    });
    expect(graded).toMatchObject({ correctCount: 2, totalCount: 4, score: 50 });
    expect(graded.areas).toEqual([
      { area: 'foundations', name: 'Foundations', asked: 2, correct: 2, percent: 100 },
      { area: 'classic-ai', name: 'Classic AI & ML', asked: 2, correct: 0, percent: 0 },
    ]);
    expect(graded.strongAreas).toEqual(['foundations']);
    expect(graded.weakAreas).toEqual(['classic-ai']);
    expect(graded.recommendedSlug).toBe('traditional-ai');
  });

  it('recommends the earliest published topic in the weakest area', () => {
    const graded = gradeEntryQuiz({
      questions: entryQuestions,
      answers: new Map([
        ['f1', 0],
        ['f2', 9],
        ['c1', 2],
        ['c2', 9],
      ]),
      publishedTopics,
    });
    expect(graded.areas.map((item) => item.percent)).toEqual([50, 50]);
    expect(graded.weakAreas).toEqual(['foundations', 'classic-ai']);
    expect(graded.strongAreas).toEqual([]);
    expect(graded.recommendedSlug).toBe('math-basics');
  });

  it('breaks weakest-area ties by area order, then picks by curriculum order', () => {
    const graded = gradeEntryQuiz({
      questions: entryQuestions,
      answers: new Map([
        ['f1', 9],
        ['f2', 9],
        ['c1', 9],
        ['c2', 9],
      ]),
      publishedTopics: [...publishedTopics].reverse(),
    });
    expect(graded.weakAreas).toEqual(['foundations', 'classic-ai']);
    expect(graded.recommendedSlug).toBe('math-basics');
  });

  it('ignores unpublished areas when recommending and treats unanswered as wrong', () => {
    const graded = gradeEntryQuiz({
      questions: entryQuestions,
      answers: [
        { questionId: 'f1', choice: 0 },
        { questionId: 'f2', choice: 1 },
      ],
      publishedTopics: [{ slug: 'machine-learning', area: 'classic-ai', title: 'ML' }],
    });
    expect(graded.areas[0]).toMatchObject({ area: 'foundations', correct: 2, percent: 100 });
    expect(graded.areas[1]).toMatchObject({ area: 'classic-ai', correct: 0, percent: 0 });
    expect(graded.recommendedSlug).toBe('machine-learning');
    expect(graded.strongAreas).toEqual(['foundations']);
    expect(graded.weakAreas).toEqual(['classic-ai']);
  });

  it('recommends the earliest unpassed published topic when there are no weak areas', () => {
    const graded = gradeEntryQuiz({
      questions: entryQuestions,
      answers: new Map([
        ['f1', 0],
        ['f2', 1],
        ['c1', 2],
        ['c2', 3],
      ]),
      publishedTopics,
      passedSlugs: ['math-basics'],
    });
    expect(graded.score).toBe(100);
    expect(graded.strongAreas).toEqual(['foundations', 'classic-ai']);
    expect(graded.weakAreas).toEqual([]);
    expect(graded.recommendedSlug).toBe('python');
  });

  it('returns no recommendation when all published topics are passed and there are no weak areas', () => {
    const graded = gradeEntryQuiz({
      questions: entryQuestions,
      answers: new Map([
        ['f1', 0],
        ['f2', 1],
        ['c1', 2],
        ['c2', 3],
      ]),
      publishedTopics,
      passedSlugs: new Set(['math-basics', 'python', 'traditional-ai', 'machine-learning']),
    });
    expect(graded.recommendedSlug).toBeNull();
  });

  it('returns no recommendation when there are no published topics', () => {
    const graded = gradeEntryQuiz({
      questions: entryQuestions,
      answers: new Map(),
      publishedTopics: [],
    });
    expect(graded.score).toBe(0);
    expect(graded.totalCount).toBe(4);
    expect(graded.recommendedSlug).toBeNull();
  });
});
