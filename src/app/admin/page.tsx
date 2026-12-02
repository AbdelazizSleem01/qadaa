import { redirect } from 'next/navigation';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { AppShell } from '@/components/AppShell';
import { AdminClient } from '@/components/AdminClient';

export const dynamic = 'force-dynamic';

export default async function AdminPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect('/login');
  if (!session.user.isActive) redirect('/login?error=inactive');
  if (!session.user.inviteVerified) redirect('/join');
  if (session.user.role !== 'admin') redirect('/');

  return (
    <AppShell
      initialUser={{
        name: session.user.name,
        image: session.user.image,
        role: session.user.role,
      }}
    >
      <AdminClient currentUserId={session.user.id} />
    </AppShell>
  );
}
