import { describe, expect, it } from 'vitest';
import {
  signUpSchema,
  signInSchema,
  passwordSchema,
  emailSchema,
  heartbeatSchema,
  submitAnswersSchema,
  roadmapCreateSchema,
  disableLearnerSchema,
  bookmarkSchema,
  noteSchema,
  fieldErrors,
} from '../../src/lib/validation.js';

describe('emailSchema', () => {
  it('trims and lowercases a valid email', () => {
    expect(emailSchema.parse('  Learner@Example.COM ')).toBe('learner@example.com');
  });

  it('rejects malformed emails with a friendly message', () => {
    const result = emailSchema.safeParse('not-an-email');
    expect(result.success).toBe(false);
    expect(result.error.issues[0].message).toBe('Enter a valid email address.');
  });
});

describe('passwordSchema', () => {
  it('accepts a password with 10+ characters, a letter and a number', () => {
    expect(passwordSchema.safeParse('abcd123456').success).toBe(true);
  });

  it.each([
    ['short', 'abc123'],
    ['letters only', 'abcdefghijkl'],
    ['numbers only', '1234567890123'],
    ['too long', 'a1'.repeat(65)],
  ])('rejects %s passwords', (_label, value) => {
    expect(passwordSchema.safeParse(value).success).toBe(false);
  });
});

describe('signUpSchema', () => {
  it('turns an empty optional name into undefined', () => {
    const parsed = signUpSchema.parse({
      name: '   ',
      email: 'a@example.com',
      password: 'abcd123456',
    });
    expect(parsed.name).toBeUndefined();
  });

  it('keeps a trimmed name', () => {
    const parsed = signUpSchema.parse({
      name: '  Ada Lovelace ',
      email: 'a@example.com',
      password: 'abcd123456',
    });
    expect(parsed.name).toBe('Ada Lovelace');
  });

  it('reports field errors per input', () => {
    const result = signUpSchema.safeParse({ name: '', email: 'bad', password: 'short' });
    expect(result.success).toBe(false);
    const fields = fieldErrors(result.error);
    expect(Object.keys(fields).sort()).toEqual(['email', 'password']);
  });
});

describe('signInSchema', () => {
  it('normalizes the email and requires a password', () => {
    expect(signInSchema.parse({ email: 'A@B.CO', password: 'x' }).email).toBe('a@b.co');
    expect(signInSchema.safeParse({ email: 'a@b.co', password: '' }).success).toBe(false);
  });
});

describe('heartbeatSchema', () => {
  it('accepts 1 to 60 whole seconds', () => {
    expect(heartbeatSchema.safeParse({ slug: 'rag', seconds: 15 }).success).toBe(true);
    expect(heartbeatSchema.safeParse({ slug: 'rag', seconds: 60 }).success).toBe(true);
  });

  it.each([0, 61, 1.5, -3, '10'])('rejects seconds=%s', (seconds) => {
    expect(heartbeatSchema.safeParse({ slug: 'rag', seconds }).success).toBe(false);
  });

  it('rejects unsafe slugs', () => {
    expect(heartbeatSchema.safeParse({ slug: '../../etc', seconds: 5 }).success).toBe(false);
  });
});

describe('submitAnswersSchema', () => {
  it('allows null choices for "I do not know"', () => {
    const parsed = submitAnswersSchema.parse({
      answers: [
        { questionId: 'q1', choice: null },
        { questionId: 'q2', choice: 0 },
      ],
    });
    expect(parsed.answers).toHaveLength(2);
  });

  it('rejects negative or non-integer choices', () => {
    expect(
      submitAnswersSchema.safeParse({ answers: [{ questionId: 'q1', choice: -1 }] }).success,
    ).toBe(false);
    expect(
      submitAnswersSchema.safeParse({ answers: [{ questionId: 'q1', choice: 1.5 }] }).success,
    ).toBe(false);
  });

  it('requires at least one answer', () => {
    expect(submitAnswersSchema.safeParse({ answers: [] }).success).toBe(false);
  });
});

describe('roadmapCreateSchema and disableLearnerSchema', () => {
  it('accepts a goal id slug', () => {
    expect(roadmapCreateSchema.parse({ goalId: 'rag-app' }).goalId).toBe('rag-app');
    expect(roadmapCreateSchema.safeParse({ goalId: 'Bad Id!' }).success).toBe(false);
  });

  it('requires a boolean for disabled', () => {
    expect(disableLearnerSchema.safeParse({ disabled: true }).success).toBe(true);
    expect(disableLearnerSchema.safeParse({ disabled: 'yes' }).success).toBe(false);
  });
});

describe('bookmarkSchema and noteSchema', () => {
  it('requires a boolean bookmark state', () => {
    expect(bookmarkSchema.parse({ bookmarked: true }).bookmarked).toBe(true);
    expect(bookmarkSchema.safeParse({ bookmarked: false }).success).toBe(true);
    expect(bookmarkSchema.safeParse({ bookmarked: 'yes' }).success).toBe(false);
  });

  it('trims note text and allows an empty note to clear it', () => {
    expect(noteSchema.parse({ body: '  remember this  ' }).body).toBe('remember this');
    expect(noteSchema.parse({ body: '   ' }).body).toBe('');
  });

  it('rejects notes that are not text or exceed the limit', () => {
    expect(noteSchema.safeParse({ body: 42 }).success).toBe(false);
    expect(noteSchema.safeParse({ body: 'x'.repeat(5001) }).success).toBe(false);
    expect(noteSchema.safeParse({ body: 'x'.repeat(5000) }).success).toBe(true);
  });
});
