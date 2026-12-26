import fs from 'node:fs';
import path from 'node:path';
import { goalsFileSchema, topicFileSchema, formatContentIssues } from './content-schema.js';
import { topicOrder, isKnownTopic, TOPIC_SEQUENCE } from './curriculum.js';
import { RoadmapError, validatePrerequisiteGraph } from './roadmap.js';

export function getContentDir() {
  return process.env.CONTENT_DIR ? path.resolve(process.env.CONTENT_DIR) : path.join(process.cwd(), 'content');
}

export function loadTopicFiles({ contentDir = getContentDir() } = {}) {
  const dir = path.join(contentDir, 'topics');
  let files = [];
  try {
    files = fs
      .readdirSync(dir)
      .filter((file) => file.endsWith('.json'))
      .sort();
  } catch {
    return {
      topics: [],
      errors: [
        {
          file: 'topics',
          issues: [{ path: '(dir)', message: `Topics directory is missing: ${dir}` }],
        },
      ],
    };
  }

  const topics = [];
  const errors = [];
  for (const file of files) {
    let raw;
    try {
      raw = JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8'));
    } catch (error) {
      errors.push({ file, issues: [{ path: '(json)', message: `Invalid JSON: ${error.message}` }] });
      continue;
    }
    const parsed = topicFileSchema.safeParse(raw);
    if (!parsed.success) {
      errors.push({ file, issues: formatContentIssues(parsed.error) });
      continue;
    }
    if (`${parsed.data.slug}.json` !== file) {
      errors.push({
        file,
        issues: [
          { path: 'slug', message: `Slug "${parsed.data.slug}" must match the file name "${file}".` },
        ],
      });
      continue;
    }
    if (!isKnownTopic(parsed.data.slug)) {
      errors.push({
        file,
        issues: [{ path: 'slug', message: `Slug "${parsed.data.slug}" is not in the curriculum list.` }],
      });
      continue;
    }
    topics.push(parsed.data);
  }
  return { topics, errors };
}

export function validateTopicSet(topics) {
  const errors = [];
  const seen = new Set();
  for (const topic of topics) {
    if (seen.has(topic.slug)) {
      errors.push({
        file: `${topic.slug}.json`,
        issues: [{ path: 'slug', message: 'Duplicate topic slug.' }],
      });
    }
    seen.add(topic.slug);
  }
  const graphTopics = topics.map((topic) => ({
    slug: topic.slug,
    prerequisites: topic.prerequisites,
    order: topicOrder(topic.slug),
  }));
  try {
    validatePrerequisiteGraph(graphTopics);
  } catch (error) {
    if (error instanceof RoadmapError) {
      errors.push({
        file: '(prerequisite graph)',
        issues: [{ path: 'prerequisites', message: error.message }],
      });
    } else {
      throw error;
    }
  }
  return errors;
}

export function loadGoals({ contentDir = getContentDir() } = {}) {
  const file = path.join(contentDir, 'goals.json');
  let raw;
  try {
    raw = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (error) {
    return {
      goals: [],
      errors: [{ file: 'goals.json', issues: [{ path: '(json)', message: `Cannot read goals.json: ${error.message}` }] }],
    };
  }
  const parsed = goalsFileSchema.safeParse(raw);
  if (!parsed.success) {
    return { goals: [], errors: [{ file: 'goals.json', issues: formatContentIssues(parsed.error) }] };
  }
  const errors = [];
  const ids = new Set();
  for (const goal of parsed.data.goals) {
    if (ids.has(goal.id)) {
      errors.push({ file: 'goals.json', issues: [{ path: 'goals', message: `Duplicate goal id "${goal.id}".` }] });
    }
    ids.add(goal.id);
    if (new Set(goal.topics).size !== goal.topics.length) {
      errors.push({ file: 'goals.json', issues: [{ path: `goals.${goal.id}`, message: 'Goal topics must be unique.' }] });
    }
  }
  return { goals: parsed.data.goals, errors };
}

export function summarizeContent(topics) {
  return {
    totalTopics: topics.length,
    expectedTopics: TOPIC_SEQUENCE.length,
    missingSlugs: TOPIC_SEQUENCE.filter((slug) => !topics.some((topic) => topic.slug === slug)),
    totalQuestions: topics.reduce((sum, topic) => sum + topic.quiz.length, 0),
    areas: [...new Set(topics.map((topic) => topic.area))],
  };
}
