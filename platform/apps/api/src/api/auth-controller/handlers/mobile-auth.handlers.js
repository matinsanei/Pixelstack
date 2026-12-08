// apps/api/src/auth-controller/handlers/mobile-auth.handlers.js
//
// Second half of the external-browser OAuth hand-off (see auth-ticket.service):
// the Android app receives `artemify://auth?ticket=…`, posts the ticket here,
// and this sets the normal session cookies on the app's own connection.
import crypto from "crypto";
import { consumeAuthTicket } from "../../../services/auth-ticket.service.js";
import { cookieOptions } from "../config.js";
import { logger } from "../../../utils/logger.js";

export const handleMobileAuthExchange = async (req, res, next) => {
  try {
    const ticket = String(req.body?.ticket || "").trim();
    const nonce = String(req.body?.nonce || "").trim().toLowerCase();
    if (!ticket || !nonce) {
      const error = new Error("A ticket and nonce are required.");
      error.statusCode = 400;
      throw error;
    }

    const payload = await consumeAuthTicket(ticket);
    // Constant-time compare so a stolen link is useless on another install:
    // the nonce only exists in the app that STARTED the flow.
    const expected = Buffer.from(payload?.nonce || "", "utf8");
    const received = Buffer.from(nonce, "utf8");
    const nonceOk =
      expected.length > 0 &&
      expected.length === received.length &&
      crypto.timingSafeEqual(expected, received);

    if (!payload || !nonceOk) {
      const error = new Error("This sign-in link has expired. Please try again.");
      error.statusCode = 401;
      error.code = "AUTH_TICKET_INVALID";
      throw error;
    }

    res.cookie("refreshToken", payload.refreshToken, cookieOptions);
    res.cookie("accessToken", payload.accessToken, {
      ...cookieOptions,
      maxAge: 15 * 60 * 1000,
    });

    logger.info(`[Auth] Mobile ticket exchanged for user ${payload.userId}.`);

    res.status(200).json({ success: true, accessToken: payload.accessToken });
  } catch (error) {
    next(error);
  }
};
