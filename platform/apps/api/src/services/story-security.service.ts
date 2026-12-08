/**
 * Story Security Service
 * 
 * Enforces:
 * - Owner-only delete/edit
 * - Privacy level checks (personal vs space-targeted)
 * - View tracking (who saw what)
 * - Expiry enforcement (24h default)
 */

import { db } from '../config/drizzle.js';
import { sql } from 'drizzle-orm';
import { logger } from '../utils/logger.js';

/**
 * Verify story ownership (author only)
 */
export async function verifyStoryOwnership(
  storyId: string,
  authorProfileId: string,
): Promise<boolean> {
  try {
    const result = await db.execute(sql`
      SELECT id FROM social_stories
      WHERE id = ${storyId}
      AND author_id = ${authorProfileId}
      LIMIT 1
    `);
    
    return (result as any).rows?.length > 0;
  } catch (error) {
    logger.error('[StorySecurity] Ownership check failed:', error);
    return false;
  }
}

/**
 * Get story with expiry check (lazy delete)
 */
export async function getActiveStory(storyId: string) {
  try {
    const result = await db.execute(sql`
      SELECT 
        id, author_id, body, duration_ms, group_slug, channel_slug, 
        created_at, expires_at
      FROM social_stories
      WHERE id = ${storyId}
      AND expires_at > NOW()
      LIMIT 1
    `);
    
    const story = (result as any).rows?.[0];
    if (!story) {
      // Lazy delete: story is expired
      await db.execute(sql`
        DELETE FROM social_stories WHERE id = ${storyId} AND expires_at <= NOW()
      `);
      return null;
    }
    
    return story;
  } catch (error) {
    logger.error('[StorySecurity] Get story failed:', error);
    return null;
  }
}

/**
 * Verify viewer can see story
 * Checks: story is not expired, not private-blocked, author not blocked
 */
export async function canViewStory(
  storyId: string,
  viewerProfileId: string,
): Promise<{ allowed: boolean; reason?: string }> {
  try {
    // Get story
    const story = await getActiveStory(storyId);
    if (!story) {
      return { allowed: false, reason: 'Story not found or expired' };
    }

    // Get story author + author's block status
    const authorResult = await db.execute(sql`
      SELECT id FROM platform_profiles
      WHERE id = ${story.author_id}
      LIMIT 1
    `);

    if (!(authorResult as any).rows?.length) {
      return { allowed: false, reason: 'Story author not found' };
    }

    // Check if author blocked viewer (author→viewer)
    const blockedResult = await db.execute(sql`
      SELECT 1 FROM social_blocks
      WHERE blocker_id = ${story.author_id}
      AND blocked_id = ${viewerProfileId}
      LIMIT 1
    `);

    if ((blockedResult as any).rows?.length) {
      return { allowed: false, reason: 'Author has blocked you' };
    }

    // Privacy check: if personal story, author only
    if (!story.group_slug && !story.channel_slug) {
      if (story.author_id !== viewerProfileId) {
        return { allowed: false, reason: 'Private story' };
      }
    }

    return { allowed: true };
  } catch (error) {
    logger.error('[StorySecurity] View permission check failed:', error);
    return { allowed: false, reason: 'Permission check failed' };
  }
}

/**
 * Record story view (once per viewer)
 */
export async function recordStoryView(
  storyId: string,
  viewerProfileId: string,
): Promise<boolean> {
  try {
    // Upsert on conflict (idempotent)
    await db.execute(sql`
      INSERT INTO social_story_views (story_id, viewer_id, viewed_at)
      VALUES (${storyId}, ${viewerProfileId}, NOW())
      ON CONFLICT (story_id, viewer_id) DO UPDATE SET viewed_at = NOW()
    `);
    
    return true;
  } catch (error) {
    logger.error('[StorySecurity] Record view failed:', error);
    return false;
  }
}

/**
 * Delete story (owner only)
 */
export async function deleteStory(
  storyId: string,
  ownerProfileId: string,
): Promise<boolean> {
  try {
    const result = await db.execute(sql`
      DELETE FROM social_stories
      WHERE id = ${storyId}
      AND author_id = ${ownerProfileId}
    `);
    
    return (result as any).rowCount > 0;
  } catch (error) {
    logger.error('[StorySecurity] Delete story failed:', error);
    return false;
  }
}

/**
 * Get story views (owner only)
 */
export async function getStoryViews(
  storyId: string,
  ownerProfileId: string,
): Promise<any[]> {
  try {
    // Verify ownership first
    const owns = await verifyStoryOwnership(storyId, ownerProfileId);
    if (!owns) {
      logger.warn('[StorySecurity] Non-owner attempted to view story stats');
      return [];
    }

    const result = await db.execute(sql`
      SELECT v.viewer_id, p.username, p.display_name, p.avatar_url, v.viewed_at
      FROM social_story_views v
      JOIN platform_profiles p ON v.viewer_id = p.id
      WHERE v.story_id = ${storyId}
      ORDER BY v.viewed_at DESC
    `);
    
    return (result as any).rows || [];
  } catch (error) {
    logger.error('[StorySecurity] Get views failed:', error);
    return [];
  }
}

/**
 * Clean up expired stories (scheduled job)
 */
export async function cleanupExpiredStories(): Promise<number> {
  try {
    const result = await db.execute(sql`
      DELETE FROM social_stories
      WHERE expires_at < NOW()
    `);
    
    const count = (result as any).rowCount ?? 0;
    logger.info(`[StorySecurity] Cleaned up ${count} expired stories`);
    
    return count;
  } catch (error) {
    logger.error('[StorySecurity] Cleanup failed:', error);
    return 0;
  }
}

/**
 * Audit story security event
 */
export async function logStorySecurityEvent(
  event: string,
  authorProfileId: string,
  storyId: string,
  details?: string,
): Promise<void> {
  try {
    // Columns match migration 0067 (story_security_audit_log): story_id,
    // actor, action, user_id, admin_id, metadata.
    await db.execute(sql`
      INSERT INTO story_security_audit_log (story_id, actor, action, user_id, metadata, created_at)
      VALUES (
        ${storyId || '00000000-0000-0000-0000-000000000000'}::uuid,
        'story_flow',
        ${event},
        ${authorProfileId}::uuid,
        ${JSON.stringify({ details: details || null })}::jsonb,
        NOW()
      )
    `);
  } catch (error) {
    logger.warn('[StorySecurity] Audit log failed:', error instanceof Error ? error.message : String(error));
  }
}
