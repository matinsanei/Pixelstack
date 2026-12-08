/**
 * Artemis auth routes — SSO exchange + logout (no login page by design).
 * Mounted at /auth (see app.ts). Public: the ticket IS the credential.
 */

import { Router, type Request, type Response } from 'express';
import {
  verifyTicket,
  mintSession,
  readSession,
  sessionCookieHeader,
  clearSessionHeader,
} from '../middleware/artemis-session.js';

const router: Router = Router();

// GET /auth/sso?ticket= — one hop from the hub. Sets the session cookie,
// lands on the studio. Failures bounce back to the hub (which re-issues).
router.get('/sso', async (req: Request, res: Response) => {
  const ticket = (req.query.ticket || '').toString();
  const payload = ticket ? verifyTicket(ticket) : null;
  if (!payload) {
    // No/invalid ticket: send the browser to hub login, which bounces back
    // here via authorize (full loop, zero typing when already logged in).
    const back = encodeURIComponent('https://api.artemify.cloud/api/hub/sso/authorize?app=artemis');
    return res.redirect(302, `https://artemify.cloud/login?next=${back}`);
  }
  res.setHeader('Set-Cookie', sessionCookieHeader(mintSession(payload.email, payload.role)));
  return res.redirect(302, '/');
});

// GET /auth/me — session introspection for gating UI.
router.get('/me', async (req: Request, res: Response) => {
  const session = readSession(req);
  if (!session) return res.status(401).json({ error: 'No session.', code: 'AUTH_REQUIRED' });
  return res.json({ success: true, me: { id: session.email, email: session.email, role: session.role } });
});

// POST /auth/logout — clear the cookie.
router.post('/logout', async (_req: Request, res: Response) => {
  res.setHeader('Set-Cookie', clearSessionHeader());
  return res.json({ success: true });
});

export default router;
