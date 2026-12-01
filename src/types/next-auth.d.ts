import type { DefaultSession } from 'next-auth';
import type { UserRole } from '@/models/User';

declare module 'next-auth' {
  interface Session {
    user: {
      id: string;
      role: UserRole;
      inviteVerified: boolean;
      isActive: boolean;
    } & DefaultSession['user'];
  }

  interface User {
    id: string;
    role: UserRole;
    inviteVerified: boolean;
    isActive: boolean;
  }
}

declare module 'next-auth/jwt' {
  interface JWT {
    id: string;
    role: UserRole;
    inviteVerified: boolean;
    isActive: boolean;
  }
}
