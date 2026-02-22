// src/middlewares/optionalAuth.middleware.js

import * as tokenService from '../services/token.service.js';

// Middleware that attempts to authenticate if a Bearer token is present.
// If no token is provided or verification fails, the request continues
// as a guest (no error is thrown). Valid token payloads are attached to
// `req.user` so downstream handlers can use authenticated context when available.
export const optionalAuthMiddleware = (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    // Main behavior: if there's no Bearer token, proceed without error
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return next();
    }

    const token = authHeader.split(' ')[1];
    const secrets = {
      access: process.env.JWT_ACCESS_SECRET,
      refresh: process.env.JWT_REFRESH_SECRET,
    };

    // Missing secrets is a server configuration issue; log it but don't block guests
    if (!secrets.access || !secrets.refresh) {
      console.error('Server configuration error: JWT secrets missing.');
      return next();
    }

    const payload = tokenService.verifyToken(token, false, secrets);

    // If token is valid, attach the user payload to the request
    if (payload) {
      req.user = payload;
    }

    // Continue regardless of authentication outcome
    next();
  } catch (error) {
    // On invalid/expired token, do not return an error—treat as guest and continue
    next();
  }
};