import { OAuth2Client } from 'google-auth-library';
import { GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET } from '../config/index.js';

// آدرس بازگشتی باید دقیقاً با چیزی که در کنسول گوگل ثبت کردی یکی باشه
const GOOGLE_REDIRECT_URI = 'http://localhost:3000/api/auth/google/callback';

const oAuth2Client = new OAuth2Client(
  GOOGLE_CLIENT_ID,
  GOOGLE_CLIENT_SECRET,
  GOOGLE_REDIRECT_URI
);

export const getGoogleAuthUrl = () => {
  const scopes = [
    'https://www.googleapis.com/auth/userinfo.profile',
    'https://www.googleapis.com/auth/userinfo.email',
  ];

  return oAuth2Client.generateAuthUrl({
    access_type: 'offline',
    scope: scopes,
    prompt: 'consent',
  });
};

export const getGoogleUserInfo = async (code) => {
  const { tokens } = await oAuth2Client.getToken(code);
  const ticket = await oAuth2Client.verifyIdToken({
      idToken: tokens.id_token,
      audience: GOOGLE_CLIENT_ID,
  });
  return ticket.getPayload();
};