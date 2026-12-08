/**
 * DM Security Service
 * 
 * Enforces:
 * - Ownership verification (sender/recipient only)
 * - Block list checks
 * - Mute checks
 * - Message ownership validation
 * - Encryption/decryption pipeline
 */

import { db } from '../config/drizzle.js';
import { sql } from 'drizzle-orm';
import { logger } from '../utils/logger.js';
import { decryptMessage } from './encryption.service.js';

/**
 * Verify message ownership (sender or recipient only)
 */
export async function verifyMessageOwnership(
  messageId: string,
  viewerProfileId: string,
): Promise<boolean> {
  try {
    const result = await db.execute(sql`
      SELECT id FROM social_messages
      WHERE id = ${messageId}
      AND (sender_id = ${viewerProfileId} OR recipient_id = ${viewerProfileId})
      LIMIT 1
    `);
    
    return (result as any).rows?.length > 0;
  } catch (error) {
    logger.error('[DMSecurity] Ownership check failed:', error);
    return false;
  }
}

/**
 * Check if sender is blocked by recipient
 */
export async function isBlockedFrom(
  senderProfileId: string,
  recipientProfileId: string,
): Promise<boolean> {
  try {
    const result = await db.execute(sql`
      SELECT 1 FROM social_blocks
      WHERE blocker_id = ${recipientProfileId}
      AND blocked_id = ${senderProfileId}
      LIMIT 1
    `);
    
    return (result as any).rows?.length > 0;
  } catch (error) {
    logger.error('[DMSecurity] Block check failed:', error);
    // Fail-closed: if we can't verify, assume blocked
    return true;
  }
}

/**
 * Check if sender is muted by recipient
 */
export async function isMutedBy(
  senderProfileId: string,
  recipientProfileId: string,
): Promise<boolean> {
  try {
    const result = await db.execute(sql`
      SELECT 1 FROM social_mutes
      WHERE profile_id = ${recipientProfileId}
      AND target_id = ${senderProfileId}
      LIMIT 1
    `);
    
    return (result as any).rows?.length > 0;
  } catch (error) {
    logger.error('[DMSecurity] Mute check failed:', error);
    return false;
  }
}

/**
 * Verify sender can message recipient
 * Checks: not blocked, not muted (muted is silent, block is hard deny)
 */
export async function canSendMessage(
  senderProfileId: string,
  recipientProfileId: string,
): Promise<{ allowed: boolean; reason?: string }> {
  // Self-message not allowed
  if (senderProfileId === recipientProfileId) {
    return { allowed: false, reason: 'Cannot send message to yourself' };
  }

  // Check if blocked (hard deny)
  const blocked = await isBlockedFrom(senderProfileId, recipientProfileId);
  if (blocked) {
    return { allowed: false, reason: 'Recipient has blocked you' };
  }

  // Check if muted (allows sending, but notification/delivery may differ)
  const muted = await isMutedBy(senderProfileId, recipientProfileId);
  
  return {
    allowed: true,
    ...(muted && { reason: 'Recipient has muted you' }),
  };
}

/**
 * Get decrypted message for authorized viewer
 * Enforces ownership check + decryption (FAIL-HARD on tampering)
 */
export async function getDecryptedMessage(
  messageId: string,
  viewerProfileId: string,
): Promise<any> {
  try {
    // Fetch message (ownership check in query)
    const result = await db.execute(sql`
      SELECT 
        id, sender_id, recipient_id, body, url, thumb_url, spoiler,
        duration_ms, edited_at, read_at, created_at, client_id
      FROM social_messages
      WHERE id = ${messageId}
      AND (sender_id = ${viewerProfileId} OR recipient_id = ${viewerProfileId})
      LIMIT 1
    `);
    
    const message = (result as any).rows?.[0];
    if (!message) {
      throw new Error('Message not found or access denied');
    }

    // Decrypt body (FAIL-HARD if tampering detected).
    // Keys are PER-SENDER: the derivation input is the SENDER's id
    // (message.sender_id), never the viewer's — viewer-based keys would
    // derive a different key for every conversation participant and every
    // decrypt would fail.
    let decryptedBody = message.body;
    if (message.body && message.body.startsWith('{')) {
      try {
        const encrypted = JSON.parse(message.body);
        const decrypted = decryptMessage(encrypted, message.sender_id, messageId);
        decryptedBody = decrypted.plaintext;
      } catch (decryptError) {
        // FAIL-HARD: Report tampering/corruption, don't fall back to plaintext
        logger.error(`[DMSecurity] Decryption failed for message ${messageId}:`, decryptError instanceof Error ? decryptError.message : String(decryptError));
        throw new Error('Message decryption failed (message may be tampered or corrupted)');
      }
    }

    return {
      ...message,
      body: decryptedBody,
    };
  } catch (error) {
    logger.error('[DMSecurity] Get decrypted message failed:', error);
    throw error;
  }
}

/**
 * Delete message (only sender can delete their own, recipient sees as deleted)
 */
export async function deleteMessage(
  messageId: string,
  senderProfileId: string,
): Promise<boolean> {
  try {
    const result = await db.execute(sql`
      DELETE FROM social_messages
      WHERE id = ${messageId}
      AND sender_id = ${senderProfileId}
    `);
    
    return (result as any).rowCount > 0;
  } catch (error) {
    logger.error('[DMSecurity] Delete message failed:', error);
    return false;
  }
}

/**
 * Verify & sanitize message input
 */
export function validateMessageInput(
  body: string,
  url?: string,
): { valid: boolean; error?: string } {
  // Empty body check
  if (!body || typeof body !== 'string' || body.trim().length === 0) {
    if (!url) {
      return { valid: false, error: 'Message body or media URL required' };
    }
  }

  // Length check
  if (body && body.length > 2000) {
    return { valid: false, error: 'Message body too long (max 2000 chars)' };
  }

  // URL length check
  if (url && url.length > 2000) {
    return { valid: false, error: 'Media URL too long' };
  }

  return { valid: true };
}

/**
 * Security context for audit logging
 */
export async function logDMSecurityEvent(
  event: string,
  senderProfileId: string,
  recipientProfileId: string,
  messageId?: string,
  details?: string,
): Promise<void> {
  try {
    // Columns match migration 0067 (dm_security_audit_log): dm_id, actor,
    // user_id, admin_id, action, ip_address, user_agent, metadata.
    await db.execute(sql`
      INSERT INTO dm_security_audit_log (dm_id, actor, user_id, action, metadata, created_at)
      VALUES (
        ${messageId || '00000000-0000-0000-0000-000000000000'}::uuid,
        'dm_flow',
        ${senderProfileId}::uuid,
        ${event},
        ${JSON.stringify({
          recipientId: recipientProfileId,
          details: details || null,
        })}::jsonb,
        NOW()
      )
    `);
  } catch (error) {
    logger.warn('[DMSecurity] Audit log failed:', error instanceof Error ? error.message : String(error));
  }
}
