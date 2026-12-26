import { route, parseJsonBody, validateBody, jsonResponse } from '@/lib/api';
import { limiters, getClientIp } from '@/lib/rate-limit';
import { forgotPasswordSchema } from '@/lib/validation';
import { prisma } from '@/lib/db';
import { logger } from '@/lib/logger';
import { sendPasswordResetEmail } from '@/lib/email';
import { hashResetToken, createRawResetToken, RESET_TOKEN_TTL_MS } from '@/lib/reset-tokens';

export async function POST(request) {
  return route(request, 'auth.forgot_password', async () => {
    const ip = getClientIp(request);
    const limit = limiters.forgotPassword.check(`forgot:${ip}`);
    if (!limit.allowed) {
      return jsonResponse({ ok: true });
    }
    const { email } = validateBody(forgotPasswordSchema, await parseJsonBody(request));
    const user = await prisma.user.findUnique({ where: { email } });
    if (user && !user.disabledAt) {
      const rawToken = createRawResetToken();
      const tokenHash = hashResetToken(rawToken);
      const expiresAt = new Date(Date.now() + RESET_TOKEN_TTL_MS);
      await prisma.$transaction([
        prisma.passwordResetToken.deleteMany({ where: { userId: user.id, usedAt: null } }),
        prisma.passwordResetToken.create({
          data: { userId: user.id, tokenHash, expiresAt },
        }),
      ]);
      const baseUrl = (process.env.APP_URL || new URL(request.url).origin).replace(/\/$/, '');
      const resetUrl = `${baseUrl}/reset-password?token=${rawToken}`;
      try {
        const result = await sendPasswordResetEmail({ to: user.email, resetUrl });
        if (!result.sent) {
          if (process.env.NODE_ENV !== 'production') {
            logger.warn('auth.reset_link_dev_only', { userId: user.id, url: resetUrl });
          } else {
            logger.error('auth.reset_email_not_configured', { userId: user.id });
          }
        }
      } catch (error) {
        logger.error('auth.reset_email_failed', { userId: user.id, message: error?.message });
      }
      logger.info('auth.reset_requested', { userId: user.id });
    }
    return jsonResponse({ ok: true });
  });
}
