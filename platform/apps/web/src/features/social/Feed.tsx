"use client";

/**
 * Real feed UI — same visual language as the mockups (vote rail, thread,
 * who-to-follow) but data comes from /api/hub/social via React Query.
 */
import React, { useEffect, useState } from "react";
import { Link, getPathname } from "@/i18n/navigation";
import { useLocale } from "@/i18n";
import { toast } from "sonner";
import Icon from "@/shared/ui/AppIcon";
import { VerifiedBadge } from "@/features/social/VerifiedBadge";
import ArtemisComponentHost from "@/modules/artemis/components/ArtemisComponentHost";
import PluginViewBox from "@/modules/artemis/components/PluginViewBox";
import {
  useCommentsQuery,
  useCreateCommentMutation,
  useCreatePostMutation,
  useDeletePostMutation,
  useFeedQuery,
  useFollowMutation,
  useOwnProfileQuery,
  useSavedIdsQuery,
  useToggleSaveMutation,
  useVotePostMutation,
  useWhoToFollowQuery,
} from "./queries";
import { trackBeaconEvent, useImpressionBeacon } from "./beacons";
import { ensurePushWorker, usePushState } from "./push";
import { uploadSocialMedia } from "./social.api.service";
import { MessageBody } from "./message-body";
import { ShareSheet } from "./share-sheet";
import { ExpandablePluginStack } from "./ai-composer/plugin-stack";
import { AiComposerSheet, openAiComposer } from "./ai-composer/AiComposerSheet";
import { SpoilerMediaDots } from "./spoiler-fx";
import { TabPill } from "@/shared/ui/TabPill";
import type { FeedSort, SocialComment, SocialMedia, SocialPost, SocialProfile } from "./types";

export const ACCENT = "text-[#ff6600]";
export const ACCENT_BG = "bg-[#ff6600]";

// ── avatar ──────────────────────────────────────────────────────────────

export function SocialAvatar({
  username,
  displayName,
  avatarUrl,
  size = 40,
}: {
  username: string;
  displayName?: string;
  avatarUrl?: string;
  size?: number;
}) {
  const label =
    (displayName || username).trim()[0]?.toUpperCase() || "•";
  const [broken, setBroken] = useState(false);
  if (avatarUrl && !broken) {
    // eslint-disable-next-line @next/next/no-img-element
    return (
      <img
        src={avatarUrl}
        alt={displayName || username}
        onError={() => setBroken(true)}
        className="shrink-0 rounded-full object-cover"
        style={{ width: size, height: size }}
      />
    );
  }
  return (
    <div
      className="flex shrink-0 items-center justify-center rounded-full bg-zinc-900 dark:bg-white font-bold text-white dark:text-black"
      style={{ width: size, height: size, fontSize: size * 0.42 }}
      aria-hidden="true"
    >
      {label}
    </div>
  );
}

function timeAgo(iso: string): string {
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return "";
  const s = Math.max(0, Math.floor((Date.now() - t) / 1000));
  if (s < 60) return `${s}s`;
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  return `${Math.floor(s / 86400)}d`;
}

// ── plugin post body (Artemis) ──────────────────────────────────────────

function PluginPostBody({ pluginId }: { pluginId: string }) {
  const [code, setCode] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/artemis/component/${encodeURIComponent(pluginId)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!cancelled && data?.code) setCode(data.code);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setDone(true);
      });
    return () => {
      cancelled = true;
    };
  }, [pluginId]);

  if (!done) {
    return <div className="mt-2 h-24 animate-pulse rounded-lg bg-zinc-100 dark:bg-white/5" />;
  }
  if (!code) {
    return (
      <div className="mt-2 flex items-center gap-2.5 rounded-lg border border-dashed border-zinc-200 dark:border-zinc-700 p-3">
        <Icon name="Grid" size={18} className="shrink-0 text-zinc-400" />
        <p className="text-[13px] text-zinc-500">
          Interactive plugin · publish <b className="text-zinc-700 dark:text-zinc-200">{pluginId}</b> in
          Artemis to render it here.
        </p>
      </div>
    );
  }
  return (
    // PluginViewBox: plugin code can never widen/heighten the feed — width
    // is scale-fit + height capped at 480 with internal scroll.
    <PluginViewBox
      maxHeight={480}
      scrollY
      componentId={pluginId}
      className="mt-2 rounded-lg border border-zinc-200 dark:border-zinc-800"
    >
      <ArtemisComponentHost initialCode={code} props={{}} componentId={pluginId} />
    </PluginViewBox>
  );
}

// ── post card ───────────────────────────────────────────────────────────

// Global mute state (persisted in localStorage)
const MUTE_KEY = "video-muted";

let memoryMuteState: boolean | null = null;

function getGlobalMuteState(): boolean {
  if (memoryMuteState !== null) return memoryMuteState;
  if (typeof window === "undefined") return true;
  try {
    const saved = localStorage.getItem(MUTE_KEY);
    return saved !== "false"; // default is muted
  } catch {
    return true;
  }
}

function setGlobalMuteState(muted: boolean): void {
  memoryMuteState = muted;
  try {
    localStorage.setItem(MUTE_KEY, String(muted));
  } catch {
    /* private mode */
  }
  if (typeof window !== "undefined") {
    // Notify all videos about mute state change even if localStorage fails
    window.dispatchEvent(new CustomEvent('global-mute-change', { detail: { muted } }));
  }
}

/**
 * Instagram-style video player: auto-play when 70% visible, tap to pause/play,
 * global mute/unmute control, ensures only one video plays at a time.
 */
function VideoPlayer({ 
  src, 
  poster, 
  mime, 
  hidden, 
  videoId 
}: { 
  src: string; 
  poster: string; 
  mime: string; 
  hidden: boolean;
  videoId: string;
}) {
  const videoRef = React.useRef<HTMLVideoElement>(null);
  const [isPlaying, setIsPlaying] = React.useState(false);
  const [isMuted, setIsMuted] = React.useState(getGlobalMuteState);
  const [showMuteButton, setShowMuteButton] = React.useState(true);
  const progressBarRef = React.useRef<HTMLDivElement>(null);
  const progressRafRef = React.useRef<number | undefined>(undefined);
  const muteButtonTimeoutRef = React.useRef<NodeJS.Timeout | undefined>(undefined);

  // Auto-hide mute button after 6 seconds
  React.useEffect(() => {
    // Clear any existing timeout
    if (muteButtonTimeoutRef.current) {
      clearTimeout(muteButtonTimeoutRef.current);
    }

    // Always show button initially (when video loads or state changes)
    setShowMuteButton(true);

    // Hide after 6 seconds
    muteButtonTimeoutRef.current = setTimeout(() => {
      setShowMuteButton(false);
    }, 6000);

    return () => {
      if (muteButtonTimeoutRef.current) {
        clearTimeout(muteButtonTimeoutRef.current);
      }
    };
  }, [isPlaying, isMuted]); // Reset timer when play/pause or mute state changes

  // Listen for global mute state changes
  React.useEffect(() => {
    const handleGlobalMuteChange = (e: CustomEvent<{ muted: boolean }>) => {
      setIsMuted(e.detail.muted);
      if (videoRef.current) {
        videoRef.current.muted = e.detail.muted;
      }
    };
    
    window.addEventListener('global-mute-change' as any, handleGlobalMuteChange as any);
    return () => window.removeEventListener('global-mute-change' as any, handleGlobalMuteChange as any);
  }, []);

  // Set initial mute state
  React.useEffect(() => {
    if (videoRef.current) {
      videoRef.current.muted = isMuted;
    }
  }, [isMuted]);

  // Single video at a time: pause others when this one plays
  React.useEffect(() => {
    const handleOtherVideoPlay = (e: CustomEvent<{ videoId: string }>) => {
      if (e.detail.videoId !== videoId && videoRef.current && !videoRef.current.paused) {
        videoRef.current.pause();
        setIsPlaying(false);
      }
    };

    window.addEventListener('video-play' as any, handleOtherVideoPlay as any);
    return () => window.removeEventListener('video-play' as any, handleOtherVideoPlay as any);
  }, [videoId]);

  // Intersection Observer: auto-play when >=50% visible (with muted fallback if browser blocks unmuted autoplay)
  React.useEffect(() => {
    const video = videoRef.current;
    if (!video || hidden) return;

    let cancelled = false;
    let isVisible = false;

    const tryAutoPlay = () => {
      video.play().then(() => {
        if (cancelled || !isVisible) {
          video.pause();
          return;
        }
        setIsPlaying(true);
        window.dispatchEvent(new CustomEvent('video-play', { detail: { videoId } }));
      }).catch((err: unknown) => {
        const name = err instanceof Error ? err.name : '';
        // Only retry muted if browser blocked unmuted autoplay (NotAllowedError) while still visible
        if (!cancelled && name === 'NotAllowedError' && !video.muted && isVisible) {
          video.muted = true;
          setIsMuted(true);
          video.play().then(() => {
            if (cancelled || !isVisible) {
              video.pause();
              return;
            }
            setIsPlaying(true);
            window.dispatchEvent(new CustomEvent('video-play', { detail: { videoId } }));
          }).catch(() => {});
        }
      });
    };

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting && entry.intersectionRatio >= 0.5) {
            isVisible = true;
            tryAutoPlay();
          } else if (entry.intersectionRatio < 0.2) {
            isVisible = false;
            // Pause when less than 20% visible
            video.pause();
            setIsPlaying(false);
          }
        });
      },
      { threshold: [0.2, 0.5] }
    );

    observer.observe(video);
    return () => {
      cancelled = true;
      observer.disconnect();
    };
  }, [hidden, videoId]);

  // Track progress with requestAnimationFrame for smooth updates
  React.useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const updateProgress = () => {
      if (video.duration && !video.paused) {
        if (progressBarRef.current) {
          const ratio = Math.min(1, Math.max(0, video.currentTime / video.duration));
          progressBarRef.current.style.transform = `scaleX(${ratio})`;
        }
        progressRafRef.current = requestAnimationFrame(updateProgress);
      }
    };

    const startProgress = () => {
      if (progressRafRef.current) {
        cancelAnimationFrame(progressRafRef.current);
      }
      progressRafRef.current = requestAnimationFrame(updateProgress);
    };

    const handlePlay = () => {
      setIsPlaying(true);
      startProgress();
    };

    const handleLoadedMetadata = () => {
      if (!video.paused) {
        startProgress();
      }
    };

    const handlePause = () => {
      setIsPlaying(false);
      if (progressRafRef.current) {
        cancelAnimationFrame(progressRafRef.current);
      }
    };

    video.addEventListener('play', handlePlay);
    video.addEventListener('playing', startProgress);
    video.addEventListener('loadedmetadata', handleLoadedMetadata);
    video.addEventListener('pause', handlePause);

    return () => {
      video.removeEventListener('play', handlePlay);
      video.removeEventListener('playing', startProgress);
      video.removeEventListener('loadedmetadata', handleLoadedMetadata);
      video.removeEventListener('pause', handlePause);
      if (progressRafRef.current) {
        cancelAnimationFrame(progressRafRef.current);
      }
    };
  }, []);

  // Click to play/pause (Instagram-style); let first tap reveal spoiler
  const handleVideoClick = (e: React.MouseEvent) => {
    if (hidden) return;
    e.preventDefault();
    e.stopPropagation();
    const video = videoRef.current;
    if (!video) return;

    if (video.paused) {
      video.play().then(() => {
        setIsPlaying(true);
        window.dispatchEvent(new CustomEvent('video-play', { detail: { videoId } }));
      }).catch(() => {
        setIsPlaying(false);
      });
    } else {
      video.pause();
      setIsPlaying(false);
    }
  };

  // Toggle mute globally (affects all videos)
  const handleMuteToggle = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const newMutedState = !isMuted;
    setGlobalMuteState(newMutedState);
    setIsMuted(newMutedState);
    if (videoRef.current) {
      videoRef.current.muted = newMutedState;
    }
  };

  return (
    <div className="relative w-full h-full">
      <video
        ref={videoRef}
        src={src}
        poster={poster}
        className={`w-full h-full object-cover aspect-[4/3] ${hidden ? "media-spoiler-blur" : ""}`}
        onClick={handleVideoClick}
        playsInline
        loop
        muted={isMuted}
        preload="metadata"
      />

      {/* Progress bar - smooth GPU scaleX updates without React re-renders */}
      {!hidden && isPlaying && (
        <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-white/30 pointer-events-none">
          <div
            ref={progressBarRef}
            className="h-full w-full origin-left bg-white will-change-transform"
            style={{ transform: 'scaleX(0)' }}
          />
        </div>
      )}

      {/* Play/Pause indicator (shows only when paused) */}
      {!hidden && !isPlaying && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="bg-black/60 rounded-full p-4">
            <Icon name="Play" size={32} className="text-white" weight="fill" />
          </div>
        </div>
      )}

      {/* Mute/Unmute button - only visible when paused, fades out after 6 seconds */}
      {!hidden && !isPlaying && (
        <button
          onClick={handleMuteToggle}
          className={`absolute bottom-3 right-3 bg-black/60 rounded-full p-2 hover:bg-black/80 transition-opacity duration-500 z-10 ${
            showMuteButton ? 'opacity-100' : 'opacity-0'
          }`}
          aria-label={isMuted ? "Unmute" : "Mute"}
        >
          {isMuted ? (
            // Muted - AudioLines with slash
            <svg 
              width="16" 
              height="16" 
              viewBox="0 0 24 24" 
              fill="none" 
              stroke="currentColor" 
              strokeWidth="2" 
              strokeLinecap="round" 
              strokeLinejoin="round"
              className="text-white"
            >
              <path d="M10 10v11"/>
              <path d="M10 3v1.35"/>
              <path d="M14 14v1"/>
              <path d="M14 8v.35"/>
              <path d="M18 5v7.35"/>
              <path d="M2 10v3"/>
              <path d="m2 2 20 20"/>
              <path d="M22 10v3"/>
              <path d="M6 6v11"/>
            </svg>
          ) : (
            // Unmuted - AudioLines
            <svg 
              width="16" 
              height="16" 
              viewBox="0 0 24 24" 
              fill="none" 
              stroke="currentColor" 
              strokeWidth="2" 
              strokeLinecap="round" 
              strokeLinejoin="round"
              className="text-white"
            >
              <path d="M2 10v3"/>
              <path d="M6 6v11"/>
              <path d="M10 3v18"/>
              <path d="M14 8v7"/>
              <path d="M18 5v13"/>
              <path d="M22 10v3"/>
            </svg>
          )}
        </button>
      )}
    </div>
  );
}

/**
 * Spoiler image or video (Telegram parity): blurred + dotted veil until tapped.
 * First tap reveals in place. Uses div instead of <a> to avoid nested anchor issues.
 */
function SpoilerImage({ media: m, single }: { media: SocialMedia; single: boolean }) {
  const [revealed, setRevealed] = useState(false);
  const [revealAt, setRevealAt] = useState<{ x: number; y: number } | null>(null);
  const containerRef = React.useRef<HTMLDivElement>(null);
  const hidden = !!m.spoiler && !revealed;
  
  // Detect video by checking mime type OR file extension in URL as fallback
  const isVideo = m.mime?.startsWith("video/") || 
                  /\.(mp4|webm|mov|avi|mkv)(\?|$)/i.test(m.url);
  
  // Telegram iris-out: particle field parts in a circle from the tap point.
  const revealMedia = (e: React.MouseEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (revealAt) return;
    const box = containerRef.current;
    if (!box) {
      setRevealed(true);
      return;
    }
    const rect = box.getBoundingClientRect();
    setRevealAt({ x: e.clientX - rect.left, y: e.clientY - rect.top });
  };

  // Open media in new tab (images only)
  const openMedia = (e: React.MouseEvent) => {
    if (!hidden && !isVideo) {
      e.stopPropagation();
      window.open(m.url, '_blank', 'noreferrer');
    }
  };

  const mediaElement = isVideo ? (
    <VideoPlayer
      src={m.url}
      poster={m.thumbUrl}
      mime={m.mime || "video/mp4"}
      hidden={hidden}
      videoId={m.id}
    />
  ) : (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={m.thumbUrl || m.url}
      alt={m.spoiler ? "Spoiler image — tap to reveal" : "Post attachment"}
      loading="lazy"
      className={`w-full object-cover aspect-[4/3] ${hidden ? "media-spoiler-blur" : ""}`}
      onClick={!hidden ? openMedia : undefined}
    />
  );

  const spoilerLabel = isVideo ? "Spoiler video — tap to reveal" : "Spoiler image — tap to reveal";
  
  return (
    <div
      ref={containerRef}
      onClick={hidden ? revealMedia : undefined}
      className={`relative block overflow-hidden rounded-lg border border-zinc-200 dark:border-zinc-800 ${hidden ? "cursor-pointer" : ""}`}
    >
      {mediaElement}
      {hidden && (
        <>
          <span aria-hidden="true" className="media-spoiler-veil pointer-events-none">
            <SpoilerMediaDots revealAt={revealAt} onDone={() => setRevealed(true)} />
          </span>
          <span className="absolute inset-x-0 bottom-2 mx-auto w-fit rounded-full bg-black/60 px-2.5 py-1 text-[11px] font-bold text-white">
            {spoilerLabel}
          </span>
        </>
      )}
    </div>
  );
}

function InlineComments({ post }: { post: SocialPost }) {
  const [body, setBody] = useState("");
  const { data, isLoading } = useCommentsQuery(post.id);
  const create = useCreateCommentMutation(post.id);
  const me = useOwnProfileQuery();

  const comments = data?.pages.flatMap((p) => p.comments) ?? [];
  const shown = comments.slice(0, 3);
  const extra = comments.length - shown.length;

  const submit = () => {
    const trimmed = body.trim();
    if (!trimmed || create.isPending) return;
    if (!me.data) {
      toast.error("Sign in to reply.");
      return;
    }
    create.mutate(trimmed, { onSuccess: () => setBody("") });
  };

  return (
    <div className="mt-2 border-t border-zinc-100 dark:border-white/5 pt-2">
      {isLoading && <div className="h-10 animate-pulse rounded-lg bg-zinc-100 dark:bg-white/5" />}
      {!isLoading && shown.map((c: SocialComment) => (
        <div key={c.id} className="flex gap-2 py-1.5">
          <SocialAvatar
            username={c.authorUsername}
            displayName={c.authorDisplayName}
            avatarUrl={c.authorAvatarUrl}
            size={26}
          />
          <div className="min-w-0 flex-1 rounded-lg bg-zinc-100 dark:bg-white/5 px-2.5 py-1.5">
            <span className="inline-flex items-center gap-1 text-[12px] font-bold text-zinc-900 dark:text-white">
              <span className="max-w-[16rem] truncate">{c.authorDisplayName || c.authorUsername}</span>
              {c.authorVerified && <VerifiedBadge size={12} />}
            </span>
            <p dir="auto" className="whitespace-pre-wrap text-[13px] leading-6 text-zinc-700 dark:text-zinc-300">
              <MessageBody text={c.body} />
            </p>
          </div>
        </div>
      ))}
      {!isLoading && extra > 0 && (
        <Link
          href={`/post/${post.id}`}
          className="mt-1 inline-block text-[12px] font-semibold text-zinc-500 hover:underline"
        >
          Open {extra} more {extra === 1 ? "reply" : "replies"} →
        </Link>
      )}
      <div className="flex gap-2 pt-2">
        <input
          value={body}
          onChange={(e) => setBody(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && submit()}
          placeholder={me.data ? "Write a reply..." : "Sign in to reply..."}
          disabled={!me.data || create.isPending}
          aria-label="Write a reply"
          className="h-9 min-w-0 flex-1 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-transparent px-3 text-[13px] outline-none placeholder:text-zinc-400 focus:border-zinc-400 disabled:opacity-50"
        />
        <button
          onClick={submit}
          disabled={!body.trim() || create.isPending || !me.data}
          className="h-9 shrink-0 rounded-lg bg-zinc-900 dark:bg-white px-3.5 text-[13px] font-bold text-white dark:text-black disabled:opacity-40"
        >
          {create.isPending ? "…" : "Reply"}
        </button>
      </div>
    </div>
  );
}

export function PostCard({ post }: { post: SocialPost }) {
  const [open, setOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const vote = useVotePostMutation();
  const remove = useDeletePostMutation();
  const me = useOwnProfileQuery();
  const locale = useLocale();
  const { data: savedIds } = useSavedIdsQuery();
  const toggleSave = useToggleSaveMutation();
  const isMine = me.data?.username === post.authorUsername;
  const saved = savedIds?.includes(post.id) ?? false;
  const beaconRef = useImpressionBeacon(post.id);

  const onSave = () => {
    if (!me.data) {
      toast.error("Sign in to save posts.");
      return;
    }
    toggleSave.mutate({ postId: post.id });
  };

  const onDelete = () => {
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    remove.mutate(post.id, { onSuccess: () => setConfirmDelete(false) });
  };

  const onShare = async () => {
    const path = getPathname({ locale, href: `/post/${post.id}` });
    const url = `${window.location.origin}${path}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: "Artemify", text: post.body.slice(0, 120), url });
      } else {
        await navigator.clipboard.writeText(url);
        toast.success("Link copied.");
      }
      trackBeaconEvent({ type: "share", postId: post.id });
    } catch {
      // User dismissed the share sheet — not an error.
    }
  };

  const upvoteBtn = (
    <button
      onClick={() => vote.mutate({ postId: post.id })}
      aria-label="Upvote"
      className={`flex h-7 w-7 items-center justify-center rounded-md ${post.hasVoted ? `${ACCENT_BG} text-white` : "text-zinc-400 hover:bg-zinc-100 dark:hover:bg-white/10"}`}
    >
      <Icon name="ArrowUp" size={16} weight={post.hasVoted ? "fill" : "bold"} />
    </button>
  );
  const voteCount = (
    <span className={`text-[13px] font-bold tabular-nums ${post.hasVoted ? ACCENT : "text-zinc-600 dark:text-zinc-300"}`}>
      {post.voteCount}
    </span>
  );

  // Identical info row used by both layouts (rounded-border normal cards and
  // full-bleed plugin posts).
  const headerInfo = (
    <>
      <SocialAvatar
        username={post.authorUsername}
        displayName={post.authorDisplayName}
        avatarUrl={post.authorAvatarUrl}
        size={36}
      />
      <div className="min-w-0">
        <div className="flex items-center gap-1">
          <Link href={`/u/${post.authorUsername}`} className="truncate text-sm font-bold text-zinc-900 dark:text-white hover:underline">
            {post.authorDisplayName || post.authorUsername}
          </Link>
          {post.authorVerified && <VerifiedBadge size={14} />}
        </div>
        <p className="truncate text-[12px] text-zinc-500 dark:text-zinc-400">
          @{post.authorUsername} · {timeAgo(post.createdAt)}
          {post.groupSlug ? ` · in ${post.groupSlug}` : ""}
        </p>
      </div>
      {isMine && (
        <span className="ml-auto shrink-0 rounded-md bg-zinc-100 px-1.5 py-0.5 text-[11px] font-semibold text-zinc-500 dark:bg-white/5">
          you
        </span>
      )}
    </>
  );

  const actionRow = (
    <div className="mt-2 flex items-center gap-1">
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-1.5 rounded-md px-2 py-1.5 text-[13px] font-semibold text-zinc-500 tabular-nums hover:bg-zinc-100 dark:hover:bg-white/10"
      >
        <Icon name="MessageCircle" size={16} />
        {post.commentCount}
      </button>
      <button
        onClick={() => setShareOpen(true)}
        aria-label="Send post to a chat"
        className="flex items-center gap-1.5 rounded-md px-2 py-1.5 text-[13px] font-semibold text-zinc-500 tabular-nums hover:bg-zinc-100 dark:hover:bg-white/10"
      >
        <Icon name="Send" size={16} />
      </button>
      <button
        onClick={onShare}
        aria-label="Share post"
        className="flex items-center gap-1.5 rounded-md px-2 py-1.5 text-[13px] font-semibold text-zinc-500 tabular-nums hover:bg-zinc-100 dark:hover:bg-white/10"
      >
        <Icon name="Share" size={16} />
      </button>
      <button
        onClick={onSave}
        aria-label={saved ? "Unsave post" : "Save post"}
        className={`ml-auto flex items-center gap-1.5 rounded-md px-2 py-1.5 text-[13px] font-semibold ${saved ? ACCENT : "text-zinc-500"} hover:bg-zinc-100 dark:hover:bg-white/10`}
      >
        <Icon name="Bookmark" size={16} weight={saved ? "fill" : "regular"} />
      </button>
      {isMine && (
        <button
          onClick={onDelete}
          aria-label="Delete post"
          title={confirmDelete ? "Tap again to confirm delete" : "Delete post"}
          className={`flex items-center gap-1.5 rounded-md px-2 py-1.5 text-[13px] font-semibold transition-colors ${confirmDelete ? "bg-red-500/10 text-red-500" : "text-zinc-500 hover:bg-zinc-100 dark:hover:bg-white/10"}`}
        >
          <Icon name="Trash" size={16} />
          {confirmDelete && (remove.isPending ? "…" : "Sure?")}
        </button>
      )}
    </div>
  );

  const mediaBlock =
    post.media && post.media.length > 0 ? (
      <div
        className={`mt-2 grid gap-1.5 ${post.media.length > 1 ? "grid-cols-2" : "grid-cols-1"}`}
      >
        {post.media.slice(0, 4).map((m) => (
          <SpoilerImage key={m.id} media={m} single={post.media!.length === 1} />
        ))}
      </div>
    ) : null;

  const isPluginPost = !!post.pluginId || (post.pluginStack && post.pluginStack.length > 0);

  /*
   * Plugin posts skip the left vote RAIL entirely: the plugin body renders
   * edge-to-edge (no white gutter right of the plugin), and the upvote lives
   * compactly at the head of the author row — no dead cell below the arrow
   * (user report: full-height rail left an empty column beside plugins and
   * pushed the plugin body sideways).
   */
  if (isPluginPost) {
    return (
      <article
        ref={beaconRef}
        className="w-full min-w-0 overflow-x-clip rounded-xl border border-zinc-200 dark:border-zinc-800 bg-[var(--color-surface-muted)] p-3 sm:p-4"
      >
        <div className="flex w-full min-w-0 items-center gap-3">
          <div className="flex shrink-0 flex-col items-center gap-0.5">
            {upvoteBtn}
            {voteCount}
          </div>
          <div className="flex min-w-0 flex-1 items-center gap-2">{headerInfo}</div>
        </div>

        {post.pluginId ? (
          <PluginPostBody pluginId={post.pluginId} />
        ) : (
          <ExpandablePluginStack
            caption={post.body}
            stack={(post.pluginStack ?? []).map((s) => ({
              pluginSlug: s.plugin_slug,
              props: s.props,
              hero: s.hero,
            }))}
          />
        )}

        {mediaBlock}
        {actionRow}
        {open && <InlineComments post={post} />}
        <ShareSheet post={shareOpen ? post : null} open={shareOpen} onClose={() => setShareOpen(false)} />
      </article>
    );
  }

  return (
    <article
      ref={beaconRef}
      className="w-full min-w-0 overflow-x-clip rounded-xl border border-zinc-200 dark:border-zinc-800 bg-[var(--color-surface-muted)] p-3 sm:p-4"
    >
      <div className="flex gap-3">
        {/* Vote rail */}
        <div className="flex flex-col items-center gap-0.5 pt-0.5">
          {upvoteBtn}
          {voteCount}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">{headerInfo}</div>

          <Link href={`/post/${post.id}`} className="mt-2 block">
            <p dir="auto" className="whitespace-pre-wrap text-[14px] leading-7 text-zinc-900 dark:text-zinc-200">
              <MessageBody text={post.body} />
            </p>
          </Link>

          {mediaBlock}
          {actionRow}

          {open && <InlineComments post={post} />}
        </div>
      </div>
      <ShareSheet post={shareOpen ? post : null} open={shareOpen} onClose={() => setShareOpen(false)} />
    </article>
  );
}

// ── composer ────────────────────────────────────────────────────────────

export function Composer() {
  const [body, setBody] = useState("");
  const [files, setFiles] = useState<Array<{ file: File; spoiler: boolean }>>([]);
  const [uploading, setUploading] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const fileRef = React.useRef<HTMLInputElement>(null);
  const create = useCreatePostMutation();
  const me = useOwnProfileQuery();

  const previews = React.useMemo(() => files.map((f) => URL.createObjectURL(f.file)), [files]);
  React.useEffect(() => () => {
    previews.forEach((u) => URL.revokeObjectURL(u));
  }, [previews]);

  const pickFiles = (list: FileList | null) => {
    if (!list) return;
    const next = [...files];
    for (const f of Array.from(list)) {
      if (next.length >= 4) {
        toast.error("Max 4 files per post.");
        break;
      }
      
      // Accept supported images and videos (MP4, WebM)
      const isImage = f.type.startsWith("image/") && f.type !== "image/svg+xml";
      const isVideo = f.type === "video/mp4" || f.type === "video/webm";

      if (!isImage && !isVideo) {
        toast.error("Only photos (JPEG, PNG, WebP, GIF, AVIF) and videos (MP4, WebM).");
        continue;
      }

      // Match backend limits: 8MB for images, 40MB for videos
      const maxSize = isImage ? 8 * 1024 * 1024 : 40 * 1024 * 1024;
      if (f.size > maxSize) {
        toast.error(`${f.name} is over ${isImage ? '8MB' : '40MB'}.`);
        continue;
      }
      
      next.push({ file: f, spoiler: false });
    }
    setFiles(next);
  };

  const removeFile = (i: number) => setFiles((fs) => fs.filter((_, j) => j !== i));
  const toggleSpoiler = (i: number) =>
    setFiles((fs) => fs.map((f, j) => (j === i ? { ...f, spoiler: !f.spoiler } : f)));

  const submit = async () => {
    const trimmed = body.trim();
    if (!trimmed || create.isPending || uploading) return;
    let mediaIds: Array<{ id: string; spoiler: boolean }> = [];
    if (files.length > 0) {
      setUploading(true);
      try {
        const items = await uploadSocialMedia(files.map((f) => f.file));
        let failed = false;
        items.forEach((it, i) => {
          if (it.id) {
            mediaIds.push({ id: it.id, spoiler: files[i]?.spoiler ?? false });
          } else {
            failed = true;
            toast.error(it.error || `Could not upload ${it.name ?? "attachment"}.`);
          }
        });
        if (failed) {
          setUploading(false);
          return;
        }
      } catch {
        toast.error("Upload failed.");
        setUploading(false);
        return;
      }
      setUploading(false);
    }
    create.mutate(
      { body: trimmed, mediaIds },
      {
        onSuccess: () => {
          setBody("");
          setFiles([]);
          setExpanded(false);
        },
      },
    );
  };

  const busy = uploading || create.isPending;
  const canCollapse = body.trim() === "" && files.length === 0 && !busy;
  const signedIn = !!me.data;
  const charCount = body.length > 1800 ? `${body.length}/2000` : files.length ? `${files.length}/4` : "";

  /* Dock composer (Telegram-parity):
   * Collapsed — one quiet pill row that costs a single line of vertical
   * rhythm; tap to expand. Expanded — full editor with attachment previews
   * and the ONE deliberate loud element: the flat accent Post CTA. */
  if (!signedIn) {
    return (
      <>
        <Link
          href="/auth/login"
          className="flex items-center gap-3 rounded-full border border-zinc-200 bg-[var(--color-surface-muted)] px-3 py-2.5 transition-colors hover:border-zinc-300 active:scale-[0.96] dark:border-zinc-800 dark:hover:border-zinc-700"
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-zinc-100 dark:bg-white/10">
            <Icon name="User" size={15} className="text-zinc-400" />
          </span>
          <span className="flex-1 truncate text-[13px] font-medium text-zinc-400">
            Sign in to start a debate...
          </span>
          <span
            className="flex h-7 items-center rounded-full bg-[var(--color-active)] px-3.5 text-[12px] font-bold text-white"
          >
            Sign in
          </span>
        </Link>
        <AiComposerSheet />
      </>
    );
  }

  if (!expanded) {
    return (
      <>
        <button
          type="button"
          onClick={() => setExpanded(true)}
          aria-label="Compose a post"
          className="flex w-full items-center gap-3 rounded-full border border-zinc-200 bg-[var(--color-surface-muted)] px-3 py-2.5 transition-colors hover:border-zinc-300 active:scale-[0.96] dark:border-zinc-800 dark:hover:border-zinc-700"
        >
          <SocialAvatar
            username={me.data?.username || "?"}
            displayName={me.data?.displayName}
            avatarUrl={me.data?.avatarUrl}
            size={32}
          />
          <span className="flex-1 truncate text-left text-[13px] font-medium text-zinc-400">
            Start a debate...
          </span>
          <span className="flex items-center gap-0.5 text-zinc-400">
            <span className="flex h-8 w-8 items-center justify-center rounded-full transition-colors hover:bg-zinc-100 hover:text-zinc-600 dark:hover:bg-white/10 dark:hover:text-zinc-300">
              <Icon name="Plus" size={16} weight="bold" />
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-full text-[#ff6600] transition-colors hover:bg-[#ff6600]/10">
              <Icon name="Sparkles" size={15} weight="fill" />
            </span>
          </span>
        </button>
        <AiComposerSheet />
      </>
    );
  }

  return (
    <>
      <div
        className="tab-swap rounded-2xl border bg-[var(--color-surface-muted)] p-3 sm:p-4"
        style={{
          borderColor: "var(--color-border)",
          boxShadow: "0 0 0 3px var(--color-active-soft), 0 12px 32px rgba(0,0,0,0.15)",
        }}
        data-testid="composer-expanded"
      >
        <div className="flex gap-3">
          <SocialAvatar
            username={me.data?.username || "?"}
            displayName={me.data?.displayName}
            avatarUrl={me.data?.avatarUrl}
            size={40}
          />
          <textarea
            autoFocus
            value={body}
            onChange={(e) => setBody(e.target.value)}
            onBlur={() => {
              // Surrender the card gently — but never yank it away while the
              // user is posting/uploading or is about to tap an attachment.
              window.setTimeout(() => {
                if (canCollapse && document.activeElement?.tagName !== "TEXTAREA" && document.activeElement?.closest('[data-testid="composer-expanded"]') === null) {
                  setExpanded(false);
                }
              }, 160);
            }}
            placeholder="What's the debate?"
            rows={3}
            disabled={busy}
            className="min-h-[72px] min-w-0 flex-1 resize-none border-none bg-transparent p-1 pt-2 text-sm leading-relaxed outline-none placeholder:text-zinc-400 disabled:opacity-50"
          />
        </div>

        {files.length > 0 && (
          <div className="mt-2 grid grid-cols-4 gap-1.5">
            {files.map((f, i) => {
              const isVideo = f.file.type.startsWith("video/");
              const preview = previews[i];
              
              return (
                <div key={i} className="relative overflow-hidden rounded-xl border border-zinc-200 dark:border-zinc-700">
                  {isVideo ? (
                    <video
                      src={preview}
                      className={`aspect-square w-full object-cover ${f.spoiler ? "blur-md" : ""}`}
                      muted
                      playsInline
                      preload="metadata"
                    />
                  ) : (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={preview}
                      alt="Attachment preview"
                      className={`aspect-square w-full object-cover ${f.spoiler ? "blur-md" : ""}`}
                    />
                  )}
                  {isVideo && (
                    <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                      <div className="bg-black/60 rounded-full p-2">
                        <Icon name="Play" size={16} className="text-white" />
                      </div>
                    </div>
                  )}
                  <button
                    onClick={() => toggleSpoiler(i)}
                    aria-label={f.spoiler ? "Unmark spoiler" : "Mark as spoiler"}
                    title={f.spoiler ? "Spoiler on" : "Mark as spoiler"}
                    className="absolute left-1 top-1 flex h-6 w-6 items-center justify-center rounded-full bg-black/60 text-white z-10"
                  >
                    <Icon name={f.spoiler ? "Eye" : "EyeOff"} size={12} />
                  </button>
                  <button
                    onClick={() => removeFile(i)}
                    aria-label={`Remove ${isVideo ? "video" : "image"}`}
                    className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded-full bg-black/60 text-white z-10"
                  >
                    <Icon name="X" size={12} weight="bold" />
                  </button>
                </div>
              );
            })}
          </div>
        )}

        <input
          ref={fileRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif,image/avif,video/mp4,video/webm"
          multiple
          className="hidden"
          onChange={(e) => {
            pickFiles(e.target.files);
            e.target.value = "";
          }}
        />

        {/* Tool rail — the collapsible affordances, quiet zinc; CTA is loud */}
        <div className="mt-3 flex items-center justify-between gap-2 border-t border-zinc-100 pt-2 dark:border-zinc-800/60">
          <div className="flex items-center gap-0.5">
            <button
              onClick={() => fileRef.current?.click()}
              disabled={busy || files.length >= 4}
              aria-label="Attach images"
              title="Attach images (max 4)"
              className="flex h-9 w-9 items-center justify-center rounded-xl text-zinc-400 transition-colors hover:bg-zinc-100 hover:text-zinc-600 dark:hover:bg-white/10 dark:hover:text-zinc-200 disabled:opacity-40"
            >
              <Icon name="Plus" size={17} weight="bold" />
            </button>
            <button
              onClick={openAiComposer}
              aria-label="Build with AI"
              title="Build with AI — interactive plugins"
              className="flex h-9 items-center gap-1.5 rounded-xl px-2.5 text-[13px] font-bold text-[#ff6600] transition-colors hover:bg-[#ff6600]/10"
            >
              <Icon name="Sparkles" size={15} weight="fill" />
              AI
            </button>
            {charCount && (
              <span className="ml-1 text-[11px] font-semibold tabular-nums text-zinc-400">{charCount}</span>
            )}
          </div>
          <div className="flex items-center gap-2">
            {expanded && !body.trim() && files.length === 0 && (
              <button
                onClick={() => setExpanded(false)}
                aria-label="Collapse composer"
                className="flex h-9 w-9 items-center justify-center rounded-xl text-zinc-400 transition-colors hover:bg-zinc-100 dark:hover:bg-white/10"
              >
                <Icon name="CaretUp" size={15} />
              </button>
            )}
            <button
              onClick={submit}
              disabled={!body.trim() || busy}
              className="h-9 rounded-full bg-[var(--color-active)] px-6 text-sm font-bold text-white transition-transform disabled:cursor-not-allowed disabled:opacity-30 enabled:hover:brightness-105 enabled:active:scale-[0.96]"
            >
              {uploading ? "Uploading…" : create.isPending ? "Posting…" : "Post"}
            </button>
          </div>
        </div>
      </div>
      <AiComposerSheet />
    </>
  );
}

// ── who to follow ───────────────────────────────────────────────────────

function FollowButton({ profile }: { profile: SocialProfile }) {
  const follow = useFollowMutation();
  return (
    <button
      onClick={() => follow.mutate({ username: profile.username, following: profile.isFollowing })}
      className={`h-8 shrink-0 rounded-lg px-3 text-[12px] font-bold ${
        profile.isFollowing
          ? "border border-zinc-200 dark:border-zinc-700 text-zinc-500"
          : "bg-zinc-900 dark:bg-white text-white dark:text-black"
      }`}
    >
      {profile.isFollowing ? "Following" : "Follow"}
    </button>
  );
}

export function WhoToFollowCard() {
  const me = useOwnProfileQuery();
  const { data, isLoading } = useWhoToFollowQuery(!!me.data);

  if (!me.data || (!data?.length && !isLoading)) return null;

  return (
    <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-[var(--color-surface-muted)] p-4">
      <h2 className="text-sm font-bold text-zinc-900 dark:text-white">Who to follow</h2>
      <ul className="mt-3 space-y-3">
        {isLoading && Array.from({ length: 3 }).map((_, i) => (
          <li key={i} className="h-9 animate-pulse rounded-lg bg-zinc-100 dark:bg-white/5" />
        ))}
        {data?.map((u) => (
          <li key={u.username} className="flex items-center gap-2.5">
            <SocialAvatar username={u.username} displayName={u.displayName} avatarUrl={u.avatarUrl} size={36} />
            <Link href={`/u/${u.username}`} className="min-w-0 flex-1">
              <p className="truncate text-[13px] font-bold text-zinc-900 dark:text-white hover:underline">
                {u.displayName || u.username}
              </p>
              <p className="truncate text-[12px] text-zinc-400">@{u.username}</p>
            </Link>
            <FollowButton profile={u} />
          </li>
        ))}
      </ul>
    </div>
  );
}

// ── feed list ───────────────────────────────────────────────────────────

function PushBell() {
  const me = useOwnProfileQuery();
  const { state, enable, disable } = usePushState();
  // Logged-out, unsupported or blocked → render nothing (no nagging).
  if (!me.data || state === "unsupported" || state === "denied") return null;
  const on = state === "on";
  return (
    <button
      onClick={() => (on ? disable() : enable())}
      disabled={state === "busy"}
      aria-label={on ? "Disable notifications" : "Enable notifications"}
      title={on ? "Notifications on" : "Enable notifications"}
      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition-colors duration-200 disabled:opacity-40 ${
        on
          ? "bg-[var(--color-active)] text-white"
          : "bg-[var(--color-active-soft)] text-[var(--color-active)]"
      }`}
    >
      <Icon name="Bell" size={18} weight={on ? "fill" : "regular"} />
    </button>
  );
}

// Main-feed sort preference (hot|new) — chosen tab persists across visits.
// Profiles/groups keep their own default; the memory is a main-feed concept.
const FEED_SORT_KEY = "feed-sort";

function readFeedSort(): FeedSort {
  if (typeof window === "undefined") return "hot";
  try {
    const saved = localStorage.getItem(FEED_SORT_KEY);
    if (saved === "hot" || saved === "new") return saved;
  } catch {
    /* private mode */
  }
  // First visit: land on "hot" — the default is always visibly selected
  // (Telegram parity), so the two labels read differently from first paint.
  return "hot";
}

export function FeedList({ author, group }: { author?: string; group?: string }) {
  const isMainFeed = !author && !group;
  
  // Always start with "hot" on SSR to prevent hydration mismatch.
  // Client will update to saved preference after mount if needed.
  const [tab, setTab] = useState<FeedSort>("hot");
  const [mounted, setMounted] = useState(false);

  // Restore saved tab preference after hydration
  useEffect(() => {
    setMounted(true);
    if (isMainFeed) {
      const saved = readFeedSort();
      if (saved !== tab) {
        setTab(saved);
      }
    }
  }, [isMainFeed, tab]);

  const selectTab = (t: FeedSort) => {
    setTab(t);
    if (isMainFeed) {
      try {
        localStorage.setItem(FEED_SORT_KEY, t);
      } catch {
        /* private mode */
      }
    }
  };
  const me = useOwnProfileQuery();
  const { data, isLoading, hasNextPage, fetchNextPage, isFetchingNextPage, isFetchNextPageError } =
    useFeedQuery(tab, author, group);

  // Delivery depends on the worker registration — ensure it for sign-in
  // sessions. Silent by design (no console noise on failure).
  useEffect(() => {
    if (me.data) ensurePushWorker();
  }, [me.data]);

  // Infinite scroll: auto-load more when user reaches bottom
  // Uses debouncing and high rootMargin to prevent lag
  const loadMoreRef = React.useRef<HTMLDivElement>(null);
  const fetchTimeoutRef = React.useRef<NodeJS.Timeout | undefined>(undefined);
  
  useEffect(() => {
    if (!loadMoreRef.current || !hasNextPage || isFetchingNextPage || isFetchNextPageError) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting && hasNextPage && !isFetchingNextPage && !isFetchNextPageError) {
          // Debounce: prevent multiple rapid calls
          if (fetchTimeoutRef.current) {
            clearTimeout(fetchTimeoutRef.current);
          }
          fetchTimeoutRef.current = setTimeout(() => {
            fetchNextPage();
          }, 100);
        }
      },
      { 
        rootMargin: '800px', // Load very early to prevent user seeing loading state
        threshold: 0 
      }
    );

    observer.observe(loadMoreRef.current);
    return () => {
      observer.disconnect();
      if (fetchTimeoutRef.current) {
        clearTimeout(fetchTimeoutRef.current);
      }
    };
  }, [hasNextPage, isFetchingNextPage, isFetchNextPageError, fetchNextPage]);

  const posts = data?.pages.flatMap((p) => p.posts) ?? [];

  return (
    <>
      {/* Tab bar + push bell row */}
      <div className="flex items-center gap-2">
        <div className="flex-1 min-w-0">
          <TabPill
            size="md"
            className="w-full"
            active={tab}
            onChange={(t) => selectTab(t)}
            tabs={[
              {
                // Selected pill = near-white indicator → the glyph must go
                // dark in dark mode. Unselected runs on currentColor so the
                // accent never outshouts the actually-selected tab.
                id: "hot",
                label: "Hot",
                icon: (props) => <Icon name="Flame" size={typeof props.size === 'number' ? props.size : 15} className={tab === "hot" ? "text-black dark:text-zinc-900" : undefined} weight={tab === "hot" ? "fill" : "regular"} />,
              },
              { id: "new", label: "New" },
            ]}
          />
        </div>
        <PushBell />
      </div>

      {/* Content swap: the keyed wrapper replays the entry animation on every
          tab change; skeletons keep the old pulse treatment. */}
      <div key={tab} className="tab-swap flex flex-col gap-3">
        {isLoading && Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-40 animate-pulse rounded-xl border border-zinc-200 dark:border-zinc-800 bg-[var(--color-surface-muted)]" />
        ))}

        {!isLoading && posts.length === 0 && (
          <div className="rounded-xl border border-dashed border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-white/[0.02] p-8 text-center text-sm text-zinc-500">
            No posts yet. Be the first to start a debate.
          </div>
        )}

        {posts.map((p) => (
          <PostCard key={p.id} post={p} />
        ))}
      </div>

      {/* Infinite scroll trigger + loading / retry indicator */}
      {hasNextPage && (
        <div ref={loadMoreRef} className="flex items-center justify-center py-8">
          {isFetchingNextPage ? (
            <div className="flex items-center gap-2 text-sm text-zinc-500">
              <div className="h-4 w-4 animate-spin rounded-full border-2 border-zinc-300 border-t-zinc-600 dark:border-zinc-700 dark:border-t-zinc-400" />
              Loading more posts…
            </div>
          ) : isFetchNextPageError ? (
            <button
              type="button"
              onClick={() => fetchNextPage()}
              className="rounded-lg border border-zinc-200 dark:border-zinc-800 px-3 py-1.5 text-sm text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800/60"
            >
              Failed to load more. Retry
            </button>
          ) : null}
        </div>
      )}
    </>
  );
}
