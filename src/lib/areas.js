export const AREAS = [
  {
    id: 'foundations',
    name: 'Foundations',
    description: 'Math and Python skills every AI learner needs.',
  },
  {
    id: 'classic-ai',
    name: 'Classic AI & ML',
    description: 'Search, logic, rules and the basics of machine learning.',
  },
  {
    id: 'deep-learning',
    name: 'Deep Learning',
    description: 'Neural networks, CNNs, RNNs and transformers.',
  },
  {
    id: 'llms',
    name: 'LLMs & Prompting',
    description: 'How large language models work and how to steer them.',
  },
  {
    id: 'vision-generative',
    name: 'Vision & Generative AI',
    description: 'Image models, vision-language models and diffusion.',
  },
  {
    id: 'retrieval-rag',
    name: 'Retrieval & RAG',
    description: 'Embeddings, vector databases and retrieval-augmented generation.',
  },
  {
    id: 'agents-tools',
    name: 'Agents & Tools',
    description: 'Tool use, MCP, agent loops, harnesses and orchestration.',
  },
  {
    id: 'production-safety',
    name: 'Production & Safety',
    description: 'Evaluation, deployment, MLOps and responsible AI.',
  },
];

export const AREA_IDS = AREAS.map((area) => area.id);

export function getArea(id) {
  return AREAS.find((area) => area.id === id) ?? null;
}

export function getAreaName(id) {
  return getArea(id)?.name ?? id;
}

export function getAreaOrder(id) {
  const index = AREAS.findIndex((area) => area.id === id);
  return index === -1 ? AREAS.length : index;
}
