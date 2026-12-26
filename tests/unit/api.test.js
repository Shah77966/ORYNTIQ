import { describe, expect, it } from 'vitest';
import {
  ApiError,
  isAllowedOrigin,
  assertSameOrigin,
  validateBody,
  parseJsonBody,
  handleApiError,
} from '../../src/lib/api.js';
import { signUpSchema } from '../../src/lib/validation.js';

describe('isAllowedOrigin', () => {
  const allowedOrigins = ['http://localhost:3000'];

  it('accepts a same-origin request', () => {
    expect(
      isAllowedOrigin({ origin: 'http://localhost:3000', secFetchSite: 'same-origin', allowedOrigins }),
    ).toBe(true);
  });

  it('rejects a cross-site fetch', () => {
    expect(
      isAllowedOrigin({ origin: 'http://localhost:3000', secFetchSite: 'cross-site', allowedOrigins }),
    ).toBe(false);
  });

  it('rejects a different origin', () => {
    expect(
      isAllowedOrigin({ origin: 'https://evil.example', secFetchSite: 'same-origin', allowedOrigins }),
    ).toBe(false);
  });

  it('falls back to the referer when origin is missing', () => {
    expect(
      isAllowedOrigin({
        referer: 'http://localhost:3000/topics',
        allowedOrigins,
      }),
    ).toBe(true);
    expect(
      isAllowedOrigin({
        referer: 'https://evil.example/page',
        allowedOrigins,
      }),
    ).toBe(false);
  });

  it('allows non-browser clients that send neither origin nor referer', () => {
    expect(isAllowedOrigin({ allowedOrigins })).toBe(true);
  });
});

describe('assertSameOrigin', () => {
  it('skips GET requests', () => {
    const request = new Request('http://localhost:3000/api/health', { method: 'GET' });
    expect(() => assertSameOrigin(request)).not.toThrow();
  });

  it('accepts same-origin POST requests', () => {
    const request = new Request('http://localhost:3000/api/auth/signup', {
      method: 'POST',
      headers: { origin: 'http://localhost:3000', host: 'localhost:3000' },
    });
    expect(() => assertSameOrigin(request)).not.toThrow();
  });

  it('blocks cross-origin POST requests with a 403 ApiError', () => {
    const request = new Request('http://localhost:3000/api/auth/signup', {
      method: 'POST',
      headers: { origin: 'https://evil.example', host: 'localhost:3000' },
    });
    try {
      assertSameOrigin(request);
      throw new Error('should have thrown');
    } catch (error) {
      expect(error).toBeInstanceOf(ApiError);
      expect(error.status).toBe(403);
      expect(error.code).toBe('CROSS_ORIGIN_BLOCKED');
    }
  });
});

describe('parseJsonBody and validateBody', () => {
  it('rejects non-JSON content types with 415', async () => {
    const request = new Request('http://localhost:3000/api/x', {
      method: 'POST',
      headers: { 'content-type': 'text/plain' },
      body: 'hello',
    });
    await expect(parseJsonBody(request)).rejects.toMatchObject({ status: 415 });
  });

  it('rejects malformed JSON with 400', async () => {
    const request = new Request('http://localhost:3000/api/x', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '{not json',
    });
    await expect(parseJsonBody(request)).rejects.toMatchObject({ status: 400, code: 'INVALID_JSON' });
  });

  it('turns Zod failures into a 400 ApiError with field errors', () => {
    try {
      validateBody(signUpSchema, { email: 'bad', password: 'x' });
      throw new Error('should have thrown');
    } catch (error) {
      expect(error).toBeInstanceOf(ApiError);
      expect(error.status).toBe(400);
      expect(error.fields.email).toBeTruthy();
    }
  });

  it('returns parsed data on success', () => {
    const parsed = validateBody(signUpSchema, {
      email: 'A@B.CO',
      password: 'abcd123456',
    });
    expect(parsed.email).toBe('a@b.co');
  });
});

describe('handleApiError', () => {
  it('serializes ApiError into a JSON response', async () => {
    const response = handleApiError(new ApiError(429, 'RATE_LIMITED', 'Slow down.'));
    expect(response.status).toBe(429);
    const body = await response.json();
    expect(body).toEqual({ error: { code: 'RATE_LIMITED', message: 'Slow down.' } });
  });

  it('hides unexpected error details behind a 500', async () => {
    const response = handleApiError(new Error('secret internal detail'));
    expect(response.status).toBe(500);
    const body = await response.json();
    expect(body.error.message).not.toContain('secret internal detail');
  });
});
