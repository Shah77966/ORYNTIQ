import { cache } from 'react';
import { redirect } from 'next/navigation';
import { auth } from '@/auth';
import { ApiError } from './api.js';
import { prisma } from './db.js';

export const getCurrentUser = cache(async () => {
  const session = await auth();
  const userId = session?.user?.id;
  const sessionVersion = session?.sessionVersion;
  if (!userId || typeof sessionVersion !== 'number') return null;
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      disabledAt: true,
      sessionVersion: true,
    },
  });
  if (!user) return null;
  if (user.disabledAt) return null;
  if (user.sessionVersion !== sessionVersion) return null;
  return { id: user.id, name: user.name, email: user.email, role: user.role };
});

export async function requireUser() {
  const user = await getCurrentUser();
  if (!user) redirect('/signin');
  return user;
}

export async function requireAdmin() {
  const user = await requireUser();
  if (user.role !== 'ADMIN') redirect('/dashboard');
  return user;
}

export async function requireApiUser() {
  const user = await getCurrentUser();
  if (!user) throw new ApiError(401, 'UNAUTHENTICATED', 'Sign in to continue.');
  return user;
}

export async function requireApiAdmin() {
  const user = await requireApiUser();
  if (user.role !== 'ADMIN') {
    throw new ApiError(403, 'FORBIDDEN', 'You do not have access to that.');
  }
  return user;
}
