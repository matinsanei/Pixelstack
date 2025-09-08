// مسیر: apps/api/src/api/suggestions.routes.js

import express from 'express';
import { handleGetPersonalizedSuggestions } from './suggestions.controller.js';
import { authMiddleware } from '../middlewares/auth.middleware.js';

const router = express.Router();

// این روت پیشنهادات شخصی‌سازی شده را برای کاربر لاگین کرده برمی‌گرداند
router.get('/for-me', authMiddleware, handleGetPersonalizedSuggestions);

export default router;