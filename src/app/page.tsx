import { redirect } from 'next/navigation';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { AppShell } from '@/components/AppShell';
import { DashboardClient } from '@/components/DashboardClient';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const session = await getServerSession(authOptions);

  if (!session?.user) {
    redirect('/login');
  }

  if (!session.user.isActive) {
    redirect('/login?error=inactive');
  }

  if (!session.user.inviteVerified) {
    redirect('/join');
  }

  return (
    <AppShell
      initialUser={{
        name: session.user.name,
        image: session.user.image,
        role: session.user.role,
      }}
    >
      <DashboardClient
        userId={session.user.id}
        userName={session.user.name || 'صديقي'}
      />
    </AppShell>
  );
}
