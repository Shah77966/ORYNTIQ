import { AREA_IDS, getAreaName, getAreaOrder } from './areas.js';
import { topicOrder } from './curriculum.js';

export const TOPIC_TEST_SIZE = 5;
export const PASS_PERCENT = 80;
export const ENTRY_QUESTIONS_PER_AREA = 2;
export const STRONG_AREA_PERCENT = 80;
export const WEAK_AREA_PERCENT = 60;

export function percent(correct, total) {
  if (!total || total <= 0) return 0;
  return Math.round((correct / total) * 100);
}

export function shuffle(items, random = Math.random) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const raw = Math.floor(random() * (i + 1));
    const j = Math.min(i, Math.max(0, raw));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function chooseTopicTestQuestions(
  questions,
  previousQuestionIds = [],
  { size = TOPIC_TEST_SIZE, random = Math.random } = {},
) {
  const limit = Math.min(size, questions.length);
  if (limit <= 0) return [];
  const previous = new Set(previousQuestionIds ?? []);
  const fresh = questions.filter((question) => !previous.has(question.id));
  const stale = questions.filter((question) => previous.has(question.id));

  const picked = shuffle(fresh, random).slice(0, limit);
  if (picked.length < limit) {
    picked.push(...shuffle(stale, random).slice(0, limit - picked.length));
  }
  return picked;
}

export function pickEntryQuestions(
  questions,
  { perArea = ENTRY_QUESTIONS_PER_AREA, random = Math.random } = {},
) {
  const groups = new Map();
  for (const question of questions) {
    if (!AREA_IDS.includes(question.area)) continue;
    if (!groups.has(question.area)) groups.set(question.area, []);
    groups.get(question.area).push(question);
  }
  const areas = [...groups.keys()].sort((a, b) => getAreaOrder(a) - getAreaOrder(b));
  const picked = [];
  for (const area of areas) {
    const group = groups.get(area);
    picked.push(...shuffle(group, random).slice(0, Math.min(perArea, group.length)));
  }
  return picked;
}

export function toAnswerMap(answers) {
  if (answers instanceof Map) return answers;
  const map = new Map();
  if (Array.isArray(answers)) {
    for (const entry of answers) {
      if (!entry || typeof entry.questionId !== 'string') continue;
      map.set(entry.questionId, Number.isInteger(entry.choice) ? entry.choice : -1);
    }
    return map;
  }
  if (answers && typeof answers === 'object') {
    for (const [key, value] of Object.entries(answers)) {
      map.set(key, Number.isInteger(value) ? value : -1);
    }
  }
  return map;
}

function selectedAnswer(map, questionId) {
  const raw = map.get(questionId);
  return Number.isInteger(raw) && raw >= 0 ? raw : -1;
}

export function gradeTopicTest({ questions, answers = new Map() }) {
  const map = toAnswerMap(answers);
  const results = questions.map((question) => {
    const selected = selectedAnswer(map, question.id);
    const correct = selected >= 0 && selected === question.answer;
    return { questionId: question.id, selected, correct };
  });
  const totalCount = questions.length;
  const correctCount = results.filter((item) => item.correct).length;
  const score = percent(correctCount, totalCount);
  return {
    correctCount,
    totalCount,
    score,
    passed: totalCount > 0 && score >= PASS_PERCENT,
    results,
  };
}

export function gradeEntryQuiz({
  questions,
  answers = new Map(),
  publishedTopics = [],
  passedSlugs = [],
}) {
  const map = toAnswerMap(answers);
  const passed = passedSlugs instanceof Set ? passedSlugs : new Set(passedSlugs ?? []);

  const statsByArea = new Map();
  for (const question of questions) {
    if (!AREA_IDS.includes(question.area)) continue;
    if (!statsByArea.has(question.area)) {
      statsByArea.set(question.area, { area: question.area, asked: 0, correct: 0 });
    }
    const stat = statsByArea.get(question.area);
    stat.asked += 1;
    const selected = selectedAnswer(map, question.id);
    if (selected >= 0 && selected === question.answer) stat.correct += 1;
  }

  const areas = [...statsByArea.values()]
    .sort((a, b) => getAreaOrder(a.area) - getAreaOrder(b.area))
    .map((stat) => ({
      area: stat.area,
      name: getAreaName(stat.area),
      asked: stat.asked,
      correct: stat.correct,
      percent: percent(stat.correct, stat.asked),
    }));

  const strongAreas = areas
    .filter((item) => item.percent >= STRONG_AREA_PERCENT)
    .map((item) => item.area);
  const weakAreas = areas
    .filter((item) => item.percent < WEAK_AREA_PERCENT)
    .map((item) => item.area);

  const totalCount = areas.reduce((sum, item) => sum + item.asked, 0);
  const correctCount = areas.reduce((sum, item) => sum + item.correct, 0);
  const score = percent(correctCount, totalCount);

  const orderedTopics = [...publishedTopics].sort(
    (a, b) => topicOrder(a.slug) - topicOrder(b.slug),
  );
  let recommendedSlug = null;
  if (weakAreas.length > 0) {
    let weakest = null;
    for (const item of areas) {
      if (item.percent >= WEAK_AREA_PERCENT) continue;
      if (weakest === null || item.percent < weakest.percent) weakest = item;
    }
    const candidate = weakest ? orderedTopics.find((topic) => topic.area === weakest.area) : null;
    recommendedSlug = candidate ? candidate.slug : null;
  } else {
    const next = orderedTopics.find((topic) => !passed.has(topic.slug));
    recommendedSlug = next ? next.slug : null;
  }

  return {
    correctCount,
    totalCount,
    score,
    areas,
    strongAreas,
    weakAreas,
    recommendedSlug,
  };
}
