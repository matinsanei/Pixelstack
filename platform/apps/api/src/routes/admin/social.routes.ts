import express from 'express';
import { and, desc, eq, ilike, inArray, or, sql } from 'drizzle-orm';
import type { Request } from 'express';
import { db } from '../../config/drizzle.js';
import {
  platformProfiles,
  socialPosts,
  socialComments,
  socialPostMedia,
  socialGroups,
  socialChannels,
  socialMessages,
  socialRoomMessages,
} from '../../db/schema.js';
import { logger } from '../../utils/logger.js';
import { purgeMediaUrls, bustAnonFeedCache } from '../../services/social-media-purge.service.js';
import {
  invalidateRoomCaches,
  invalidateThreadCaches,
} from '../../services/realtime-keys.service.js';

/**
 * Platform-admin management for social identity + moderation surfaces:
 *   GET    /api/admin/social/profiles/:username — lookup (no secrets)
 *   PATCH  /api/admin/social/profiles/:username { isVerified } — blue tick
 *   GET    /api/admin/social/posts — moderation feed (filter by author/q)
 *   DELETE /api/admin/social/posts/:id — takedown (DB cascade + S3 purge)
 *   GET    /api/admin/social/posts/:id/comments — comment inspection
 *   DELETE /api/admin/social/posts/:id/comments/:commentId — takedown
 *   GET    /api/admin/social/spaces — groups/channels/DM-threads listing
 *   GET    /api/admin/social/rooms/:room/messages — thread inspection
 *   DELETE /api/admin/social/rooms/:room/messages/:messageId — takedown
 *   DELETE /api/admin/social/spaces/:kind/:slug — whole-space takedown
 *          (kind = group|channel; wipes room messages, feed posts inside
 *          the space, members via cascade, and all media from storage)
 *
 * Mounted under the JWT-guarded /admin router (authMiddleware +
 * adminAuthMiddleware applied in app.ts) — same gate as /admin/system.
 */
const router = express.Router();

async function profileRows(username: string) {
  return db
    .select({
      id: platformProfiles.id,
      userId: platformProfiles.userId,
      username: platformProfiles.username,
      displayName: platformProfiles.displayName,
      avatarUrl: platformProfiles.avatarUrl,
      isVerified: platformProfiles.isVerified,
    })
    .from(platformProfiles)
    .where(eq(platformProfiles.username, username.trim().toLowerCase()))
    .limit(1);
}

router.get('/profiles/:username', async (req, res) => {
  try {
    const rows = await profileRows(String(req.params.username || ''));
    if (!rows[0]) {
      return res.status(404).json({ success: false, error: 'No such profile.' });
    }
    return res.json({ success: true, profile: rows[0] });
  } catch (error) {
    logger.error(`[admin-social] GET profile failed: ${(error as Error).message}`);
    return res.status(500).json({ success: false, error: 'Lookup failed.' });
  }
});

router.patch('/profiles/:username', async (req, res) => {
  try {
    const rows = await profileRows(String(req.params.username || ''));
    if (!rows[0]) {
      return res.status(404).json({ success: false, error: 'No such profile.' });
    }
    const body = req.body as { isVerified?: unknown } | undefined;
    if (typeof body?.isVerified !== 'boolean') {
      return res.status(400).json({ success: false, error: 'isVerified (boolean) is required.' });
    }
    const [updated] = await db
      .update(platformProfiles)
      .set({ isVerified: body.isVerified, updatedAt: new Date() })
      .where(eq(platformProfiles.id, rows[0].id))
      .returning({
        id: platformProfiles.id,
        username: platformProfiles.username,
        displayName: platformProfiles.displayName,
        avatarUrl: platformProfiles.avatarUrl,
        isVerified: platformProfiles.isVerified,
      });
    if (!updated) {
      return res.status(404).json({ success: false, error: 'No such profile.' });
    }
    logger.info(`[admin-social] verified=${body.isVerified} profile=${updated.username}`);
    return res.json({ success: true, profile: updated });
  } catch (error) {
    logger.error(`[admin-social] PATCH profile failed: ${(error as Error).message}`);
    return res.status(500).json({ success: false, error: 'Update failed.' });
  }
});

// GET /api/admin/social/posts?limit=&offset=&username=&q=
// Moderation feed: newest first, author info + media rows inline. `q`
// matches post body; `username` narrows to one author.
router.get('/posts', async (req, res) => {
  try {
    const limit = Math.min(Math.max(parseInt(String(req.query.limit || '50'), 10) || 50, 1), 200);
    const offset = Math.max(parseInt(String(req.query.offset || '0'), 10) || 0, 0);
    const username = String(req.query.username || '').trim().toLowerCase();
    const q = String(req.query.q || '').trim();

    const filters = [];
    if (username) filters.push(eq(platformProfiles.username, username));
    if (q) filters.push(ilike(socialPosts.body, `%${q}%`));
    const where = filters.length ? and(...filters) : undefined;

    const authors = db
      .select({
        id: platformProfiles.id,
        username: platformProfiles.username,
        displayName: platformProfiles.displayName,
        avatarUrl: platformProfiles.avatarUrl,
        isVerified: platformProfiles.isVerified,
      })
      .from(platformProfiles)
      .as('authors');

    const rows = await db
      .select({
        id: socialPosts.id,
        body: socialPosts.body,
        authorId: socialPosts.authorId,
        groupSlug: socialPosts.groupSlug,
        channelSlug: socialPosts.channelSlug,
        voteCount: socialPosts.voteCount,
        commentCount: socialPosts.commentCount,
        createdAt: socialPosts.createdAt,
        authorUsername: sql<string | null>`${authors.username}`,
        authorDisplayName: sql<string | null>`${authors.displayName}`,
        authorAvatarUrl: sql<string | null>`${authors.avatarUrl}`,
        authorVerified: sql<boolean | null>`${authors.isVerified}`,
      })
      .from(socialPosts)
      .leftJoin(authors, eq(authors.id, socialPosts.authorId))
      .where(where)
      .orderBy(desc(socialPosts.createdAt))
      .limit(limit)
      .offset(offset);
    if (rows.length === 0) {
      return res.json({ success: true, posts: [], total: 0, limit, offset });
    }

    const ids = rows.map((r) => r.id);
    const mediaRows = await db
      .select({
        id: socialPostMedia.id,
        postId: socialPostMedia.postId,
        url: socialPostMedia.url,
        thumbUrl: socialPostMedia.thumbUrl,
        mime: socialPostMedia.mime,
        spoiler: socialPostMedia.spoiler,
      })
      .from(socialPostMedia)
      .where(
        sql`${socialPostMedia.postId} IN (${sql.join(
          ids.map((id) => sql`${id}::uuid`),
          sql`, `,
        )})`,
      );
    const byPost = new Map<string, typeof mediaRows>();
    for (const m of mediaRows) {
      if (!m.postId) continue;
      const list = byPost.get(m.postId) ?? [];
      list.push(m);
      byPost.set(m.postId, list);
    }

    return res.json({
      success: true,
      posts: rows.map((r) => ({
        ...r,
        media: byPost.get(r.id) ?? [],
      })),
      limit,
      offset,
    });
  } catch (error) {
    logger.error(`[admin-social] GET posts failed: ${(error as Error).message}`);
    return res.status(500).json({ success: false, error: 'Listing failed.' });
  }
});

// DELETE /api/admin/social/posts/:id — moderation takedown.
// FK cascades clean votes/comments/comment-votes/saves; media originals +
// thumbs + asset rows are purged from the social bucket explicitly.
router.delete('/posts/:id', async (req, res) => {
  try {
    const postId = String(req.params.id || '');
    const mediaRows = await db
      .select({ url: socialPostMedia.url })
      .from(socialPostMedia)
      .where(eq(socialPostMedia.postId, postId));
    const deleted = await db
      .delete(socialPosts)
      .where(eq(socialPosts.id, postId))
      .returning({ id: socialPosts.id });
    if (!deleted[0]) {
      return res.status(404).json({ success: false, error: 'Post not found.' });
    }
    await purgeMediaUrls(mediaRows.map((m) => m.url));
    await bustAnonFeedCache();
    logger.warn(`[admin-social] moderator deleted post=${postId} (platform admin ${(req as Request & { user?: { userId?: string } }).user?.userId || 'unknown'})`);
    return res.json({ success: true });
  } catch (error) {
    logger.error(`[admin-social] DELETE post failed: ${(error as Error).message}`);
    return res.status(500).json({ success: false, error: 'Delete failed.' });
  }
});

// GET /api/admin/social/posts/:id/comments — full comment list (DB truth).
router.get('/posts/:id/comments', async (req, res) => {
  try {
    const postId = String(req.params.id || '');
    const authors = db
      .select({
        id: platformProfiles.id,
        username: platformProfiles.username,
        displayName: platformProfiles.displayName,
        avatarUrl: platformProfiles.avatarUrl,
        isVerified: platformProfiles.isVerified,
      })
      .from(platformProfiles)
      .as('authors');
    const rows = await db
      .select({
        id: socialComments.id,
        body: socialComments.body,
        voteCount: socialComments.voteCount,
        createdAt: socialComments.createdAt,
        authorUsername: sql<string | null>`${authors.username}`,
        authorDisplayName: sql<string | null>`${authors.displayName}`,
        authorAvatarUrl: sql<string | null>`${authors.avatarUrl}`,
      })
      .from(socialComments)
      .leftJoin(authors, eq(authors.id, socialComments.authorId))
      .where(eq(socialComments.postId, postId))
      .orderBy(desc(socialComments.createdAt))
      .limit(200);
    return res.json({ success: true, comments: rows });
  } catch (error) {
    logger.error(`[admin-social] GET comments failed: ${(error as Error).message}`);
    return res.status(500).json({ success: false, error: 'Listing failed.' });
  }
});

// DELETE /api/admin/social/posts/:id/comments/:commentId — takedown.
router.delete('/posts/:id/comments/:commentId', async (req, res) => {
  try {
    const postId = String(req.params.id || '');
    const commentId = String(req.params.commentId || '');
    const deleted = await db
      .delete(socialComments)
      .where(and(eq(socialComments.id, commentId), eq(socialComments.postId, postId)))
      .returning({ id: socialComments.id });
    if (!deleted[0]) {
      return res.status(404).json({ success: false, error: 'Comment not found.' });
    }
    await db
      .update(socialPosts)
      .set({ commentCount: sql`GREATEST(${socialPosts.commentCount} - 1, 0)` })
      .where(eq(socialPosts.id, postId));
    logger.warn(`[admin-social] moderator deleted comment=${commentId} on post=${postId}`);
    return res.json({ success: true });
  } catch (error) {
    logger.error(`[admin-social] DELETE comment failed: ${(error as Error).message}`);
    return res.status(500).json({ success: false, error: 'Delete failed.' });
  }
});

// ── spaces: groups / channels / DM threads ──────────────────────────────
// Room naming mirrors the app contract: groups "g:<slug>", channels
// "c:<slug>", DM pairs "d:<profileId>:<recipientId>" (admin-only key —
// never appears in the app, which derives DM rooms from usernames).

// GET /api/admin/social/spaces?kind=group|channel|dm&q=&limit=&offset=
router.get('/spaces', async (req, res) => {
  try {
    const kind = ['group', 'channel', 'dm'].includes(String(req.query.kind || ''))
      ? String(req.query.kind)
      : 'group';
    const limit = Math.min(Math.max(parseInt(String(req.query.limit || '50'), 10) || 50, 1), 200);
    const offset = Math.max(parseInt(String(req.query.offset || '0'), 10) || 0, 0);
    const q = String(req.query.q || '').trim();

    const creator = db
      .select({
        id: platformProfiles.id,
        username: platformProfiles.username,
        displayName: platformProfiles.displayName,
        avatarUrl: platformProfiles.avatarUrl,
      })
      .from(platformProfiles)
      .as('creator');

    if (kind === 'group' || kind === 'channel') {
      const table = kind === 'group' ? socialGroups : socialChannels;
      const countCol = kind === 'group' ? socialGroups.memberCount : socialChannels.subscriberCount;
      const filters = [];
      if (q) filters.push(or(ilike(table.name, `%${q}%`), ilike(table.slug, `%${q}%`)));
      const rows = await db
        .select({
          slug: table.slug,
          name: table.name,
          description: table.description,
          avatarUrl: table.avatarUrl,
          memberCount: countCol,
          visibility: table.visibility,
          createdAt: table.createdAt,
          ownerUsername: creator.username,
          ownerDisplayName: creator.displayName,
        })
        .from(table)
        .leftJoin(creator, eq(creator.id, table.createdBy))
        .where(filters.length ? and(...filters) : undefined)
        .orderBy(desc(table.createdAt))
        .limit(limit)
        .offset(offset);
      // kind is a literal (same for every row) — set in JS, not SQL, so the
      // param list stays aligned with drizzle's rendered placeholders.
      return res.json({ success: true, kind, spaces: rows.map((r) => ({ ...r, kind })), limit, offset });
    }

    // DM threads: pair aggregation via LEAST/GREATEST (either direction
    // collapses to one thread). Two-step: aggregate pairs first (grouped
    // aggregates only), then hydrate both sides in one pass — selecting
    // joined columns under GROUP BY is a Postgres error.
    const sideA = sql<string>`LEAST(${socialMessages.senderId}::text, ${socialMessages.recipientId}::text)`;
    const sideB = sql<string>`GREATEST(${socialMessages.senderId}::text, ${socialMessages.recipientId}::text)`;
    const pairs = await db
      .select({
        room: sql<string>`'d:' || ${sideA} || ':' || ${sideB}`,
        messageCount: sql<number>`count(*)::int`,
        lastAt: sql<Date>`max(${socialMessages.createdAt})`,
      })
      .from(socialMessages)
      .groupBy(sideA, sideB)
      .orderBy(sql`max(${socialMessages.createdAt}) DESC`)
      .limit(limit)
      .offset(offset);
    if (pairs.length === 0) {
      return res.json({ success: true, kind, spaces: [], limit, offset });
    }
    const pairIds = [...new Set(pairs.flatMap((p) => {
      const parts = p.room.split(':');
      return [parts[1] as string, parts[2] as string];
    }))];
    const profileRows = await db
      .select({
        id: platformProfiles.id,
        username: platformProfiles.username,
        displayName: platformProfiles.displayName,
        avatarUrl: platformProfiles.avatarUrl,
      })
      .from(platformProfiles)
      .where(inArray(platformProfiles.id, pairIds));
    const byId = new Map(profileRows.map((p) => [p.id, p]));
    const rows = pairs.map((p) => {
      const split = p.room.split(':');
      const a = split[1] as string;
      const b = split[2] as string;
      const profA = byId.get(a);
      const profB = byId.get(b);
      return {
        kind,
        room: p.room,
        messageCount: p.messageCount,
        lastAt: p.lastAt,
        userAId: profA?.id ?? a,
        userAUsername: profA?.username ?? null,
        userADisplayName: profA?.displayName ?? null,
        userAAvatarUrl: profA?.avatarUrl ?? null,
        userBId: profB?.id ?? b,
        userBUsername: profB?.username ?? null,
        userBDisplayName: profB?.displayName ?? null,
        userBAvatarUrl: profB?.avatarUrl ?? null,
      };
    });
    return res.json({ success: true, kind, spaces: rows, limit, offset });
  } catch (error) {
    logger.error(`[admin-social] GET spaces failed: ${(error as Error).message}`);
    return res.status(500).json({ success: false, error: 'Listing failed.' });
  }
});

// GET /api/admin/social/rooms/:room/messages?limit=&offset=<ts cursor|offset idx>
// Full thread view (DB truth, no membership gate). Room: g:slug, c:slug,
// or d:<idA>:<idB>. Newest first + offset pagination (offset = skip count,
// simple and adequate for moderation volumes).
router.get('/rooms/:room/messages', async (req, res) => {
  try {
    const room = String(req.params.room || '');
    const limit = Math.min(Math.max(parseInt(String(req.query.limit || '50'), 10) || 50, 1), 200);
    const offset = Math.max(parseInt(String(req.query.offset || '0'), 10) || 0, 0);
    const q = String(req.query.q || '').trim();

    const sender = db
      .select({
        id: platformProfiles.id,
        username: platformProfiles.username,
        displayName: platformProfiles.displayName,
        avatarUrl: platformProfiles.avatarUrl,
        isVerified: platformProfiles.isVerified,
      })
      .from(platformProfiles)
      .as('sender');

    const isDm = room.startsWith('d:');
    const parts = isDm ? room.slice(2).split(':') : [];
    if (isDm && (parts.length !== 2 || parts.some((x) => !/^[0-9a-f-]{36}$/i.test(x)))) {
      return res.status(400).json({ success: false, error: 'Malformed DM room key.' });
    }
    const dmSideA = parts[0] as string;
    const dmSideB = parts[1] as string;

    const baseWhere = isDm
      ? and(
          or(
            eq(socialMessages.senderId, dmSideA),
            eq(socialMessages.recipientId, dmSideA),
          ),
          or(
            eq(socialMessages.senderId, dmSideB),
            eq(socialMessages.recipientId, dmSideB),
          ),
        )
      : eq(socialRoomMessages.room, room);
    const where = q ? and(baseWhere, ilike(isDm ? socialMessages.body : socialRoomMessages.body, `%${q}%`)) : baseWhere;

    const rows = await db
      .select({
        id: isDm ? socialMessages.id : socialRoomMessages.id,
        senderId: isDm ? socialMessages.senderId : socialRoomMessages.senderId,
        body: isDm ? socialMessages.body : socialRoomMessages.body,
        url: isDm ? socialMessages.url : socialRoomMessages.url,
        thumbUrl: isDm ? socialMessages.thumbUrl : socialRoomMessages.thumbUrl,
        spoiler: isDm ? socialMessages.spoiler : socialRoomMessages.spoiler,
        durationMs: isDm ? socialMessages.durationMs : socialRoomMessages.durationMs,
        createdAt: isDm ? socialMessages.createdAt : socialRoomMessages.createdAt,
        senderUsername: sql<string | null>`${sender.username}`,
        senderDisplayName: sql<string | null>`${sender.displayName}`,
        senderAvatarUrl: sql<string | null>`${sender.avatarUrl}`,
        senderVerified: sql<boolean | null>`${sender.isVerified}`,
      })
      .from(isDm ? socialMessages : socialRoomMessages)
      .leftJoin(sender, eq(sender.id, isDm ? socialMessages.senderId : socialRoomMessages.senderId))
      .where(where)
      .orderBy(desc(isDm ? sql`${socialMessages.createdAt}` : sql`${socialRoomMessages.createdAt}`))
      .limit(limit)
      .offset(offset);
    return res.json({ success: true, room, kind: isDm ? 'dm' : room.slice(0, 1), messages: rows, limit, offset });
  } catch (error) {
    logger.error(`[admin-social] GET room messages failed: ${(error as Error).message}`);
    return res.status(500).json({ success: false, error: 'Listing failed.' });
  }
});

// DELETE /api/admin/social/rooms/:room/messages/:messageId — takedown.
// g:/c: rooms: reactions cascade, then room caches (Rust "rt:room:*" +
// BFF DTO slots) are evicted. DM: thread caches evicted (pair order is
// derived back from the room key). Media (photo/audio/file) purged.
router.delete('/rooms/:room/messages/:messageId', async (req, res) => {
  try {
    const room = String(req.params.room || '');
    const messageId = String(req.params.messageId || '');
    const isDm = room.startsWith('d:');

    if (isDm) {
      const parts = room.slice(2).split(':');
      if (parts.length !== 2 || parts.some((x) => !/^[0-9a-f-]{36}$/i.test(x))) {
        return res.status(400).json({ success: false, error: 'Malformed DM room key.' });
      }
      const rows = await db
        .select({
          id: socialMessages.id,
          url: socialMessages.url,
          senderId: socialMessages.senderId,
          recipientId: socialMessages.recipientId,
        })
        .from(socialMessages)
        .where(eq(socialMessages.id, messageId))
        .limit(1);
      if (!rows[0]) return res.status(404).json({ success: false, error: 'Message not found.' });
      // The pair on the row wins over the key (defensive).
      await db.delete(socialMessages).where(eq(socialMessages.id, messageId));
      await purgeMediaUrls([rows[0].url]);
      await invalidateThreadCaches(rows[0].senderId, rows[0].recipientId);
      logger.warn(`[admin-social] moderator deleted DM message=${messageId}`);
      return res.json({ success: true });
    }

    if (!/^[gc]:[a-z0-9._-]+$/i.test(room)) {
      return res.status(400).json({ success: false, error: 'Malformed room key.' });
    }
    const rows = await db
      .select({ url: socialRoomMessages.url })
      .from(socialRoomMessages)
      .where(eq(socialRoomMessages.id, messageId))
      .limit(1);
    const deleted = await db
      .delete(socialRoomMessages)
      .where(eq(socialRoomMessages.id, messageId))
      .returning({ id: socialRoomMessages.id });
    if (!deleted[0]) return res.status(404).json({ success: false, error: 'Message not found.' });
    await purgeMediaUrls(rows[0]?.url ? [rows[0].url] : []);
    await invalidateRoomCaches(room);
    logger.warn(`[admin-social] moderator deleted room message=${messageId} room=${room}`);
    return res.json({ success: true });
  } catch (error) {
    logger.error(`[admin-social] DELETE message failed: ${(error as Error).message}`);
    return res.status(500).json({ success: false, error: 'Delete failed.' });
  }
});

// DELETE /api/admin/social/spaces/:kind/:slug — whole-space takedown.
// Nukes a group or channel entirely: chat history (social_room_messages),
// feed posts inside the space (their media too, after extraction), the
// membership rows (FK cascade) and the space row itself. Invites are
// stateless HMAC over slug+kind — dead the moment the row is gone.
// Everything runs in one transaction; media purge + cache eviction after.
router.delete('/spaces/:kind/:slug', async (req, res) => {
  const audit = (req as Request & { user?: { userId?: string } }).user?.userId || 'unknown';
  const kindRaw = String(req.params.kind || '');
  const slug = String(req.params.slug || '').toLowerCase();
  try {
    if (kindRaw !== 'group' && kindRaw !== 'channel') {
      return res.status(400).json({ success: false, error: 'kind must be group|channel.' });
    }
    if (!/^[a-z0-9-]{1,60}$/.test(slug)) {
      return res.status(400).json({ success: false, error: 'Malformed slug.' });
    }
    const kind = kindRaw;
    const room = `${kind === 'group' ? 'g' : 'c'}:${slug}`;
    const isGroup = kind === 'group';
    const spaceTable = isGroup ? socialGroups : socialChannels;
    const slugCol = spaceTable.slug;

    // Media URLs first: room messages + feed posts inside the space.
    const chatMedia = await db
      .select({ url: socialRoomMessages.url, thumbUrl: socialRoomMessages.thumbUrl })
      .from(socialRoomMessages)
      .where(eq(socialRoomMessages.room, room));
    const spacePosts = await db
      .select({ id: socialPosts.id })
      .from(socialPosts)
      .where(isGroup ? eq(socialPosts.groupSlug, slug) : eq(socialPosts.channelSlug, slug));
    const postMedia = spacePosts.length
      ? await db
          .select({ url: socialPostMedia.url, thumbUrl: socialPostMedia.thumbUrl })
          .from(socialPostMedia)
          .where(
            sql`${socialPostMedia.postId} IN (${sql.join(
              spacePosts.map((p) => sql`${p.id}::uuid`),
              sql`, `,
            )})`,
          )
      : [];

    let deletedMessages = 0;
    let deletedPosts = 0;
    await db.transaction(async (tx) => {
      const chat = await tx
        .delete(socialRoomMessages)
        .where(eq(socialRoomMessages.room, room))
        .returning({ id: socialRoomMessages.id });
      deletedMessages = chat.length;
      const posts = await tx
        .delete(socialPosts)
        .where(isGroup ? eq(socialPosts.groupSlug, slug) : eq(socialPosts.channelSlug, slug))
        .returning({ id: socialPosts.id });
      deletedPosts = posts.length;
      const space = await tx
        .delete(spaceTable)
        .where(eq(slugCol, slug))
        .returning({ slug: slugCol });
      if (!space[0]) throw Object.assign(new Error('Space not found.'), { status: 404 });
    });

    await purgeMediaUrls([
      ...chatMedia.flatMap((m) => [m.url, m.thumbUrl]),
      ...postMedia.flatMap((m) => [m.url, m.thumbUrl]),
    ]);
    await Promise.all([
      invalidateRoomCaches(room),
      bustAnonFeedCache(),
    ]);
    logger.warn(
      `[admin-social] moderator deleted ${kind}=${slug} (admin ${audit}): ` +
      `${deletedMessages} messages, ${deletedPosts} posts removed`,
    );
    return res.json({
      success: true,
      deletedMessages,
      deletedPosts,
    });
  } catch (error: any) {
    if (error?.status === 404) {
      return res.status(404).json({ success: false, error: 'No such space.' });
    }
    logger.error(`[admin-social] DELETE space ${kindRaw}/${slug} failed (admin ${audit}): ${(error as Error).message}`);
    return res.status(500).json({ success: false, error: 'Delete failed.' });
  }
});

export default router;
