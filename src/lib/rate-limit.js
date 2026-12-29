export function createRateLimiter({ windowMs, max, now = () => Date.now(), maxKeys = 10000 }) {
  const buckets = new Map();

  function sweep(currentTime) {
    for (const [key, bucket] of buckets) {
      if (bucket.resetAt <= currentTime) buckets.delete(key);
    }
  }

  return {
    windowMs,
    max,
    check(key) {
      const currentTime = now();
      let bucket = buckets.get(key);
      if (!bucket || bucket.resetAt <= currentTime) {
        if (buckets.size >= maxKeys) sweep(currentTime);
        bucket = { count: 0, resetAt: currentTime + windowMs };
        buckets.set(key, bucket);
      }
      bucket.count += 1;
      const allowed = bucket.count <= max;
      return {
        allowed,
        remaining: Math.max(0, max - bucket.count),
        retryAfterSeconds: Math.max(1, Math.ceil((bucket.resetAt - currentTime) / 1000)),
      };
    },
    reset() {
      buckets.clear();
    },
  };
}

export const limiters = {
  signIn: createRateLimiter({ windowMs: 15 * 60 * 1000, max: 10 }),
  signUp: createRateLimiter({ windowMs: 60 * 60 * 1000, max: 10 }),
  forgotPassword: createRateLimiter({ windowMs: 60 * 60 * 1000, max: 5 }),
  resetPassword: createRateLimiter({ windowMs: 15 * 60 * 1000, max: 10 }),
  study: createRateLimiter({ windowMs: 60 * 1000, max: 40 }),
  practice: createRateLimiter({ windowMs: 60 * 1000, max: 120 }),
  entryStart: createRateLimiter({ windowMs: 60 * 1000, max: 10 }),
  testStart: createRateLimiter({ windowMs: 60 * 1000, max: 20 }),
  submit: createRateLimiter({ windowMs: 60 * 1000, max: 30 }),
  roadmapWrite: createRateLimiter({ windowMs: 60 * 1000, max: 20 }),
  studyTools: createRateLimiter({ windowMs: 60 * 1000, max: 60 }),
  lessonResume: createRateLimiter({ windowMs: 60 * 1000, max: 120 }),
  adminWrite: createRateLimiter({ windowMs: 60 * 1000, max: 60 }),
};

export function getClientIp(request) {
  if (!request?.headers) return 'unknown';
  const realIp = request.headers.get('x-real-ip');
  if (realIp) return realIp.trim();
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim();
  return 'unknown';
}

export function rateLimit(limiter, key) {
  return limiter.check(key);
}
