import { route, parseJsonBody, validateBody, jsonResponse, ApiError, assertRateLimit } from '@/lib/api';
import { limiters, getClientIp } from '@/lib/rate-limit';
import { resetPasswordSchema } from '@/lib/validation';
import { hashPassword } from '@/lib/passwords';
import { prisma } from '@/lib/db';
import { logger } from '@/lib/logger';
import { hashResetToken } from '@/lib/reset-tokens';

const INVALID_TOKEN_MESSAGE = 'This reset link is invalid or has expired. Please request a new one.';

export async function POST(request) {
  return route(request, 'auth.reset_password', async () => {
    const ip = getClientIp(request);
    assertRateLimit(limiters.resetPassword, `reset:${ip}`);
    const { token, password } = validateBody(resetPasswordSchema, await parseJsonBody(request));
    const tokenHash = hashResetToken(token);
    const record = await prisma.passwordResetToken.findUnique({ where: { tokenHash } });
    const now = new Date();
    if (!record || record.usedAt || record.expiresAt <= now) {
      throw new ApiError(400, 'INVALID_TOKEN', INVALID_TOKEN_MESSAGE);
    }
    const user = await prisma.user.findUnique({ where: { id: record.userId } });
    if (!user || user.disabledAt) {
      throw new ApiError(400, 'INVALID_TOKEN', INVALID_TOKEN_MESSAGE);
    }
    const passwordHash = await hashPassword(password);
    await prisma.$transaction(async (tx) => {
      const claimed = await tx.passwordResetToken.updateMany({
        where: { id: record.id, usedAt: null },
        data: { usedAt: now },
      });
      if (claimed.count !== 1) {
        throw new ApiError(400, 'INVALID_TOKEN', INVALID_TOKEN_MESSAGE);
      }
      await tx.user.update({
        where: { id: user.id },
        data: { passwordHash, sessionVersion: { increment: 1 } },
      });
      await tx.passwordResetToken.updateMany({
        where: { userId: user.id, usedAt: null },
        data: { usedAt: now },
      });
    });
    logger.info('auth.password_reset', { userId: user.id });
    return jsonResponse({ ok: true });
  });
}
