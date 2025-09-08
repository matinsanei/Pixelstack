import express from 'express';
import * as sessionController from './session.controller.js';
import { authMiddleware } from '../middlewares/auth.middleware.js'; // یک میدلور جدید خواهیم ساخت

const router = express.Router();

router.get('/me', authMiddleware, sessionController.getActiveSessions);
router.delete('/:sessionId', authMiddleware, sessionController.revokeSession);

router.post('/device', authMiddleware, sessionController.associateDevice);

export default router;