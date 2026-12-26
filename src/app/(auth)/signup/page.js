import { redirect } from 'next/navigation';
import SignUpForm from '@/components/SignUpForm.jsx';
import { getCurrentUser } from '@/lib/session.js';

export const metadata = { title: 'Create account' };

export default async function SignUpPage() {
  const user = await getCurrentUser();
  if (user) redirect('/dashboard');
  return <SignUpForm />;
}
