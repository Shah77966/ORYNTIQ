export const READ_SECTIONS = [
  { id: 'why-it-matters', label: 'Why it matters' },
  { id: 'simple-explanation', label: 'Simple explanation' },
  { id: 'go-deeper', label: 'Go deeper' },
  { id: 'diagram', label: 'Diagram' },
  { id: 'worked-example', label: 'Worked example' },
  { id: 'try-it', label: 'Try it yourself' },
  { id: 'common-mistakes', label: 'Common mistakes' },
  { id: 'glossary', label: 'Glossary' },
  { id: 'resources', label: 'Resources' },
];

export const READ_SECTION_IDS = READ_SECTIONS.map((section) => section.id);
export const VISUAL_SECTION_ID = 'visual-mode';
export const MAX_VISUAL_STEPS = 50;

export function clampVisualStep(value, totalSteps = null) {
  const numeric = typeof value === 'number' && Number.isFinite(value) ? Math.trunc(value) : 0;
  let max = MAX_VISUAL_STEPS;
  if (Number.isFinite(totalSteps)) {
    max = totalSteps > 0 ? Math.min(MAX_VISUAL_STEPS, Math.trunc(totalSteps) - 1) : 0;
  }
  return Math.min(Math.max(0, numeric), max);
}

export function describeLessonResume(progress, { visualTotal = null } = {}) {
  if (!progress?.lastPositionAt) return null;
  const storedVisualStep = clampVisualStep(progress.lastVisualStep ?? 0);

  if (progress.lastMode === 'visual') {
    const total = Number.isInteger(visualTotal) && visualTotal > 0 ? visualTotal : null;
    const visualStep =
      total !== null ? clampVisualStep(storedVisualStep, total) : storedVisualStep;
    const stepNumber = visualStep + 1;
    return {
      mode: 'visual',
      section: VISUAL_SECTION_ID,
      visualStep,
      label:
        total !== null
          ? `Visual mode, step ${stepNumber} of ${total}`
          : `Visual mode, step ${stepNumber}`,
      percent: total !== null ? Math.round((stepNumber / total) * 100) : null,
    };
  }

  if (progress.lastMode === 'read') {
    const sectionIndex = READ_SECTIONS.findIndex((section) => section.id === progress.lastSection);
    if (sectionIndex < 0) return null;
    const section = READ_SECTIONS[sectionIndex];
    return {
      mode: 'read',
      section: section.id,
      visualStep: storedVisualStep,
      label: section.label,
      percent: Math.round(((sectionIndex + 1) / READ_SECTIONS.length) * 100),
    };
  }

  return null;
}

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
