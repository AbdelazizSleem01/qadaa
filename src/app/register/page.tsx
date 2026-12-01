import { redirect } from 'next/navigation';
import { getServerSession } from 'next-auth';
import { authOptions, isGoogleAuthConfigured } from '@/lib/auth';
import { RegisterForm } from '@/components/RegisterForm';

export const dynamic = 'force-dynamic';

export default async function RegisterPage() {
  const session = await getServerSession(authOptions);
  if (session?.user && session.user.isActive) {
    redirect(session.user.inviteVerified ? '/' : '/join');
  }

  return <RegisterForm googleEnabled={isGoogleAuthConfigured} />;
}
