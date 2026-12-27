import { ApiError } from './api.js';
import { getAreaName } from './areas.js';
import { loadGoals } from './content.js';
import { topicOrder } from './curriculum.js';
import { prisma } from './db.js';
import {
  RoadmapError,
  buildRoadmapPlan,
  computeRoadmapProgress,
} from './roadmap.js';

export const roadmapSelect = {
  id: true,
  ownerId: true,
  goalId: true,
  title: true,
  description: true,
  isPublic: true,
  createdAt: true,
  updatedAt: true,
  items: {
    orderBy: { position: 'asc' },
    select: {
      position: true,
      topic: {
        select: {
          id: true,
          slug: true,
          title: true,
          summary: true,
          area: true,
          level: true,
          minutes: true,
          status: true,
        },
      },
    },
  },
};

export async function getPublishedGraphTopics() {
  const rows = await prisma.topic.findMany({
    where: { status: 'PUBLISHED' },
    orderBy: { sortOrder: 'asc' },
    select: {
      id: true,
      slug: true,
      title: true,
      summary: true,
      area: true,
      level: true,
      minutes: true,
      prerequisites: {
        select: { prerequisite: { select: { slug: true, status: true } } },
      },
    },
  });
  return rows.map((row) => ({
    id: row.id,
    slug: row.slug,
    title: row.title,
    summary: row.summary,
    area: row.area,
    level: row.level,
    minutes: row.minutes,
    order: topicOrder(row.slug),
    prerequisites: row.prerequisites
      .map((item) => item.prerequisite)
      .filter((item) => item.status === 'PUBLISHED')
      .map((item) => item.slug),
  }));
}

export function planGoal(goal, graphTopics) {
  try {
    const plan = buildRoadmapPlan(graphTopics, goal.topics);
    return {
      ready: true,
      ordered: plan.ordered,
      skipped: plan.skipped,
      error: null,
    };
  } catch (error) {
    if (error instanceof RoadmapError) {
      return {
        ready: false,
        ordered: [],
        skipped: goal.topics,
        error: error.code === 'GOAL_NOT_READY' ? 'GOAL_NOT_READY' : 'ROADMAP_UNAVAILABLE',
      };
    }
    throw error;
  }
}

export async function getGoalOptions() {
  const { goals, errors } = loadGoals();
  if (errors.length > 0) return { goals: [], errors };
  const graphTopics = await getPublishedGraphTopics();
  const options = goals.map((goal) => {
    const plan = planGoal(goal, graphTopics);
    return {
      id: goal.id,
      title: goal.title,
      description: goal.description,
      totalTopics: goal.topics.length,
      availableTopics: plan.ready ? plan.ordered.length : 0,
      ready: plan.ready,
      error: plan.error,
    };
  });
  return { goals: options, errors: [] };
}

export async function getCompletedSlugs(userId) {
  const rows = await prisma.topicProgress.findMany({
    where: { userId, completedAt: { not: null } },
    select: { topic: { select: { slug: true } } },
  });
  return new Set(rows.map((row) => row.topic.slug));
}

export function serializeRoadmap(record, { viewerId = null, completedSlugs = null } = {}) {
  const isOwner = Boolean(viewerId && viewerId === record.ownerId);
  const completed = isOwner && completedSlugs
    ? completedSlugs instanceof Set
      ? completedSlugs
      : new Set(completedSlugs)
    : null;

  const items = record.items.map((item) => {
    const topic = item.topic;
    return {
      topicId: topic.id,
      position: item.position,
      slug: topic.slug,
      title: topic.title,
      summary: topic.summary,
      area: topic.area,
      areaName: getAreaName(topic.area),
      level: topic.level,
      minutes: topic.minutes,
      status: topic.status,
      completed: completed ? completed.has(topic.slug) : false,
    };
  });

  const progress = completed
    ? computeRoadmapProgress(
        items.map((item) => item.slug),
        completed,
      )
    : null;

  return {
    id: record.id,
    goalId: record.goalId,
    title: record.title,
    description: record.description,
    isPublic: record.isPublic,
    isOwner,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
    items,
    progress,
  };
}

export async function createRoadmapForUser({ userId, goalId }) {
  const { goals, errors } = loadGoals();
  if (errors.length > 0) {
    throw new ApiError(
      500,
      'GOALS_UNAVAILABLE',
      'Goals are not available right now. Please try again later.',
    );
  }
  const goal = goals.find((item) => item.id === goalId);
  if (!goal) {
    throw new ApiError(404, 'GOAL_NOT_FOUND', 'We could not find that goal.');
  }
  const graphTopics = await getPublishedGraphTopics();
  let plan;
  try {
    plan = buildRoadmapPlan(graphTopics, goal.topics);
  } catch (error) {
    if (error instanceof RoadmapError) {
      if (error.code === 'GOAL_NOT_READY') {
        throw new ApiError(409, 'GOAL_NOT_READY', 'This goal needs lessons that are not published yet.');
      }
      throw new ApiError(
        409,
        'ROADMAP_UNAVAILABLE',
        'This roadmap cannot be built right now. Please try again later.',
      );
    }
    throw error;
  }
  const topicBySlug = new Map(graphTopics.map((topic) => [topic.slug, topic]));
  const record = await prisma.roadmap.create({
    data: {
      ownerId: userId,
      goalId: goal.id,
      title: goal.title,
      description: goal.description,
      items: {
        create: plan.ordered.map((slug, position) => ({
          topicId: topicBySlug.get(slug).id,
          position,
        })),
      },
    },
    select: roadmapSelect,
  });
  return record;
}

export async function getUserRoadmaps(userId) {
  const records = await prisma.roadmap.findMany({
    where: { ownerId: userId },
    orderBy: { createdAt: 'desc' },
    select: roadmapSelect,
  });
  if (records.length === 0) return [];
  const completedSlugs = await getCompletedSlugs(userId);
  return records.map((record) => serializeRoadmap(record, { viewerId: userId, completedSlugs }));
}

export async function getRoadmapDetail(id, viewer) {
  const record = await prisma.roadmap.findUnique({ where: { id }, select: roadmapSelect });
  if (!record) return { status: 'not_found', roadmap: null };
  const viewerId = viewer?.id ?? null;
  const isOwner = Boolean(viewerId && viewerId === record.ownerId);
  if (!record.isPublic && !isOwner) {
    return { status: viewerId ? 'forbidden' : 'unauthenticated', roadmap: null };
  }
  const completedSlugs = isOwner ? await getCompletedSlugs(viewerId) : null;
  return {
    status: 'ok',
    roadmap: serializeRoadmap(record, { viewerId, completedSlugs }),
  };
}
