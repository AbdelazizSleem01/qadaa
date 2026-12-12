import { NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { requireAuth } from '@/lib/session';
import { Post, type PostCategory } from '@/models/Post';
import { checkRateLimit } from '@/lib/rateLimit';

export const dynamic = 'force-dynamic';

const VALID_CATEGORIES: PostCategory[] = [
  'reminder',
  'ayah',
  'dua',
  'motivation',
];

interface PopulatedUser {
  _id: mongoose.Types.ObjectId;
  name?: string;
  image?: string;
  role?: 'member' | 'admin';
}

export async function GET(req: Request) {
  try {
    const auth = await requireAuth();
    if (auth.errorResponse) return auth.errorResponse;
    const currentUserId = auth.user._id.toString();
    const isAdmin = auth.user.role === 'admin';

    const { searchParams } = new URL(req.url);
    const categoryParam = searchParams.get('category') || 'all';
    const rawLimit = Number(searchParams.get('limit') || 20);
    const limit = Math.max(5, Math.min(30, Number.isFinite(rawLimit) ? rawLimit : 20));

    const filter: Record<string, unknown> = {};
    if (
      categoryParam !== 'all' &&
      VALID_CATEGORIES.includes(categoryParam as PostCategory)
    ) {
      filter.category = categoryParam;
    }

    const posts = await Post.find(filter)
      .sort({ isPinned: -1, createdAt: -1 })
      .limit(limit)
      .populate('authorId', 'name image role')
      .populate('comments.authorId', 'name image role')
      .lean();

    const mapped = posts.map((post) => {
      const author = post.authorId as unknown as PopulatedUser | null;
      const authorIdStr = author?._id?.toString() ?? '';
      const likes = Array.isArray(post.likes) ? post.likes : [];

      return {
        id: post._id.toString(),
        category: post.category,
        content: post.content,
        isPinned: Boolean(post.isPinned),
        createdAt: post.createdAt,
        author: {
          id: authorIdStr,
          name: author?.name ?? 'عضو',
          image: author?.image,
          role: author?.role ?? 'member',
        },
        likesCount: likes.length,
        likedByMe: likes.includes(currentUserId),
        canDelete: isAdmin || authorIdStr === currentUserId,
        comments: (post.comments || []).map((c) => {
          const cAuthor = c.authorId as unknown as PopulatedUser | null;
          const cAuthorIdStr = cAuthor?._id?.toString() ?? '';
          return {
            id: c._id.toString(),
            content: c.content,
            createdAt: c.createdAt,
            author: {
              id: cAuthorIdStr,
              name: cAuthor?.name ?? 'عضو',
              image: cAuthor?.image,
              role: cAuthor?.role ?? 'member',
            },
            canDelete:
              isAdmin ||
              cAuthorIdStr === currentUserId ||
              authorIdStr === currentUserId,
          };
        }),
      };
    });

    return NextResponse.json({ posts: mapped });
  } catch (err) {
    console.error('GET /api/community error:', err);
    return NextResponse.json(
      { error: 'تعذر تحميل منشورات المجتمع' },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const auth = await requireAuth();
    if (auth.errorResponse) return auth.errorResponse;
    const { user } = auth;

    const rate = checkRateLimit(
      `community_post:${user._id.toString()}`,
      15,
      10 * 60 * 1000
    );
    if (!rate.allowed) {
      return NextResponse.json(
        { error: 'تمهل قليلاً قبل نشر منشور جديد' },
        { status: 429 }
      );
    }

    const body = await req.json();
    const content =
      typeof body?.content === 'string' ? body.content.trim() : '';
    const category: PostCategory = VALID_CATEGORIES.includes(body?.category)
      ? body.category
      : 'reminder';

    if (content.length < 2) {
      return NextResponse.json(
        { error: 'يرجى كتابة نص المنشور أولاً' },
        { status: 400 }
      );
    }

    if (content.length > 1000) {
      return NextResponse.json(
        { error: 'الحد الأقصى للمنشور هو 1000 حرف' },
        { status: 400 }
      );
    }

    const created = await Post.create({
      authorId: user._id,
      category,
      content,
    });

    return NextResponse.json(
      {
        ok: true,
        post: {
          id: created._id.toString(),
          category: created.category,
          content: created.content,
          isPinned: false,
          createdAt: created.createdAt,
          author: {
            id: user._id.toString(),
            name: user.name,
            image: user.image,
            role: user.role,
          },
          likesCount: 0,
          likedByMe: false,
          canDelete: true,
          comments: [],
        },
      },
      { status: 201 }
    );
  } catch (err) {
    console.error('POST /api/community error:', err);
    return NextResponse.json(
      { error: 'تعذر نشر المنشور' },
      { status: 500 }
    );
  }
}
