import { getServerSession } from 'next-auth';
import { NextResponse } from 'next/server';
import { authOptions } from '@/lib/auth';
import { connectDB } from '@/lib/mongodb';
import { User, type IUser } from '@/models/User';

export interface AuthResult {
  user: IUser;
  errorResponse?: never;
}

export interface AuthError {
  user?: never;
  errorResponse: NextResponse;
}

export async function requireAuth(): Promise<AuthResult | AuthError> {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return {
      errorResponse: NextResponse.json(
        { error: 'يجب تسجيل الدخول أولاً' },
        { status: 401 }
      ),
    };
  }

  await connectDB();
  const user = await User.findById(session.user.id);
  if (!user || !user.isActive) {
    return {
      errorResponse: NextResponse.json(
        { error: 'الحساب غير نشط أو غير موجود' },
        { status: 403 }
      ),
    };
  }

  if (!user.inviteVerified) {
    return {
      errorResponse: NextResponse.json(
        { error: 'يرجى إدخال كود الدعوة أولاً' },
        { status: 403 }
      ),
    };
  }

  return { user };
}

export async function requireAdmin(): Promise<AuthResult | AuthError> {
  const result = await requireAuth();
  if (result.errorResponse) return result;

  if (result.user.role !== 'admin') {
    return {
      errorResponse: NextResponse.json(
        { error: 'هذا الإجراء متاح للأدمن فقط' },
        { status: 403 }
      ),
    };
  }

  return result;
}
