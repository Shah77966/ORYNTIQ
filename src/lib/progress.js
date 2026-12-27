import { AREA_IDS, getAreaName, getAreaOrder } from './areas.js';
import { topicOrder } from './curriculum.js';

export const WEAK_TEST_PERCENT = 80;

const DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export function utcDay(date = new Date()) {
  const value = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(value.getTime())) throw new TypeError('Invalid date');
  const year = value.getUTCFullYear();
  const month = String(value.getUTCMonth() + 1).padStart(2, '0');
  const day = String(value.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function shiftDay(day, delta) {
  const [year, month, date] = day.split('-').map(Number);
  const value = new Date(Date.UTC(year, month - 1, date + delta));
  const y = value.getUTCFullYear();
  const m = String(value.getUTCMonth() + 1).padStart(2, '0');
  const d = String(value.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function computeStreak(activityDays = [], today = new Date()) {
  const todayDay = utcDay(today);
  const days = new Set(
    (activityDays ?? []).filter((day) => typeof day === 'string' && DAY_PATTERN.test(day)),
  );
  let cursor = days.has(todayDay) ? todayDay : shiftDay(todayDay, -1);
  if (!days.has(cursor)) return 0;
  let streak = 0;
  while (days.has(cursor)) {
    streak += 1;
    cursor = shiftDay(cursor, -1);
  }
  return streak;
}

export function summarizeAreaScores(topicScores = []) {
  const groups = new Map();
  for (const item of topicScores) {
    if (!item || !AREA_IDS.includes(item.area) || !Number.isFinite(item.bestScore)) continue;
    const group = groups.get(item.area) ?? {
      area: item.area,
      name: getAreaName(item.area),
      sum: 0,
      topics: 0,
    };
    group.sum += item.bestScore;
    group.topics += 1;
    groups.set(item.area, group);
  }
  return [...groups.values()]
    .sort((a, b) => getAreaOrder(a.area) - getAreaOrder(b.area))
    .map((group) => ({
      area: group.area,
      name: group.name,
      average: Math.round((group.sum / group.topics) * 10) / 10,
      topics: group.topics,
    }));
}

export function computeWeakAreas({ topicScores = [], entryWeakAreas = [] } = {}) {
  const summaries = summarizeAreaScores(topicScores);
  if (summaries.length > 0) {
    const weak = summaries.filter((item) => item.average < WEAK_TEST_PERCENT);
    return {
      source: 'tests',
      areas: weak.map((item) => item.area),
      breakdown: weak,
    };
  }
  const areas = [...new Set((entryWeakAreas ?? []).filter((id) => AREA_IDS.includes(id)))].sort(
    (a, b) => getAreaOrder(a) - getAreaOrder(b),
  );
  if (areas.length > 0) {
    return {
      source: 'entry-quiz',
      areas,
      breakdown: areas.map((area) => ({
        area,
        name: getAreaName(area),
        average: null,
        topics: 0,
      })),
    };
  }
  return { source: 'none', areas: [], breakdown: [] };
}

export function pickNextTopic({
  publishedTopics = [],
  completedSlugs = [],
  recommendedSlug = null,
} = {}) {
  const ordered = [...publishedTopics]
    .filter((topic) => topic && typeof topic.slug === 'string')
    .sort((a, b) => {
      const diff = topicOrder(a.slug) - topicOrder(b.slug);
      return diff !== 0 ? diff : a.slug.localeCompare(b.slug);
    });
  const completed = completedSlugs instanceof Set ? completedSlugs : new Set(completedSlugs ?? []);
  const recommended = recommendedSlug
    ? ordered.find((topic) => topic.slug === recommendedSlug) ?? null
    : null;
  if (recommended && !completed.has(recommended.slug)) {
    return { slug: recommended.slug, reason: 'entry-quiz' };
  }
  const next = ordered.find((topic) => !completed.has(topic.slug));
  if (next) {
    return { slug: next.slug, reason: recommendedSlug ? 'next-unpassed' : 'first-topic' };
  }
  return null;
}

export function formatStudyTime(totalSeconds) {
  const seconds = Number.isFinite(totalSeconds) && totalSeconds > 0 ? Math.floor(totalSeconds) : 0;
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest > 0 ? `${hours}h ${rest}m` : `${hours}h`;
}
