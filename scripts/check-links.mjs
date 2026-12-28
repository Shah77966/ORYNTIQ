import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadTopicFiles } from '../src/lib/content.js';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
process.env.CONTENT_DIR = process.env.CONTENT_DIR || path.join(root, 'content');

const USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const TIMEOUT_MS = 25000;

const { topics: allTopics, errors } = loadTopicFiles();
if (errors.length > 0) {
  for (const entry of errors) {
    console.error(`[invalid] ${entry.file}: ${entry.issues.map((i) => i.message).join('; ')}`);
  }
  process.exit(1);
}

const requested = process.argv.slice(2).filter((arg) => !arg.startsWith('-'));
const unknown = requested.filter((slug) => !allTopics.some((topic) => topic.slug === slug));
if (unknown.length > 0) {
  console.error(`Unknown topic slug(s): ${unknown.join(', ')}`);
  process.exit(1);
}
const topics =
  requested.length > 0 ? allTopics.filter((topic) => requested.includes(topic.slug)) : allTopics;

const seen = new Map();
for (const topic of topics) {
  for (const resource of topic.resources) {
    if (!seen.has(resource.url)) seen.set(resource.url, []);
    seen.get(resource.url).push(topic.slug);
  }
}

async function checkUrl(url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(url, {
      method: 'GET',
      redirect: 'follow',
      signal: controller.signal,
      headers: { 'user-agent': USER_AGENT, accept: 'text/html,application/xhtml+xml,*/*;q=0.8' },
    });
    return { url, ok: response.ok, status: response.status };
  } catch (error) {
    return { url, ok: false, status: 0, error: error?.name === 'AbortError' ? 'timeout' : error?.message || 'fetch failed' };
  } finally {
    clearTimeout(timer);
  }
}

const urls = [...seen.keys()];
const results = [];
const queue = [...urls];
async function worker() {
  while (queue.length > 0) {
    const url = queue.shift();
    const result = await checkUrl(url);
    results.push(result);
    const mark = result.ok ? 'ok ' : 'BAD';
    console.log(`${mark} ${result.status || '-'} ${url}`);
  }
}
await Promise.all(Array.from({ length: 4 }, worker));

const broken = results.filter((result) => !result.ok);
for (const entry of broken) {
  console.error(`\nBroken link in: ${seen.get(entry.url).join(', ')}`);
  console.error(`  ${entry.url} -> ${entry.error || entry.status}`);
}
console.log(`\nChecked ${results.length} unique links: ${results.length - broken.length} ok, ${broken.length} broken.`);
if (broken.length > 0) process.exit(1);
