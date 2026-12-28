import { describe, expect, it } from 'vitest';
import {
  HSTS_HEADER_VALUE,
  STATIC_SECURITY_HEADERS,
  applySecurityHeaders,
  buildCsp,
  generateNonce,
} from '../../src/lib/security.js';
import { safeNextPath } from '../../src/lib/urls.js';
import {
  RESET_TOKEN_TTL_MS,
  createRawResetToken,
  hashResetToken,
} from '../../src/lib/reset-tokens.js';

describe('buildCsp', () => {
  it('includes the nonce and strict-dynamic in production', () => {
    const csp = buildCsp({ nonce: 'abc123', isDev: false });
    expect(csp).toContain("script-src 'self' 'nonce-abc123' 'strict-dynamic'");
    expect(csp).not.toContain("'unsafe-eval'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("base-uri 'self'");
    expect(csp).toContain("form-action 'self'");
    expect(csp).toContain("script-src-attr 'none'");
  });

  it('allows unsafe-eval only in development', () => {
    const csp = buildCsp({ nonce: 'devnonce', isDev: true });
    expect(csp).toContain("'unsafe-eval'");
    expect(csp).toContain("'nonce-devnonce'");
  });

  it('rejects framing and foreign scripts', () => {
    const csp = buildCsp({ nonce: 'n', isDev: false });
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("frame-src 'none'");
    expect(csp).not.toContain('https://');
    expect(csp).not.toContain('http://');
  });
});

describe('security headers', () => {
  it('applies the static header set', () => {
    const headers = applySecurityHeaders(new Headers());
    for (const [name, value] of Object.entries(STATIC_SECURITY_HEADERS)) {
      expect(headers.get(name)).toBe(value);
    }
    expect(headers.get('strict-transport-security')).toBeNull();
  });

  it('adds HSTS only when enabled', () => {
    const headers = applySecurityHeaders(new Headers(), { hsts: true });
    expect(headers.get('strict-transport-security')).toBe(HSTS_HEADER_VALUE);
    expect(HSTS_HEADER_VALUE).toContain('max-age=31536000');
    expect(HSTS_HEADER_VALUE).toContain('includeSubDomains');
  });

  it('generates unique base64 nonces', () => {
    const first = generateNonce();
    const second = generateNonce();
    expect(first).not.toBe(second);
    expect(first).toMatch(/^[A-Za-z0-9+/]+=*$/);
    expect(first.length).toBeGreaterThanOrEqual(20);
  });
});

describe('safeNextPath', () => {
  it('accepts app-relative paths', () => {
    expect(safeNextPath('/topics')).toBe('/topics');
    expect(safeNextPath('/roadmaps/abc123?tab=1')).toBe('/roadmaps/abc123?tab=1');
  });

  it('rejects external URLs, protocol-relative paths and backslashes', () => {
    expect(safeNextPath('https://evil.example')).toBeNull();
    expect(safeNextPath('//evil.example')).toBeNull();
    expect(safeNextPath('/\\evil.example')).toBeNull();
    expect(safeNextPath('javascript:alert(1)')).toBeNull();
    expect(safeNextPath('topics')).toBeNull();
    expect(safeNextPath(null)).toBeNull();
    expect(safeNextPath(undefined)).toBeNull();
  });
});

describe('password reset tokens', () => {
  it('creates high-entropy raw tokens', () => {
    const first = createRawResetToken();
    const second = createRawResetToken();
    expect(first).not.toBe(second);
    expect(first).toMatch(/^[A-Za-z0-9_-]{40,}$/);
  });

  it('hashes tokens deterministically with SHA-256', () => {
    const raw = createRawResetToken();
    const hash = hashResetToken(raw);
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
    expect(hashResetToken(raw)).toBe(hash);
    expect(hash).not.toBe(raw);
    expect(hashResetToken(createRawResetToken())).not.toBe(hash);
  });

  it('expires reset links after 30 minutes', () => {
    expect(RESET_TOKEN_TTL_MS).toBe(30 * 60 * 1000);
  });
});
