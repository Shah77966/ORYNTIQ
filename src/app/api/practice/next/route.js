import { assertRateLimit, jsonResponse, route } from '@/lib/api';
import { getPracticeNext } from '@/lib/practice-server';
import { limiters } from '@/lib/rate-limit';
import { requireApiUser } from '@/lib/session';

export async function GET(request) {
  return route(request, 'practice.next', async () => {
    const user = await requireApiUser();
    assertRateLimit(
      limiters.practice,
      `practice:${user.id}`,
      'Too many practice requests. Please wait a moment and try again.',
    );
    const data = await getPracticeNext(user);
    return jsonResponse(data);
  });
}
