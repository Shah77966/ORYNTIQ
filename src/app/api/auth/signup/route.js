import { route, parseJsonBody, validateBody, jsonResponse, ApiError, assertRateLimit } from '@/lib/api';
import { limiters, getClientIp } from '@/lib/rate-limit';
import { signUpSchema } from '@/lib/validation';
import { hashPassword } from '@/lib/passwords';
import { prisma } from '@/lib/db';
import { logger } from '@/lib/logger';

export async function POST(request) {
  return route(request, 'auth.signup', async () => {
    const ip = getClientIp(request);
    assertRateLimit(
      limiters.signUp,
      `signup:${ip}`,
      'Too many sign-up attempts. Please wait an hour and try again.',
    );
    const body = validateBody(signUpSchema, await parseJsonBody(request));
    const existing = await prisma.user.findUnique({
      where: { email: body.email },
      select: { id: true },
    });
    if (existing) {
      throw new ApiError(409, 'EMAIL_TAKEN', 'An account with this email already exists.');
    }
    const passwordHash = await hashPassword(body.password);
    let user;
    try {
      user = await prisma.user.create({
        data: { name: body.name ?? null, email: body.email, passwordHash },
        select: { id: true, email: true, name: true },
      });
    } catch (error) {
      if (error?.code === 'P2002') {
        throw new ApiError(409, 'EMAIL_TAKEN', 'An account with this email already exists.');
      }
      throw error;
    }
    logger.info('auth.signup', { userId: user.id });
    return jsonResponse({ user }, { status: 201 });
  });
}
