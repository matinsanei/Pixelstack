import { db } from "../config/drizzle.js";
import { socialEvents } from "../db/schema.js";
import { logger } from "../utils/logger.js";

// ── social event tracking (P0-2a) ─────────────────────────────────────────
// Append-only behavioral log. Interaction events are captured SERVER-side
// (authoritative, unspoofable); client beacons only supply impression/dwell.
//
// Fire-and-forget by contract: track() never throws into the request path.
// A failed insert is a lost data point, not a failed user action.

const VALID_TYPES = new Set([
  "impression",
  "dwell",
  "vote",
  "unvote",
  "save",
  "unsave",
  "comment",
  "comment_vote",
  "comment_unvote",
  "follow",
  "unfollow",
  "share",
  "dm",
  "post",
  "story",
  "story_view",
]);

export function isValidEventType(t) {
  return VALID_TYPES.has(t);
}

// Client-allowlisted types for POST /events (everything else must originate
// server-side so interaction history stays honest).
const CLIENT_TYPES = new Set(["impression", "dwell", "share"]);

export function isClientEventType(t) {
  return CLIENT_TYPES.has(t);
}

export async function trackSocialEvent({
  profileId = null,
  eventType,
  postId = null,
  dwellMs = null,
  meta = null,
}) {
  if (!isValidEventType(eventType)) {
    logger.warn(`[SocialEvents] Dropping unknown type '${eventType}'`);
    return;
  }
  // profile_id is a nullable uuid — an empty or malformed id (browsers can
  // send anything through the beacon) must coerce to null or the insert
  // fails with `invalid input syntax for type uuid: ""`.
  if (typeof profileId === "string") {
    profileId = /^[0-9a-f-]{36}$/i.test(profileId) ? profileId : null;
  }
  if (typeof postId === "string" && !/^[0-9a-f-]{36}$/i.test(postId)) {
    postId = null;
  }
  try {
    await db.insert(socialEvents).values({
      profileId,
      eventType,
      postId,
      dwellMs,
      meta,
    });
  } catch (error) {
    // Telemetry must never break product flows. Debug-level: a lost data
    // point is not a production signal.
    logger.debug(`[SocialEvents] Dropped ${eventType} event: ${error.message}`);
  }
}
