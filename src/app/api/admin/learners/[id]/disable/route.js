import {
  ApiError,
  assertRateLimit,
  jsonResponse,
  parseJsonBody,
  route,
  validateBody,
} from '@/lib/api';
import { prisma } from '@/lib/db';
import { limiters } from '@/lib/rate-limit';
import { requireApiAdmin } from '@/lib/session';
import { disableLearnerSchema } from '@/lib/validation';

function serializeUser(user) {
  return {
    id: user.id,
    name: user.name ?? '',
    email: user.email,
    role: user.role,
    disabled: user.disabledAt !== null,
    disabledAt: user.disabledAt,
  };
}

export async function POST(request, { params }) {
  return route(request, 'admin.learners.disable', async () => {
    const admin = await requireApiAdmin();
    assertRateLimit(
      limiters.adminWrite,
      `admin:${admin.id}`,
      'Too many admin actions. Please wait a moment and try again.',
    );
    const body = validateBody(disableLearnerSchema, await parseJsonBody(request));

    const { id } = await params;
    if (typeof id !== 'string' || id.length === 0 || id.length > 100) {
      throw new ApiError(404, 'USER_NOT_FOUND', 'We could not find that account.');
    }
    const target = await prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        disabledAt: true,
      },
    });
    if (!target) {
      throw new ApiError(404, 'USER_NOT_FOUND', 'We could not find that account.');
    }
    if (target.id === admin.id) {
      throw new ApiError(409, 'CANNOT_DISABLE_SELF', 'You cannot disable your own account.');
    }

    const currentlyDisabled = target.disabledAt !== null;
    if (currentlyDisabled === body.disabled) {
      return jsonResponse({ user: serializeUser(target) });
    }

    const updated = await prisma.user.update({
      where: { id: target.id },
      data: body.disabled
        ? { disabledAt: new Date(), sessionVersion: { increment: 1 } }
        : { disabledAt: null },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        disabledAt: true,
      },
    });
    return jsonResponse({ user: serializeUser(updated) });
  });
}
