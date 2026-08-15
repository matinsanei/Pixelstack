import express from 'express';
import * as sessionController from './session.controller.js';
import { authMiddleware } from '../middlewares/auth.middleware.js'; // We'll implement a new middleware

const router = express.Router();

router.get('/me', authMiddleware, sessionController.getActiveSessions);
router.post('/revoke-all', authMiddleware, sessionController.revokeAllSessions);
router.delete('/:sessionId', authMiddleware, sessionController.revokeSession);

router.post('/device', authMiddleware, sessionController.associateDevice);

export default router;