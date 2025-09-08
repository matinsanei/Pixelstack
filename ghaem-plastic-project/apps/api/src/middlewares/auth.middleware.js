import * as tokenService from '@ghaem-plastic/identity-logic/security/token.service.js';

export const authMiddleware = (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      const error = new Error('Authentication token is required.');
      error.statusCode = 401;
      throw error;
    }

    const token = authHeader.split(' ')[1];
    const secrets = {
      access: process.env.JWT_ACCESS_SECRET,
      refresh: process.env.JWT_REFRESH_SECRET,
    };

    if (!secrets.access || !secrets.refresh) {
      const error = new Error('Server configuration error: JWT secrets missing.');
      error.statusCode = 500;
      throw error;
    }

    const payload = tokenService.verifyToken(token, false, secrets); // Verify Access Token

    if (!payload) {
      const error = new Error('Invalid or expired token.');
      error.statusCode = 401;
      throw error;
    }

    // Add user payload to the request object
    req.user = payload;
    next(); // Proceed to the next middleware or controller

  } catch (error) {
    next(error); // Pass errors to the global error handler
  }
};