import { prisma } from '@/lib/db';
import { jsonResponse } from '@/lib/api';
import { logger } from '@/lib/logger';

export const dynamic = 'force-dynamic';

export async function GET() {
  const startedAt = Date.now();
  try {
    await prisma.$queryRaw`SELECT 1`;
    return jsonResponse({
      status: 'ok',
      db: 'up',
      latencyMs: Date.now() - startedAt,
      time: new Date().toISOString(),
      uptimeSeconds: Math.round(process.uptime()),
    });
  } catch (error) {
    logger.error('health.db_down', { message: error?.message });
    return jsonResponse(
      { status: 'error', db: 'down', time: new Date().toISOString() },
      { status: 503 },
    );
  }
}
