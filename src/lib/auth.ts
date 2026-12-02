import type { NextAuthOptions } from 'next-auth';
import CredentialsProvider from 'next-auth/providers/credentials';
import GoogleProvider from 'next-auth/providers/google';
import bcrypt from 'bcryptjs';
import { connectDB } from '@/lib/mongodb';
import { toFriendlyArabicError } from '@/lib/errors';
import { User } from '@/models/User';

export const isGoogleAuthConfigured = Boolean(
  process.env.GOOGLE_CLIENT_ID?.trim() && process.env.GOOGLE_CLIENT_SECRET?.trim()
);

const providers: NextAuthOptions['providers'] = [
  CredentialsProvider({
    name: 'Credentials',
    credentials: {
      email: { label: 'البريد الإلكتروني', type: 'email' },
      password: { label: 'كلمة المرور', type: 'password' },
    },
    async authorize(credentials) {
      const email = credentials?.email?.trim().toLowerCase();
      const password = credentials?.password;

      if (!email || !password) {
        throw new Error('يرجى إدخال البريد الإلكتروني وكلمة المرور');
      }

      try {
        await connectDB();

        const user = await User.findOne({ email }).select('+passwordHash');
        if (!user || !user.passwordHash) {
          throw new Error('البريد الإلكتروني أو كلمة المرور غير صحيحة');
        }

        if (!user.isActive) {
          throw new Error('تم إيقاف هذا الحساب من قبل الأدمن');
        }

        const valid = await bcrypt.compare(password, user.passwordHash);
        if (!valid) {
          throw new Error('البريد الإلكتروني أو كلمة المرور غير صحيحة');
        }

        return {
          id: user._id.toString(),
          name: user.name,
          email: user.email,
          image: user.image,
          role: user.role,
          inviteVerified: user.inviteVerified,
          isActive: user.isActive,
        };
      } catch (err) {
        console.error('Credentials authorize error:', err);
        throw new Error(
          toFriendlyArabicError(
            err,
            'تعذر الاتصال بالخادم حالياً، يرجى المحاولة بعد قليل.'
          )
        );
      }
    },
  }),
];

if (isGoogleAuthConfigured) {
  providers.push(
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID!.trim(),
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!.trim(),
    })
  );
}

export const authOptions: NextAuthOptions = {
  providers,
  session: {
    strategy: 'jwt',
    maxAge: 365 * 24 * 60 * 60, // 1 year sliding session
    updateAge: 24 * 60 * 60, // renew daily on activity
  },
  jwt: {
    maxAge: 365 * 24 * 60 * 60,
  },
  pages: {
    signIn: '/login',
  },
  callbacks: {
    async signIn({ user, account }) {
      if (account?.provider === 'google') {
        const email = user.email?.trim().toLowerCase();
        if (!email) return false;

        await connectDB();
        let dbUser = await User.findOne({ email });

        if (!dbUser) {
          const totalUsers = await User.countDocuments();
          const isFirstUser = totalUsers === 0;
          dbUser = await User.create({
            name: user.name?.trim() || email.split('@')[0],
            email,
            image: user.image || undefined,
            provider: 'google',
            role: isFirstUser ? 'admin' : 'member',
            inviteVerified: isFirstUser,
            isActive: true,
          });
        } else {
          if (!dbUser.isActive) {
            return '/login?error=inactive';
          }
          if (user.image && dbUser.image !== user.image) {
            dbUser.image = user.image;
            await dbUser.save();
          }
        }
      }
      return true;
    },

    async jwt({ token, user }) {
      if (user?.email) {
        token.email = user.email;
      }

      const email = token.email?.toLowerCase();
      if (email && process.env.MONGODB_URI?.trim()) {
        try {
          await connectDB();
          const dbUser = await User.findOne({ email }).lean();
          if (dbUser) {
            token.id = dbUser._id.toString();
            token.name = dbUser.name;
            token.picture = dbUser.image;
            token.role = dbUser.role;
            token.inviteVerified = dbUser.inviteVerified;
            token.isActive = dbUser.isActive;
          } else {
            token.isActive = false;
          }
        } catch {
          // Keep existing token claims if transient DB check fails
        }
      }

      return token;
    },

    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.id;
        session.user.role = token.role;
        session.user.inviteVerified = token.inviteVerified;
        session.user.isActive = token.isActive;
        if (token.name) session.user.name = token.name;
        if (token.picture) session.user.image = token.picture;
      }
      return session;
    },
  },
  secret: process.env.NEXTAUTH_SECRET,
};
