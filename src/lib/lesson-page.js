export function getLessonPosition(orderedTopics, slug) {
  const index = orderedTopics.findIndex((item) => item.slug === slug);
  if (index < 0) {
    return {
      index: -1,
      position: null,
      total: orderedTopics.length,
      previousTopic: null,
      nextTopic: null,
    };
  }

  return {
    index,
    position: index + 1,
    total: orderedTopics.length,
    previousTopic: index > 0 ? orderedTopics[index - 1] : null,
    nextTopic: index < orderedTopics.length - 1 ? orderedTopics[index + 1] : null,
  };
}

export function buildPrerequisiteCards(prerequisites, completedSlugs) {
  const completed = completedSlugs instanceof Set ? completedSlugs : new Set(completedSlugs ?? []);
  const cards = prerequisites.map((item) => ({
    ...item,
    completed: completed.has(item.slug),
  }));

  return {
    cards,
    completedCount: cards.filter((item) => item.completed).length,
  };
}
