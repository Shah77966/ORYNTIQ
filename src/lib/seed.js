import { prisma } from './db.js';
import { hashPassword } from './passwords.js';
import { emailSchema, passwordSchema } from './validation.js';

export async function seedAdmin({ email, password, name, forceReset = false }) {
  const parsedEmail = emailSchema.parse(email);
  const existing = await prisma.user.findUnique({ where: { email: parsedEmail } });
  if (existing) {
    const data = { role: 'ADMIN' };
    if (forceReset) {
      data.passwordHash = await hashPassword(passwordSchema.parse(password));
      data.sessionVersion = { increment: 1 };
      data.disabledAt = null;
    }
    await prisma.user.update({ where: { id: existing.id }, data });
    return {
      created: false,
      promoted: existing.role !== 'ADMIN',
      passwordReset: forceReset,
      email: parsedEmail,
    };
  }
  if (!password) throw new Error('ADMIN_PASSWORD is required to create the first admin.');
  const passwordHash = await hashPassword(passwordSchema.parse(password));
  await prisma.user.create({
    data: {
      email: parsedEmail,
      name: name || 'Administrator',
      passwordHash,
      role: 'ADMIN',
    },
  });
  return { created: true, promoted: false, passwordReset: false, email: parsedEmail };
}
