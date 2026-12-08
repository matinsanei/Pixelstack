// apps/api/src/api/auth-controller/handlers/profile.handlers.js
import * as userService from "../../../services/auth-orchestrator.service.js";
import {
  calcAge,
  changeUsername,
  claimProfile,
  getOwnProfile,
  getPublicProfile,
  normalizeUsername,
} from "../../../services/platform-profile.service.js";
import { injectedServices } from "../config.js";
import { createSessionAndSetCookie, getSessionInfo } from "../helpers.js";
import { logger } from "../../../utils/logger.js";
import { db } from "../../../config/drizzle.js";
import { platformProfiles } from "../../../db/schema.js";
import { eq } from "drizzle-orm";

/**
 * Translate handle-claim failures to HTTP. Returns true when the response
 * was sent (caller must stop); false → pass to next(error).
 * The UNIQUE index is the atomicity guard — 23505 always means "lost the
 * race", never a 500.
 */
export function sendClaimError(res, error) {
  if (error?.code === "TAKEN" || error?.code === "ALREADY_CLAIMED") {
    res.status(409).json({ success: false, error: error.message, code: error.code });
    return true;
  }
  if (error?.code === "COOLDOWN") {
    res.status(429).json({
      success: false,
      error: error.message,
      code: error.code,
      retryAfterDays: error.retryAfterDays ?? null,
    });
    return true;
  }
  if (error?.code === "SAME_USERNAME" || error?.code === "NO_PROFILE") {
    res.status(400).json({ success: false, error: error.message, code: error.code });
    return true;
  }
  if (error instanceof Error && /username|reserved/i.test(error.message)) {
    res.status(400).json({ success: false, error: error.message, code: "INVALID_USERNAME" });
    return true;
  }
  return false;
}

export const handleCompleteProfile = async (req, res, next) => {
  try {
    const { userId, phone, email } = req.user;
    const { username } = req.body;
    const deviceId = req.headers["x-device-id"] || null;

    // New identifier (no account yet): the row is created NOW, at completion,
    // from the completion token issued during OTP verification — phone or
    // email, same lazy flow (hub-like login).
    const user = userId
      ? await userService.completeUserProfile(userId, (username || "").trim(), injectedServices)
      : email
        ? await userService.createUserByEmailAndComplete(email, (username || "").trim())
        : await userService.createUserByPhoneAndComplete(phone, (username || "").trim());

    // Atomic handle claim (global UNIQUE index = the race guard). Empty
    // username keeps the legacy skip path; a failed claim returns 409/400
    // WITHOUT minting a session so the client can retry with the same
    // completion token (create-by-email/phone adopt the winning row).
    const rawUsername = (username || "").trim();
    if (rawUsername) {
      try {
        await claimProfile(user.id, rawUsername);
      } catch (claimError) {
        if (sendClaimError(res, claimError)) return;
        throw claimError;
      }
      // Optional bio at claim time (max 280, empty = leave alone).
      const bio = String(req.body?.bio || "").trim().slice(0, 280);
      if (bio) {
        await db
          .update(platformProfiles)
          .set({ bio })
          .where(eq(platformProfiles.userId, user.id));
      }
    }

    const sessionInfo = getSessionInfo(req);
    const loginMethod = user.authMethods?.phone ? "otp" : "email-magiclink";
    const { accessToken } = await createSessionAndSetCookie(res, user, sessionInfo, deviceId, loginMethod);

    res.status(200).json({ success: true, accessToken, hasUsername: !!rawUsername });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/auth/profile/username { username } — claim a handle for an
 * ALREADY LOGGED-IN session user (Google OAuth, password login, ...).
 * Same atomic claim as the completion-token flow; 201 on success.
 */
export const handleClaimUsername = async (req, res, next) => {
  try {
    const userId = req.user?.userId;
    if (!userId) {
      const error = new Error("User not authenticated.");
      error.statusCode = 401;
      throw error;
    }
    const { profile } = await claimProfile(userId, req.body?.username);
    const bio = String(req.body?.bio || "").trim().slice(0, 280);
    if (bio) {
      await db
        .update(platformProfiles)
        .set({ bio })
        .where(eq(platformProfiles.userId, userId));
    }
    return res.status(201).json({ success: true, profile, hasUsername: true });
  } catch (error) {
    if (sendClaimError(res, error)) return;
    next(error);
  }
};

/**
 * PATCH /api/auth/profile/username { username } — CHANGE the handle of an
 * already-claimed session user (settings flow). Atomic UNIQUE-guard claim
 * plus a 30-day cooldown: 429 COOLDOWN { retryAfterDays } when too soon,
 * 400 SAME_USERNAME when unchanged, 409 TAKEN on race loss.
 */
export const handleChangeUsername = async (req, res, next) => {
  try {
    const userId = req.user?.userId;
    if (!userId) {
      const error = new Error("User not authenticated.");
      error.statusCode = 401;
      throw error;
    }
    const { profile } = await changeUsername(userId, req.body?.username);
    return res.status(200).json({ success: true, profile, hasUsername: true });
  } catch (error) {
    if (sendClaimError(res, error)) return;
    next(error);
  }
};

/**
 * Pure availability classifier (no DB): shared by the probe endpoint and
 * unit tests. `existing` is the getPublicProfile result (object or null).
 */
export function classifyUsernameProbe(raw, existing) {
  let username;
  try {
    username = normalizeUsername(raw);
  } catch (validationError) {
    return {
      available: false,
      reason: /reserved/i.test(validationError.message) ? "reserved" : "invalid",
    };
  }
  if (existing) return { available: false, reason: "taken" };
  return { available: true, username };
}

/**
 * GET /api/auth/username/available?username= — read-only availability probe
 * for live UI validation. NOT authoritative: the claim endpoint (UNIQUE
 * index) decides under race. The client distinguishes outcomes via `reason`.
 */
export const handleUsernameAvailable = async (req, res, next) => {
  try {
    const raw = String(req.query?.username ?? "");
    // Shape-check first so invalid/reserved input never hits the DB.
    const early = classifyUsernameProbe(raw, null);
    if (!early.available) {
      return res.json({ success: true, ...early });
    }
    const existing = await getPublicProfile(early.username);
    return res.json({ success: true, ...classifyUsernameProbe(raw, existing) });
  } catch (error) {
    next(error);
  }
};

export const handleGetUserProfile = async (req, res, next) => {
  try {
    if (!req.user || !req.user.userId) {
      const error = new Error("User not authenticated or user ID not found in token payload.");
      error.statusCode = 401;
      throw error;
    }

    const user = await userService.findUserById(req.user.userId);
    if (!user) {
      const error = new Error("User not found.");
      error.statusCode = 404;
      throw error;
    }


    const userProfile = {
      _id: user.id,
      email: user.authMethods?.email?.email || user.external?.saleorEmail,
      phone: user.authMethods?.phone?.number ?? user.phone ?? null,
      authMethods: user.authMethods,
      firstName: user.firstName,
      roles: user.roles,
      status: user.status,
    };

    // Handle-claim state: the frontend gate redirects session users without
    // a platform profile to /complete-profile. Read-only here — claiming
    // happens via POST /profile/username or /complete-profile.
    const ownProfile = await getOwnProfile(req.user.userId).catch(() => null);
    userProfile.username = ownProfile?.username ?? null;
    userProfile.hasUsername = !!ownProfile;

    res.status(200).json({ success: true, user: userProfile });
  } catch (error) {
    logger.error("Error fetching user profile:", error);
    next(error);
  }
};