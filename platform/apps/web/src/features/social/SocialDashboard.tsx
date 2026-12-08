"use client";

/**
 * Artemify social dashboard (/dashboard on the apex host).
 *
 * The shop dashboard (orders/wallet/tickets) does not belong to the social
 * product — this is the account home: identity header, social stats,
 * shortcuts into the social surface, and account actions. Dark-mode aware,
 * English-only, same card language as Feed/Profile.
 */
import React, { useState } from "react";
import { Link } from "@/i18n/navigation";
import Icon from "@/shared/ui/AppIcon";
import { useAuth } from "@/core/providers/AuthContext";
import { useOwnProfileQuery } from "@/features/social/queries";
import { SocialAvatar } from "@/features/social/Feed";
import UserAi from "@/features/social/ai-settings/UserAi";

const CARD =
  "rounded-xl border border-zinc-200 dark:border-zinc-800 bg-[var(--color-surface-muted)] p-4 sm:p-5";

function Shortcut({
  href,
  icon,
  title,
  desc,
}: {
  href: string;
  icon: string;
  title: string;
  desc: string;
}) {
  return (
    <Link
      href={href}
      className="flex items-center gap-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-[var(--color-surface-muted)] p-4 transition-colors hover:border-zinc-400 dark:hover:border-zinc-600"
    >
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-zinc-100 dark:bg-white/10">
        <Icon name={icon} size={18} className="text-zinc-700 dark:text-white" />
      </span>
      <span className="min-w-0">
        <span className="block truncate text-sm font-bold text-zinc-900 dark:text-white">
          {title}
        </span>
        <span className="block truncate text-xs text-zinc-500 dark:text-zinc-400">
          {desc}
        </span>
      </span>
    </Link>
  );
}

function StudioShortcut() {
  const [hopping, setHopping] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <button
      type="button"
      disabled={hopping}
      onClick={async () => {
        if (hopping) return;
        setHopping(true);
        setError(null);
        try {
          const res = await fetch("/api/artemis/studio-hop");
          const data = await res.json().catch(() => ({}));
          if (!res.ok || !data?.location) throw new Error(data?.error || "hop failed");
          window.location.assign(data.location as string);
        } catch (e) {
          setHopping(false);
          setError(e instanceof Error ? e.message : "Opening failed — try again");
        }
      }}
      className="flex items-center gap-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-[var(--color-surface-muted)] p-4 text-left transition-colors hover:border-zinc-400 dark:hover:border-zinc-600 w-full"
    >
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-zinc-100 dark:bg-white/10">
        <Icon name="Cpu" size={18} className="text-zinc-700 dark:text-white" />
      </span>
      <span className="min-w-0">
        <span className="block truncate text-sm font-bold text-zinc-900 dark:text-white">
          Artemis Studio
        </span>
        <span className="block truncate text-xs text-zinc-500 dark:text-zinc-400">
          {hopping
            ? "Opening…"
            : error
              ? `Open failed (${error}) — tap to retry`
              : "Open the design & AI builder workspace"}
        </span>
      </span>
    </button>
  );
}

function AiShortcut({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex items-center gap-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-[var(--color-surface-muted)] p-4 text-left transition-colors hover:border-zinc-400 dark:hover:border-zinc-600 w-full"
    >
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-zinc-100 dark:bg-white/10">
        <Icon name="Sparkles" size={18} className="text-zinc-700 dark:text-white" />
      </span>
      <span className="min-w-0">
        <span className="block truncate text-sm font-bold text-zinc-900 dark:text-white">
          AI assistant
        </span>
        <span className="block truncate text-xs text-zinc-500 dark:text-zinc-400">
          Connect your models, keys & endpoints
        </span>
      </span>
    </button>
  );
}

function AiSettingsModal({ onClose }: { onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-[120] flex items-end sm:items-center justify-center">
      <button
        type="button"
        aria-label="Close AI settings"
        onClick={onClose}
        className="absolute inset-0 bg-black/70 backdrop-blur-[2px]"
      />
      <div className="relative z-10 flex max-h-[92dvh] w-full sm:max-w-3xl flex-col overflow-hidden rounded-t-2xl sm:rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#0c0c0e] shadow-2xl">
        <div className="flex items-center justify-between gap-3 border-b border-zinc-200 dark:border-zinc-800 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <Icon name="Sparkles" size={18} className="text-zinc-900 dark:text-white" />
            <h2 className="text-base font-bold text-zinc-900 dark:text-white">
              AI settings
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-lg p-2 text-zinc-500 transition-colors hover:bg-zinc-100 dark:hover:bg-white/10 hover:text-zinc-900 dark:hover:text-white"
          >
            <Icon name="X" size={18} />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-5">
          <UserAi />
        </div>
      </div>
    </div>
  );
}

export default function SocialDashboard() {
  const { user, logout } = useAuth();
  const me = useOwnProfileQuery();
  const profile = me.data ?? null;
  const email =
    user?.authMethods?.email?.email ??
    user?.authMethods?.google?.email ??
    user?.username ??
    "";
  const [showAi, setShowAi] = useState(false);

  return (
    <main dir="ltr" className="mx-auto max-w-5xl px-3 sm:px-4 pb-28 lg:pb-8 pt-[68px] lg:pt-[80px]">
      <div className="space-y-3">
        <section className={CARD}>
          <div className="flex flex-wrap items-center gap-4">
            <SocialAvatar
              username={profile?.username ?? "?"}
              displayName={profile?.displayName ?? "You"}
              avatarUrl={profile?.avatarUrl ?? ""}
              size={72}
            />
            <div className="min-w-0 flex-1">
              <h1 className="truncate text-xl font-bold text-zinc-900 dark:text-white">
                {profile?.displayName ?? "Your account"}
              </h1>
              <p className="truncate text-sm text-zinc-500 dark:text-zinc-400">
                {profile ? `@${profile.username}` : email || "Sign in to see your profile"}
              </p>
              {profile?.bio ? (
                <p className="mt-1.5 text-sm leading-6 text-zinc-700 dark:text-zinc-300">
                  {profile.bio}
                </p>
              ) : null}
            </div>
            {profile ? (
              <Link
                href={`/u/${profile.username}`}
                className="h-10 shrink-0 items-center rounded-lg bg-zinc-900 dark:bg-white px-5 text-sm font-bold text-white dark:text-black transition-opacity hover:opacity-90 inline-flex"
              >
                View profile
              </Link>
            ) : (
              <Link
                href="/auth"
                className="h-10 shrink-0 items-center rounded-lg bg-zinc-900 dark:bg-white px-5 text-sm font-bold text-white dark:text-black transition-opacity hover:opacity-90 inline-flex"
              >
                Sign in
              </Link>
            )}
          </div>
          {profile && (
            <div className="mt-4 flex gap-5 border-t border-zinc-100 dark:border-white/10 pt-3 text-sm text-zinc-500 dark:text-zinc-400">
              <span>
                <b className="text-zinc-900 dark:text-white">{profile.postCount}</b> posts
              </span>
              <span>
                <b className="text-zinc-900 dark:text-white">{profile.followers}</b> followers
              </span>
              <span>
                <b className="text-zinc-900 dark:text-white">{profile.following}</b> following
              </span>
            </div>
          )}
        </section>

        <section className="grid gap-3 sm:grid-cols-2">
          <Shortcut href="/feed" icon="Home" title="Feed" desc="Latest debates from people you follow" />
          <Shortcut href="/explore" icon="Search" title="Explore" desc="Find people, groups and channels" />
          <Shortcut href="/messages" icon="Send" title="Messages" desc="Your conversations" />
          <Shortcut
            href={profile ? `/u/${profile.username}` : "/explore"}
            icon="User"
            title="My posts"
            desc="Everything you have published"
          />
          <AiShortcut onClick={() => setShowAi(true)} />
          <StudioShortcut />
        </section>

        <section className={CARD}>
          <h2 className="text-[13px] font-semibold uppercase tracking-[0.1em] text-zinc-400 dark:text-zinc-500">
            Account
          </h2>
          <div className="mt-3 space-y-2 text-sm">
            {email ? (
              <p className="text-zinc-700 dark:text-zinc-300">
                Signed in as <b>{email}</b>
              </p>
            ) : (
              <p className="text-zinc-500 dark:text-zinc-400">Not signed in.</p>
            )}
          </div>
          {email ? (
            <button
              onClick={() => logout().catch(() => {})}
              className="mt-4 h-10 rounded-lg border border-zinc-300 dark:border-zinc-700 px-5 text-sm font-semibold text-zinc-700 dark:text-zinc-200 transition-colors hover:border-zinc-500 dark:hover:border-zinc-500"
            >
              Sign out
            </button>
          ) : null}
        </section>
      </div>
      {showAi && <AiSettingsModal onClose={() => setShowAi(false)} />}
    </main>
  );
}
