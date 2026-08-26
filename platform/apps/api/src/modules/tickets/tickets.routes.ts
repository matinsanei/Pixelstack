import express from 'express';
import rateLimit from 'express-rate-limit';
import { authMiddleware } from '../../middlewares/auth.middleware.js';
import { adminAuthMiddleware } from '../../middlewares/adminAuth.middleware.js';
import {
  listTickets, getTicket, createTicket, updateTicket, deleteTicket,
  addComment, getComments, assignTicket, changeStatus, addAttachment,
} from './tickets.controller.js';

const router = express.Router();

const limiter = rateLimit({ windowMs: 60_000, limit: 100, validate: { trustProxy: false } });

// Health check (no auth required)
router.get('/health', (_req, res) => res.json({ status: 'ok', timestamp: new Date() }));

router.use(authMiddleware);
router.use(limiter);

router.get('/', listTickets);
router.post('/', createTicket);
router.get('/:id', getTicket);
router.patch('/:id', updateTicket);
router.delete('/:id', deleteTicket);
router.get('/:id/comments', getComments);
router.post('/:id/comments', addComment);
router.post('/:id/attachments', addAttachment);
router.post('/:id/assign', adminAuthMiddleware, assignTicket);
router.patch('/:id/status', changeStatus);

export default router;
