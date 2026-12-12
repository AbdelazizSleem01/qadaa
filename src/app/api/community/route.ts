import { NextResponse } from 'next/server';
import { requireAuth } from '@/lib/session';
import { Post, type PostCategory } from '@/models/Post';
import { Notification } from '@/models/Notification';
import { User } from '@/models/User';
import { sendPushToUsers } from '@/lib/push';
import { checkRateLimit } from '@/lib/rateLimit';
import { fetchCommunityPosts, VALID_POST_CATEGORIES } from '@/lib/community';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  try {
    const auth = await requireAuth();
    if (auth.errorResponse) return auth.errorResponse;
    const currentUserId = auth.user._id.toString();
    const isAdmin = auth.user.role === 'admin';

    const { searchParams } = new URL(req.url);
    const categoryParam = searchParams.get('category') || 'all';
    const rawLimit = Number(searchParams.get('limit') || 20);

    const mapped = await fetchCommunityPosts({
      currentUserId,
      isAdmin,
      category: categoryParam,
      limit: rawLimit,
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
    const category: PostCategory = VALID_POST_CATEGORIES.includes(body?.category)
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

    const postIdStr = created._id.toString();
    const authorIdStr = user._id.toString();
    const plainPreview = content
      .replace(/^# /gm, '')
      .replace(/^> /gm, '')
      .replace(/^- /gm, '')
      .replace(/\*\*/g, '')
      .replace(/\s+/g, ' ')
      .trim();
    const snippet =
      plainPreview.length > 90 ? `${plainPreview.slice(0, 90)}…` : plainPreview;
    const notifTitle = `منشور جديد من ${user.name}`;
    const postUrl = `/community?post=${postIdStr}`;

    void Notification.create({
      userId: null,
      type: 'community',
      title: notifTitle,
      message: snippet,
      link: postUrl,
      readBy: [authorIdStr],
      deletedBy: [authorIdStr],
    }).catch((err) => console.error('post notification error:', err));

    void User.find({ _id: { $ne: user._id }, isActive: true })
      .select('_id')
      .lean()
      .then((others) => {
        const ids = others.map((u) => u._id.toString());
        if (ids.length > 0) {
          return sendPushToUsers(ids, {
            title: notifTitle,
            body: snippet,
            url: postUrl,
          });
        }
      })
      .catch((err) => console.error('post push error:', err));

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
          myReaction: null,
          reactionCounts: { ameen: 0, love: 0, like: 0, bless: 0 },
          totalReactions: 0,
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
