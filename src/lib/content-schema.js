import { z } from 'zod';
import { AREA_IDS } from './areas.js';
import { countWords } from './word-count.js';
import { SLUG_PATTERN } from './validation.js';

export const MIN_LESSON_WORDS = 1200;
export const MIN_QUIZ_QUESTIONS = 10;
export const MIN_RESOURCES = 3;
export const MAX_RESOURCES = 6;

export const LEVELS = ['beginner', 'intermediate', 'advanced'];
export const RESOURCE_TYPES = ['docs', 'tutorial', 'course', 'article', 'video', 'book', 'paper', 'tool'];
export const CODE_LANGUAGES = ['python', 'javascript', 'bash', 'json', 'text', 'sql', 'markdown', 'yaml'];

const slugSchema = z
  .string({ error: 'Use a lowercase slug.' })
  .regex(SLUG_PATTERN, { error: 'Use lowercase letters, numbers and single hyphens.' })
  .max(80);

export const codeBlockSchema = z.object({
  language: z.enum(CODE_LANGUAGES, { error: 'Unsupported code language.' }).default('text'),
  content: z
    .string({ error: 'Code is required.' })
    .min(1, { error: 'Code is required.' })
    .max(9000, { error: 'Code block is too long.' }),
});

export const workedExampleSchema = z.object({
  title: z.string().min(5, { error: 'Add a title.' }).max(160),
  scenario: z.string().min(30, { error: 'Describe the scenario in a few sentences.' }).max(2500),
  steps: z
    .array(z.string().min(15, { error: 'Each step needs a full sentence.' }).max(900))
    .min(2, { error: 'Add at least two steps.' })
    .max(10),
  code: codeBlockSchema.optional(),
  result: z.string().min(20, { error: 'Explain the result.' }).max(2500),
});

export const exerciseSchema = z.object({
  prompt: z.string().min(30, { error: 'Describe the exercise.' }).max(2500),
  starterCode: codeBlockSchema.optional(),
  hints: z
    .array(z.string().min(10, { error: 'Each hint needs a full sentence.' }).max(500))
    .min(1, { error: 'Add at least one hint.' })
    .max(5),
  solution: z.string().min(30, { error: 'Explain the solution.' }).max(5000),
});

export const visualStepSchema = z.object({
  title: z.string().min(3, { error: 'Add a step title.' }).max(140),
  description: z.string().min(20, { error: 'Describe what the diagram shows.' }).max(1500),
  diagram: z
    .string()
    .min(15, { error: 'Add a Mermaid diagram.' })
    .max(4000)
    .refine((value) => value.trim().length > 0, { error: 'Add a Mermaid diagram.' }),
});

export const glossaryTermSchema = z.object({
  term: z.string().min(2, { error: 'Add the term.' }).max(100),
  definition: z.string().min(15, { error: 'Explain the term in simple words.' }).max(600),
});

export const resourceSchema = z.object({
  title: z.string().min(3, { error: 'Add a title.' }).max(200),
  url: z
    .url({ error: 'Resource URL must be a valid URL.' })
    .refine((value) => value.startsWith('https://'), {
      error: 'Resource URLs must use HTTPS.',
    })
    .max(500),
  type: z.enum(RESOURCE_TYPES, { error: 'Pick a valid resource type.' }),
  note: z.string().min(10, { error: 'Add a short note about why this resource helps.' }).max(300),
});

export const quizQuestionSchema = z
  .object({
    id: z
      .string()
      .regex(SLUG_PATTERN, { error: 'Question id must be a slug.' })
      .max(80),
    question: z.string().min(10, { error: 'Write the question.' }).max(700),
    choices: z
      .array(z.string().min(1, { error: 'Choices cannot be empty.' }).max(300))
      .min(3, { error: 'Add at least three choices.' })
      .max(5, { error: 'Add at most five choices.' }),
    answer: z.number().int().min(0),
    explanation: z.string().min(20, { error: 'Explain why the answer is right.' }).max(1200),
  })
  .superRefine((question, ctx) => {
    if (question.answer >= question.choices.length) {
      ctx.addIssue({
        code: 'custom',
        path: ['answer'],
        message: 'answer must point at one of the choices.',
      });
    }
    const normalized = question.choices.map((choice) => choice.trim().toLowerCase());
    const unique = new Set(normalized);
    if (unique.size !== normalized.length) {
      ctx.addIssue({
        code: 'custom',
        path: ['choices'],
        message: 'Choices must be different from each other.',
      });
    }
  });

const lessonFields = {
  title: z.string().min(3, { error: 'Add a title.' }).max(140),
  area: z.enum(AREA_IDS, { error: 'Pick a valid area.' }),
  level: z.enum(LEVELS, { error: 'Pick a valid level.' }),
  minutes: z
    .number({ error: 'Minutes must be a number.' })
    .int({ error: 'Minutes must be a whole number.' })
    .min(5, { error: 'Use at least 5 minutes.' })
    .max(180, { error: 'Use at most 180 minutes.' }),
  summary: z.string().min(30, { error: 'Write a short summary.' }).max(320),
  whyItMatters: z
    .array(z.string().min(20, { error: 'Each paragraph needs a full sentence.' }).max(1800))
    .min(1, { error: 'Add at least one paragraph.' })
    .max(6),
  simple: z
    .array(z.string().min(20, { error: 'Each paragraph needs a full sentence.' }).max(3000))
    .min(2, { error: 'Add at least two simple explanation paragraphs.' })
    .max(14),
  deep: z
    .array(z.string().min(20, { error: 'Each block needs a full sentence.' }).max(7000))
    .min(2, { error: 'Add at least two deep explanation blocks.' })
    .max(20),
  workedExample: workedExampleSchema,
  exercise: exerciseSchema,
  mistakes: z
    .array(z.string().min(15, { error: 'Each mistake needs a full sentence.' }).max(600))
    .min(4, { error: 'List at least four common mistakes.' })
    .max(8),
  diagram: z.string().min(15, { error: 'Add a Mermaid diagram.' }).max(5000),
  diagramCaption: z.string().min(10, { error: 'Add a caption for the diagram.' }).max(400),
  visualSteps: z
    .array(visualStepSchema)
    .min(1, { error: 'Add at least one visual step.' })
    .max(6),
  glossary: z
    .array(glossaryTermSchema)
    .min(5, { error: 'Add at least five glossary terms.' })
    .max(40),
  resources: z
    .array(resourceSchema)
    .min(MIN_RESOURCES, { error: `Add at least ${MIN_RESOURCES} resources.` })
    .max(MAX_RESOURCES, { error: `Add at most ${MAX_RESOURCES} resources.` }),
};

export const lessonContentSchema = z.object(lessonFields).superRefine((value, ctx) => {
  const words = countWords([...value.whyItMatters, ...value.simple, ...value.deep].join(' '));
  if (words < MIN_LESSON_WORDS) {
    ctx.addIssue({
      code: 'custom',
      path: ['deep'],
      message: `whyItMatters + simple + deep need at least ${MIN_LESSON_WORDS} words (found ${words}).`,
    });
  }
});

export const topicFileSchema = z
  .object({
    slug: slugSchema,
    ...lessonFields,
    prerequisites: z
      .array(slugSchema)
      .max(10, { error: 'List at most ten prerequisites.' })
      .default([]),
    quiz: z
      .array(quizQuestionSchema)
      .min(MIN_QUIZ_QUESTIONS, { error: `Add at least ${MIN_QUIZ_QUESTIONS} quiz questions.` })
      .max(30, { error: 'Add at most thirty quiz questions.' }),
  })
  .superRefine((topic, ctx) => {
    const totalWords = countWords([...topic.whyItMatters, ...topic.simple, ...topic.deep].join(' '));
    if (totalWords < MIN_LESSON_WORDS) {
      ctx.addIssue({
        code: 'custom',
        path: ['deep'],
        message: `whyItMatters + simple + deep need at least ${MIN_LESSON_WORDS} words (found ${totalWords}).`,
      });
    }
    if (new Set(topic.prerequisites).size !== topic.prerequisites.length) {
      ctx.addIssue({
        code: 'custom',
        path: ['prerequisites'],
        message: 'Prerequisites must be unique.',
      });
    }
    if (topic.prerequisites.includes(topic.slug)) {
      ctx.addIssue({
        code: 'custom',
        path: ['prerequisites'],
        message: 'A topic cannot be its own prerequisite.',
      });
    }
    const quizIds = topic.quiz.map((question) => question.id);
    if (new Set(quizIds).size !== quizIds.length) {
      ctx.addIssue({
        code: 'custom',
        path: ['quiz'],
        message: 'Quiz question ids must be unique inside a topic.',
      });
    }
    const diagram = topic.visualSteps.map((step) => step.diagram);
    if (diagram.some((value) => value.trim().length < 15)) {
      ctx.addIssue({
        code: 'custom',
        path: ['visualSteps'],
        message: 'Every visual step needs a diagram.',
      });
    }
  });

export const goalSchema = z.object({
  id: slugSchema,
  title: z.string().min(3, { error: 'Add a goal title.' }).max(120),
  description: z.string().min(20, { error: 'Describe the goal.' }).max(400),
  topics: z
    .array(slugSchema)
    .min(1, { error: 'Pick at least one topic.' })
    .max(12, { error: 'Pick at most twelve topics.' }),
});

export const goalsFileSchema = z.object({
  goals: z.array(goalSchema).min(1).max(20),
});

export const adminLessonSchema = z
  .object({
    title: lessonFields.title,
    area: lessonFields.area,
    level: lessonFields.level,
    minutes: lessonFields.minutes,
    summary: lessonFields.summary,
    whyItMatters: lessonFields.whyItMatters,
    simple: lessonFields.simple,
    deep: lessonFields.deep,
    workedExample: lessonFields.workedExample,
    exercise: lessonFields.exercise,
    mistakes: lessonFields.mistakes,
    diagram: lessonFields.diagram,
    diagramCaption: lessonFields.diagramCaption,
    visualSteps: lessonFields.visualSteps,
    glossary: lessonFields.glossary,
    resources: lessonFields.resources,
    quiz: z
      .array(quizQuestionSchema)
      .min(MIN_QUIZ_QUESTIONS, { error: `Keep at least ${MIN_QUIZ_QUESTIONS} quiz questions.` })
      .max(40),
    status: z.enum(['DRAFT', 'PUBLISHED']).optional(),
  })
  .superRefine((value, ctx) => {
    const words = countWords([...value.whyItMatters, ...value.simple, ...value.deep].join(' '));
    if (words < MIN_LESSON_WORDS) {
      ctx.addIssue({
        code: 'custom',
        path: ['deep'],
        message: `whyItMatters + simple + deep need at least ${MIN_LESSON_WORDS} words (found ${words}).`,
      });
    }
    const quizIds = value.quiz.map((question) => question.id);
    if (new Set(quizIds).size !== quizIds.length) {
      ctx.addIssue({
        code: 'custom',
        path: ['quiz'],
        message: 'Quiz question ids must be unique.',
      });
    }
  });

export function formatContentIssues(error) {
  return (error.issues ?? []).map((issue) => ({
    path: issue.path.join('.') || '(root)',
    message: issue.message,
  }));
}

const LESSON_CONTENT_KEYS = [
  'title',
  'area',
  'level',
  'minutes',
  'summary',
  'whyItMatters',
  'simple',
  'deep',
  'workedExample',
  'exercise',
  'mistakes',
  'diagram',
  'diagramCaption',
  'visualSteps',
  'glossary',
  'resources',
];

export function buildLessonContent(data) {
  const content = {};
  for (const key of LESSON_CONTENT_KEYS) content[key] = data[key];
  return content;
}
