import {
  ApiError,
  assertRateLimit,
  jsonResponse,
  parseJsonBody,
  route,
  validateBody,
} from '@/lib/api';
import { prisma } from '@/lib/db';
import {
  getCompletedSlugs,
  getRoadmapDetail,
  roadmapSelect,
  serializeRoadmap,
} from '@/lib/queries';
import { limiters } from '@/lib/rate-limit';
import { getCurrentUser, requireApiUser } from '@/lib/session';
import { roadmapUpdateSchema } from '@/lib/validation';

function isValidId(id) {
  return typeof id === 'string' && id.length > 0 && id.length <= 100;
}

function notFound() {
  return new ApiError(404, 'ROADMAP_NOT_FOUND', 'We could not find that roadmap.');
}

export async function GET(request, { params }) {
  return route(request, 'roadmaps.get', async () => {
    const { id } = await params;
    if (!isValidId(id)) throw notFound();
    const user = await getCurrentUser();
    const result = await getRoadmapDetail(id, user);
    if (result.status === 'not_found') throw notFound();
    if (result.status === 'unauthenticated') {
      throw new ApiError(401, 'UNAUTHENTICATED', 'Sign in to continue.');
    }
    if (result.status === 'forbidden') {
      throw new ApiError(403, 'FORBIDDEN', 'You do not have access to that roadmap.');
    }
    return jsonResponse({ roadmap: result.roadmap });
  });
}

export async function PATCH(request, { params }) {
  return route(request, 'roadmaps.update', async () => {
    const user = await requireApiUser();
    assertRateLimit(
      limiters.roadmapWrite,
      `roadmap:${user.id}`,
      'Too many roadmap changes. Please wait a moment and try again.',
    );
    const body = validateBody(roadmapUpdateSchema, await parseJsonBody(request));
    const { id } = await params;
    if (!isValidId(id)) throw notFound();
    const existing = await prisma.roadmap.findUnique({
      where: { id },
      select: { id: true, ownerId: true },
    });
    if (!existing || existing.ownerId !== user.id) throw notFound();
    const record = await prisma.roadmap.update({
      where: { id },
      data: { isPublic: body.isPublic },
      select: roadmapSelect,
    });
    const completedSlugs = await getCompletedSlugs(user.id);
    return jsonResponse({
      roadmap: serializeRoadmap(record, { viewerId: user.id, completedSlugs }),
    });
  });
}

export async function DELETE(request, { params }) {
  return route(request, 'roadmaps.delete', async () => {
    const user = await requireApiUser();
    assertRateLimit(
      limiters.roadmapWrite,
      `roadmap:${user.id}`,
      'Too many roadmap changes. Please wait a moment and try again.',
    );
    const { id } = await params;
    if (!isValidId(id)) throw notFound();
    const existing = await prisma.roadmap.findUnique({
      where: { id },
      select: { id: true, ownerId: true },
    });
    if (!existing || existing.ownerId !== user.id) throw notFound();
    await prisma.roadmap.delete({ where: { id } });
    return jsonResponse({ ok: true });
  });
}
