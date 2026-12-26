import { describe, expect, it } from 'vitest';
import { hashPassword, verifyPassword, ARGON2_OPTIONS } from '../../src/lib/passwords.js';

describe('password hashing', () => {
  it('uses Argon2id and verifies the correct password', async () => {
    expect(ARGON2_OPTIONS.type).toBe(2);
    const hash = await hashPassword('correct-horse-123');
    expect(hash.startsWith('$argon2id$')).toBe(true);
    expect(await verifyPassword(hash, 'correct-horse-123')).toBe(true);
  });

  it('rejects a wrong password', async () => {
    const hash = await hashPassword('correct-horse-123');
    expect(await verifyPassword(hash, 'wrong-horse-123')).toBe(false);
  });

  it('returns false instead of throwing for malformed hashes', async () => {
    expect(await verifyPassword('not-a-hash', 'anything')).toBe(false);
  });

  it('creates a different salt for each hash', async () => {
    const a = await hashPassword('same-password-1');
    const b = await hashPassword('same-password-1');
    expect(a).not.toBe(b);
  });
});
