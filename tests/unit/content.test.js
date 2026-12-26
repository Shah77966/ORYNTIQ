import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  MIN_LESSON_WORDS,
  goalsFileSchema,
  lessonContentSchema,
  topicFileSchema,
} from '../../src/lib/content-schema.js';
import { loadGoals, loadTopicFiles, validateTopicSet } from '../../src/lib/content.js';
import { countWords } from '../../src/lib/word-count.js';

const contentDir = path.join(process.cwd(), 'content');
const samplePath = path.join(contentDir, 'topics', 'math-basics.json');
const sample = JSON.parse(fs.readFileSync(samplePath, 'utf8'));

function cloneSample() {
  return JSON.parse(JSON.stringify(sample));
}

describe('countWords', () => {
  it('counts words and ignores fenced code blocks', () => {
    const text = 'one two three\n\n```python\nprint("many many many words")\n```\n\nfour five';
    expect(countWords(text)).toBe(5);
  });

  it('returns 0 for non-strings', () => {
    expect(countWords(null)).toBe(0);
    expect(countWords(undefined)).toBe(0);
  });
});

describe('topicFileSchema', () => {
  it('accepts the sample topics', () => {
    expect(topicFileSchema.safeParse(cloneSample()).success).toBe(true);
  });

  it('requires enough lesson words', () => {
    const topic = cloneSample();
    topic.whyItMatters = ['Short words only.'];
    topic.simple = ['A short simple line.', 'Another short simple line.'];
    topic.deep = ['A short deep block.', 'Another short deep block.'];
    const result = topicFileSchema.safeParse(topic);
    expect(result.success).toBe(false);
    const messages = result.error.issues.map((issue) => issue.message).join(' ');
    expect(messages).toContain(String(MIN_LESSON_WORDS));
  });

  it('rejects duplicate quiz choices', () => {
    const topic = cloneSample();
    topic.quiz[0].choices[1] = topic.quiz[0].choices[0];
    const result = topicFileSchema.safeParse(topic);
    expect(result.success).toBe(false);
    expect(result.error.issues.some((issue) => issue.path.includes('choices'))).toBe(true);
  });

  it('rejects an answer index outside the choices', () => {
    const topic = cloneSample();
    topic.quiz[0].answer = 9;
    const result = topicFileSchema.safeParse(topic);
    expect(result.success).toBe(false);
    expect(result.error.issues.some((issue) => issue.path.includes('answer'))).toBe(true);
  });

  it('rejects non-https resource links', () => {
    const topic = cloneSample();
    topic.resources[0].url = 'http://example.com/learn';
    expect(topicFileSchema.safeParse(topic).success).toBe(false);
  });

  it('requires at least ten quiz questions', () => {
    const topic = cloneSample();
    topic.quiz = topic.quiz.slice(0, 9);
    expect(topicFileSchema.safeParse(topic).success).toBe(false);
  });

  it('requires at least four mistakes and five glossary terms', () => {
    const fewMistakes = cloneSample();
    fewMistakes.mistakes = fewMistakes.mistakes.slice(0, 3);
    expect(topicFileSchema.safeParse(fewMistakes).success).toBe(false);

    const fewTerms = cloneSample();
    fewTerms.glossary = fewTerms.glossary.slice(0, 4);
    expect(topicFileSchema.safeParse(fewTerms).success).toBe(false);
  });

  it('requires visual steps with diagrams and 3 to 6 resources', () => {
    const noSteps = cloneSample();
    noSteps.visualSteps = [];
    expect(topicFileSchema.safeParse(noSteps).success).toBe(false);

    const tooMany = cloneSample();
    tooMany.resources = Array.from({ length: 7 }, (_, index) => ({
      ...tooMany.resources[0],
      url: `https://example.com/resource-${index}`,
    }));
    expect(topicFileSchema.safeParse(tooMany).success).toBe(false);
  });
});

describe('lessonContentSchema', () => {
  it('accepts seeded lesson content', () => {
    const { slug: _slug, prerequisites: _prereqs, quiz: _quiz, ...lesson } = sample;
    expect(lessonContentSchema.safeParse(lesson).success).toBe(true);
  });
});

describe('content directory', () => {
  it('loads the sample topics without errors', () => {
    const { topics, errors } = loadTopicFiles({ contentDir });
    expect(errors).toEqual([]);
    const slugs = topics.map((topic) => topic.slug);
    expect(slugs).toEqual(expect.arrayContaining(['math-basics', 'python', 'machine-learning']));
    expect(validateTopicSet(topics)).toEqual([]);
  });

  it('loads goals with unique ids and known topics', () => {
    const { goals, errors } = loadGoals({ contentDir });
    expect(errors).toEqual([]);
    expect(goals.length).toBeGreaterThan(0);
    expect(goalsFileSchema.safeParse({ goals }).success).toBe(true);
  });
});
