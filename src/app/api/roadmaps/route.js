import {
  assertRateLimit,
  jsonResponse,
  parseJsonBody,
  route,
  validateBody,
} from '@/lib/api';
import { createRoadmapForUser, getUserRoadmaps, serializeRoadmap } from '@/lib/queries';
import { limiters } from '@/lib/rate-limit';
import { requireApiUser } from '@/lib/session';
import { roadmapCreateSchema } from '@/lib/validation';

export async function GET(request) {
  return route(request, 'roadmaps.list', async () => {
    const user = await requireApiUser();
    const roadmaps = await getUserRoadmaps(user.id);
    return jsonResponse({ roadmaps });
  });
}

export async function POST(request) {
  return route(request, 'roadmaps.create', async () => {
    const user = await requireApiUser();
    assertRateLimit(
      limiters.roadmapWrite,
      `roadmap:${user.id}`,
      'Too many roadmap changes. Please wait a moment and try again.',
    );
    const body = validateBody(roadmapCreateSchema, await parseJsonBody(request));
    const record = await createRoadmapForUser({ userId: user.id, goalId: body.goalId });
    return jsonResponse(
      serializeRoadmap(record, { viewerId: user.id, completedSlugs: new Set() }),
      { status: 201 },
    );
  });
}
