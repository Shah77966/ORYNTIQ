import { getAreaName } from './areas.js';
import { TOPIC_SEQUENCE, topicOrder } from './curriculum.js';
import { prisma } from './db.js';
import {
  computeStreak,
  computeWeakAreas,
  summarizeAreaScores,
} from './progress.js';

function sortTopicsByOrder(topics) {
  return [...topics].sort(
    (a, b) => topicOrder(a.slug) - topicOrder(b.slug) || a.slug.localeCompare(b.slug),
  );
}

export async function getAdminCounts() {
  const [
    totalUsers,
    totalLearners,
    disabledUsers,
    publishedTopics,
    draftTopics,
    totalRoadmaps,
    submittedTests,
  ] = await Promise.all([
    prisma.user.count(),
    prisma.user.count({ where: { role: 'LEARNER' } }),
    prisma.user.count({ where: { disabledAt: { not: null } } }),
    prisma.topic.count({ where: { status: 'PUBLISHED' } }),
    prisma.topic.count({ where: { status: 'DRAFT' } }),
    prisma.roadmap.count(),
    prisma.testAttempt.count({ where: { submittedAt: { not: null } } }),
  ]);
  return {
    totalUsers,
    totalLearners,
    disabledUsers,
    publishedTopics,
    draftTopics,
    totalRoadmaps,
    submittedTests,
  };
}

export async function getLearnerSummaries() {
  const [users, completedRows, testRows, studyRows, entryRows] = await Promise.all([
    prisma.user.findMany({
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        disabledAt: true,
        createdAt: true,
        lastActiveAt: true,
      },
    }),
    prisma.topicProgress.groupBy({
      by: ['userId'],
      where: { completedAt: { not: null } },
      _count: { _all: true },
    }),
    prisma.testAttempt.groupBy({
      by: ['userId'],
      where: { submittedAt: { not: null } },
      _count: { _all: true },
    }),
    prisma.studyActivity.groupBy({
      by: ['userId'],
      _sum: { seconds: true },
    }),
    prisma.entryAttempt.findMany({
      where: { submittedAt: { not: null } },
      orderBy: { submittedAt: 'desc' },
      select: {
        userId: true,
        score: true,
        submittedAt: true,
        weakAreas: true,
        strongAreas: true,
        recommendedSlug: true,
      },
    }),
  ]);

  const completedByUser = new Map(
    completedRows.map((row) => [row.userId, row._count._all]),
  );
  const testsByUser = new Map(testRows.map((row) => [row.userId, row._count._all]));
  const studyByUser = new Map(
    studyRows.map((row) => [row.userId, row._sum.seconds ?? 0]),
  );
  const latestEntryByUser = new Map();
  for (const entry of entryRows) {
    if (!latestEntryByUser.has(entry.userId)) latestEntryByUser.set(entry.userId, entry);
  }

  return users.map((user) => {
    const entry = latestEntryByUser.get(user.id);
    return {
      id: user.id,
      name: user.name ?? '',
      email: user.email,
      role: user.role,
      disabled: user.disabledAt !== null,
      disabledAt: user.disabledAt,
      createdAt: user.createdAt,
      lastActiveAt: user.lastActiveAt,
      completedTopics: completedByUser.get(user.id) ?? 0,
      testAttempts: testsByUser.get(user.id) ?? 0,
      studySeconds: studyByUser.get(user.id) ?? 0,
      entry: entry
        ? {
            score: entry.score ?? null,
            submittedAt: entry.submittedAt,
            weakAreas: entry.weakAreas,
            strongAreas: entry.strongAreas,
            recommendedSlug: entry.recommendedSlug,
          }
        : null,
    };
  });
}

export async function getLearnerDetail(userId) {
  if (typeof userId !== 'string' || userId.length === 0 || userId.length > 100) return null;
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      disabledAt: true,
      createdAt: true,
      lastActiveAt: true,
    },
  });
  if (!user) return null;

  const [
    publishedTopics,
    progressRows,
    testAttemptCount,
    testRows,
    entryRows,
    activityRows,
    roadmapRows,
  ] = await Promise.all([
    prisma.topic.findMany({
      where: { status: 'PUBLISHED' },
      orderBy: { sortOrder: 'asc' },
      select: { id: true, slug: true, title: true, area: true, level: true, minutes: true },
    }),
    prisma.topicProgress.findMany({
      where: { userId },
      select: {
        topicId: true,
        bestScore: true,
        lastScore: true,
        attempts: true,
        completedAt: true,
        viewedAt: true,
      },
    }),
    prisma.testAttempt.count({ where: { userId, submittedAt: { not: null } } }),
    prisma.testAttempt.findMany({
      where: { userId, submittedAt: { not: null } },
      orderBy: { submittedAt: 'desc' },
      take: 50,
      select: {
        id: true,
        score: true,
        passed: true,
        correctCount: true,
        totalCount: true,
        startedAt: true,
        submittedAt: true,
        topic: { select: { slug: true, title: true } },
      },
    }),
    prisma.entryAttempt.findMany({
      where: { userId, submittedAt: { not: null } },
      orderBy: { submittedAt: 'desc' },
      take: 20,
      select: {
        id: true,
        score: true,
        submittedAt: true,
        weakAreas: true,
        strongAreas: true,
        recommendedSlug: true,
      },
    }),
    prisma.studyActivity.groupBy({
      by: ['day'],
      where: { userId },
      orderBy: { day: 'desc' },
      _sum: { seconds: true },
    }),
    prisma.roadmap.findMany({
      where: { ownerId: userId },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        title: true,
        goalId: true,
        isPublic: true,
        createdAt: true,
        _count: { select: { items: true } },
      },
    }),
  ]);

  const progressByTopic = new Map(progressRows.map((row) => [row.topicId, row]));
  const topics = sortTopicsByOrder(publishedTopics).map((topic) => {
    const progress = progressByTopic.get(topic.id);
    return {
      slug: topic.slug,
      title: topic.title,
      area: topic.area,
      areaName: getAreaName(topic.area),
      completed: Boolean(progress?.completedAt),
      completedAt: progress?.completedAt ?? null,
      viewedAt: progress?.viewedAt ?? null,
      bestScore: progress?.bestScore ?? null,
      lastScore: progress?.lastScore ?? null,
      attempts: progress?.attempts ?? 0,
    };
  });

  const topicScores = topics.map((topic) => ({
    area: topic.area,
    bestScore: topic.bestScore,
  }));
  const latestEntry = entryRows[0] ?? null;
  const areaScores = summarizeAreaScores(topicScores);
  const weak = computeWeakAreas({
    topicScores,
    entryWeakAreas: latestEntry?.weakAreas ?? [],
  });

  const activeDays = activityRows.map((row) => row.day);
  const totalSeconds = activityRows.reduce(
    (sum, row) => sum + (row._sum.seconds ?? 0),
    0,
  );
  const streak = computeStreak(activeDays);

  return {
    user: {
      id: user.id,
      name: user.name ?? '',
      email: user.email,
      role: user.role,
      disabled: user.disabledAt !== null,
      disabledAt: user.disabledAt,
      createdAt: user.createdAt,
      lastActiveAt: user.lastActiveAt,
    },
    summary: {
      completedCount: topics.filter((topic) => topic.completed).length,
      publishedCount: topics.length,
      testAttemptCount,
      entryScore: latestEntry?.score ?? null,
      totalSeconds,
      streak,
      activeDayCount: activityRows.length,
      roadmapCount: roadmapRows.length,
    },
    weak,
    areaScores,
    topics,
    testAttempts: testRows.map((row) => ({
      id: row.id,
      score: row.score ?? null,
      passed: row.passed ?? null,
      correctCount: row.correctCount ?? null,
      totalCount: row.totalCount ?? null,
      startedAt: row.startedAt,
      submittedAt: row.submittedAt,
      topicSlug: row.topic.slug,
      topicTitle: row.topic.title,
    })),
    entryAttempts: entryRows,
    activity: activityRows.slice(0, 14).map((row) => ({
      day: row.day,
      seconds: row._sum.seconds ?? 0,
    })),
    roadmaps: roadmapRows.map((row) => ({
      id: row.id,
      title: row.title,
      goalId: row.goalId,
      isPublic: row.isPublic,
      createdAt: row.createdAt,
      itemCount: row._count.items,
    })),
  };
}

export async function getAdminContentList() {
  const rows = await prisma.topic.findMany({
    orderBy: { sortOrder: 'asc' },
    select: {
      slug: true,
      title: true,
      area: true,
      level: true,
      minutes: true,
      summary: true,
      status: true,
      updatedAt: true,
      publishedAt: true,
      _count: { select: { questions: true } },
      prerequisites: {
        select: { prerequisite: { select: { slug: true, title: true, status: true } } },
      },
      dependents: {
        select: { topic: { select: { slug: true, title: true, status: true } } },
      },
    },
  });

  const topics = sortTopicsByOrder(
    rows.map((row) => ({
      slug: row.slug,
      title: row.title,
      area: row.area,
      areaName: getAreaName(row.area),
      level: row.level,
      minutes: row.minutes,
      summary: row.summary,
      status: row.status,
      updatedAt: row.updatedAt,
      publishedAt: row.publishedAt,
      questionCount: row._count.questions,
      prerequisites: sortTopicsByOrder(row.prerequisites.map((item) => item.prerequisite)),
      dependents: sortTopicsByOrder(row.dependents.map((item) => item.topic)),
    })),
  );
  const present = new Set(topics.map((topic) => topic.slug));
  const missing = TOPIC_SEQUENCE.filter((slug) => !present.has(slug));
  return { topics, missing };
}

function compareQuestionIds(a, b) {
  const aNumber = Number(String(a).match(/(\d+)$/)?.[1] ?? NaN);
  const bNumber = Number(String(b).match(/(\d+)$/)?.[1] ?? NaN);
  if (Number.isFinite(aNumber) && Number.isFinite(bNumber) && aNumber !== bNumber) {
    return aNumber - bNumber;
  }
  return String(a).localeCompare(String(b));
}

export async function getAdminTopicForEdit(slug) {
  if (typeof slug !== 'string' || slug.length === 0 || slug.length > 80) return null;
  const topic = await prisma.topic.findUnique({
    where: { slug },
    select: {
      id: true,
      slug: true,
      title: true,
      area: true,
      level: true,
      minutes: true,
      summary: true,
      status: true,
      content: true,
      updatedAt: true,
      publishedAt: true,
      questions: {
        select: {
          stableId: true,
          question: true,
          choices: true,
          answer: true,
          explanation: true,
        },
      },
      prerequisites: {
        select: { prerequisite: { select: { slug: true, title: true, status: true } } },
      },
      dependents: {
        select: { topic: { select: { slug: true, title: true, status: true } } },
      },
    },
  });
  if (!topic) return null;

  const content =
    topic.content && typeof topic.content === 'object' && !Array.isArray(topic.content)
      ? topic.content
      : {};
  const lesson = {
    title: topic.title,
    area: topic.area,
    level: topic.level,
    minutes: topic.minutes,
    summary: topic.summary,
    whyItMatters: content.whyItMatters ?? [],
    simple: content.simple ?? [],
    deep: content.deep ?? [],
    workedExample: content.workedExample ?? null,
    exercise: content.exercise ?? null,
    mistakes: content.mistakes ?? [],
    diagram: content.diagram ?? '',
    diagramCaption: content.diagramCaption ?? '',
    visualSteps: content.visualSteps ?? [],
    glossary: content.glossary ?? [],
    resources: content.resources ?? [],
  };
  const quiz = [...topic.questions]
    .sort((a, b) => compareQuestionIds(a.stableId, b.stableId))
    .map((question) => ({
      id: question.stableId,
      question: question.question,
      choices: Array.isArray(question.choices) ? question.choices : [],
      answer: question.answer,
      explanation: question.explanation,
    }));

  return {
    slug: topic.slug,
    status: topic.status,
    updatedAt: topic.updatedAt,
    publishedAt: topic.publishedAt,
    lesson,
    quiz,
    prerequisites: sortTopicsByOrder(
      topic.prerequisites.map((item) => item.prerequisite),
    ),
    dependents: sortTopicsByOrder(topic.dependents.map((item) => item.topic)),
  };
}

export async function getAttemptExportRows() {
  const rows = await prisma.testAttempt.findMany({
    where: { submittedAt: { not: null } },
    orderBy: { submittedAt: 'desc' },
    select: {
      score: true,
      passed: true,
      correctCount: true,
      totalCount: true,
      startedAt: true,
      submittedAt: true,
      user: { select: { email: true, name: true } },
      topic: { select: { slug: true, title: true } },
    },
  });
  return rows.map((row) => ({
    userEmail: row.user.email,
    userName: row.user.name ?? '',
    topicSlug: row.topic.slug,
    topicTitle: row.topic.title,
    score: row.score ?? '',
    passed: row.passed ?? null,
    correctCount: row.correctCount ?? '',
    totalCount: row.totalCount ?? '',
    startedAt: row.startedAt,
    submittedAt: row.submittedAt,
  }));
}
