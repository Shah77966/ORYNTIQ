import { z } from 'zod';
import {
  MAX_VISUAL_STEPS,
  READ_SECTION_IDS,
  clampVisualStep,
} from './lesson-page.js';
import { NOTE_MAX_LENGTH, normalizeNoteBody } from './study-tools.js';

export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const emailSchema = z.preprocess(
  (value) => (typeof value === 'string' ? value.trim().toLowerCase() : value),
  z
    .email({ error: 'Enter a valid email address.' })
    .max(254, { error: 'Email address is too long.' }),
);

export const passwordSchema = z
  .string({ error: 'Enter a password.' })
  .min(10, { error: 'Use at least 10 characters.' })
  .max(128, { error: 'Use 128 characters or fewer.' })
  .regex(/[A-Za-z]/, { error: 'Include at least one letter.' })
  .regex(/[0-9]/, { error: 'Include at least one number.' });

const optionalName = z.preprocess(
  (value) => {
    if (typeof value !== 'string') return value;
    const trimmed = value.trim();
    return trimmed === '' ? undefined : trimmed;
  },
  z
    .string({ error: 'Name must be text.' })
    .max(80, { error: 'Use 80 characters or fewer.' })
    .optional(),
);

export const signUpSchema = z.object({
  name: optionalName,
  email: emailSchema,
  password: passwordSchema,
});

export const signInSchema = z.object({
  email: emailSchema,
  password: z.string().min(1).max(128),
});

export const forgotPasswordSchema = z.object({
  email: emailSchema,
});

export const resetPasswordSchema = z.object({
  token: z
    .string({ error: 'Reset link is invalid.' })
    .min(20, { error: 'Reset link is invalid.' })
    .max(200, { error: 'Reset link is invalid.' }),
  password: passwordSchema,
});

export const slugSchema = z
  .string()
  .regex(SLUG_PATTERN, { error: 'Invalid identifier.' })
  .max(80);

export const heartbeatSchema = z.object({
  slug: slugSchema,
  seconds: z
    .number({ error: 'Seconds must be a number.' })
    .int({ error: 'Seconds must be a whole number.' })
    .min(1, { error: 'Seconds must be at least 1.' })
    .max(60, { error: 'Seconds must be at most 60.' }),
});

export const answerSchema = z.object({
  questionId: z.string().min(1).max(120),
  choice: z
    .number({ error: 'Choice must be a number.' })
    .int({ error: 'Choice must be a whole number.' })
    .min(0, { error: 'Choice is out of range.' })
    .max(9, { error: 'Choice is out of range.' })
    .nullable(),
});

export const practiceAnswerSchema = z.object({
  questionId: z
    .string({ error: 'Question is required.' })
    .min(1, { error: 'Question is required.' })
    .max(120, { error: 'Question is not valid.' }),
  choice: z
    .number({ error: 'Choose an answer.' })
    .int({ error: 'Choose an answer.' })
    .min(0, { error: 'Choice is out of range.' })
    .max(9, { error: 'Choice is out of range.' }),
});

export const submitAnswersSchema = z.object({
  answers: z
    .array(answerSchema, { error: 'Answers are required.' })
    .min(1, { error: 'Answer at least one question.' })
    .max(60, { error: 'Too many answers.' }),
});

export const roadmapCreateSchema = z.object({
  goalId: z
    .string({ error: 'Choose a goal.' })
    .min(1, { error: 'Choose a goal.' })
    .max(80, { error: 'Goal is not valid.' })
    .regex(SLUG_PATTERN, { error: 'Goal is not valid.' }),
});

export const roadmapUpdateSchema = z.object({
  isPublic: z.boolean({ error: 'Value must be true or false.' }),
});

export const disableLearnerSchema = z.object({
  disabled: z.boolean({ error: 'Value must be true or false.' }),
});

export const bookmarkSchema = z.object({
  bookmarked: z.boolean({ error: 'Bookmark state must be true or false.' }),
});

export const noteSchema = z.object({
  body: z.preprocess(
    (value) => (typeof value === 'string' ? normalizeNoteBody(value) : value),
    z
      .string({ error: 'Note must be text.' })
      .max(NOTE_MAX_LENGTH, { error: `Use ${NOTE_MAX_LENGTH} characters or fewer.` }),
  ),
});

const visualStepSchema = z.preprocess(
  (value) => {
    if (value === undefined) return 0;
    if (typeof value === 'number' && Number.isFinite(value)) return clampVisualStep(value);
    return value;
  },
  z
    .number({ error: 'Visual step must be a number.' })
    .int({ error: 'Visual step must be a whole number.' })
    .min(0, { error: 'Visual step is out of range.' })
    .max(MAX_VISUAL_STEPS, { error: 'Visual step is out of range.' }),
);

export const lessonResumeSchema = z.discriminatedUnion(
  'mode',
  [
    z.object({
      mode: z.literal('read', { error: 'Choose a lesson view.' }),
      section: z.enum(READ_SECTION_IDS, { error: 'Choose a valid lesson section.' }),
    }),
    z.object({
      mode: z.literal('visual', { error: 'Choose a lesson view.' }),
      visualStep: visualStepSchema,
    }),
  ],
  { error: 'Choose a lesson view.' },
);

export function fieldErrors(error) {
  const fields = {};
  for (const issue of error.issues ?? []) {
    const key = issue.path.length > 0 ? issue.path.join('.') : '_form';
    if (!fields[key]) fields[key] = issue.message;
  }
  return fields;
}
