import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import SignInForm from '@/components/SignInForm.jsx';
import { getCurrentUser } from '@/lib/session.js';

export const metadata = { title: 'Sign in' };

export default async function SignInPage() {
  const user = await getCurrentUser();
  if (user) redirect('/dashboard');
  return (
    <Suspense fallback={<p className="muted">Loading…</p>}>
      <SignInForm />
    </Suspense>
  );
}
