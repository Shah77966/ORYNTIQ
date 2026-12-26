import AppShell from '@/components/AppShell.jsx';
import { getCurrentUser } from '@/lib/session.js';

export default async function AppLayout({ children }) {
  const user = await getCurrentUser();
  return <AppShell user={user}>{children}</AppShell>;
}
