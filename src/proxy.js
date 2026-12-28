import { NextResponse } from 'next/server';
import { applySecurityHeaders, buildCsp, generateNonce } from './lib/security.js';

export function proxy(request) {
  const nonce = generateNonce();
  const csp = buildCsp({ nonce, isDev: process.env.NODE_ENV === 'development' });

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-nonce', nonce);
  requestHeaders.set('content-security-policy', csp);

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set('content-security-policy', csp);
  applySecurityHeaders(response.headers, { hsts: process.env.HSTS === 'true' });
  return response;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image).*)'],
};
