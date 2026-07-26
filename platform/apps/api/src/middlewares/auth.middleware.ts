import { Request, Response, NextFunction } from "express";
import { UnauthorizedError, InternalServerError } from "../utils/ApiError.js";
import { verifyTokenWithCache } from "../services/jwt-verification-cache.service.js";

declare global {
  namespace Express {
    interface Request {
      user?: Record<string, any>;
      guestId?: string;
      cookies?: Record<string, string>;
    }
  }
}

export const authMiddleware = (
  req: Request,
  _res: Response,
  next: NextFunction,
): void => {
  try {
    const authHeader = req.headers.authorization;

    // Support both Bearer token in header and accessToken cookie (for cross-app auth)
    let token = "";
    if (authHeader?.startsWith("Bearer ")) {
      token = authHeader.split(" ")[1] ?? "";
    } else if (req.cookies?.accessToken) {
      token = req.cookies.accessToken;
    }

    if (!token) {
      return next(new UnauthorizedError("Authentication token is required."));
    }
    const secrets = {
      access: process.env.JWT_ACCESS_SECRET!,
      refresh: process.env.JWT_REFRESH_SECRET!,
    };

    if (!secrets.access || !secrets.refresh) {
      return next(
        new InternalServerError(
          "Server configuration error: JWT secrets missing.",
        ),
      );
    }

    const payload = verifyTokenWithCache(
      token,
      false,
      secrets as unknown as { access: string; refresh: string },
    );
    req.user = payload;
    next();
  } catch (error) {
    if (error instanceof Error && /token has expired/i.test(error.message)) {
      return next(new UnauthorizedError("Token has expired"));
    }
    next(error);
  }
};
