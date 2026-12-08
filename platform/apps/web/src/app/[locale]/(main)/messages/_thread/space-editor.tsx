/* SpaceEditor — channel/group identity editing for the explore cards.
 *
 * Avatar swap rides uploadSpaceAvatar (server square-crops 512 webp);
 * name/description ride PATCH. Gated by myRole (owner|admin) which the
 * server already enforced — the UI hides the controls for viewers.
 * "Open chat" deep-links straight into the room thread the way chat-row
 * does: /messages#g:slug | c:slug (messages-page restores the fragment).
 */
"use client";
import React from "react";
import { useRouter } from "next/navigation";
import Icon from "@/shared/ui/AppIcon";
import { SocialAvatar } from "@/features/social/Feed";
import {
  useSpaceAvatarMutation,
  useSpaceMemberKickMutation,
  useSpaceMemberRoleMutation,
  useSpaceMembersQuery,
  useUpdateSpaceMutation,
} from "@/features/social/queries";
import type { SpaceMember } from "@/features/social/social.api.service";
import { toast } from "sonner";

export type SpaceLike = {
  slug: string;
  name: string;
  description: string;
  avatarUrl: string;
  myRole?: string;
  visibility?: "public" | "private";
};

const canManage = (role?: string) => role === "owner" || role === "admin";

export function SpaceOpenChatButton({ kind, slug }: { kind: "channel" | "group"; slug: string }) {
  const router = useRouter();
  return (
    <button
      type="button"
      onClick={() => router.push(`/messages#${kind[0]}:${slug}`)}
      className="inline-flex h-9 shrink-0 items-center gap-2 rounded-lg bg-zinc-900 px-4 text-[13px] font-bold text-white transition-transform duration-100 active:scale-95 dark:bg-white dark:text-black"
    >
      <Icon name="Send" size={15} />
      Open chat
    </button>
  );
}

export function SpaceAvatarEditor({ kind, space }: { kind: "channel" | "group"; space: SpaceLike }) {
  const fileRef = React.useRef<HTMLInputElement>(null);
  const upload = useSpaceAvatarMutation(kind, space.slug);

  const onChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (f) upload.mutate(f);
    e.target.value = "";
  };

  return (
    <button
      type="button"
      onClick={() => fileRef.current?.click()}
      disabled={upload.isPending}
      aria-label="Change photo"
      className="group relative shrink-0 rounded-full outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[#ff6600] disabled:opacity-60"
    >
      <SocialAvatar username={space.slug} displayName={space.name} avatarUrl={space.avatarUrl} size={64} />
      <span className="absolute inset-0 flex items-center justify-center rounded-full bg-black/40 text-white opacity-0 transition-opacity group-hover:opacity-100 group-active:opacity-100 focus-visible:opacity-100">
        {upload.isPending ? (
          <span
            aria-hidden="true"
            className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white"
          />
        ) : (
          <Icon name="Pencil" size={18} />
        )}
      </span>
      <input
        ref={fileRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={onChange}
      />
    </button>
  );
}

export function SpaceSettingsButton({ kind, space }: { kind: "channel" | "group"; space: SpaceLike }) {
  const [open, setOpen] = React.useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Space settings"
        className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-zinc-200 px-3 text-[13px] font-bold text-zinc-500 transition-colors hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-400 dark:hover:bg-white/5"
      >
        <Icon name="Settings" size={15} />
        Settings
      </button>
      {open && <SpaceSettingsSheet kind={kind} space={space} onClose={() => setOpen(false)} />}
    </>
  );
}

function SpaceSettingsSheet({
  kind,
  space,
  onClose,
}: {
  kind: "channel" | "group";
  space: SpaceLike;
  onClose: () => void;
}) {
  const [tab, setTab] = React.useState<"info" | "members">("info");
  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-[130] flex items-center justify-center bg-black/40 p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[85vh] w-full max-w-md flex-col rounded-xl border border-zinc-200 bg-white shadow-xl dark:border-zinc-800 dark:bg-black">
        <div className="flex items-center gap-1 border-b border-zinc-100 px-4 pt-4 dark:border-zinc-900">
          {(["info", "members"] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`-mb-px border-b-2 px-4 py-2 text-[13px] font-bold capitalize transition-colors ${
                tab === t
                  ? "border-[#ff6600] text-zinc-900 dark:text-white"
                  : "border-transparent text-zinc-400"
              }`}
            >
              {t}
            </button>
          ))}
        </div>
        {tab === "info" ? (
          <SpaceInfoForm kind={kind} space={space} onClose={onClose} />
        ) : (
          <SpaceMembersPane kind={kind} space={space} />
        )}
      </div>
    </div>
  );
}

function SpaceInfoForm({
  kind,
  space,
  onClose,
}: {
  kind: "channel" | "group";
  space: SpaceLike;
  onClose: () => void;
}) {
  const update = useUpdateSpaceMutation(kind, space.slug);
  const [name, setName] = React.useState(space.name);
  const [description, setDescription] = React.useState(space.description ?? "");
  const [visibility, setVisibility] = React.useState<"public" | "private">(
    space.visibility === "private" ? "private" : "public",
  );
  const isChannel = kind === "channel";

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      toast.error("Name is required.");
      return;
    }
    const patch: { name?: string; description?: string; visibility?: string } = {};
    if (trimmed !== space.name) patch.name = trimmed;
    if ((description.trim() || "") !== (space.description ?? "")) patch.description = description.trim();
    if (visibility !== (space.visibility || "public")) patch.visibility = visibility;
    if (Object.keys(patch).length === 0) {
      onClose();
      return;
    }
    update.mutate(patch, { onSuccess: onClose });
  };

  return (
    <form onSubmit={submit} className="overflow-y-auto p-5">
      <h2 className="text-base font-bold text-zinc-900 dark:text-white">
        {isChannel ? "Channel" : "Group"} settings
      </h2>
      <label className="mt-4 block text-[13px] font-bold text-zinc-500">
        Name
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={120}
          required
          className="mt-1 w-full rounded-lg border border-zinc-200 bg-transparent px-3 py-2 text-sm font-normal text-zinc-900 outline-none focus:border-[#ff6600] dark:border-zinc-700 dark:text-white"
        />
      </label>
      <label className="mt-3 block text-[13px] font-bold text-zinc-500">
        Description
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          maxLength={500}
          rows={3}
          className="mt-1 w-full resize-none rounded-lg border border-zinc-200 bg-transparent px-3 py-2 text-sm font-normal text-zinc-900 outline-none focus:border-[#ff6600] dark:border-zinc-700 dark:text-white"
        />
      </label>
      {/* Visibility: private removes the space from explore, keeps member
          chats intact. Join-by-invite still works via the invite codes. */}
      <label className="mt-3 block text-[13px] font-bold text-zinc-500">
        Visibility
        <select
          value={visibility}
          onChange={(e) => setVisibility(e.target.value === "private" ? "private" : "public")}
          className="mt-1 w-full rounded-lg border border-zinc-200 bg-transparent px-3 py-2 text-sm font-normal text-zinc-900 outline-none focus:border-[#ff6600] dark:border-zinc-700 dark:text-white"
        >
          <option value="public">Public — listed in Explore</option>
          <option value="private">Private — invite only</option>
        </select>
      </label>
      <div className="mt-5 flex justify-end gap-2">
        <button
          type="button"
          onClick={onClose}
          className="h-9 rounded-lg border border-zinc-200 px-4 text-[13px] font-bold text-zinc-500 dark:border-zinc-700 dark:text-zinc-400"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={update.isPending || name.trim().length === 0}
          className="h-9 rounded-lg bg-[#ff6600] px-5 text-[13px] font-bold text-white transition-transform duration-100 active:scale-95 disabled:opacity-60"
        >
          {update.isPending ? "Saving…" : "Save"}
        </button>
      </div>
    </form>
  );
}

const ROLE_LABEL: Record<string, string> = {
  owner: "Owner",
  admin: "Admin",
  member: "Member",
  subscriber: "Subscriber",
};

function SpaceMembersPane({
  kind,
  space,
}: {
  kind: "channel" | "group";
  space: SpaceLike;
}) {
  const { data: members, isLoading } = useSpaceMembersQuery(kind, space.slug);
  const kick = useSpaceMemberKickMutation(kind, space.slug);
  const setRole = useSpaceMemberRoleMutation(kind, space.slug);
  const isChannel = kind === "channel";
  const isOwner = space.myRole === "owner";

  return (
    <div className="overflow-y-auto p-4">
      <p className="text-[12px] text-zinc-400">
        {members?.length ?? "…"} {isChannel ? "subscribers" : "members"} · tap a member to
        {isChannel ? " promote/demote admins" : " promote/demote admins"}
      </p>
      {isLoading && (
        <div className="mt-3 h-10 animate-pulse rounded-lg bg-zinc-100 dark:bg-white/5" />
      )}
      <ul className="mt-2 space-y-1">
        {(members ?? []).map((m: SpaceMember) => {
          const canTouch = m.role !== "owner" && (isOwner || m.role !== "admin");
          return (
            <li
              key={m.username}
              className="flex items-center gap-3 rounded-lg px-2 py-2 hover:bg-zinc-50 dark:hover:bg-white/5"
            >
              <SocialAvatar username={m.username} displayName={m.displayName || m.username} avatarUrl={m.avatarUrl} size={36} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] font-bold text-zinc-800 dark:text-zinc-200">
                  {m.displayName || m.username}
                </p>
                <p className="text-[11px] text-zinc-400">
                  @{m.username} · {ROLE_LABEL[m.role] ?? m.role}
                </p>
              </div>
              {canTouch && (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      setRole.mutate({
                        username: m.username,
                        role: m.role === "admin"
                          ? isChannel ? "subscriber" : "member"
                          : "admin",
                      })
                    }
                    className="rounded-md px-2 py-1 text-[11px] font-bold text-[#ff6600] hover:bg-[#ff6600]/10"
                  >
                    {m.role === "admin" ? "Demote" : "Make admin"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (window.confirm(`Remove @${m.username}?`)) kick.mutate(m.username);
                    }}
                    aria-label={`Remove ${m.username}`}
                    className="rounded-md p-1.5 text-zinc-400 hover:bg-red-500/10 hover:text-red-500"
                  >
                    <Icon name="Trash" size={15} />
                  </button>
                </>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
