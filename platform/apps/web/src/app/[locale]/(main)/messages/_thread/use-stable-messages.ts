/* Stable thread messages: shields the UI from read-after-write flicker AND
 * duplicates, making every cache interleaving converge to one bubble.
 *
 * Two hazards, one merge:
 * 1. Replica lag — sends write to primary but polls read a lagging replica,
 *    so a just-sent message can vanish from the next snapshot and pop back
 *    a poll later. Recently-seen own rows are carried over until the
 *    replica catches up (or they age out).
 * 2. Optimistic survivors — a temp bubble can outlive its ack swap when a
 *    poll slips between mutate and ack. Temp/sending rows whose clientId now
 *    appears on a server row are collapsed (same logical message; the server
 *    persists + returns clientId on every DM DTO for exactly this pairing).
 * Deletes are explicit via forgetMessage so a removed row never resurrects.
 */

import { useEffect, useMemo, useRef } from "react";
import type { SocialMessage, ThreadPage } from "@/features/social/types";

const CARRY_MS = 45_000;

function isTempRow(m: SocialMessage): boolean {
  return m.id.startsWith("temp-") || m.status === "sending";
}

export function useStableMessages(data: { pages: ThreadPage[] } | undefined) {
  const protectedRef = useRef(new Map<string, { msg: SocialMessage; at: number }>());

  const forgetMessage = (id: string) => {
    protectedRef.current.delete(id);
  };

  const messages = useMemo(() => {
    const server = (data?.pages ?? []).slice().reverse().flatMap((p) => p.messages);
    const serverIds = new Set(server.map((m) => m.id));
    const serverClientIds = new Set(
      server.filter((m) => !isTempRow(m) && m.clientId != null).map((m) => m.clientId as string),
    );
    const out: SocialMessage[] = [];
    const seen = new Set<string>();
    // Server rows first (canonical field values win on conflicts).
    for (const m of server) {
      if (seen.has(m.id)) continue;
      seen.add(m.id);
      out.push(m);
    }
    // Carry missing fresh own rows; collapse temps shadowed by a server row
    // with the same clientId (ack landed under a new uuid).
    const now = Date.now();
    let carried = false;
    for (const [id, e] of protectedRef.current) {
      if (now - e.at > CARRY_MS) {
        protectedRef.current.delete(id);
        continue;
      }
      if (serverIds.has(id) || seen.has(id)) continue;
      if (isTempRow(e.msg) && e.msg.clientId != null && serverClientIds.has(e.msg.clientId)) {
        protectedRef.current.delete(id);
        continue;
      }
      seen.add(id);
      out.push(e.msg);
      carried = true;
    }
    if (carried) {
      out.sort((a, b) => (a.createdAt < b.createdAt ? -1 : a.createdAt > b.createdAt ? 1 : 0));
    }
    return out;
  }, [data]);

  // Remember rendered own rows (temps included) AFTER commit, so the next
  // lagging snapshot can carry them. First-seen time is preserved; content
  // (status/body flips like sending→failed) refreshes.
  useEffect(() => {
    const now = Date.now();
    for (const m of messages) {
      if (m.senderId !== "me") continue;
      const cur = protectedRef.current.get(m.id);
      if (!cur) protectedRef.current.set(m.id, { msg: m, at: now });
      else if (cur.msg.status !== m.status || cur.msg.body !== m.body) {
        protectedRef.current.set(m.id, { msg: m, at: cur.at });
      }
    }
  }, [messages]);

  return { messages, forgetMessage };
}
