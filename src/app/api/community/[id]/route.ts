import { NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { requireAuth } from '@/lib/session';
import {
  Post,
  summarizePostReactions,
  VALID_REACTIONS,
  type PostCategory,
  type ReactionType,
} from '@/models/Post';

const VALID_CATEGORIES: PostCategory[] = ['reminder', 'ayah', 'dua', 'motivation'];
import { checkRateLimit } from '@/lib/rateLimit';
import { Notification } from '@/models/Notification';
import { User } from '@/models/User';
import { sendPushToUsers } from '@/lib/push';

export const dynamic = 'force-dynamic';

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAuth();
    if (auth.errorResponse) return auth.errorResponse;

    const { id } = await context.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json({ error: 'معرف المنشور غير صالح' }, { status: 400 });
    }

    const post = await Post.findById(id).select('likes reactions').lean();
    if (!post) {
      return NextResponse.json({ error: 'المنشور غير موجود' }, { status: 404 });
    }

    const byUser = new Map<string, ReactionType>();
    for (const uid of post.likes || []) {
      byUser.set(uid, 'ameen');
    }
    for (const r of post.reactions || []) {
      if (VALID_REACTIONS.includes(r.type)) {
        byUser.set(r.userId, r.type);
      }
    }

    const userIds = Array.from(byUser.keys()).filter((uid) =>
      mongoose.Types.ObjectId.isValid(uid)
    );
    const users = userIds.length
      ? await User.find({ _id: { $in: userIds } })
          .select('_id name image')
          .lean()
      : [];

    const userMap = new Map(
      users.map((u) => [u._id.toString(), { name: u.name, image: u.image }])
    );

    const reactors = Array.from(byUser.entries()).map(([uid, type]) => {
      const info = userMap.get(uid);
      return {
        userId: uid,
        name: info?.name ?? 'عضو',
        image: info?.image,
        type,
      };
    });

    return NextResponse.json({ reactors });
  } catch (err) {
    console.error('GET /api/community/[id] error:', err);
    return NextResponse.json(
      { error: 'تعذر تحميل المتفاعلين' },
      { status: 500 }
    );
  }
}

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAuth();
    if (auth.errorResponse) return auth.errorResponse;
    const { user } = auth;
    const userIdStr = user._id.toString();

    const { id } = await context.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json({ error: 'معرف المنشور غير صالح' }, { status: 400 });
    }

    const body = await req.json();
    const action = body?.action;

    const post = await Post.findById(id);
    if (!post) {
      return NextResponse.json({ error: 'المنشور غير موجود' }, { status: 404 });
    }

    if (action === 'react' || action === 'toggle_like') {
      const requestedType: ReactionType =
        action === 'react' && VALID_REACTIONS.includes(body?.type)
          ? body.type
          : 'ameen';

      const existingReaction = (post.reactions || []).find(
        (r) => r.userId === userIdStr
      )?.type;
      const currentReaction: ReactionType | null =
        existingReaction ?? (post.likes.includes(userIdStr) ? 'ameen' : null);

      post.likes = post.likes.filter((uid) => uid !== userIdStr);
      post.reactions = (post.reactions || []).filter(
        (r) => r.userId !== userIdStr
      );

      if (currentReaction !== requestedType) {
        post.reactions.push({ userId: userIdStr, type: requestedType });
      }

      post.markModified('reactions');
      await post.save();
      return NextResponse.json({
        ok: true,
        ...summarizePostReactions(post.likes, post.reactions, userIdStr),
      });
    }

    if (action === 'add_comment') {
      const rate = checkRateLimit(
        `community_comment:${userIdStr}`,
        30,
        10 * 60 * 1000
      );
      if (!rate.allowed) {
        return NextResponse.json(
          { error: 'تمهل قليلاً قبل إضافة تعليق جديد' },
          { status: 429 }
        );
      }

      const content =
        typeof body?.content === 'string' ? body.content.trim() : '';
      if (!content) {
        return NextResponse.json(
          { error: 'يرجى كتابة نص التعليق' },
          { status: 400 }
        );
      }
      if (content.length > 400) {
        return NextResponse.json(
          { error: 'الحد الأقصى للتعليق هو 400 حرف' },
          { status: 400 }
        );
      }

      const commentId = new mongoose.Types.ObjectId();
      const createdAt = new Date();
      post.comments.push({
        _id: commentId,
        authorId: user._id,
        content,
        createdAt,
      });
      await post.save();

      if (post.authorId.toString() !== userIdStr) {
        const postAuthorId = post.authorId.toString();
        const postUrl = `/community?post=${post._id.toString()}`;
        const commentSnippet =
          content.length > 100 ? `${content.slice(0, 100)}…` : content;
        const notifTitle = `تعليق جديد من ${user.name}`;

        void Notification.create({
          userId: post.authorId,
          type: 'community',
          title: notifTitle,
          message: commentSnippet,
          link: postUrl,
        }).catch((err) => console.error('comment notification error:', err));

        void sendPushToUsers([postAuthorId], {
          title: notifTitle,
          body: commentSnippet,
          url: postUrl,
        });
      }

      return NextResponse.json(
        {
          ok: true,
          comment: {
            id: commentId.toString(),
            content,
            createdAt,
            author: {
              id: userIdStr,
              name: user.name,
              image: user.image,
              role: user.role,
            },
            canDelete: true,
          },
        },
        { status: 201 }
      );
    }

    if (action === 'delete_comment') {
      const commentId =
        typeof body?.commentId === 'string' ? body.commentId : '';
      const target = post.comments.find((c) => c._id.toString() === commentId);
      if (!target) {
        return NextResponse.json(
          { error: 'التعليق غير موجود' },
          { status: 404 }
        );
      }

      const canDelete =
        user.role === 'admin' ||
        target.authorId.toString() === userIdStr ||
        post.authorId.toString() === userIdStr;

      if (!canDelete) {
        return NextResponse.json(
          { error: 'غير مسموح بحذف هذا التعليق' },
          { status: 403 }
        );
      }

      post.comments = post.comments.filter(
        (c) => c._id.toString() !== commentId
      );
      await post.save();
      return NextResponse.json({ ok: true });
    }

    if (action === 'toggle_pin') {
      if (user.role !== 'admin') {
        return NextResponse.json(
          { error: 'التثبيت متاح للأدمن فقط' },
          { status: 403 }
        );
      }
      post.isPinned = !post.isPinned;
      await post.save();
      return NextResponse.json({ ok: true, isPinned: post.isPinned });
    }

    return NextResponse.json({ error: 'إجراء غير معروف' }, { status: 400 });
  } catch (err) {
    console.error('POST /api/community/[id] error:', err);
    return NextResponse.json(
      { error: 'تعذر تنفيذ الإجراء' },
      { status: 500 }
    );
  }
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAuth();
    if (auth.errorResponse) return auth.errorResponse;
    const { user } = auth;

    const { id } = await context.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json({ error: 'معرف المنشور غير صالح' }, { status: 400 });
    }

    const post = await Post.findById(id);
    if (!post) {
      return NextResponse.json({ error: 'المنشور غير موجود' }, { status: 404 });
    }

    if (
      post.authorId.toString() !== user._id.toString() &&
      user.role !== 'admin'
    ) {
      return NextResponse.json(
        { error: 'غير مسموح لك بتعديل هذا المنشور' },
        { status: 403 }
      );
    }

    const body = await req.json();
    const content = typeof body?.content === 'string' ? body.content.trim() : '';
    if (content.length < 2 || content.length > 1000) {
      return NextResponse.json(
        { error: 'المحتوى يجب أن يكون بين حرفين و 1000 حرف' },
        { status: 400 }
      );
    }

    if (body?.category !== undefined) {
      if (!VALID_CATEGORIES.includes(body.category)) {
        return NextResponse.json(
          { error: 'تصنيف المنشور غير صالح' },
          { status: 400 }
        );
      }
      post.category = body.category;
    }

    post.content = content;
    await post.save();

    return NextResponse.json({
      ok: true,
      post: {
        id: post._id.toString(),
        category: post.category,
        content: post.content,
      },
    });
  } catch (err) {
    console.error('PATCH /api/community/[id] error:', err);
    return NextResponse.json(
      { error: 'تعذر تعديل المنشور' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAuth();
    if (auth.errorResponse) return auth.errorResponse;
    const { user } = auth;

    const { id } = await context.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json({ error: 'معرف المنشور غير صالح' }, { status: 400 });
    }

    const post = await Post.findById(id);
    if (!post) {
      return NextResponse.json({ error: 'المنشور غير موجود' }, { status: 404 });
    }

    if (
      post.authorId.toString() !== user._id.toString() &&
      user.role !== 'admin'
    ) {
      return NextResponse.json(
        { error: 'غير مسموح لك بحذف هذا المنشور' },
        { status: 403 }
      );
    }

    await Post.deleteOne({ _id: post._id });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('DELETE /api/community/[id] error:', err);
    return NextResponse.json(
      { error: 'تعذر حذف المنشور' },
      { status: 500 }
    );
  }
}
