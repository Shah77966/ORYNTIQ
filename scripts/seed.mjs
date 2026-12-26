import 'dotenv/config';
import { seedAdmin, seedTopics } from '../src/lib/seed.js';
import { prisma } from '../src/lib/db.js';
import { loadTopicFiles, validateTopicSet } from '../src/lib/content.js';

async function main() {
  const { topics, errors } = loadTopicFiles();
  const setErrors = [...errors, ...validateTopicSet(topics)];
  if (setErrors.length > 0) {
    for (const entry of setErrors) {
      console.error(JSON.stringify({ event: 'seed.content_invalid', file: entry.file, issues: entry.issues }));
    }
    throw new Error('Content failed validation. Fix the files before seeding.');
  }

  const email = process.env.ADMIN_EMAIL;
  const password = process.env.ADMIN_PASSWORD;
  const name = process.env.ADMIN_NAME;
  if (!email) throw new Error('ADMIN_EMAIL must be set to seed the first admin.');
  const admin = await seedAdmin({
    email,
    password,
    name,
    forceReset: process.env.ADMIN_FORCE_RESET === 'true',
  });
  console.log(JSON.stringify({ event: 'seed.admin', ...admin }));

  const summary = await seedTopics(topics);
  console.log(JSON.stringify({ event: 'seed.topics', ...summary }));
}

main()
  .catch((error) => {
    console.error(JSON.stringify({ event: 'seed.failed', message: error?.message }));
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
