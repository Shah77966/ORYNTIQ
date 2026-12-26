import 'dotenv/config';
import { seedAdmin } from '../src/lib/seed.js';
import { prisma } from '../src/lib/db.js';

async function main() {
  const email = process.env.ADMIN_EMAIL;
  const password = process.env.ADMIN_PASSWORD;
  const name = process.env.ADMIN_NAME;
  if (!email) throw new Error('ADMIN_EMAIL must be set to seed the first admin.');
  const result = await seedAdmin({
    email,
    password,
    name,
    forceReset: process.env.ADMIN_FORCE_RESET === 'true',
  });
  console.log(JSON.stringify({ event: 'seed.admin', ...result }));
}

main()
  .catch((error) => {
    console.error(JSON.stringify({ event: 'seed.failed', message: error?.message }));
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
