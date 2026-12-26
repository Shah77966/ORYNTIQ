import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadTopicFiles, validateTopicSet, loadGoals, summarizeContent } from '../src/lib/content.js';
import { countWords } from '../src/lib/word-count.js';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
process.env.CONTENT_DIR = process.env.CONTENT_DIR || path.join(root, 'content');
const requireComplete = process.argv.includes('--require-complete');

const { topics, errors } = loadTopicFiles();
const setErrors = validateTopicSet(topics);
const { goals, errors: goalErrors } = loadGoals();

let failed = errors.length + setErrors.length + goalErrors.length > 0;

for (const entry of [...errors, ...setErrors, ...goalErrors]) {
  failed = true;
  console.error(`\n[invalid] ${entry.file}`);
  for (const issue of entry.issues) {
    console.error(`  - ${issue.path}: ${issue.message}`);
  }
}

const summary = summarizeContent(topics);
const existing = new Set(topics.map((topic) => topic.slug));
const missingGoalTopics = [];
for (const goal of goals) {
  for (const slug of goal.topics) {
    if (!existing.has(slug) && !missingGoalTopics.includes(slug)) missingGoalTopics.push(slug);
  }
}

console.log('\nContent summary');
for (const topic of topics) {
  const words = countWords([...topic.whyItMatters, ...topic.simple, ...topic.deep].join(' '));
  console.log(
    `  - ${topic.slug} (${topic.area}) ${words} words, ${topic.quiz.length} questions, ${topic.resources.length} resources, prereqs: ${topic.prerequisites.join(', ') || 'none'}`,
  );
}
console.log(
  `\nTopics: ${summary.totalTopics}/${summary.expectedTopics}, questions: ${summary.totalQuestions}, goals: ${goals.length}`,
);

if (missingGoalTopics.length > 0) {
  const message = `Goals reference topics that have no content file yet: ${missingGoalTopics.join(', ')}`;
  if (requireComplete) {
    failed = true;
    console.error(`\n[missing] ${message}`);
  } else {
    console.warn(`\n[note] ${message}`);
  }
}
if (requireComplete && summary.missingSlugs.length > 0) {
  failed = true;
  console.error(`\n[missing] Curriculum topics without a content file: ${summary.missingSlugs.join(', ')}`);
}

if (failed) {
  console.error('\nContent check failed.');
  process.exit(1);
}
console.log('\nContent check passed.');
