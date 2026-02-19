import express from 'express';
import { authMiddleware } from '../../middlewares/auth.middleware.js';
import { adminAuthMiddleware } from '../../middlewares/adminAuth.middleware.js';
import { rateLimitMiddleware } from '../../middleware/cache.middleware.js';
import {
  listTickets, getTicket, createTicket, updateTicket, deleteTicket,
  addComment, getComments, assignTicket, changeStatus, addAttachment,
} from './tickets.controller.js';

const router = express.Router();

router.use(authMiddleware);
router.use(rateLimitMiddleware({ maxRequests: 100, windowMs: 60_000 }));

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
