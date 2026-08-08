import { OAuth2Client } from 'google-auth-library';
import crypto from 'crypto';
import { GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET } from '../config/index.js';

// PUBLIC_API_URL is the browser-visible base URL for building the Google
// redirect/callback URI. API_BASE_URL is internal (docker service name) and
// must NOT be used here.
const API_BASE_URL =
  process.env.PUBLIC_API_URL ||
  process.env.API_BASE_URL ||
  'http://localhost:3000';
const GOOGLE_REDIRECT_URI = `${API_BASE_URL}/api/auth/google/callback`;

const oAuth2Client = new OAuth2Client(
  GOOGLE_CLIENT_ID,
  GOOGLE_CLIENT_SECRET,
  GOOGLE_REDIRECT_URI
);

export const getGoogleAuthUrl = (res) => {
  const scopes = [
    'https://www.googleapis.com/auth/userinfo.profile',
    'https://www.googleapis.com/auth/userinfo.email',
  ];

  const state = crypto.randomBytes(32).toString('hex');
  res.cookie('oauth_state', state, { httpOnly: true, sameSite: 'lax', maxAge: 10 * 60 * 1000 });

  return oAuth2Client.generateAuthUrl({
    access_type: 'offline',
    scope: scopes,
    prompt: 'consent',
    state,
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