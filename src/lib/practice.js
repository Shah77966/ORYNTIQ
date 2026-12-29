export const PRACTICE_INTERVALS_DAYS = [1, 3, 7, 14, 30];
export const WRONG_REVIEW_MINUTES = 10;

const MINUTE_MS = 60 * 1000;
const DAY_MS = 24 * 60 * MINUTE_MS;

function toDate(value) {
  return value instanceof Date ? value : new Date(value);
}

export function scheduleReview(review, correct, now = new Date()) {
  const currentTime = toDate(now);
  if (!correct) {
    return {
      intervalIndex: -1,
      dueAt: new Date(currentTime.getTime() + WRONG_REVIEW_MINUTES * MINUTE_MS),
      intervalDays: null,
      delayMinutes: WRONG_REVIEW_MINUTES,
    };
  }

  const rawIndex = Number.isInteger(review?.intervalIndex) ? review.intervalIndex : -1;
  const safeIndex = Math.max(-1, Math.min(rawIndex, PRACTICE_INTERVALS_DAYS.length - 1));
  const nextIndex = Math.min(safeIndex + 1, PRACTICE_INTERVALS_DAYS.length - 1);
  const intervalDays = PRACTICE_INTERVALS_DAYS[nextIndex];
  return {
    intervalIndex: nextIndex,
    dueAt: new Date(currentTime.getTime() + intervalDays * DAY_MS),
    intervalDays,
    delayMinutes: null,
  };
}

export function formatReviewDelay(dueAt, now = new Date()) {
  const due = toDate(dueAt);
  const currentTime = toDate(now);
  const remainingMs = due.getTime() - currentTime.getTime();
  if (!Number.isFinite(remainingMs)) return 'soon';
  if (remainingMs <= 0) return 'now';

  const minutes = Math.ceil(remainingMs / MINUTE_MS);
  if (minutes < 60) return `in ${minutes} minute${minutes === 1 ? '' : 's'}`;

  const hours = Math.round(minutes / 60);
  if (hours < 24) return `in ${hours} hour${hours === 1 ? '' : 's'}`;

  const days = Math.round(hours / 24);
  return `in ${days} day${days === 1 ? '' : 's'}`;
}

export function prioritizePracticeQuestions(questions, startedTopicIds = []) {
  const startedRank = new Map();
  for (const topicId of startedTopicIds ?? []) {
    if (!startedRank.has(topicId)) startedRank.set(topicId, startedRank.size);
  }

  return [...questions].sort((a, b) => {
    const aRank = startedRank.get(a.topicId);
    const bRank = startedRank.get(b.topicId);
    if (aRank !== undefined || bRank !== undefined) {
      if (aRank === undefined) return 1;
      if (bRank === undefined) return -1;
      if (aRank !== bRank) return aRank - bRank;
    }

    const aOrder = a.topic?.sortOrder ?? 0;
    const bOrder = b.topic?.sortOrder ?? 0;
    if (aOrder !== bOrder) return aOrder - bOrder;

    return String(a.stableId ?? '').localeCompare(String(b.stableId ?? ''));
  });
}
