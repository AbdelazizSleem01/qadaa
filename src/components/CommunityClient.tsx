'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  LuBold,
  LuBookOpen,
  LuFlame,
  LuHeading,
  LuHeart,
  LuList,
  LuMessageCircle,
  LuPin,
  LuPlus,
  LuQuote,
  LuRemoveFormatting,
  LuSend,
  LuSparkles,
  LuTrash2,
  LuX,
} from 'react-icons/lu';
import { Avatar } from './Avatar';
import { useToast } from './NotificationProvider';
import { cn, formatRelativeArabic } from '@/lib/utils';
import { readClientCache, writeClientCache } from '@/lib/clientCache';
import type { PostCategory } from '@/models/Post';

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

interface PostItem {
  id: string;
  category: PostCategory;
  content: string;
  isPinned: boolean;
  createdAt: string;
  author: PostAuthor;
  likesCount: number;
  likedByMe: boolean;
  canDelete: boolean;
  comments: CommentItem[];
}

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

function FormattedPostContent({ content }: { content: string }) {
  const lines = content.split('\n');
  return (
    <div className="mt-3 space-y-1.5 text-sm leading-7 text-[var(--text)] sm:text-[15px]">
      {lines.map((rawLine, idx) => {
        const line = rawLine.trimEnd();
        if (!line.trim()) {
          return <div key={idx} className="h-1" />;
        }
        if (line.startsWith('# ')) {
          return (
            <h3
              key={idx}
              className="text-base font-extrabold text-[var(--primary)] sm:text-lg"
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
}

export function CommunityClient({
  isAdmin,
}: {
  isAdmin: boolean;
}) {
  const toast = useToast();
  const [posts, setPosts] = useState<PostItem[]>([]);
  const [filter, setFilter] = useState<'all' | PostCategory>('all');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

  // Composer state
  const [composerOpen, setComposerOpen] = useState(false);
  const [newCategory, setNewCategory] = useState<PostCategory>('reminder');
  const [charCount, setCharCount] = useState(0);
  const [publishing, setPublishing] = useState(false);
  const editorRef = useRef<HTMLDivElement>(null);

  // Comments UI state
  const [openComments, setOpenComments] = useState<Record<string, boolean>>({});
  const [commentInputs, setCommentInputs] = useState<Record<string, string>>({});
  const [sendingComment, setSendingComment] = useState<Record<string, boolean>>({});

  const loadPosts = useCallback(
    async (targetFilter: 'all' | PostCategory = filter) => {
      const cacheKey = `community:${targetFilter}`;
      const cached = readClientCache<PostItem[]>(cacheKey, 2 * 60 * 1000);
      if (cached) {
        setPosts(cached);
        setLoading(false);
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
        if (!cached) setLoadError(true);
      } finally {
        setLoading(false);
      }
    },
    [filter]
  );

  useEffect(() => {
    loadPosts(filter);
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
      await loadPosts(filter);
    } catch {
      toast.error('خطأ في الاتصال', 'تعذر نشر المنشور.');
    } finally {
      setPublishing(false);
    }
  };

  const handleToggleLike = async (postId: string) => {
    setPosts((prev) =>
      prev.map((p) => {
        if (p.id !== postId) return p;
        const nextLiked = !p.likedByMe;
        return {
          ...p,
          likedByMe: nextLiked,
          likesCount: Math.max(0, p.likesCount + (nextLiked ? 1 : -1)),
        };
      })
    );

    const res = await fetch(`/api/community/${postId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'toggle_like' }),
    });
    if (res.ok) {
      const data = await res.json();
      setPosts((prev) =>
        prev.map((p) =>
          p.id === postId
            ? { ...p, likedByMe: data.likedByMe, likesCount: data.likesCount }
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
      setPosts((prev) =>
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
      setPosts((prev) =>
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
      await loadPosts(filter);
    }
  };

  const handleDeletePost = async (postId: string) => {
    const res = await fetch(`/api/community/${postId}`, { method: 'DELETE' });
    if (!res.ok) {
      toast.error('تعذر الحذف', 'حاول مرة أخرى.');
      return;
    }
    setPosts((prev) => prev.filter((p) => p.id !== postId));
    toast.info('تم الحذف', 'تمت إزالة المنشور.');
  };

  const syncCharCount = () => {
    const editor = editorRef.current;
    if (!editor) return;
    const text = (editor.innerText || '').trim();
    setCharCount(text.length);
  };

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

      // Ensure any remaining heading/blockquote around selection is unwrapped to <p>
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

    syncCharCount();
  };

  return (
    <div className="space-y-3.5 sm:space-y-4">
      {/* Compact Spiritual Hero Header */}
      <section className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--border)] bg-gradient-to-l from-[var(--primary-soft)] via-[var(--surface)] to-[var(--gold-soft)] px-3.5 py-3 shadow-xs sm:rounded-3xl sm:px-5 sm:py-4">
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
          'rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3.5 shadow-sm sm:block sm:rounded-3xl sm:p-5',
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

          {/* Mobile-friendly Visual WYSIWYG Formatting Toolbar */}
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

          <div
            ref={editorRef}
            contentEditable
            suppressContentEditableWarning
            dir="rtl"
            role="textbox"
            aria-multiline="true"
            data-placeholder="اكتب تذكيراً، آية، دعاءً، أو رسالة تحفيز..."
            onInput={syncCharCount}
            onPaste={(e) => {
              e.preventDefault();
              const plain = e.clipboardData.getData('text/plain');
              document.execCommand('insertText', false, plain);
              syncCharCount();
            }}
            className="min-h-24 max-h-56 w-full overflow-y-auto rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)]/40 p-3 text-sm leading-relaxed text-[var(--text)] outline-none transition empty:before:pointer-events-none empty:before:text-[var(--text-muted)] empty:before:content-[attr(data-placeholder)] focus:border-[var(--primary)] focus:bg-[var(--surface)] [&_b]:font-extrabold [&_blockquote]:my-1 [&_blockquote]:rounded-xl [&_blockquote]:border-r-2 [&_blockquote]:border-[var(--gold)] [&_blockquote]:bg-[var(--gold-soft)]/50 [&_blockquote]:px-3 [&_blockquote]:py-1.5 [&_blockquote]:font-semibold [&_h3]:my-1 [&_h3]:text-base [&_h3]:font-extrabold [&_h3]:text-[var(--primary)] [&_li]:my-0.5 [&_strong]:font-extrabold [&_ul]:list-disc [&_ul]:pr-5"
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
        <div className="space-y-4">
          {posts.map((post) => {
            const catMeta = CATEGORY_MAP[post.category] || CATEGORIES[0];
            const CatIcon = catMeta.icon;
            const commentsOpen = Boolean(openComments[post.id]);

            return (
              <article
                key={post.id}
                className={cn(
                  'rounded-3xl border bg-[var(--surface)] p-4 shadow-sm transition sm:p-5',
                  post.isPinned
                    ? 'border-[var(--gold)]/50 ring-1 ring-[var(--gold)]/20'
                    : 'border-[var(--border)]'
                )}
              >
                {/* Post Header */}
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <Avatar
                      name={post.author.name}
                      image={post.author.image}
                      size="md"
                    />
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-sm font-extrabold text-[var(--text)]">
                          {post.author.name}
                        </span>
                        {post.author.role === 'admin' && (
                          <span className="rounded-full bg-[var(--primary-soft)] px-2 py-0.5 text-[10px] font-bold text-[var(--primary)]">
                            أدمن
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-[var(--text-muted)]">
                        {formatRelativeArabic(post.createdAt)}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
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

                {/* Post Content */}
                <FormattedPostContent content={post.content} />

                {/* Post Actions */}
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] pt-3">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleToggleLike(post.id)}
                      className={cn(
                        'inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition',
                        post.likedByMe
                          ? 'border-rose-500/35 bg-rose-500/12 text-rose-600 dark:text-rose-400'
                          : 'border-[var(--border)] bg-[var(--surface-muted)]/60 text-[var(--text-muted)] hover:text-rose-500'
                      )}
                    >
                      <LuHeart
                        className={cn(
                          'h-3.5 w-3.5',
                          post.likedByMe && 'fill-current'
                        )}
                      />
                      <span>{post.likesCount > 0 ? post.likesCount : 'آمين'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        setOpenComments((prev) => ({
                          ...prev,
                          [post.id]: !prev[post.id],
                        }))
                      }
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)]/60 px-3 py-1.5 text-xs font-bold text-[var(--text-muted)] transition hover:text-[var(--primary)]"
                    >
                      <LuMessageCircle className="h-3.5 w-3.5" />
                      <span>
                        تعليق{post.comments.length > 0 ? ` (${post.comments.length})` : ''}
                      </span>
                    </button>
                  </div>

                  <div className="flex items-center gap-1">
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
                      <button
                        type="button"
                        onClick={() => handleDeletePost(post.id)}
                        title="حذف المنشور"
                        className="rounded-xl p-2 text-xs text-[var(--text-muted)] transition hover:bg-rose-500/10 hover:text-rose-500"
                      >
                        <LuTrash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>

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
                        className="flex-1 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs text-[var(--text)] outline-none focus:border-[var(--primary)]"
                      />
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
    </div>
  );
}
