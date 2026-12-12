import { redirect } from 'next/navigation';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { AppShell } from '@/components/AppShell';
import { CommunityClient } from '@/components/CommunityClient';
import { fetchCommunityPosts } from '@/lib/community';

export const dynamic = 'force-dynamic';

export default async function CommunityPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect('/login');
  if (!session.user.isActive) redirect('/login?error=inactive');
  if (!session.user.inviteVerified) redirect('/join');

  const isAdmin = session.user.role === 'admin';
  const initialPosts = await fetchCommunityPosts({
    currentUserId: session.user.id,
    isAdmin,
    category: 'all',
    limit: 20,
  });

  return (
    <AppShell
      initialUser={{
        name: session.user.name,
        image: session.user.image,
        role: session.user.role,
      }}
    >
      <CommunityClient isAdmin={isAdmin} initialPosts={initialPosts} />
    </AppShell>
  );
}
