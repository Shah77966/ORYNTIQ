import { Suspense } from 'react';
import ResetPasswordForm from '@/components/ResetPasswordForm.jsx';

export const metadata = { title: 'Reset password' };

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<p className="muted">Loading…</p>}>
      <ResetPasswordForm />
    </Suspense>
  );
}
