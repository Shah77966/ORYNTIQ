export const TRACKS = [
  {
    id: 'start-from-zero',
    title: 'Start from zero',
    tagline: 'No coding or math background needed',
    description:
      'Begin with what AI is and how computers work, then build the math and Python foundations for machine learning.',
    before: 'Nothing. This track starts with the very basics and adds one small step at a time.',
    outcomes: [
      'Explain what AI, machine learning and generative AI mean in plain language',
      'Use files, the terminal, JSON and web APIs with confidence',
      'Understand the math, Python and machine learning ideas behind modern AI',
    ],
    topics: [
      'ai-literacy',
      'computer-basics',
      'math-basics',
      'python',
      'traditional-ai',
      'machine-learning',
    ],
  },
  {
    id: 'build-with-llms',
    title: 'Build with LLMs',
    tagline: 'From prompts to a working RAG app',
    description:
      'See how modern language models work, write reliable prompts, add retrieval and check your results before sharing them.',
    before:
      'Finish Start from zero, or be comfortable with Python and the basics of machine learning.',
    outcomes: [
      'Follow how text becomes tokens, embeddings and model predictions',
      'Write clear prompts and build a retrieval-augmented generation flow',
      'Evaluate answers and spot safety and quality risks',
    ],
    topics: [
      'neural-networks',
      'transformers',
      'llms',
      'prompting',
      'embeddings',
      'vector-databases',
      'rag',
      'evaluation',
      'safety',
    ],
  },
  {
    id: 'deploy-ai-safely',
    title: 'Deploy AI safely',
    tagline: 'Test, ship and monitor AI systems',
    description:
      'Turn a working prototype into a dependable service. Learn evaluation, safety, serving and operations in the right order.',
    before:
      'A basic understanding of how AI models are used, or finish Build with LLMs first.',
    outcomes: [
      'Measure quality with a repeatable evaluation plan',
      'Reduce safety, privacy and misuse risks before launch',
      'Serve models reliably and monitor them in production',
    ],
    topics: ['evaluation', 'safety', 'inference-deployment', 'mlops'],
  },
];

export function getTrack(id) {
  return TRACKS.find((track) => track.id === id) ?? null;
}

export function getTrackTopicSlugs(track, publishedSlugs = null) {
  if (!track) return [];
  if (!publishedSlugs) return [...track.topics];
  const available = publishedSlugs instanceof Set ? publishedSlugs : new Set(publishedSlugs);
  return track.topics.filter((slug) => available.has(slug));
}

export function computeTrackProgress(track, { completedSlugs = [], publishedSlugs = null } = {}) {
  const slugs = getTrackTopicSlugs(track, publishedSlugs);
  const completed = completedSlugs instanceof Set ? completedSlugs : new Set(completedSlugs);
  const completedCount = slugs.filter((slug) => completed.has(slug)).length;
  const total = slugs.length;
  const percent = total > 0 ? Math.round((completedCount / total) * 100) : 0;
  return {
    completedCount,
    total,
    percent,
    done: total > 0 && completedCount === total,
    nextSlug: slugs.find((slug) => !completed.has(slug)) ?? null,
  };
}
