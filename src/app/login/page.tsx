import { redirect } from 'next/navigation';
import { getServerSession } from 'next-auth';
import { authOptions, isGoogleAuthConfigured } from '@/lib/auth';
import { LoginForm } from '@/components/LoginForm';

export const dynamic = 'force-dynamic';

export default async function LoginPage() {
  const session = await getServerSession(authOptions);
  if (session?.user && session.user.isActive) {
    redirect(session.user.inviteVerified ? '/' : '/join');
  }

  return <LoginForm googleEnabled={isGoogleAuthConfigured} />;
}
