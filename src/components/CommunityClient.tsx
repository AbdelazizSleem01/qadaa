'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  LuBold,
  LuBookOpen,
  LuEllipsisVertical,
  LuFlame,
  LuHeading,
  LuHeart,
  LuList,
  LuMessageCircle,
  LuPencil,
  LuPin,
  LuPlus,
  LuQuote,
  LuRemoveFormatting,
  LuSend,
  LuSmile,
  LuSparkles,
  LuTrash2,
  LuX,
} from 'react-icons/lu';
import { Avatar } from './Avatar';
import { useToast } from './NotificationProvider';
import { cn, formatRelativeArabic } from '@/lib/utils';
import { invalidateClientCachePrefix, readClientCacheMeta, writeClientCache } from '@/lib/clientCache';
import type { PostCategory, ReactionType } from '@/models/Post';

interface PostAuthor {
  id: string;
  name: string;
  image?: string;
  role: 'member' | 'admin';
}

interface CommentItem {
  id: string;
  content: string;
  createdAt: string;
  author: PostAuthor;
  canDelete: boolean;
}

interface ReactorItem {
  userId: string;
  name: string;
  image?: string;
  type: ReactionType;
}

interface PostItem {
  id: string;
  category: PostCategory;
  content: string;
  isPinned: boolean;
  createdAt: string;
  author: PostAuthor;
  likesCount: number;
  likedByMe: boolean;
  myReaction?: ReactionType | null;
  reactionCounts?: Record<ReactionType, number>;
  totalReactions?: number;
  reactors?: ReactorItem[];
  canDelete: boolean;
  comments: CommentItem[];
}

const REACTIONS: {
  id: ReactionType;
  emoji: string;
  label: string;
  shortLabel?: string;
  activeClass: string;
}[] = [
  {
    id: 'ameen',
    emoji: '🤲',
    label: 'آمين',
    activeClass:
      'border-emerald-500/40 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300',
  },
  {
    id: 'love',
    emoji: '❤️',
    label: 'أحببته',
    activeClass:
      'border-rose-500/40 bg-rose-500/12 text-rose-600 dark:text-rose-400',
  },
  {
    id: 'like',
    emoji: '👍',
    label: 'أعجبني',
    activeClass:
      'border-sky-500/40 bg-sky-500/12 text-sky-700 dark:text-sky-300',
  },
  {
    id: 'bless',
    emoji: '🌟',
    label: 'جزاك الله خيراً',
    shortLabel: 'جزاك الله',
    activeClass:
      'border-amber-500/40 bg-amber-500/12 text-amber-700 dark:text-amber-300',
  },
];

const CATEGORIES: {
  id: PostCategory;
  label: string;
  badgeClass: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  {
    id: 'reminder',
    label: 'تذكير إيماني',
    badgeClass:
      'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/25',
    icon: LuSparkles,
  },
  {
    id: 'ayah',
    label: 'آية أو حديث',
    badgeClass:
      'bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/25',
    icon: LuBookOpen,
  },
  {
    id: 'dua',
    label: 'دعاء',
    badgeClass:
      'bg-sky-500/12 text-sky-700 dark:text-sky-300 border-sky-500/25',
    icon: LuHeart,
  },
  {
    id: 'motivation',
    label: 'تشجيع على القضاء',
    badgeClass:
      'bg-orange-500/12 text-orange-700 dark:text-orange-300 border-orange-500/25',
    icon: LuFlame,
  },
];

const EMOJI_GROUPS: { label: string; emojis: string[] }[] = [
  {
    label: 'إيمانيات وروحانيات',
    emojis: [
      '🌙', '🕌', '🕋', '🤲', '📿', '📖', '🕯️', '🕊️',
      '✨', '🌟', '⭐', '💫', '☀️', '🌅', '🌄', '🌌',
    ],
  },
  {
    label: 'قلوب ومشاعر',
    emojis: [
      '💚', '🤍', '💛', '🩵', '❤️', '🧡', '💜', '💖',
      '😊', '😌', '🥹', '😇', '🤗', '🙏', '🤝', '🫶',
    ],
  },
  {
    label: 'تشجيع وطبيعة',
    emojis: [
      '🔥', '💪', '👏', '🏆', '🥇', '🎯', '🚀', '💯',
      '🌿', '🌱', '🌳', '🌸', '🌹', '🌺', '🍀', '💧',
    ],
  },
];

function EmojiPickerPopover({
  onSelect,
  position = 'bottom',
  align = 'left',
}: {
  onSelect: (emoji: string) => void;
  position?: 'top' | 'bottom';
  align?: 'left' | 'right';
}) {
  return (
    <div
      className={cn(
        'absolute z-30 w-64 max-w-[calc(100vw-2.5rem)] rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-2.5 shadow-2xl sm:w-72 sm:p-3',
        align === 'right' ? 'right-0' : 'left-0',
        position === 'top' ? 'bottom-full mb-2' : 'mt-2'
      )}
    >
      <div className="max-h-56 space-y-2.5 overflow-y-auto pl-1">
        {EMOJI_GROUPS.map((group) => (
          <div key={group.label}>
            <p className="mb-1 text-[10px] font-extrabold text-[var(--text-muted)]">
              {group.label}
            </p>
            <div className="grid grid-cols-7 gap-0.5 sm:grid-cols-8">
              {group.emojis.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => onSelect(emoji)}
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-lg transition hover:scale-110 hover:bg-[var(--surface-muted)]"
                >
                  {emoji}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

const CATEGORY_MAP = Object.fromEntries(CATEGORIES.map((c) => [c.id, c])) as Record<
  PostCategory,
  (typeof CATEGORIES)[number]
>;

function serializeInline(node: Node): string {
  if (node.nodeType === Node.TEXT_NODE) {
    return (node.textContent || '').replace(/\u00a0/g, ' ');
  }
  if (node.nodeType !== Node.ELEMENT_NODE) return '';
  const el = node as HTMLElement;
  const tag = el.tagName.toUpperCase();
  if (tag === 'BR') return '\n';

  const inner = Array.from(el.childNodes).map(serializeInline).join('');
  if (tag === 'B' || tag === 'STRONG') {
    const trimmed = inner.trim();
    return trimmed ? `**${trimmed}**` : inner;
  }
  return inner;
}

function serializeEditorDom(root: HTMLElement): string {
  const lines: string[] = [];

  const pushBlock = (node: Node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      const txt = (node.textContent || '').replace(/\u00a0/g, ' ').trim();
      if (txt) lines.push(txt);
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return;

    const el = node as HTMLElement;
    const tag = el.tagName.toUpperCase();

    if (tag === 'H1' || tag === 'H2' || tag === 'H3') {
      const txt = serializeInline(el).replace(/\n+/g, ' ').trim();
      if (txt) lines.push(`# ${txt}`);
      return;
    }
    if (tag === 'BLOCKQUOTE') {
      const txt = serializeInline(el).replace(/\n+/g, ' ').trim();
      if (txt) lines.push(`> ${txt}`);
      return;
    }
    if (tag === 'UL' || tag === 'OL') {
      el.querySelectorAll(':scope > li').forEach((li) => {
        const txt = serializeInline(li).replace(/\n+/g, ' ').trim();
        if (txt) lines.push(`- ${txt}`);
      });
      return;
    }
    if (tag === 'LI') {
      const txt = serializeInline(el).replace(/\n+/g, ' ').trim();
      if (txt) lines.push(`- ${txt}`);
      return;
    }
    if (tag === 'DIV' || tag === 'P') {
      const hasBlockChild = Array.from(el.children).some((c) =>
        ['H1', 'H2', 'H3', 'BLOCKQUOTE', 'UL', 'OL', 'DIV', 'P'].includes(
          c.tagName.toUpperCase()
        )
      );
      if (hasBlockChild) {
        Array.from(el.childNodes).forEach(pushBlock);
        return;
      }
      const txt = serializeInline(el).replace(/\n+$/g, '').trim();
      lines.push(txt);
      return;
    }
    if (tag === 'BR') {
      lines.push('');
      return;
    }

    const txt = serializeInline(el).trim();
    if (txt) lines.push(txt);
  };

  Array.from(root.childNodes).forEach(pushBlock);
  return lines.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function inlineMarkdownToHtml(text: string): string {
  return escapeHtml(text).replace(
    /\*\*([^*]+)\*\*/g,
    '<strong>$1</strong>'
  );
}

function markdownToEditorHtml(markdown: string): string {
  const lines = markdown.split('\n');
  const html: string[] = [];
  let inList = false;

  const closeList = () => {
    if (inList) {
      html.push('</ul>');
      inList = false;
    }
  };

  for (const rawLine of lines) {
    const line = rawLine.trimEnd();
    if (!line.trim()) {
      closeList();
      html.push('<p><br></p>');
      continue;
    }
    if (line.startsWith('- ')) {
      if (!inList) {
        html.push('<ul>');
        inList = true;
      }
      html.push(`<li>${inlineMarkdownToHtml(line.slice(2)) || '<br>'}</li>`);
      continue;
    }
    closeList();
    if (line.startsWith('# ')) {
      html.push(`<h3>${inlineMarkdownToHtml(line.slice(2)) || '<br>'}</h3>`);
    } else if (line.startsWith('> ')) {
      html.push(
        `<blockquote>${inlineMarkdownToHtml(line.slice(2)) || '<br>'}</blockquote>`
      );
    } else {
      html.push(`<p>${inlineMarkdownToHtml(line)}</p>`);
    }
  }
  closeList();
  return html.join('');
}

function renderInlineBold(text: string): React.ReactNode {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-extrabold text-[var(--text)]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return part;
  });
}

const FormattedPostContent = React.memo(function FormattedPostContent({
  content,
}: {
  content: string;
}) {
  const lines = content.split('\n');
  return (
    <div className="mt-2.5 space-y-1 text-[13px] leading-6 text-[var(--text)] sm:text-sm sm:leading-7">
      {lines.map((rawLine, idx) => {
        const line = rawLine.trimEnd();
        if (!line.trim()) {
          return <div key={idx} className="h-1" />;
        }
        if (line.startsWith('# ')) {
          return (
            <h3
              key={idx}
              className="text-[15px] font-extrabold text-[var(--primary)] sm:text-base"
            >
              {renderInlineBold(line.slice(2))}
            </h3>
          );
        }
        if (line.startsWith('> ')) {
          return (
            <blockquote
              key={idx}
              className="rounded-xl border-r-2 border-[var(--gold)] bg-[var(--gold-soft)]/50 px-3 py-1.5 text-sm font-semibold text-[var(--text)]"
            >
              {renderInlineBold(line.slice(2))}
            </blockquote>
          );
        }
        if (line.startsWith('- ')) {
          return (
            <div key={idx} className="flex items-start gap-2 pr-1">
              <span className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--primary)]" />
              <span>{renderInlineBold(line.slice(2))}</span>
            </div>
          );
        }
        return <p key={idx}>{renderInlineBold(line)}</p>;
      })}
    </div>
  );
});

function RichPostEditor({
  editorRef,
  placeholder = 'اكتب تذكيراً، آية، دعاءً، أو رسالة تحفيز...',
  initialHtml,
  onCharCountChange,
}: {
  editorRef: React.RefObject<HTMLDivElement | null>;
  placeholder?: string;
  initialHtml?: string;
  onCharCountChange: (count: number) => void;
}) {
  const [emojiOpen, setEmojiOpen] = useState(false);
  const emojiBoxRef = useRef<HTMLDivElement>(null);

  const syncCount = useCallback(() => {
    const editor = editorRef.current;
    if (!editor) return;
    onCharCountChange((editor.innerText || '').trim().length);
  }, [editorRef, onCharCountChange]);

  useEffect(() => {
    const editor = editorRef.current;
    if (!editor || initialHtml === undefined) return;
    editor.innerHTML = initialHtml;
    syncCount();
  }, [editorRef, initialHtml, syncCount]);

  useEffect(() => {
    if (!emojiOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (
        emojiBoxRef.current &&
        !emojiBoxRef.current.contains(e.target as Node)
      ) {
        setEmojiOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [emojiOpen]);

  const applyFormat = (
    type: 'heading' | 'bold' | 'quote' | 'list' | 'normal'
  ) => {
    const editor = editorRef.current;
    if (!editor) return;
    editor.focus();

    if (type === 'bold') {
      document.execCommand('bold', false);
    } else if (type === 'heading') {
      document.execCommand('formatBlock', false, '<h3>');
    } else if (type === 'quote') {
      document.execCommand('formatBlock', false, '<blockquote>');
    } else if (type === 'list') {
      document.execCommand('insertUnorderedList', false);
    } else {
      if (document.queryCommandState('insertUnorderedList')) {
        document.execCommand('insertUnorderedList', false);
      }
      document.execCommand('formatBlock', false, '<p>');
      if (document.queryCommandState('bold')) {
        document.execCommand('bold', false);
      }
      document.execCommand('removeFormat', false);

      const sel = window.getSelection();
      if (sel && sel.rangeCount > 0) {
        const anchor = sel.anchorNode;
        const baseEl =
          anchor instanceof HTMLElement ? anchor : anchor?.parentElement;
        const block = baseEl?.closest('h1, h2, h3, blockquote');
        if (block && editor.contains(block)) {
          const p = document.createElement('p');
          while (block.firstChild) {
            p.appendChild(block.firstChild);
          }
          if (!p.childNodes.length) {
            p.appendChild(document.createElement('br'));
          }
          block.replaceWith(p);
          const range = document.createRange();
          range.selectNodeContents(p);
          range.collapse(false);
          sel.removeAllRanges();
          sel.addRange(range);
        }
      }
    }

    syncCount();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'Enter' || e.shiftKey) return;
    const editor = editorRef.current;
    const sel = window.getSelection();
    if (!editor || !sel || sel.rangeCount === 0) return;

    const anchor = sel.anchorNode;
    const baseEl =
      anchor instanceof HTMLElement ? anchor : anchor?.parentElement;
    const li = baseEl?.closest('li');
    const list = li?.closest('ul, ol');
    if (li && list && editor.contains(list)) {
      const isEmpty = (li.textContent || '').trim() === '';
      // If user clicked "نقطة" and pressed Enter on the first empty bullet, keep it and add a new bullet
      if (isEmpty && list.children.length === 1) {
        e.preventDefault();
        const nextLi = document.createElement('li');
        nextLi.appendChild(document.createElement('br'));
        list.appendChild(nextLi);
        const range = document.createRange();
        range.setStart(nextLi, 0);
        range.collapse(true);
        sel.removeAllRanges();
        sel.addRange(range);
      }
    }
  };

  const insertEmoji = (emoji: string) => {
    const editor = editorRef.current;
    if (!editor) return;
    editor.focus();
    document.execCommand('insertText', false, emoji);
    syncCount();
  };

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-5 gap-0.5 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)]/50 p-1 sm:inline-flex sm:gap-1">
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => applyFormat('heading')}
          title="عنوان كبير"
          className="inline-flex items-center justify-center gap-0.5 whitespace-nowrap rounded-lg px-1 py-1 text-[10px] font-bold text-[var(--text)] transition hover:bg-[var(--surface)] sm:gap-1 sm:px-2.5 sm:text-[11px]"
        >
          <LuHeading className="h-3 w-3 shrink-0 text-[var(--primary)] sm:h-3.5 sm:w-3.5" />
          <span>عنوان</span>
        </button>
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => applyFormat('bold')}
          title="خط عريض"
          className="inline-flex items-center justify-center gap-0.5 whitespace-nowrap rounded-lg px-1 py-1 text-[10px] font-bold text-[var(--text)] transition hover:bg-[var(--surface)] sm:gap-1 sm:px-2.5 sm:text-[11px]"
        >
          <LuBold className="h-3 w-3 shrink-0 text-[var(--primary)] sm:h-3.5 sm:w-3.5" />
          <span>عريض</span>
        </button>
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => applyFormat('quote')}
          title="اقتباس أو آية"
          className="inline-flex items-center justify-center gap-0.5 whitespace-nowrap rounded-lg px-1 py-1 text-[10px] font-bold text-[var(--text)] transition hover:bg-[var(--surface)] sm:gap-1 sm:px-2.5 sm:text-[11px]"
        >
          <LuQuote className="h-3 w-3 shrink-0 text-[var(--gold)] sm:h-3.5 sm:w-3.5" />
          <span>اقتباس</span>
        </button>
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => applyFormat('list')}
          title="نقطة قائمة"
          className="inline-flex items-center justify-center gap-0.5 whitespace-nowrap rounded-lg px-1 py-1 text-[10px] font-bold text-[var(--text)] transition hover:bg-[var(--surface)] sm:gap-1 sm:px-2.5 sm:text-[11px]"
        >
          <LuList className="h-3 w-3 shrink-0 text-[var(--primary)] sm:h-3.5 sm:w-3.5" />
          <span>نقطة</span>
        </button>
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => applyFormat('normal')}
          title="نص عادي"
          className="inline-flex items-center justify-center gap-0.5 whitespace-nowrap rounded-lg px-1 py-1 text-[10px] font-bold text-[var(--text-muted)] transition hover:bg-[var(--surface)] hover:text-[var(--text)] sm:gap-1 sm:px-2.5 sm:text-[11px]"
        >
          <LuRemoveFormatting className="h-3 w-3 shrink-0 sm:h-3.5 sm:w-3.5" />
          <span>عادي</span>
        </button>
      </div>

      <div className="relative" ref={emojiBoxRef}>
        <div
          ref={editorRef}
          contentEditable
          suppressContentEditableWarning
          dir="rtl"
          role="textbox"
          aria-multiline="true"
          data-placeholder={placeholder}
          onInput={syncCount}
          onKeyDown={handleKeyDown}
          onPaste={(e) => {
            e.preventDefault();
            const plain = e.clipboardData.getData('text/plain');
            document.execCommand('insertText', false, plain);
            syncCount();
          }}
          className="min-h-24 max-h-56 w-full overflow-y-auto rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)]/40 p-3 pb-10 pl-11 text-sm leading-relaxed text-[var(--text)] outline-none transition empty:before:pointer-events-none empty:before:text-[var(--text-muted)] empty:before:content-[attr(data-placeholder)] focus:border-[var(--primary)] focus:bg-[var(--surface)] [&_b]:font-extrabold [&_blockquote]:my-1 [&_blockquote]:rounded-xl [&_blockquote]:border-r-2 [&_blockquote]:border-[var(--gold)] [&_blockquote]:bg-[var(--gold-soft)]/50 [&_blockquote]:px-3 [&_blockquote]:py-1.5 [&_blockquote]:font-semibold [&_h3]:my-1 [&_h3]:text-base [&_h3]:font-extrabold [&_h3]:text-[var(--primary)] [&_li]:my-0.5 [&_strong]:font-extrabold [&_ul]:list-disc [&_ul]:pr-5"
        />

        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => setEmojiOpen((v) => !v)}
          aria-label="إضافة إيموجي"
          title="إضافة إيموجي"
          className={cn(
            'absolute bottom-2.5 left-2.5 flex h-8 w-8 items-center justify-center rounded-xl border transition',
            emojiOpen
              ? 'border-[var(--gold)] bg-[var(--gold-soft)] text-[var(--gold)]'
              : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] hover:border-[var(--gold)] hover:text-[var(--gold)]'
          )}
        >
          <LuSmile className="h-4 w-4" />
        </button>

        {emojiOpen && <EmojiPickerPopover onSelect={insertEmoji} />}
      </div>
    </div>
  );
}

const COMMUNITY_CACHE_TTL_MS = 10 * 60 * 1000;
const COMMUNITY_FRESH_MS = 25 * 1000;

export function CommunityClient({
  isAdmin,
  initialPosts,
}: {
  isAdmin: boolean;
  initialPosts?: PostItem[];
}) {
  const toast = useToast();
  const [posts, setPosts] = useState<PostItem[]>(() => initialPosts ?? []);
  const [filter, setFilter] = useState<'all' | PostCategory>('all');
  const [loading, setLoading] = useState(() => !initialPosts);
  const [loadError, setLoadError] = useState(false);

  // Seed client cache immediately from SSR initialPosts
  useEffect(() => {
    if (initialPosts) {
      writeClientCache('community:all', initialPosts);
    }
  }, [initialPosts]);

  // Composer state
  const [composerOpen, setComposerOpen] = useState(false);
  const [newCategory, setNewCategory] = useState<PostCategory>('reminder');
  const [charCount, setCharCount] = useState(0);
  const [publishing, setPublishing] = useState(false);
  const editorRef = useRef<HTMLDivElement>(null);

  // Edit post state
  const [editingPostId, setEditingPostId] = useState<string | null>(null);
  const [editCategory, setEditCategory] = useState<PostCategory>('reminder');
  const [editInitialHtml, setEditInitialHtml] = useState('');
  const [editCharCount, setEditCharCount] = useState(0);
  const [savingEdit, setSavingEdit] = useState(false);
  const editEditorRef = useRef<HTMLDivElement>(null);

  // Comments UI state
  const [openComments, setOpenComments] = useState<Record<string, boolean>>({});
  const [highlightedPostId, setHighlightedPostId] = useState<string | null>(null);
  const handledDeepLinkRef = useRef<string | null>(null);
  const [openReactionPostId, setOpenReactionPostId] = useState<string | null>(null);
  const [commentEmojiPostId, setCommentEmojiPostId] = useState<string | null>(null);
  const [openMenuPostId, setOpenMenuPostId] = useState<string | null>(null);
  const [commentInputs, setCommentInputs] = useState<Record<string, string>>({});
  const [sendingComment, setSendingComment] = useState<Record<string, boolean>>({});

  // Reactors modal state
  const [reactorsOpen, setReactorsOpen] = useState(false);
  const [reactorsLoading, setReactorsLoading] = useState(false);
  const [reactorsList, setReactorsList] = useState<ReactorItem[]>([]);
  const [reactorsTab, setReactorsTab] = useState<'all' | ReactionType>('all');

  const openReactorsModal = async (post: PostItem) => {
    setReactorsOpen(true);
    setReactorsTab('all');
    if (post.reactors && post.reactors.length > 0) {
      setReactorsList(post.reactors);
      setReactorsLoading(false);
      return;
    }

    setReactorsLoading(true);
    setReactorsList([]);
    try {
      const res = await fetch(`/api/community/${post.id}`, { cache: 'no-store' });
      if (!res.ok) throw new Error('reactors_failed');
      const data = await res.json();
      setReactorsList(data.reactors ?? []);
    } catch {
      toast.error('تعذر التحميل', 'تعذر عرض قائمة المتفاعلين.');
      setReactorsOpen(false);
    } finally {
      setReactorsLoading(false);
    }
  };

  const updatePostsAndCache = useCallback(
    (updater: (prev: PostItem[]) => PostItem[]) => {
      setPosts((prev) => {
        const next = updater(prev);
        invalidateClientCachePrefix('community:');
        writeClientCache(`community:${filter}`, next);
        return next;
      });
    },
    [filter]
  );

  const loadPosts = useCallback(
    async (
      targetFilter: 'all' | PostCategory = filter,
      options?: { force?: boolean }
    ) => {
      const cacheKey = `community:${targetFilter}`;
      const hit = readClientCacheMeta<PostItem[]>(cacheKey, COMMUNITY_CACHE_TTL_MS);
      let hasInstantData = false;

      if (hit) {
        setPosts(hit.value);
        setLoading(false);
        hasInstantData = true;
        if (!options?.force && hit.ageMs < COMMUNITY_FRESH_MS) {
          return;
        }
      } else if (targetFilter !== 'all') {
        const allHit = readClientCacheMeta<PostItem[]>(
          'community:all',
          COMMUNITY_CACHE_TTL_MS
        );
        if (allHit) {
          setPosts(allHit.value.filter((p) => p.category === targetFilter));
          setLoading(false);
          hasInstantData = true;
        }
      }

      setLoadError(false);
      try {
        const res = await fetch(`/api/community?category=${targetFilter}`, {
          cache: 'no-store',
        });
        if (!res.ok) throw new Error('community_failed');
        const data = await res.json();
        const nextPosts: PostItem[] = data.posts ?? [];
        setPosts(nextPosts);
        writeClientCache(cacheKey, nextPosts);
      } catch {
        if (!hasInstantData) setLoadError(true);
      } finally {
        setLoading(false);
      }
    },
    [filter]
  );

  useEffect(() => {
    loadPosts(filter);
  }, [filter, loadPosts]);

  useEffect(() => {
    if (typeof window === 'undefined' || posts.length === 0) return;
    const targetId = new URLSearchParams(window.location.search).get('post');
    if (!targetId || handledDeepLinkRef.current === targetId) return;

    const exists = posts.some((p) => p.id === targetId);
    if (!exists) {
      if (filter !== 'all') setFilter('all');
      return;
    }

    handledDeepLinkRef.current = targetId;
    setOpenComments((prev) => ({ ...prev, [targetId]: true }));
    setHighlightedPostId(targetId);

    requestAnimationFrame(() => {
      document
        .getElementById(`post-${targetId}`)
        ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });

    const timer = setTimeout(() => setHighlightedPostId(null), 3500);
    return () => clearTimeout(timer);
  }, [posts, filter]);

  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        loadPosts(filter);
      }
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [filter, loadPosts]);

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    const editor = editorRef.current;
    const trimmed = editor ? serializeEditorDom(editor) : '';
    if (publishing || trimmed.length < 2) return;

    if (trimmed.length > 1000) {
      toast.error('النص طويل جداً', 'الحد الأقصى للمنشور هو 1000 حرف.');
      return;
    }

    setPublishing(true);
    try {
      const res = await fetch('/api/community', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ category: newCategory, content: trimmed }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error('تعذر النشر', data.error || 'حاول مرة أخرى');
        return;
      }

      if (editor) editor.innerHTML = '';
      setCharCount(0);
      setComposerOpen(false);
      toast.success('تم النشر', 'جزاك الله خيراً على التذكير الطيب.');
      invalidateClientCachePrefix('community:');
      await loadPosts(filter, { force: true });
    } catch {
      toast.error('خطأ في الاتصال', 'تعذر نشر المنشور.');
    } finally {
      setPublishing(false);
    }
  };

  useEffect(() => {
    if (!openReactionPostId) return;
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target?.closest('[data-reaction-tray]')) {
        setOpenReactionPostId(null);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [openReactionPostId]);

  useEffect(() => {
    if (!openMenuPostId) return;
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target?.closest('[data-post-menu]')) {
        setOpenMenuPostId(null);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [openMenuPostId]);

  useEffect(() => {
    if (!commentEmojiPostId) return;
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target?.closest('[data-comment-emoji]')) {
        setCommentEmojiPostId(null);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [commentEmojiPostId]);

  const insertCommentEmoji = (postId: string, emoji: string) => {
    setCommentInputs((prev) => {
      const current = prev[postId] || '';
      if (current.length + emoji.length > 400) return prev;
      return { ...prev, [postId]: current + emoji };
    });
  };

  const handleReact = async (postId: string, type: ReactionType) => {
    setOpenReactionPostId(null);
    setPosts((prev) =>
      prev.map((p) => {
        if (p.id !== postId) return p;
        const prevReaction: ReactionType | null =
          p.myReaction ?? (p.likedByMe ? 'ameen' : null);
        const nextReaction: ReactionType | null =
          prevReaction === type ? null : type;
        const nextCounts: Record<ReactionType, number> = {
          ameen: p.reactionCounts?.ameen ?? (p.likedByMe && !p.reactionCounts ? p.likesCount : 0),
          love: p.reactionCounts?.love ?? 0,
          like: p.reactionCounts?.like ?? 0,
          bless: p.reactionCounts?.bless ?? 0,
        };
        if (prevReaction) {
          nextCounts[prevReaction] = Math.max(0, nextCounts[prevReaction] - 1);
        }
        if (nextReaction) {
          nextCounts[nextReaction] += 1;
        }
        const total = Object.values(nextCounts).reduce((a, b) => a + b, 0);
        return {
          ...p,
          myReaction: nextReaction,
          reactionCounts: nextCounts,
          totalReactions: total,
          likedByMe: nextReaction !== null,
          likesCount: total,
        };
      })
    );

    const res = await fetch(`/api/community/${postId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'react', type }),
    });
    if (res.ok) {
      const data = await res.json();
      updatePostsAndCache((prev) =>
        prev.map((p) =>
          p.id === postId
            ? {
                ...p,
                myReaction: data.myReaction,
                reactionCounts: data.reactionCounts,
                totalReactions: data.totalReactions,
                likedByMe: data.likedByMe,
                likesCount: data.likesCount,
                reactors: undefined,
              }
            : p
        )
      );
    }
  };

  const handleAddComment = async (e: React.FormEvent, postId: string) => {
    e.preventDefault();
    const text = (commentInputs[postId] || '').trim();
    if (!text || sendingComment[postId]) return;

    setSendingComment((prev) => ({ ...prev, [postId]: true }));
    try {
      const res = await fetch(`/api/community/${postId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'add_comment', content: text }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error('تعذر إضافة التعليق', data.error || 'حاول مرة أخرى');
        return;
      }

      setCommentInputs((prev) => ({ ...prev, [postId]: '' }));
      updatePostsAndCache((prev) =>
        prev.map((p) =>
          p.id === postId ? { ...p, comments: [...p.comments, data.comment] } : p
        )
      );
    } finally {
      setSendingComment((prev) => ({ ...prev, [postId]: false }));
    }
  };

  const handleDeleteComment = async (postId: string, commentId: string) => {
    const res = await fetch(`/api/community/${postId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'delete_comment', commentId }),
    });
    if (res.ok) {
      updatePostsAndCache((prev) =>
        prev.map((p) =>
          p.id === postId
            ? { ...p, comments: p.comments.filter((c) => c.id !== commentId) }
            : p
        )
      );
    }
  };

  const handleTogglePin = async (postId: string) => {
    const res = await fetch(`/api/community/${postId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'toggle_pin' }),
    });
    if (res.ok) {
      toast.info('تم التحديث', 'تم تحديث حالة التثبيت.');
      invalidateClientCachePrefix('community:');
      await loadPosts(filter, { force: true });
    }
  };

  const startEditPost = (post: PostItem) => {
    setEditingPostId(post.id);
    setEditCategory(post.category);
    setEditInitialHtml(markdownToEditorHtml(post.content));
    setEditCharCount(post.content.trim().length);
  };

  const cancelEditPost = () => {
    setEditingPostId(null);
    setEditInitialHtml('');
    setEditCharCount(0);
  };

  const handleSaveEdit = async (postId: string) => {
    const editor = editEditorRef.current;
    const trimmed = editor ? serializeEditorDom(editor) : '';
    if (trimmed.length < 2 || trimmed.length > 1000 || savingEdit) return;
    setSavingEdit(true);
    try {
      const res = await fetch(`/api/community/${postId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: trimmed, category: editCategory }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error('تعذر التعديل', data?.error || 'حاول مرة أخرى.');
        return;
      }
      setPosts((prev) =>
        prev.map((p) =>
          p.id === postId
            ? { ...p, content: data.post.content, category: data.post.category }
            : p
        )
      );
      invalidateClientCachePrefix('community:');
      setEditingPostId(null);
      toast.success('تم التعديل', 'تم تحديث المنشور بنجاح.');
    } catch {
      toast.error('تعذر التعديل', 'تحقق من الاتصال بالإنترنت.');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDeletePost = async (postId: string) => {
    const res = await fetch(`/api/community/${postId}`, { method: 'DELETE' });
    if (!res.ok) {
      toast.error('تعذر الحذف', 'حاول مرة أخرى.');
      return;
    }
    setPosts((prev) => prev.filter((p) => p.id !== postId));
    invalidateClientCachePrefix('community:');
    toast.info('تم الحذف', 'تمت إزالة المنشور.');
  };

  return (
    <div className="mx-auto max-w-2xl space-y-3 sm:space-y-3.5">
      {/* Compact Spiritual Hero Header */}
      <section className="flex items-center justify-between gap-2.5 rounded-2xl border border-[var(--border)] bg-gradient-to-l from-[var(--primary-soft)] via-[var(--surface)] to-[var(--gold-soft)] px-3 py-2.5 shadow-xs sm:rounded-3xl sm:px-4 sm:py-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--primary)] text-white shadow-xs sm:h-9 sm:w-9 sm:rounded-2xl">
            <LuBookOpen className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <h1 className="text-base font-extrabold text-[var(--text)] sm:text-lg">
              مجتمع قضاء
            </h1>
            <p className="truncate text-[11px] text-[var(--text-muted)] sm:text-xs">
              ﴿وَذَكِّرْ فَإِنَّ الذِّكْرَىٰ تَنفَعُ الْمُؤْمِنِينَ﴾
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setComposerOpen((v) => !v)}
          className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-[var(--primary)] px-3 py-1.5 text-xs font-extrabold text-white shadow-xs transition hover:bg-[var(--primary-hover)] sm:hidden"
        >
          {composerOpen ? (
            <>
              <LuX className="h-3.5 w-3.5" />
              <span>إغلاق</span>
            </>
          ) : (
            <>
              <LuPlus className="h-3.5 w-3.5" />
              <span>منشور</span>
            </>
          )}
        </button>
      </section>

      {/* Post Composer (collapsible on mobile, always open on sm+) */}
      <section
        className={cn(
          'rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3 shadow-sm sm:block sm:rounded-3xl sm:p-4',
          composerOpen ? 'block' : 'hidden'
        )}
      >
        <form onSubmit={handlePublish} className="space-y-2.5">
          {/* Single-row scrollable categories */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {CATEGORIES.map((cat) => {
              const Icon = cat.icon;
              const selected = newCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setNewCategory(cat.id)}
                  className={cn(
                    'inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-xl border px-2.5 py-1 text-[11px] font-bold transition sm:px-3 sm:py-1.5 sm:text-xs',
                    selected
                      ? 'border-[var(--primary)] bg-[var(--primary)] text-white shadow-xs'
                      : 'border-[var(--border)] bg-[var(--surface-muted)]/60 text-[var(--text-muted)] hover:text-[var(--text)]'
                  )}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{cat.label}</span>
                </button>
              );
            })}
          </div>

          <RichPostEditor
            editorRef={editorRef}
            onCharCountChange={setCharCount}
          />

          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] text-[var(--text-muted)]">
              {charCount} / 1000
            </span>
            <button
              type="submit"
              disabled={publishing || charCount < 2}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--primary)] px-4 py-2 text-xs font-extrabold text-white shadow-xs transition hover:bg-[var(--primary-hover)] disabled:opacity-50"
            >
              <LuSend className="h-3.5 w-3.5" />
              <span>{publishing ? 'جاري النشر...' : 'نشر'}</span>
            </button>
          </div>
        </form>
      </section>

      {/* Single-row Category Filter Pills */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => setFilter('all')}
          className={cn(
            'shrink-0 whitespace-nowrap rounded-xl border px-3 py-1.5 text-xs font-bold transition',
            filter === 'all'
              ? 'border-[var(--primary)] bg-[var(--primary-soft)] text-[var(--primary)]'
              : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] hover:text-[var(--text)]'
          )}
        >
          الكل
        </button>
        {CATEGORIES.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => setFilter(cat.id)}
            className={cn(
              'shrink-0 whitespace-nowrap rounded-xl border px-3 py-1.5 text-xs font-bold transition',
              filter === cat.id
                ? 'border-[var(--primary)] bg-[var(--primary-soft)] text-[var(--primary)]'
                : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] hover:text-[var(--text)]'
            )}
          >
            {cat.label}
          </button>
        ))}
      </div>

      {/* Posts Feed */}
      {loadError && posts.length === 0 ? (
        <div className="rounded-3xl border border-rose-500/30 bg-[var(--surface)] p-6 text-center">
          <p className="text-sm font-bold text-[var(--text)]">
            تعذر تحميل منشورات المجتمع
          </p>
          <button
            type="button"
            onClick={() => loadPosts(filter)}
            className="mt-3 rounded-xl bg-[var(--primary)] px-4 py-2 text-xs font-bold text-white hover:bg-[var(--primary-hover)]"
          >
            إعادة المحاولة
          </button>
        </div>
      ) : loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-40 animate-pulse rounded-3xl border border-[var(--border)] bg-[var(--surface)]"
            />
          ))}
        </div>
      ) : posts.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-[var(--border)] bg-[var(--surface)] p-10 text-center">
          <p className="text-sm font-bold text-[var(--text)]">
            لا توجد منشورات هنا بعد
          </p>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            كن أول من يبدأ بذكر الله أو تذكير الشباب!
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {posts.map((post) => {
            const catMeta = CATEGORY_MAP[post.category] || CATEGORIES[0];
            const CatIcon = catMeta.icon;
            const commentsOpen = Boolean(openComments[post.id]);

            return (
              <article
                key={post.id}
                id={`post-${post.id}`}
                className={cn(
                  'rounded-2xl border bg-[var(--surface)] p-3.5 shadow-sm transition [content-visibility:auto] [contain-intrinsic-size:auto_220px] sm:rounded-3xl sm:p-4',
                  highlightedPostId === post.id
                    ? 'border-[var(--primary)] ring-2 ring-[var(--primary)]/35'
                    : post.isPinned
                      ? 'border-[var(--gold)]/50 ring-1 ring-[var(--gold)]/20'
                      : 'border-[var(--border)]'
                )}
              >
                {/* Post Header */}
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 flex-1 items-center gap-2.5">
                    <Avatar
                      name={post.author.name}
                      image={post.author.image}
                      size="md"
                    />
                    <div className="min-w-0">
                      <span className="block break-words text-[13px] leading-snug font-extrabold text-[var(--text)] sm:text-sm">
                        {post.author.name}
                      </span>
                      <p className="text-[11px] text-[var(--text-muted)]">
                        {formatRelativeArabic(post.createdAt)}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    {post.isPinned && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-[var(--gold)]/30 bg-[var(--gold-soft)] px-2.5 py-0.5 text-[10px] font-bold text-[var(--gold)]">
                        <LuPin className="h-3 w-3" />
                        مثبت
                      </span>
                    )}
                    <span
                      className={cn(
                        'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-bold',
                        catMeta.badgeClass
                      )}
                    >
                      <CatIcon className="h-3 w-3" />
                      <span>{catMeta.label}</span>
                    </span>
                  </div>
                </div>

                {/* Post Content / Inline Edit */}
                {editingPostId === post.id ? (
                  <div className="mt-3 space-y-2.5 rounded-2xl border border-[var(--primary)]/30 bg-[var(--surface-muted)]/45 p-3">
                    <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                      {CATEGORIES.map((cat) => {
                        const Icon = cat.icon;
                        const active = editCategory === cat.id;
                        return (
                          <button
                            key={cat.id}
                            type="button"
                            onClick={() => setEditCategory(cat.id)}
                            className={cn(
                              'inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-bold transition',
                              active
                                ? 'border-[var(--primary)] bg-[var(--primary)] text-white'
                                : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)]'
                            )}
                          >
                            <Icon className="h-3 w-3" />
                            <span>{cat.label}</span>
                          </button>
                        );
                      })}
                    </div>
                    <RichPostEditor
                      key={editingPostId}
                      editorRef={editEditorRef}
                      initialHtml={editInitialHtml}
                      onCharCountChange={setEditCharCount}
                    />
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] text-[var(--text-muted)]">
                        {editCharCount} / 1000
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={cancelEditPost}
                          disabled={savingEdit}
                          className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs font-bold text-[var(--text-muted)] transition hover:text-[var(--text)]"
                        >
                          إلغاء
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSaveEdit(post.id)}
                          disabled={
                            savingEdit ||
                            editCharCount < 2 ||
                            editCharCount > 1000
                          }
                          className="rounded-xl bg-[var(--primary)] px-3.5 py-1.5 text-xs font-bold text-white transition hover:opacity-90 disabled:opacity-50"
                        >
                          {savingEdit ? 'جاري الحفظ...' : 'حفظ التعديل'}
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <FormattedPostContent content={post.content} />
                )}

                {/* Post Actions */}
                {(() => {
                  const activeReactionKey: ReactionType | null =
                    post.myReaction ?? (post.likedByMe ? 'ameen' : null);
                  const activeReactionMeta = activeReactionKey
                    ? REACTIONS.find((r) => r.id === activeReactionKey)
                    : null;
                  const totalReactions = post.totalReactions ?? post.likesCount ?? 0;
                  const counts = post.reactionCounts ?? {
                    ameen: post.likesCount || 0,
                    love: 0,
                    like: 0,
                    bless: 0,
                  };
                  const activeEmojis = REACTIONS.filter((r) => counts[r.id] > 0);
                  const trayOpen = openReactionPostId === post.id;

                  return (
                    <div className="mt-3 flex items-center justify-between gap-1 border-t border-[var(--border)] pt-2.5 sm:gap-2">
                      <div className="flex min-w-0 items-center gap-1 sm:gap-2">
                        <div
                          data-reaction-tray
                          onMouseEnter={() => setOpenReactionPostId(post.id)}
                          onMouseLeave={() =>
                            setOpenReactionPostId((curr) =>
                              curr === post.id ? null : curr
                            )
                          }
                          className="relative inline-flex shrink-0 items-center"
                        >
                          {/* Facebook-style Floating Reactions Tray */}
                          {trayOpen && (
                            <div className="absolute bottom-full right-0 z-30 pb-1.5">
                              <div className="flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface)] px-2 py-1 shadow-xl">
                                {REACTIONS.map((reaction) => {
                                  const isSelected = activeReactionKey === reaction.id;
                                  return (
                                    <button
                                      key={reaction.id}
                                      type="button"
                                      onClick={() => handleReact(post.id, reaction.id)}
                                      title={reaction.label}
                                      className={cn(
                                        'group flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2 py-1 text-xs font-bold transition-transform hover:scale-115 active:scale-95',
                                        isSelected
                                          ? 'bg-[var(--primary)]/12 text-[var(--primary)]'
                                          : 'hover:bg-[var(--surface-muted)]'
                                      )}
                                    >
                                      <span className="text-base leading-none">
                                        {reaction.emoji}
                                      </span>
                                      <span className="hidden text-[11px] sm:inline">
                                        {reaction.label}
                                      </span>
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          )}

                          {/* Main Reaction Pill + Picker Trigger */}
                          <div className="inline-flex shrink-0 items-center overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface-muted)]/60">
                            <button
                              type="button"
                              onClick={() =>
                                handleReact(post.id, activeReactionKey ?? 'ameen')
                              }
                              className={cn(
                                'inline-flex items-center gap-1 whitespace-nowrap px-2 py-1.5 text-[11px] font-bold transition sm:gap-1.5 sm:px-2.5 sm:text-xs',
                                activeReactionMeta
                                  ? activeReactionMeta.activeClass
                                  : 'text-[var(--text-muted)] hover:text-[var(--primary)]'
                              )}
                            >
                              {activeReactionMeta ? (
                                <span className="text-sm leading-none">
                                  {activeReactionMeta.emoji}
                                </span>
                              ) : (
                                <LuHeart className="h-3.5 w-3.5 shrink-0" />
                              )}
                              {activeReactionMeta ? (
                                <>
                                  <span className="sm:hidden">
                                    {activeReactionMeta.shortLabel ?? activeReactionMeta.label}
                                  </span>
                                  <span className="hidden sm:inline">
                                    {activeReactionMeta.label}
                                  </span>
                                </>
                              ) : (
                                <span>آمين</span>
                              )}
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                setOpenReactionPostId((curr) =>
                                  curr === post.id ? null : post.id
                                )
                              }
                              title="اختر تفاعل (أحببته / أعجبني / آمين)"
                              aria-label="اختر تفاعل"
                              className="border-r border-[var(--border)] px-1.5 py-1.5 text-[10px] text-[var(--text-muted)] transition hover:bg-[var(--surface-muted)] hover:text-[var(--text)] sm:px-2 sm:text-[11px]"
                            >
                              ❤️👍
                            </button>
                          </div>
                        </div>

                        {totalReactions > 0 && (
                          <button
                            type="button"
                            onClick={() => openReactorsModal(post)}
                            title={activeEmojis
                              .map((r) => `${r.label}: ${counts[r.id]}`)
                              .join(' • ')}
                            className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface-muted)]/40 px-1.5 py-1 text-[10px] font-bold text-[var(--text-muted)] transition hover:border-[var(--primary)]/50 hover:text-[var(--text)] sm:px-2 sm:text-[11px]"
                          >
                            <span className="flex -space-x-1 space-x-reverse">
                              {(activeEmojis.length > 0
                                ? activeEmojis
                                : [REACTIONS[0]]
                              ).map((r) => (
                                <span key={r.id} className="text-xs leading-none">
                                  {r.emoji}
                                </span>
                              ))}
                            </span>
                            <span>{totalReactions}</span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() =>
                            setOpenComments((prev) => ({
                              ...prev,
                              [post.id]: !prev[post.id],
                            }))
                          }
                          className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-xl border border-[var(--border)] bg-[var(--surface-muted)]/60 px-2 py-1 text-[11px] font-bold text-[var(--text-muted)] transition hover:text-[var(--primary)] sm:gap-1.5 sm:px-3 sm:py-1.5 sm:text-xs"
                        >
                          <LuMessageCircle className="h-3.5 w-3.5" />
                          <span>
                            تعليق{post.comments.length > 0 ? ` (${post.comments.length})` : ''}
                          </span>
                        </button>
                      </div>

                  {/* Desktop inline post actions */}
                  <div className="hidden shrink-0 items-center gap-1 sm:flex">
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => handleTogglePin(post.id)}
                        title={post.isPinned ? 'إلغاء التثبيت' : 'تثبيت المنشور'}
                        className={cn(
                          'rounded-xl p-2 text-xs transition',
                          post.isPinned
                            ? 'bg-[var(--gold-soft)] text-[var(--gold)]'
                            : 'text-[var(--text-muted)] hover:bg-[var(--surface-muted)]'
                        )}
                      >
                        <LuPin className="h-3.5 w-3.5" />
                      </button>
                    )}

                    {post.canDelete && (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            editingPostId === post.id
                              ? cancelEditPost()
                              : startEditPost(post)
                          }
                          title="تعديل المنشور"
                          className={cn(
                            'rounded-xl p-2 text-xs transition',
                            editingPostId === post.id
                              ? 'bg-[var(--primary)]/15 text-[var(--primary)]'
                              : 'text-[var(--text-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--primary)]'
                          )}
                        >
                          <LuPencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeletePost(post.id)}
                          title="حذف المنشور"
                          className="rounded-xl p-2 text-xs text-[var(--text-muted)] transition hover:bg-rose-500/10 hover:text-rose-500"
                        >
                          <LuTrash2 className="h-3.5 w-3.5" />
                        </button>
                      </>
                    )}
                  </div>

                  {/* Mobile 3-dots menu */}
                  {(isAdmin || post.canDelete) && (
                    <div className="relative shrink-0 sm:hidden" data-post-menu>
                      <button
                        type="button"
                        onClick={() =>
                          setOpenMenuPostId((curr) =>
                            curr === post.id ? null : post.id
                          )
                        }
                        aria-label="خيارات المنشور"
                        title="خيارات المنشور"
                        className="flex h-7 w-7 items-center justify-center rounded-xl text-[var(--text-muted)] transition hover:bg-[var(--surface-muted)] hover:text-[var(--text)]"
                      >
                        <LuEllipsisVertical className="h-4 w-4" />
                      </button>

                      {openMenuPostId === post.id && (
                        <div className="absolute bottom-full left-0 z-30 mb-1.5 w-40 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-1.5 shadow-xl">
                          {isAdmin && (
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuPostId(null);
                                handleTogglePin(post.id);
                              }}
                              className={cn(
                                'flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-xs font-bold transition',
                                post.isPinned
                                  ? 'text-[var(--gold)] hover:bg-[var(--gold-soft)]/50'
                                  : 'text-[var(--text)] hover:bg-[var(--surface-muted)]'
                              )}
                            >
                              <LuPin className="h-3.5 w-3.5 shrink-0" />
                              <span>{post.isPinned ? 'إلغاء التثبيت' : 'تثبيت المنشور'}</span>
                            </button>
                          )}

                          {post.canDelete && (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuPostId(null);
                                  if (editingPostId === post.id) {
                                    cancelEditPost();
                                  } else {
                                    startEditPost(post);
                                  }
                                }}
                                className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-xs font-bold text-[var(--text)] transition hover:bg-[var(--surface-muted)]"
                              >
                                <LuPencil className="h-3.5 w-3.5 shrink-0 text-[var(--primary)]" />
                                <span>تعديل المنشور</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuPostId(null);
                                  handleDeletePost(post.id);
                                }}
                                className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-xs font-bold text-rose-600 transition hover:bg-rose-500/10 dark:text-rose-400"
                              >
                                <LuTrash2 className="h-3.5 w-3.5 shrink-0" />
                                <span>حذف المنشور</span>
                              </button>
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
                  );
                })()}

                {/* Collapsible Comments Section */}
                {commentsOpen && (
                  <div className="mt-3 space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)]/45 p-3">
                    {post.comments.length > 0 && (
                      <div className="space-y-2.5">
                        {post.comments.map((comment) => (
                          <div
                            key={comment.id}
                            className="flex items-start justify-between gap-2 rounded-xl bg-[var(--surface)] px-3 py-2 text-xs"
                          >
                            <div className="flex min-w-0 items-start gap-2">
                              <Avatar
                                name={comment.author.name}
                                image={comment.author.image}
                                size="sm"
                              />
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                  <span className="font-bold text-[var(--text)]">
                                    {comment.author.name}
                                  </span>
                                  <span className="text-[10px] text-[var(--text-muted)]">
                                    {formatRelativeArabic(comment.createdAt)}
                                  </span>
                                </div>
                                <p className="mt-0.5 leading-relaxed text-[var(--text)]">
                                  {comment.content}
                                </p>
                              </div>
                            </div>

                            {comment.canDelete && (
                              <button
                                type="button"
                                onClick={() =>
                                  handleDeleteComment(post.id, comment.id)
                                }
                                title="حذف التعليق"
                                className="shrink-0 rounded-lg p-1 text-[var(--text-muted)] hover:text-rose-500"
                              >
                                <LuTrash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    )}

                    <form
                      onSubmit={(e) => handleAddComment(e, post.id)}
                      className="flex items-center gap-2"
                    >
                      <div className="relative flex-1" data-comment-emoji>
                        <input
                          type="text"
                          maxLength={400}
                          value={commentInputs[post.id] || ''}
                          onChange={(e) =>
                            setCommentInputs((prev) => ({
                              ...prev,
                              [post.id]: e.target.value,
                            }))
                          }
                          placeholder="أضف تعليقاً طيباً..."
                          className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] py-2 pr-3 pl-9 text-xs text-[var(--text)] outline-none focus:border-[var(--primary)]"
                        />
                        <button
                          type="button"
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() =>
                            setCommentEmojiPostId((curr) =>
                              curr === post.id ? null : post.id
                            )
                          }
                          aria-label="إضافة إيموجي للتعليق"
                          title="إضافة إيموجي"
                          className={cn(
                            'absolute top-1/2 left-1.5 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-lg transition',
                            commentEmojiPostId === post.id
                              ? 'bg-[var(--gold-soft)] text-[var(--gold)]'
                              : 'text-[var(--text-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--gold)]'
                          )}
                        >
                          <LuSmile className="h-4 w-4" />
                        </button>

                        {commentEmojiPostId === post.id && (
                          <EmojiPickerPopover
                            position="top"
                            align="right"
                            onSelect={(emoji) => insertCommentEmoji(post.id, emoji)}
                          />
                        )}
                      </div>
                      <button
                        type="submit"
                        disabled={
                          Boolean(sendingComment[post.id]) ||
                          !(commentInputs[post.id] || '').trim()
                        }
                        className="rounded-xl bg-[var(--primary)] px-3.5 py-2 text-xs font-bold text-white transition hover:bg-[var(--primary-hover)] disabled:opacity-50"
                      >
                        {sendingComment[post.id] ? '...' : 'إرسال'}
                      </button>
                    </form>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* Facebook-style Reactors Modal */}
      {reactorsOpen && (
        <div
          onClick={() => setReactorsOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm overflow-hidden rounded-3xl border border-[var(--border)] bg-[var(--surface)] shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[var(--border)] px-4 py-3">
              <h3 className="text-sm font-extrabold text-[var(--text)]">
                المتفاعلون ({reactorsList.length})
              </h3>
              <button
                type="button"
                onClick={() => setReactorsOpen(false)}
                aria-label="إغلاق"
                className="flex h-7 w-7 items-center justify-center rounded-xl text-[var(--text-muted)] transition hover:bg-[var(--surface-muted)] hover:text-[var(--text)]"
              >
                <LuX className="h-4 w-4" />
              </button>
            </div>

            {!reactorsLoading && reactorsList.length > 0 && (
              <div className="flex items-center gap-1.5 overflow-x-auto border-b border-[var(--border)] px-3 py-2">
                <button
                  type="button"
                  onClick={() => setReactorsTab('all')}
                  className={cn(
                    'shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold transition',
                    reactorsTab === 'all'
                      ? 'bg-[var(--primary)] text-white'
                      : 'bg-[var(--surface-muted)] text-[var(--text-muted)]'
                  )}
                >
                  الكل ({reactorsList.length})
                </button>
                {REACTIONS.map((r) => {
                  const count = reactorsList.filter((item) => item.type === r.id).length;
                  if (count === 0) return null;
                  return (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => setReactorsTab(r.id)}
                      className={cn(
                        'inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold transition',
                        reactorsTab === r.id
                          ? 'bg-[var(--primary)] text-white'
                          : 'bg-[var(--surface-muted)] text-[var(--text-muted)]'
                      )}
                    >
                      <span>{r.emoji}</span>
                      <span>{count}</span>
                    </button>
                  );
                })}
              </div>
            )}

            <div className="max-h-72 divide-y divide-[var(--border)] overflow-y-auto">
              {reactorsLoading ? (
                <div className="space-y-2.5 p-4">
                  {[1, 2, 3].map((i) => (
                    <div
                      key={i}
                      className="h-10 animate-pulse rounded-xl bg-[var(--surface-muted)]"
                    />
                  ))}
                </div>
              ) : (
                (reactorsTab === 'all'
                  ? reactorsList
                  : reactorsList.filter((r) => r.type === reactorsTab)
                ).map((reactor) => {
                  const meta =
                    REACTIONS.find((r) => r.id === reactor.type) ?? REACTIONS[0];
                  return (
                    <div
                      key={reactor.userId}
                      className="flex items-center justify-between gap-3 px-4 py-2.5"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <Avatar
                          name={reactor.name}
                          image={reactor.image}
                          size="sm"
                        />
                        <span className="truncate text-xs font-bold text-[var(--text)]">
                          {reactor.name}
                        </span>
                      </div>
                      <span
                        title={meta.label}
                        className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[var(--surface-muted)] px-2 py-0.5 text-[11px] font-semibold text-[var(--text-muted)]"
                      >
                        <span>{meta.emoji}</span>
                        <span>{meta.label}</span>
                      </span>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
