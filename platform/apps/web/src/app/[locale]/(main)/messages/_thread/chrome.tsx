/* Chat-list chrome: folder tabs, hamburger, main menu, stories stub, new-chat FAB. */
"use client";
import { useEffect, useState } from "react";
import clsx from "clsx";
import { useRouter } from "@/i18n/navigation";
import Icon from "@/shared/ui/AppIcon";
import { TgMenuItem, TgPopup, tgFolderTab } from "../tg-ui";
import { Avatar } from "./icons";
import type { SocialConversation } from "@/features/social/types";

// ── folder tabs (ChatFolderTabList: horizontal top row) ──

export type ChatFolder = "all" | "unread" | "bots" | "groups";

export function isBotConvo(c: SocialConversation): boolean {
  return /bot$/i.test(c.partnerUsername) || /bot/i.test(c.partnerDisplayName);
}

export function isGroupConvo(c: SocialConversation): boolean {
  // Real rooms: partnerUsername is a typed room id ("g:slug" | "c:slug").
  // Legacy heuristic still covers scaffolded name-only groups.
  if (c.partnerUsername.startsWith("g:") || c.partnerUsername.startsWith("c:")) return true;
  const n = `${c.partnerDisplayName} ${c.partnerUsername}`.toLowerCase();
  return n.includes("group") || n.includes("گروه") || n.includes("channel") || n.includes("کانال");
}

export function FolderRail({ folder, setFolder, counts }: {
  folder: ChatFolder;
  setFolder: (f: ChatFolder) => void;
  counts: Record<ChatFolder, number>;
}) {
  const tabs: Array<{ id: ChatFolder; label: string; badge: number }> = [
    { id: "all", label: "All", badge: 0 },
    { id: "unread", label: "Unread", badge: counts.unread },
    { id: "bots", label: "Bots", badge: counts.bots },
    { id: "groups", label: "Groups", badge: counts.groups },
  ];
  return (
    <nav aria-label="Chat folders" className="flex shrink-0 flex-row items-center gap-1 overflow-x-auto px-2.5 pb-1 pt-2">
      {tabs.map((t) => (
        <button key={t.id} onClick={() => setFolder(t.id)} className={tgFolderTab(folder === t.id)}>
          {t.label}
          {t.badge > 0 && (
            <span className={clsx(
              "flex h-5 min-w-5 items-center justify-center rounded-xl px-[5px] text-xs",
              folder === t.id
                ? "bg-tg-accent text-white"
                : "bg-tg-gray text-[#18181b] dark:text-white",
            )}>
              {t.badge > 99 ? "99+" : t.badge}
            </span>
          )}
        </button>
      ))}
    </nav>
  );
}

// ── hamburger icon (animated 3-line like telegram-tt) ──

export function HamburgerIcon({ open }: { open: boolean }) {
  void open;
  return (
    <span aria-hidden="true" className="relative inline-block h-3.5 w-[18px]">
      <span className="absolute left-0 top-0 h-0.5 w-full rounded-sm bg-current" />
      <span className="absolute left-0 top-[5px] h-0.5 w-full rounded-sm bg-current" />
      <span className="absolute left-0 top-[10px] h-0.5 w-full rounded-sm bg-current" />
    </span>
  );
}

// ── main menu dropdown (LeftSideMenuItems parity, wired to our backend) ──

export function MainMenu({ onClose, onToast, onOpenSaved, onOpenContacts, onNewGroup, onNewChannel, displayName, username }: {
  onClose: () => void;
  onToast: (t: string) => void;
  onOpenSaved: () => void;
  onOpenContacts: () => void;
  onNewGroup: () => void;
  onNewChannel: () => void;
  displayName: string;
  username: string;
}) {
  const router = useRouter();
  const goProfile = () => {
    onClose();
    if (username) router.push(`/u/${username}`);
    else onToast("Sign in to open your profile");
  };
  // Messenger has no global navbar — the drawer carries route navigation.
  const goRoute = (route: string) => {
    onClose();
    router.push(route);
  };
  return (
    <>
      <div className="fixed inset-0 z-[80]" onClick={onClose} />
      <TgPopup label="Main menu" className="absolute left-3 top-14 z-[85] w-[16.5rem] max-h-[60vh] overflow-y-auto">
        <div className="flex items-center gap-2.5 border-b border-tg-divider px-4 py-3.5">
          <Avatar username={username} displayName={displayName} size="small" />
          <span className="flex min-w-0 flex-col">
            <span className="truncate text-[15px] font-semibold">{displayName || username}</span>
            <span className="text-[13px] text-tg-sub">@{username}</span>
          </span>
        </div>
        <div className="max-h-[60vh] overflow-y-auto">
          <TgMenuItem icon="User" onClick={goProfile}>My Profile</TgMenuItem>
          <TgMenuItem icon="Bookmark" onClick={() => { onClose(); onOpenSaved(); }}>Saved Messages</TgMenuItem>
          <TgMenuItem icon="Book" onClick={() => { onClose(); onOpenContacts(); }}>Contacts</TgMenuItem>
          <TgMenuItem icon="Globe" onClick={() => { onClose(); onNewChannel(); }}>New Channel</TgMenuItem>
          <TgMenuItem icon="UserPlus" onClick={() => { onClose(); onNewGroup(); }}>New Group</TgMenuItem>
          <TgMenuItem icon="Settings" onClick={goProfile}>Settings</TgMenuItem>
          <div className="mt-1 border-t border-tg-divider pt-1" role="presentation">
            <span className="block px-4 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wider text-tg-sub">
              Artemify
            </span>
            <TgMenuItem icon="Home" onClick={() => goRoute("/")}>Storefront</TgMenuItem>
            <TgMenuItem icon="Flame" onClick={() => goRoute("/feed")}>Feed</TgMenuItem>
            <TgMenuItem icon="Compass" onClick={() => goRoute("/explore")}>Explore</TgMenuItem>
          </div>
        </div>
      </TgPopup>
    </>
  );
}

// ── story strip — TEMPORARILY DISABLED (stories ship later) ──

export function StoryStrip({ convos, onToast }: { convos: SocialConversation[]; onToast: (t: string) => void }) {
  void convos;
  void onToast;
  return null;
}

// ── archived chats — REMOVED for now (ships later) ──

// ── new-chat FAB with popup (NewChatButton parity) ──

export function NewChatFab({ onNewMessage, onNewGroup, onNewChannel }: {
  onNewMessage: () => void;
  onNewGroup: () => void;
  onNewChannel: () => void;
}) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      const t = e.target as HTMLElement;
      if (t.closest("[data-newchat]")) return;
      setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [open ]);
  return (
    <div data-newchat className="absolute bottom-4 right-4 z-[5] flex flex-col items-end">
      {open && (
        <TgPopup label="New chat" className="mb-2 min-w-48">
          <TgMenuItem icon="Globe" onClick={() => { setOpen(false); onNewChannel(); }}>
            New Channel
          </TgMenuItem>
          <TgMenuItem icon="UserPlus" onClick={() => { setOpen(false); onNewGroup(); }}>
            New Group
          </TgMenuItem>
          <TgMenuItem icon="User" onClick={() => { setOpen(false); onNewMessage(); }}>
            New Message
          </TgMenuItem>
        </TgPopup>
      )}
      <button
        aria-label={open ? "Close new chat menu" : "New message"}
        title={open ? "Close" : "New message"}
        onClick={() => setOpen((v) => !v)}
        className={clsx(
          "flex h-[54px] w-[54px] items-center justify-center rounded-full shadow-[0_2px_8px_rgba(0,0,0,0.12)] dark:shadow-[0_2px_8px_rgba(0,0,0,0.35)] hover:brightness-110",
          open ? "bg-tg-accent text-white" : "bg-[#18181b] text-[#fafafa] dark:bg-white dark:text-black",
        )}
      >
        {open ? <Icon name="Close" size={22} /> : <Icon name="Pencil" size={22} />}
      </button>
    </div>
  );
}
