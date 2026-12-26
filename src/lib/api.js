import { NextResponse } from 'next/server';
import { ZodError } from 'zod';
import { fieldErrors } from './validation.js';
import { logger } from './logger.js';

export class ApiError extends Error {
  constructor(status, code, message, fields) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.fields = fields;
  }
}

export function jsonResponse(data, { status = 200, headers = {} } = {}) {
  return NextResponse.json(data, {
    status,
    headers: { 'Cache-Control': 'no-store', ...headers },
  });
}

export function apiErrorResponse(status, code, message, fields) {
  const body = { error: { code, message } };
  if (fields && Object.keys(fields).length > 0) body.error.fields = fields;
  return jsonResponse(body, { status });
}

export function handleApiError(error, context = 'api') {
  if (error instanceof ApiError) {
    return apiErrorResponse(error.status, error.code, error.message, error.fields);
  }
  if (error instanceof ZodError) {
    return apiErrorResponse(400, 'VALIDATION_ERROR', 'Please check the form and try again.', fieldErrors(error));
  }
  logger.error(`${context}.unhandled_error`, { message: error?.message, stack: error?.stack });
  return apiErrorResponse(500, 'INTERNAL_ERROR', 'Something went wrong. Please try again.');
}

export async function parseJsonBody(request) {
  const contentType = request.headers.get('content-type') ?? '';
  if (!contentType.toLowerCase().includes('application/json')) {
    throw new ApiError(415, 'UNSUPPORTED_MEDIA_TYPE', 'Send the request as JSON.');
  }
  try {
    return await request.json();
  } catch {
    throw new ApiError(400, 'INVALID_JSON', 'The request body is not valid JSON.');
  }
}

export function validateBody(schema, body) {
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    throw new ApiError(
      400,
      'VALIDATION_ERROR',
      'Please check the form and try again.',
      fieldErrors(parsed.error),
    );
  }
  return parsed.data;
}

function normalizeOrigin(value) {
  try {
    return new URL(value).origin;
  } catch {
    return null;
  }
}

export function isAllowedOrigin({ origin, referer, secFetchSite, allowedOrigins }) {
  if (secFetchSite === 'cross-site') return false;
  const allowed = new Set(allowedOrigins.filter(Boolean));
  if (origin) {
    const normalized = normalizeOrigin(origin);
    return normalized !== null && allowed.has(normalized);
  }
  if (referer) {
    const normalized = normalizeOrigin(referer);
    return normalized !== null && allowed.has(normalized);
  }
  return true;
}

export function getAllowedOrigins(request) {
  const origins = [];
  if (process.env.APP_URL) origins.push(normalizeOrigin(process.env.APP_URL));
  try {
    origins.push(new URL(request.url).origin);
  } catch {
    // ignore malformed request URLs
  }
  const host = request.headers.get('host');
  if (host) {
    const forwardedProto = request.headers.get('x-forwarded-proto');
    if (forwardedProto) {
      origins.push(normalizeOrigin(`${forwardedProto.split(',')[0].trim()}://${host}`));
    }
    origins.push(normalizeOrigin(`http://${host}`));
    origins.push(normalizeOrigin(`https://${host}`));
  }
  return origins.filter(Boolean);
}

export function assertSameOrigin(request) {
  const method = request.method?.toUpperCase() ?? 'GET';
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') return;
  const allowedOrigins = getAllowedOrigins(request);
  const ok = isAllowedOrigin({
    origin: request.headers.get('origin'),
    referer: request.headers.get('referer'),
    secFetchSite: request.headers.get('sec-fetch-site'),
    allowedOrigins,
  });
  if (!ok) {
    logger.warn('security.cross_origin_blocked', { path: new URL(request.url).pathname });
    throw new ApiError(403, 'CROSS_ORIGIN_BLOCKED', 'This request was blocked for security reasons.');
  }
}

export async function route(request, context, handler) {
  try {
    assertSameOrigin(request);
    return await handler();
  } catch (error) {
    return handleApiError(error, context);
  }
}

export function assertRateLimit(limiter, key, message = 'Too many requests. Please wait a moment and try again.') {
  const result = limiter.check(key);
  if (!result.allowed) {
    throw new ApiError(429, 'RATE_LIMITED', message, undefined);
  }
  return result;
}
