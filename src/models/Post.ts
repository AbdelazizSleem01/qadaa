import mongoose, { Schema, type Document, type Model } from 'mongoose';

export type PostCategory = 'reminder' | 'ayah' | 'dua' | 'motivation';

export type ReactionType = 'ameen' | 'love' | 'like' | 'bless';

export const VALID_REACTIONS: ReactionType[] = ['ameen', 'love', 'like', 'bless'];

export interface IPostReaction {
  userId: string;
  type: ReactionType;
}

export interface IPostComment {
  _id: mongoose.Types.ObjectId;
  authorId: mongoose.Types.ObjectId;
  content: string;
  createdAt: Date;
}

export interface IPost extends Document {
  _id: mongoose.Types.ObjectId;
  authorId: mongoose.Types.ObjectId;
  category: PostCategory;
  content: string;
  likes: string[];
  reactions: IPostReaction[];
  comments: IPostComment[];
  isPinned: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const PostCommentSchema = new Schema<IPostComment>(
  {
    authorId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    content: {
      type: String,
      required: true,
      trim: true,
      maxlength: 400,
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: true }
);

const PostSchema = new Schema<IPost>(
  {
    authorId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    category: {
      type: String,
      enum: ['reminder', 'ayah', 'dua', 'motivation'],
      default: 'reminder',
      index: true,
    },
    content: {
      type: String,
      required: true,
      trim: true,
      maxlength: 1000,
    },
    likes: {
      type: [String],
      default: [],
    },
    reactions: {
      type: [
        {
          userId: { type: String, required: true },
          type: {
            type: String,
            enum: ['ameen', 'love', 'like', 'bless'],
            required: true,
          },
        },
      ],
      default: [],
      _id: false,
    },
    comments: {
      type: [PostCommentSchema],
      default: [],
    },
    isPinned: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

PostSchema.index({ isPinned: -1, createdAt: -1 });
PostSchema.index({ category: 1, isPinned: -1, createdAt: -1 });

export function summarizePostReactions(
  likes: string[] | undefined,
  reactions: IPostReaction[] | undefined,
  currentUserId: string
) {
  const byUser = new Map<string, ReactionType>();
  for (const uid of likes || []) {
    byUser.set(uid, 'ameen');
  }
  for (const r of reactions || []) {
    if (VALID_REACTIONS.includes(r.type)) {
      byUser.set(r.userId, r.type);
    }
  }

  const reactionCounts: Record<ReactionType, number> = {
    ameen: 0,
    love: 0,
    like: 0,
    bless: 0,
  };
  for (const type of byUser.values()) {
    reactionCounts[type] += 1;
  }

  const myReaction = byUser.get(currentUserId) ?? null;
  const totalReactions = byUser.size;

  return {
    myReaction,
    reactionCounts,
    totalReactions,
    likesCount: totalReactions,
    likedByMe: myReaction !== null,
  };
}

if (mongoose.models.Post && !mongoose.models.Post.schema.path('reactions')) {
  delete mongoose.models.Post;
}

export const Post: Model<IPost> =
  mongoose.models.Post || mongoose.model<IPost>('Post', PostSchema);
