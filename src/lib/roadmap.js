export class RoadmapError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'RoadmapError';
    this.code = code;
  }
}

function indexTopics(topics) {
  const bySlug = new Map();
  for (const topic of topics) {
    if (bySlug.has(topic.slug)) {
      throw new RoadmapError('DUPLICATE_TOPIC', `Topic "${topic.slug}" appears more than once.`);
    }
    bySlug.set(topic.slug, {
      slug: topic.slug,
      prerequisites: topic.prerequisites ?? [],
      order: Number.isFinite(topic.order) ? topic.order : Number.MAX_SAFE_INTEGER,
    });
  }
  return bySlug;
}

function compareTopics(a, b) {
  if (a.order !== b.order) return a.order - b.order;
  return a.slug.localeCompare(b.slug);
}

export function findCycle(topics) {
  const bySlug = indexTopics(topics);
  const state = new Map();
  const path = [];

  function visit(slug) {
    const current = state.get(slug);
    if (current === 2) return null;
    if (current === 1) {
      const start = path.indexOf(slug);
      return [...path.slice(start), slug];
    }
    state.set(slug, 1);
    path.push(slug);
    for (const prerequisite of bySlug.get(slug).prerequisites) {
      if (!bySlug.has(prerequisite)) {
        throw new RoadmapError(
          'UNKNOWN_PREREQUISITE',
          `Topic "${slug}" lists an unknown prerequisite "${prerequisite}".`,
        );
      }
      const cycle = visit(prerequisite);
      if (cycle) return cycle;
    }
    path.pop();
    state.set(slug, 2);
    return null;
  }

  for (const slug of bySlug.keys()) {
    const cycle = visit(slug);
    if (cycle) return cycle;
  }
  return null;
}

export function validatePrerequisiteGraph(topics) {
  const bySlug = indexTopics(topics);
  for (const topic of bySlug.values()) {
    for (const prerequisite of topic.prerequisites) {
      if (prerequisite === topic.slug) {
        throw new RoadmapError('CYCLE', `Topic "${topic.slug}" cannot be its own prerequisite.`);
      }
      if (!bySlug.has(prerequisite)) {
        throw new RoadmapError(
          'UNKNOWN_PREREQUISITE',
          `Topic "${topic.slug}" lists an unknown prerequisite "${prerequisite}".`,
        );
      }
    }
  }
  const cycle = findCycle(topics);
  if (cycle) {
    throw new RoadmapError('CYCLE', `Circular prerequisites: ${cycle.join(' → ')}.`);
  }
  return true;
}

export function findPublishedDependents(topics, slug) {
  const dependentsByPrerequisite = new Map();
  for (const topic of topics) {
    for (const prerequisite of topic.prerequisites ?? []) {
      const list = dependentsByPrerequisite.get(prerequisite) ?? [];
      list.push(topic);
      dependentsByPrerequisite.set(prerequisite, list);
    }
  }
  const visited = new Set([slug]);
  const queue = [slug];
  while (queue.length > 0) {
    const current = queue.shift();
    for (const dependent of dependentsByPrerequisite.get(current) ?? []) {
      if (visited.has(dependent.slug)) continue;
      visited.add(dependent.slug);
      queue.push(dependent.slug);
    }
  }
  return topics.filter(
    (topic) => topic.slug !== slug && visited.has(topic.slug) && topic.status === 'PUBLISHED',
  );
}

export function collectRequiredTopics(topics, goalTopicSlugs) {
  const bySlug = indexTopics(topics);
  const needed = new Set();

  function add(slug) {
    if (needed.has(slug)) return;
    if (!bySlug.has(slug)) {
      throw new RoadmapError('UNKNOWN_TOPIC', `Unknown topic "${slug}".`);
    }
    needed.add(slug);
    for (const prerequisite of bySlug.get(slug).prerequisites) add(prerequisite);
  }

  for (const slug of goalTopicSlugs) add(slug);
  return needed;
}

export function buildRoadmapOrder(topics, goalTopicSlugs) {
  validatePrerequisiteGraph(topics);
  const bySlug = indexTopics(topics);
  const needed = collectRequiredTopics(topics, goalTopicSlugs);

  const indegree = new Map();
  const dependents = new Map();
  for (const slug of needed) {
    indegree.set(slug, 0);
    dependents.set(slug, []);
  }
  for (const slug of needed) {
    for (const prerequisite of bySlug.get(slug).prerequisites) {
      indegree.set(slug, indegree.get(slug) + 1);
      dependents.get(prerequisite).push(slug);
    }
  }

  const ready = [];
  for (const slug of needed) {
    if (indegree.get(slug) === 0) ready.push(bySlug.get(slug));
  }
  ready.sort(compareTopics);

  const ordered = [];
  while (ready.length > 0) {
    const current = ready.shift();
    ordered.push(current.slug);
    for (const dependent of dependents.get(current.slug)) {
      const remaining = indegree.get(dependent) - 1;
      indegree.set(dependent, remaining);
      if (remaining === 0) {
        const topic = bySlug.get(dependent);
        let index = ready.length;
        for (let i = 0; i < ready.length; i += 1) {
          if (compareTopics(topic, ready[i]) < 0) {
            index = i;
            break;
          }
        }
        ready.splice(index, 0, topic);
      }
    }
  }

  if (ordered.length !== needed.size) {
    const cycle = findCycle(topics);
    throw new RoadmapError(
      'CYCLE',
      cycle ? `Circular prerequisites: ${cycle.join(' → ')}.` : 'Circular prerequisites detected.',
    );
  }
  return ordered;
}

export function buildRoadmapPlan(topics, goalTopicSlugs = []) {
  const bySlug = indexTopics(topics);
  const skipped = [];
  const availableGoalTopics = [];
  for (const slug of goalTopicSlugs) {
    if (!bySlug.has(slug)) {
      skipped.push(slug);
      continue;
    }
    if (!availableGoalTopics.includes(slug)) availableGoalTopics.push(slug);
  }
  if (availableGoalTopics.length === 0) {
    throw new RoadmapError('GOAL_NOT_READY', 'This goal needs topics that are not published yet.');
  }
  const included = new Set();
  const visit = (slug) => {
    if (included.has(slug)) return;
    included.add(slug);
    for (const prerequisite of bySlug.get(slug).prerequisites) {
      if (bySlug.has(prerequisite)) visit(prerequisite);
    }
  };
  for (const slug of availableGoalTopics) visit(slug);
  const pruned = [...included].map((slug) => {
    const topic = bySlug.get(slug);
    return {
      slug,
      order: topic.order,
      prerequisites: topic.prerequisites.filter((prerequisite) => included.has(prerequisite)),
    };
  });
  const ordered = buildRoadmapOrder(pruned, availableGoalTopics);
  return { ordered, skipped };
}

export function computeRoadmapProgress(orderedSlugs, completedSlugs) {
  const completed = completedSlugs instanceof Set ? completedSlugs : new Set(completedSlugs);
  const total = orderedSlugs.length;
  let completedCount = 0;
  let nextSlug = null;
  for (const slug of orderedSlugs) {
    if (completed.has(slug)) completedCount += 1;
    else if (nextSlug === null) nextSlug = slug;
  }
  const percent = total === 0 ? 0 : Math.round((completedCount / total) * 100);
  return {
    completed: completedCount,
    total,
    percent,
    nextSlug,
    done: total > 0 && completedCount === total,
  };
}
