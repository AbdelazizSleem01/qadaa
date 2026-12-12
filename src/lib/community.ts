import mongoose from 'mongoose';
import { connectDB } from '@/lib/mongodb';
import {
  Post,
  summarizePostReactions,
  type PostCategory,
  type ReactionType,
} from '@/models/Post';

export const VALID_POST_CATEGORIES: PostCategory[] = [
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

export interface CommunityPostDTO {
  id: string;
  category: PostCategory;
  content: string;
  isPinned: boolean;
  createdAt: string;
  author: {
    id: string;
    name: string;
    image?: string;
    role: 'member' | 'admin';
  };
  myReaction: ReactionType | null;
  reactionCounts: Record<ReactionType, number>;
  totalReactions: number;
  likesCount: number;
  likedByMe: boolean;
  canDelete: boolean;
  comments: {
    id: string;
    content: string;
    createdAt: string;
    author: {
      id: string;
      name: string;
      image?: string;
      role: 'member' | 'admin';
    };
    canDelete: boolean;
  }[];
}

export async function fetchCommunityPosts({
  currentUserId,
  isAdmin,
  category = 'all',
  limit = 20,
}: {
  currentUserId: string;
  isAdmin: boolean;
  category?: string;
  limit?: number;
}): Promise<CommunityPostDTO[]> {
  await connectDB();

  const filter: Record<string, unknown> = {};
  if (
    category !== 'all' &&
    VALID_POST_CATEGORIES.includes(category as PostCategory)
  ) {
    filter.category = category;
  }

  const safeLimit = Math.max(5, Math.min(30, Number.isFinite(limit) ? limit : 20));

  const posts = await Post.find(filter)
    .sort({ isPinned: -1, createdAt: -1 })
    .limit(safeLimit)
    .populate('authorId', 'name image role')
    .populate('comments.authorId', 'name image role')
    .lean();

  return posts.map((post) => {
    const author = post.authorId as unknown as PopulatedUser | null;
    const authorIdStr = author?._id?.toString() ?? '';
    const reactionSummary = summarizePostReactions(
      post.likes,
      post.reactions,
      currentUserId
    );

    return {
      id: post._id.toString(),
      category: post.category,
      content: post.content,
      isPinned: Boolean(post.isPinned),
      createdAt:
        post.createdAt instanceof Date
          ? post.createdAt.toISOString()
          : String(post.createdAt),
      author: {
        id: authorIdStr,
        name: author?.name ?? 'عضو',
        image: author?.image,
        role: author?.role ?? 'member',
      },
      ...reactionSummary,
      canDelete: isAdmin || authorIdStr === currentUserId,
      comments: (post.comments || []).map((c) => {
        const cAuthor = c.authorId as unknown as PopulatedUser | null;
        const cAuthorIdStr = cAuthor?._id?.toString() ?? '';
        return {
          id: c._id.toString(),
          content: c.content,
          createdAt:
            c.createdAt instanceof Date
              ? c.createdAt.toISOString()
              : String(c.createdAt),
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
}
