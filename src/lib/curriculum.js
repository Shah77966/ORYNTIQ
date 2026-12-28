export const TOPIC_SEQUENCE = [
  'ai-literacy',
  'computer-basics',
  'math-basics',
  'python',
  'traditional-ai',
  'machine-learning',
  'neural-networks',
  'cnns',
  'rnn-lstm',
  'transformers',
  'llms',
  'prompting',
  'fine-tuning',
  'vision-models',
  'vlms',
  'diffusion',
  'embeddings',
  'vector-databases',
  'rag',
  'mcp',
  'tool-use',
  'agents',
  'agent-harness',
  'orchestration',
  'evaluation',
  'inference-deployment',
  'mlops',
  'safety',
];

export function topicOrder(slug) {
  const index = TOPIC_SEQUENCE.indexOf(slug);
  return index === -1 ? TOPIC_SEQUENCE.length : index;
}

export function isKnownTopic(slug) {
  return TOPIC_SEQUENCE.includes(slug);
}
