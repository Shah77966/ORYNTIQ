import { randomBytes, createHash } from 'node:crypto';

export const RESET_TOKEN_TTL_MS = 30 * 60 * 1000;

export function hashResetToken(rawToken) {
  return createHash('sha256').update(rawToken).digest('hex');
}

export function createRawResetToken() {
  return randomBytes(32).toString('base64url');
}
