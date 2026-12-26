import { describe, expect, it } from 'vitest';
import { createRateLimiter, getClientIp } from '../../src/lib/rate-limit.js';

describe('createRateLimiter', () => {
  it('allows requests up to the limit and blocks the next one', () => {
    let now = 1_000;
    const limiter = createRateLimiter({ windowMs: 60_000, max: 3, now: () => now });
    expect(limiter.check('ip1').allowed).toBe(true);
    expect(limiter.check('ip1').allowed).toBe(true);
    expect(limiter.check('ip1').allowed).toBe(true);
    const blocked = limiter.check('ip1');
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBe(60);
  });

  it('keeps separate buckets per key', () => {
    const limiter = createRateLimiter({ windowMs: 60_000, max: 1, now: () => 5_000 });
    expect(limiter.check('a').allowed).toBe(true);
    expect(limiter.check('a').allowed).toBe(false);
    expect(limiter.check('b').allowed).toBe(true);
  });

  it('resets after the window passes', () => {
    let now = 0;
    const limiter = createRateLimiter({ windowMs: 1_000, max: 1, now: () => now });
    expect(limiter.check('ip').allowed).toBe(true);
    now = 999;
    expect(limiter.check('ip').allowed).toBe(false);
    now = 1_000;
    expect(limiter.check('ip').allowed).toBe(true);
  });

  it('reports remaining attempts', () => {
    const limiter = createRateLimiter({ windowMs: 1_000, max: 2, now: () => 0 });
    expect(limiter.check('x').remaining).toBe(1);
    expect(limiter.check('x').remaining).toBe(0);
    expect(limiter.check('x').remaining).toBe(0);
  });
});

describe('getClientIp', () => {
  function requestWith(headers) {
    return { headers: new Headers(headers) };
  }

  it('prefers x-real-ip', () => {
    const ip = getClientIp(requestWith({ 'x-real-ip': '203.0.113.9', 'x-forwarded-for': '198.51.100.1' }));
    expect(ip).toBe('203.0.113.9');
  });

  it('uses the first x-forwarded-for entry', () => {
    expect(getClientIp(requestWith({ 'x-forwarded-for': '198.51.100.1, 10.0.0.1' }))).toBe(
      '198.51.100.1',
    );
  });

  it('falls back to unknown', () => {
    expect(getClientIp(requestWith({}))).toBe('unknown');
    expect(getClientIp(null)).toBe('unknown');
  });
});
