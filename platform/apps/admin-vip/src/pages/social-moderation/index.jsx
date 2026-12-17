import React, { useState, useEffect, useCallback, useRef } from 'react';
import Header from '../../components/ui/Header';
import LoadingSpinner from '../../components/LoadingSpinner';
import { useTranslation } from 'react-i18next';
import { getAccessToken } from 'services/authStore';
import {
  Search, Trash2, Eye, EyeOff, ChevronLeft, ChevronRight, X,
  BadgeCheck, MessageCircle, ShieldAlert, Users, ChevronDown, Music, Play,
} from 'lucide-react';

const API_URL = import.meta.env.VITE_ADMIN_API_URL || '';
const LIMIT = 50;

const fmtDate = (v) => {
  if (!v) return '—';
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return String(v);
  return d.toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' });
};

const SECTION_TABS = [
  { key: 'posts', label: 'tabPosts' },
  { key: 'group', label: 'tabGroups' },
  { key: 'channel', label: 'tabChannels' },
  { key: 'dm', label: 'tabDms' },
];

const MediaThumb = ({ url, thumbUrl, spoiler, durationMs }) => (
  <div className="relative rounded-lg overflow-hidden bg-neutral-900 border border-white/10 aspect-square">
    {url && /audio|video/.test(url) || durationMs ? (
      <div className="w-full h-full flex flex-col items-center justify-center text-neutral-500">
        {durationMs && !/\.web[m]$|video/.test(url || '') ? (
          <><Music className="w-5 h-5 mb-1" /><span className="text-[10px]">{Math.round((durationMs || 0) / 1000)}s</span></>
        ) : (
          <><Play className="w-5 h-5 mb-1" /><span className="text-[10px]">{Math.round((durationMs || 0) / 1000)}s</span></>
        )}
      </div>
    ) : (
      <img src={thumbUrl || url} alt="" className="w-full h-full object-cover" loading="lazy" />
    )}
    {spoiler ? (
      <div className="absolute inset-0 bg-black/70 backdrop-blur-md flex items-center justify-center">
        <EyeOff className="w-4 h-4 text-neutral-400" />
      </div>
    ) : null}
  </div>
);

const AuthorLine = ({ username, displayName, avatarUrl, verified, extra }) => (
  <div className="flex items-center gap-2 min-w-0">
    {avatarUrl ? (
      <img src={avatarUrl} alt="" className="w-7 h-7 rounded-full object-cover bg-neutral-900" />
    ) : (
      <div className="w-7 h-7 rounded-full bg-neutral-900 border border-white/10 flex items-center justify-center text-neutral-500 text-xs font-semibold">
        {(username || 'A')[0].toUpperCase()}
      </div>
    )}
    <div className="min-w-0">
      <div className="flex items-center gap-1">
        <span className="text-xs font-medium text-white truncate">{displayName || username || 'Unknown'}</span>
        {verified ? <BadgeCheck className="w-3 h-3 text-blue-400 shrink-0" /> : null}
        {extra ? <span className="text-[10px] text-neutral-600 truncate">{extra}</span> : null}
      </div>
    </div>
  </div>
);

const SocialModeration = () => {
  const { t } = useTranslation('moderation');
  const [section, setSection] = useState('posts');
  const [posts, setPosts] = useState([]);
  const [spaces, setSpaces] = useState([]);
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [toast, setToast] = useState(null);
  const [busy, setBusy] = useState(false);
  const [q, setQ] = useState('');
  const [username, setUsername] = useState('');
  const [page, setPage] = useState(0);
  const [expanded, setExpanded] = useState({});
  const [comments, setComments] = useState({});
  const [commentsLoading, setCommentsLoading] = useState({});
  // Space drill-down
  const [openRoom, setOpenRoom] = useState(null); // { room, title, kind }
  const requestRef = useRef(null);
  const commentsControllersRef = useRef({});

  const nextSignal = () => {
    requestRef.current?.abort();
    const controller = new AbortController();
    requestRef.current = controller;
    return controller.signal;
  };

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const fetchPosts = useCallback(async (pg = 0, fQ = '', fUser = '') => {
    const signal = nextSignal();
    setLoading(true);
    setError(null);
    try {
      const token = getAccessToken();
      const usp = new URLSearchParams({ limit: String(LIMIT), offset: String(pg * LIMIT) });
      if (fQ) usp.set('q', fQ);
      if (fUser) usp.set('username', fUser);
      const res = await fetch(`${API_URL}/api/admin/social/posts?${usp.toString()}`, {
        headers: { Authorization: `Bearer ${token}` },
        credentials: 'include',
        signal,
      });
      if (res.status === 401) {
        window.location.href = '/login';
        return;
      }
      const data = await res.json();
      if (!data.success) throw new Error(data.error || data.message || 'Failed to load posts.');
      setPosts(data.posts || []);
      setPage(pg);
    } catch (e) {
      if (e?.name === 'AbortError') return;
      setError(e.message);
    } finally {
      if (!signal.aborted) setLoading(false);
    }
  }, []);

  const fetchSpaces = useCallback(async (kind, pg = 0, fQ = '') => {
    const signal = nextSignal();
    setLoading(true);
    setError(null);
    try {
      const token = getAccessToken();
      const usp = new URLSearchParams({ kind, limit: String(LIMIT), offset: String(pg * LIMIT) });
      if (fQ) usp.set('q', fQ);
      const res = await fetch(`${API_URL}/api/admin/social/spaces?${usp.toString()}`, {
        headers: { Authorization: `Bearer ${token}` },
        credentials: 'include',
        signal,
      });
      if (res.status === 401) {
        window.location.href = '/login';
        return;
      }
      const data = await res.json();
      if (!data.success) throw new Error(data.error || data.message || 'Failed to load spaces.');
      setSpaces(data.spaces || []);
      setPage(pg);
    } catch (e) {
      if (e?.name === 'AbortError') return;
      setError(e.message);
    } finally {
      if (!signal.aborted) setLoading(false);
    }
  }, []);

  const fetchRoomMessages = useCallback(async (room, pg = 0, fQ = '') => {
    const signal = nextSignal();
    setLoading(true);
    setError(null);
    try {
      const token = getAccessToken();
      const usp = new URLSearchParams({ limit: String(LIMIT), offset: String(pg * LIMIT) });
      if (fQ) usp.set('q', fQ);
      const res = await fetch(`${API_URL}/api/admin/social/rooms/${encodeURIComponent(room)}/messages?${usp.toString()}`, {
        headers: { Authorization: `Bearer ${token}` },
        credentials: 'include',
        signal,
      });
      if (res.status === 401) {
        window.location.href = '/login';
        return;
      }
      const data = await res.json();
      if (!data.success) throw new Error(data.error || data.message || 'Failed to load messages.');
      setMessages(data.messages || []);
      setPage(pg);
    } catch (e) {
      if (e?.name === 'AbortError') return;
      setError(e.message);
    } finally {
      if (!signal.aborted) setLoading(false);
    }
  }, []);

  const abortAllComments = () => {
    Object.values(commentsControllersRef.current).forEach((c) => c?.abort());
    commentsControllersRef.current = {};
    setCommentsLoading({});
  };

  const switchSection = (key) => {
    requestRef.current?.abort();
    abortAllComments();
    setSection(key);
    setQ(''); setUsername('');
    setExpanded({}); setComments({});
    setPosts([]); setSpaces([]); setMessages([]);
    setOpenRoom(null);
    if (key === 'posts') fetchPosts(0, '', '');
    else fetchSpaces(key, 0, '');
  };

  useEffect(() => {
    fetchPosts(0, '', '');
    return () => {
      requestRef.current?.abort();
      Object.values(commentsControllersRef.current).forEach((c) => c?.abort());
    };
  }, [fetchPosts]);

  const usernameParam = () => username.trim().toLowerCase().replace(/^@/, '');

  const applyFilters = (e) => {
    e?.preventDefault();
    if (openRoom) return fetchRoomMessages(openRoom.room, 0, q.trim());
    if (section === 'posts') return fetchPosts(0, q.trim(), usernameParam());
    return fetchSpaces(section, 0, q.trim());
  };

  const clearFilters = () => {
    setQ(''); setUsername('');
    if (openRoom) return fetchRoomMessages(openRoom.room, 0, '');
    if (section === 'posts') return fetchPosts(0, '', '');
    return fetchSpaces(section, 0, '');
  };

  const openSpace = (space) => {
    setExpanded({}); setComments({});
    setQ('');
    if (section === 'dm') {
      setOpenRoom({ room: space.room, title: `@${space.userAUsername} ↔ @${space.userBUsername}`, kind: 'dm' });
      fetchRoomMessages(space.room, 0, '');
    } else {
      const room = `${section === 'group' ? 'g' : 'c'}:${space.slug}`;
      setOpenRoom({ room, title: space.name, kind: section });
      fetchRoomMessages(room, 0, '');
    }
  };

  const closeSpace = () => {
    setOpenRoom(null);
    fetchSpaces(section, page, q.trim());
  };

  const handleDeletePost = async (post) => {
    const who = post.authorUsername ? `@${post.authorUsername}` : post.authorId;
    if (!window.confirm(t('confirmDeletePost', { who, body: (post.body || '').slice(0, 80) }))) return;
    setBusy(true);
    try {
      const token = getAccessToken();
      const res = await fetch(`${API_URL}/api/admin/social/posts/${post.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
        credentials: 'include',
      });
      if (res.status === 401) {
        window.location.href = '/login';
        return;
      }
      const data = await res.json();
      if (!data.success) throw new Error(data.error || data.message || 'Delete failed.');
      showToast(t('deletedPostToast', { who }));
      setPosts((prev) => prev.filter((p) => p.id !== post.id));
    } catch (e2) {
      showToast(e2.message);
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteMessage = async (message) => {
    const who = message.senderUsername ? `@${message.senderUsername}` : message.senderId;
    if (!window.confirm(t('confirmDeleteMessage', { who, body: (message.body || '').slice(0, 80) }))) return;
    setBusy(true);
    try {
      const token = getAccessToken();
      const res = await fetch(
        `${API_URL}/api/admin/social/rooms/${encodeURIComponent(openRoom.room)}/messages/${message.id}`,
        { method: 'DELETE', headers: { Authorization: `Bearer ${token}` }, credentials: 'include' },
      );
      if (res.status === 401) {
        window.location.href = '/login';
        return;
      }
      const data = await res.json();
      if (!data.success) throw new Error(data.error || data.message || 'Delete failed.');
      showToast(t('deletedMessageToast', { who }));
      setMessages((prev) => prev.filter((m) => m.id !== message.id));
    } catch (e2) {
      showToast(e2.message);
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteSpace = async (e, space) => {
    e.stopPropagation();
    if (section === 'dm' || openRoom) return;
    if (!window.confirm(t('confirmDeleteSpace', {
      name: sName(space),
      who: `@${sOwner(space)}`,
      count: sCount(space),
    }))) return;
    setBusy(true);
    try {
      const token = getAccessToken();
      const res = await fetch(
        `${API_URL}/api/admin/social/spaces/${section}/${space.slug}`,
        { method: 'DELETE', headers: { Authorization: `Bearer ${token}` }, credentials: 'include' },
      );
      if (res.status === 401) {
        window.location.href = '/login';
        return;
      }
      const data = await res.json();
      if (!data.success) throw new Error(data.error || data.message || 'Delete failed.');
      showToast(t('deletedSpaceToast', { name: sName(space), msgs: data.deletedMessages, posts: data.deletedPosts }));
      setSpaces((prev) => prev.filter((x) => x.slug !== space.slug));
    } catch (e2) {
      showToast(e2.message);
    } finally {
      setBusy(false);
    }
  };

  const sName = (s) => s?.name || '';
  const sOwner = (s) => s?.ownerUsername || '—';
  const sCount = (s) => s?.memberCount ?? 0;

  const handleDeleteComment = async (post, comment) => {
    const who = comment.authorUsername ? `@${comment.authorUsername}` : comment.id;
    if (!window.confirm(t('confirmDeleteComment', { who, body: (comment.body || '').slice(0, 80) }))) return;
    setBusy(true);
    try {
      const token = getAccessToken();
      const res = await fetch(
        `${API_URL}/api/admin/social/posts/${post.id}/comments/${comment.id}`,
        { method: 'DELETE', headers: { Authorization: `Bearer ${token}` }, credentials: 'include' },
      );
      if (res.status === 401) {
        window.location.href = '/login';
        return;
      }
      const data = await res.json();
      if (!data.success) throw new Error(data.error || data.message || 'Delete failed.');
      showToast(t('deletedCommentToast', { who }));
      setComments((c) => ({
        ...c,
        [post.id]: (c[post.id] || []).filter((x) => x.id !== comment.id),
      }));
      setPosts((prev) => prev.map((p) => (
        p.id === post.id ? { ...p, commentCount: Math.max((p.commentCount || 0) - 1, 0) } : p
      )));
    } catch (e2) {
      showToast(e2.message);
    } finally {
      setBusy(false);
    }
  };

  const toggleComments = async (post) => {
    if (expanded[post.id]) {
      setExpanded((s) => ({ ...s, [post.id]: false }));
      return;
    }
    setExpanded((s) => ({ ...s, [post.id]: true }));
    if (comments[post.id]) return;
    commentsControllersRef.current[post.id]?.abort();
    const controller = new AbortController();
    commentsControllersRef.current[post.id] = controller;
    setCommentsLoading((s) => ({ ...s, [post.id]: true }));
    try {
      const token = getAccessToken();
      const res = await fetch(`${API_URL}/api/admin/social/posts/${post.id}/comments`, {
        headers: { Authorization: `Bearer ${token}` },
        credentials: 'include',
        signal: controller.signal,
      });
      if (res.status === 401) {
        window.location.href = '/login';
        return;
      }
      const data = await res.json();
      if (commentsControllersRef.current[post.id] !== controller) return;
      if (!data.success) throw new Error(data.error || data.message || 'Failed to load comments.');
      setComments((c) => ({ ...c, [post.id]: data.comments || [] }));
    } catch (e) {
      if (e?.name === 'AbortError' || commentsControllersRef.current[post.id] !== controller) return;
      showToast(e.message);
      setExpanded((s) => ({ ...s, [post.id]: false }));
    } finally {
      if (commentsControllersRef.current[post.id] === controller) {
        delete commentsControllersRef.current[post.id];
        setCommentsLoading((s) => ({ ...s, [post.id]: false }));
      }
    }
  };

  const goPrev = () => {
    const pg = Math.max(page - 1, 0);
    if (openRoom) fetchRoomMessages(openRoom.room, pg, q.trim());
    else if (section === 'posts') fetchPosts(pg, q.trim(), usernameParam());
    else fetchSpaces(section, pg, q.trim());
  };
  const goNext = () => {
    const pg = page + 1;
    if (openRoom) fetchRoomMessages(openRoom.room, pg, q.trim());
    else if (section === 'posts') fetchPosts(pg, q.trim(), usernameParam());
    else fetchSpaces(section, pg, q.trim());
  };

  const filterPlaceholder = openRoom ? t('searchMessages') : section === 'posts' ? t('searchBody') : t('searchSpace');
  const showAuthorFilter = section === 'posts' && !openRoom;

  return (
    <div className="min-h-screen bg-black text-neutral-200">
      <Header />
      <main className="pt-24 pb-16 px-4 sm:px-6 max-w-5xl mx-auto">
        {/* Header row */}
        <div className="flex items-center gap-3 mb-5">
          <div className="w-10 h-10 rounded-xl bg-red-500/10 border border-red-500/20 flex items-center justify-center">
            <ShieldAlert className="w-5 h-5 text-red-400" />
          </div>
          <div>
            <h1 className="text-2xl font-semibold text-white tracking-tight">
              {openRoom ? openRoom.title : t('title')}
            </h1>
            <p className="text-neutral-500 text-sm">{openRoom ? t('threadSubtitle') : t('subtitle')}</p>
          </div>
        </div>

        {/* Section tabs */}
        <div className="flex flex-wrap gap-2 mb-4">
          {SECTION_TABS.map((tab) => (
            <button
              key={tab.key}
              onClick={() => switchSection(tab.key)}
              className={`text-sm rounded-lg px-3.5 py-2 border transition-colors ${
                section === tab.key
                  ? 'bg-indigo-500/15 border-indigo-500/40 text-indigo-300'
                  : 'bg-white/[0.03] border-white/10 text-neutral-400 hover:text-neutral-200'
              }`}
            >
              {t(tab.label)}
            </button>
          ))}
          {openRoom ? (
            <button
              onClick={closeSpace}
              className="text-sm rounded-lg px-3.5 py-2 border bg-white/[0.03] border-white/10 text-neutral-300 hover:text-white flex items-center gap-1.5 ml-auto"
            >
              <ChevronDown className="w-4 h-4 rotate-90" />
              {t('backToSpaces')}
            </button>
          ) : null}
        </div>

        {/* Filters */}
        <form onSubmit={applyFilters} className="flex flex-wrap gap-2 mb-6">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-500" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={filterPlaceholder}
              className="w-full bg-white/[0.04] border border-white/10 rounded-lg pl-10 pr-3 py-2.5 text-sm text-white placeholder:text-neutral-600 focus:outline-none focus:border-indigo-500/50"
            />
          </div>
          {showAuthorFilter ? (
            <input
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder={t('searchAuthor')}
              className="w-[200px] bg-white/[0.04] border border-white/10 rounded-lg px-3 py-2.5 text-sm text-white placeholder:text-neutral-600 focus:outline-none focus:border-indigo-500/50"
            />
          ) : null}
          <button
            type="submit"
            className="bg-indigo-500 hover:bg-indigo-400 text-white text-sm font-medium rounded-lg px-4 py-2.5 transition-colors"
          >
            {t('apply')}
          </button>
          {(q || username) ? (
            <button
              type="button"
              onClick={clearFilters}
              className="bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 text-neutral-300 text-sm rounded-lg px-4 py-2.5 transition-colors"
            >
              {t('clear')}
            </button>
          ) : null}
        </form>

        {error ? (
          <div className="bg-red-500/10 border border-red-500/20 rounded-xl p-4 text-sm text-red-300 mb-6">
            {error}
          </div>
        ) : null}

        {loading ? (
          <div className="flex justify-center py-16"><LoadingSpinner /></div>
        ) : (
          <>
            {/* ── Posts section ── */}
            {section === 'posts' && !openRoom ? (
              posts.length === 0 ? (
                <div className="bg-white/[0.03] border border-white/10 rounded-xl p-12 text-center">
                  <Users className="w-10 h-10 text-neutral-700 mx-auto mb-3" />
                  <p className="text-neutral-500 text-sm">{t('empty')}</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {posts.map((post) => (
                    <article key={post.id} className="bg-white/[0.03] border border-white/10 rounded-xl p-5">
                      <div className="flex items-start justify-between gap-4 mb-3">
                        <AuthorLine
                          username={post.authorUsername}
                          displayName={post.authorDisplayName || post.authorUsername || 'Unknown'}
                          avatarUrl={post.authorAvatarUrl}
                          verified={post.authorVerified}
                          extra={fmtDate(post.createdAt)}
                        />
                        <button
                          onClick={() => handleDeletePost(post)}
                          disabled={busy}
                          title={t('deletePost')}
                          className="shrink-0 bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 hover:border-red-500/40 text-red-400 rounded-lg px-3 py-1.5 text-xs font-medium flex items-center gap-1.5 transition-colors disabled:opacity-50"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          {t('deletePost')}
                        </button>
                      </div>
                      {post.body ? (
                        <p className="text-sm text-neutral-300 whitespace-pre-wrap break-words mb-3">{post.body}</p>
                      ) : null}
                      {post.media?.length > 0 ? (
                        <div className="grid grid-cols-4 gap-2 mb-3">
                          {post.media.map((m) => (
                            <MediaThumb key={m.id} url={m.url} thumbUrl={m.thumbUrl} spoiler={m.spoiler} />
                          ))}
                        </div>
                      ) : null}
                      <div className="flex items-center gap-4 text-xs text-neutral-500">
                        {post.groupSlug ? <span className="bg-white/[0.05] rounded px-2 py-0.5">group/{post.groupSlug}</span> : null}
                        {post.channelSlug ? <span className="bg-white/[0.05] rounded px-2 py-0.5">channel/{post.channelSlug}</span> : null}
                        <span>votes {post.voteCount ?? 0}</span>
                        <button onClick={() => toggleComments(post)} className="flex items-center gap-1 hover:text-neutral-300 transition-colors">
                          <MessageCircle className="w-3.5 h-3.5" />
                          comments {post.commentCount ?? 0}
                          {expanded[post.id] ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                        </button>
                      </div>
                      {expanded[post.id] ? (
                        <div className="mt-4 border-t border-white/10 pt-4 space-y-3">
                          {commentsLoading[post.id] ? (
                            <div className="flex justify-center py-4"><LoadingSpinner /></div>
                          ) : (comments[post.id]?.length || 0) === 0 ? (
                            <p className="text-neutral-600 text-xs">{t('noComments')}</p>
                          ) : (
                            comments[post.id].map((c) => (
                              <div key={c.id} className="flex items-start justify-between gap-3 bg-white/[0.02] border border-white/5 rounded-lg p-3">
                                <div className="min-w-0">
                                  <div className="text-xs text-neutral-400 mb-0.5 truncate">
                                    {c.authorUsername ? `@${c.authorUsername}` : '—'} · {fmtDate(c.createdAt)}
                                  </div>
                                  <p className="text-sm text-neutral-300 whitespace-pre-wrap break-words">{c.body}</p>
                                </div>
                                <button
                                  onClick={() => handleDeleteComment(post, c)}
                                  disabled={busy}
                                  title={t('deleteComment')}
                                  className="shrink-0 bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 text-red-400 rounded-md p-1.5 transition-colors disabled:opacity-50"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            ))
                          )}
                        </div>
                      ) : null}
                    </article>
                  ))}
                </div>
              )
            ) : null}

            {/* ── Spaces list (groups / channels / DM threads) ── */}
            {section !== 'posts' && !openRoom ? (
              spaces.length === 0 ? (
                <div className="bg-white/[0.03] border border-white/10 rounded-xl p-12 text-center">
                  <Users className="w-10 h-10 text-neutral-700 mx-auto mb-3" />
                  <p className="text-neutral-500 text-sm">{t('emptySpaces')}</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {spaces.map((s, i) => (
                    <div
                      key={s.room || s.slug || i}
                      role="button"
                      tabIndex={0}
                      onClick={() => openSpace(s)}
                      onKeyDown={(e) => {
                        if (e.target !== e.currentTarget) return;
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          openSpace(s);
                        }
                      }}
                      className="w-full text-left cursor-pointer bg-white/[0.03] hover:bg-white/[0.06] border border-white/10 hover:border-indigo-500/30 rounded-xl p-4 transition-colors"
                    >
                      <div className="flex items-center gap-3">
                        {s.avatarUrl ? (
                          <img src={s.avatarUrl} alt="" className="w-10 h-10 rounded-full object-cover bg-neutral-900" />
                        ) : (
                          <div className="w-10 h-10 rounded-full bg-neutral-900 border border-white/10 flex items-center justify-center text-neutral-500 text-sm font-semibold">
                            {section === 'dm' ? 'DM' : (s.name || '?')[0].toUpperCase()}
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-medium text-white truncate">
                              {section === 'dm'
                                ? `@${s.userAUsername || s.userAId} ↔ @${s.userBUsername || s.userBId}`
                                : s.name}
                            </span>
                            {s.visibility ? (
                              <span className={`text-[10px] rounded px-1.5 py-0.5 ${
                                s.visibility === 'public'
                                  ? 'bg-emerald-500/10 text-emerald-400'
                                  : 'bg-amber-500/10 text-amber-400'
                              }`}>
                                {s.visibility}
                              </span>
                            ) : null}
                          </div>
                          <div className="text-xs text-neutral-500 truncate">
                            {section === 'dm'
                              ? `${s.messageCount} messages · last ${fmtDate(s.lastAt)}`
                              : `@${s.ownerUsername || '—'} · ${s.memberCount ?? 0} ${section === 'group' ? 'members' : 'subscribers'} · ${fmtDate(s.createdAt)}${s.description ? ` · ${s.description.slice(0, 50)}` : ''}`}
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          {section !== 'dm' ? (
                            <button
                              type="button"
                              onClick={(e) => handleDeleteSpace(e, s)}
                              disabled={busy}
                              title={t('deleteSpace')}
                              className="shrink-0 bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 hover:border-red-500/40 text-red-400 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors disabled:opacity-50"
                            >
                              {t('deleteSpace')}
                            </button>
                          ) : null}
                          <ChevronRight className="w-4 h-4 text-neutral-600" />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )
            ) : null}

            {/* ── Room messages (drill-down) ── */}
            {openRoom ? (
              messages.length === 0 ? (
                <div className="bg-white/[0.03] border border-white/10 rounded-xl p-12 text-center">
                  <MessageCircle className="w-10 h-10 text-neutral-700 mx-auto mb-3" />
                  <p className="text-neutral-500 text-sm">{t('emptyMessages')}</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {messages.map((m) => (
                    <article key={m.id} className="bg-white/[0.03] border border-white/10 rounded-xl p-4">
                      <div className="flex items-start justify-between gap-3 mb-2">
                        <AuthorLine
                          username={m.senderUsername}
                          displayName={m.senderDisplayName || m.senderUsername || 'Unknown'}
                          avatarUrl={m.senderAvatarUrl}
                          verified={m.senderVerified}
                          extra={fmtDate(m.createdAt)}
                        />
                        <button
                          onClick={() => handleDeleteMessage(m)}
                          disabled={busy}
                          title={t('deleteMessage')}
                          className="shrink-0 bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 hover:border-red-500/40 text-red-400 rounded-lg px-2.5 py-1.5 text-xs font-medium flex items-center gap-1.5 transition-colors disabled:opacity-50"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          {t('deleteMessage')}
                        </button>
                      </div>
                      {m.body ? (
                        <p className="text-sm text-neutral-300 whitespace-pre-wrap break-words">{m.body}</p>
                      ) : null}
                      {m.url ? (
                        <div className={`${m.body ? 'mt-2 ' : ''}grid grid-cols-4 gap-2`}>
                          <MediaThumb url={m.url} thumbUrl={m.thumbUrl} spoiler={m.spoiler} durationMs={m.durationMs} />
                        </div>
                      ) : null}
                    </article>
                  ))}
                </div>
              )
            ) : null}
          </>
        )}

        {/* Pagination */}
        {!loading && (posts.length === LIMIT || spaces.length === LIMIT || messages.length === LIMIT) ? (
          <div className="flex items-center justify-center gap-3 mt-8">
            <button
              onClick={goPrev}
              disabled={page === 0}
              className="bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 text-neutral-300 rounded-lg p-2.5 transition-colors disabled:opacity-30"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="text-xs text-neutral-500">{t('page', { n: page + 1 })}</span>
            <button
              onClick={goNext}
              className="bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 text-neutral-300 rounded-lg p-2.5 transition-colors"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        ) : null}

        {/* Toast */}
        {toast ? (
          <div className="fixed bottom-6 left-1/2 -translate-x-1/2 bg-neutral-900 border border-white/10 text-white text-sm px-4 py-2.5 rounded-lg shadow-lg z-50 max-w-[90vw] truncate">
            {toast}
          </div>
        ) : null}
      </main>
    </div>
  );
};

export default SocialModeration;
