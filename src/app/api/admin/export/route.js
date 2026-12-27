import { ApiError, assertRateLimit, route } from '@/lib/api';
import { getAttemptExportRows, getLearnerSummaries } from '@/lib/admin-queries';
import { buildAttemptsCsv, buildLearnersCsv } from '@/lib/csv';
import { limiters } from '@/lib/rate-limit';
import { requireApiAdmin } from '@/lib/session';

function todayUtc() {
  return new Date().toISOString().slice(0, 10);
}

export async function GET(request) {
  return route(request, 'admin.export', async () => {
    const admin = await requireApiAdmin();
    assertRateLimit(
      limiters.adminWrite,
      `admin:${admin.id}`,
      'Too many admin actions. Please wait a moment and try again.',
    );

    const type = new URL(request.url).searchParams.get('type') ?? '';
    let csv;
    let filename;
    if (type === 'learners') {
      csv = buildLearnersCsv(await getLearnerSummaries());
      filename = `learners-${todayUtc()}.csv`;
    } else if (type === 'attempts') {
      csv = buildAttemptsCsv(await getAttemptExportRows());
      filename = `attempts-${todayUtc()}.csv`;
    } else {
      throw new ApiError(
        400,
        'INVALID_EXPORT_TYPE',
        'Choose a valid export type: learners or attempts.',
      );
    }

    return new Response(`\uFEFF${csv}`, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  });
}
