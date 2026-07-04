// Stub OAuth service - google-auth-library removed in lite mode
import { logger } from '../utils/logger.js';

export const getGoogleAuthUrl = () => {
  logger.warn('[OAuth STUB] Google OAuth not configured in lite mode');
  return '#';
};

export const getGoogleUserInfo = async (code) => {
  logger.warn('[OAuth STUB] Google OAuth not configured in lite mode');
  return null;
};
