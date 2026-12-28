import NextAuth from 'next-auth';
import Credentials from 'next-auth/providers/credentials';
import { prisma } from '@/lib/db';
import { fakeVerify, verifyPassword } from '@/lib/passwords';
import { signInSchema } from '@/lib/validation';
import { limiters, getClientIp } from '@/lib/rate-limit';
import { logger } from '@/lib/logger';

export const { handlers, auth, signIn, signOut } = NextAuth({
  secret: process.env.AUTH_SECRET,
  trustHost: process.env.AUTH_TRUST_HOST === 'true',
  ...(process.env.COOKIE_SECURE === 'true' ? { useSecureCookies: true } : {}),
  pages: { signIn: '/signin' },
  session: { strategy: 'jwt', maxAge: 60 * 60 * 24 * 7 },
  providers: [
    Credentials({
      name: 'Email and password',
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Password', type: 'password' },
      },
      async authorize(credentials, request) {
        const parsed = signInSchema.safeParse(credentials);
        if (!parsed.success) return null;
        const { email, password } = parsed.data;
        const ip = request?.headers ? getClientIp(request) : 'unknown';
        const limit = limiters.signIn.check(`${ip}:${email}`);
        if (!limit.allowed) {
          logger.warn('auth.signin_rate_limited', { ip });
          return null;
        }
        const user = await prisma.user.findUnique({ where: { email } });
        if (!user) {
          await fakeVerify(password);
          logger.warn('auth.signin_failed', { reason: 'unknown_email' });
          return null;
        }
        const valid = await verifyPassword(user.passwordHash, password);
        if (!valid) {
          logger.warn('auth.signin_failed', { reason: 'bad_password', userId: user.id });
          return null;
        }
        if (user.disabledAt) {
          logger.warn('auth.signin_blocked', { reason: 'disabled', userId: user.id });
          return null;
        }
        await prisma.user.update({
          where: { id: user.id },
          data: { lastActiveAt: new Date() },
        });
        logger.info('auth.signin', { userId: user.id, role: user.role });
        return {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          sessionVersion: user.sessionVersion,
        };
      },
    }),
  ],
  callbacks: {
    jwt({ token, user }) {
      if (user) {
        token.role = user.role;
        token.sessionVersion = user.sessionVersion;
      }
      return token;
    },
    session({ session, token }) {
      if (session.user) {
        session.user.id = token.sub;
        session.user.role = token.role;
      }
      session.sessionVersion = token.sessionVersion;
      return session;
    },
  },
  events: {
    signOut() {
      logger.info('auth.signout', {});
    },
  },
});
