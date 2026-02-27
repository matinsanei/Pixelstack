/**
 * Admin Ticket Management Routes
 * Provides admin-level access to all tickets
 */

import express, { Request, Response, NextFunction } from 'express';
import {
  listTickets,
  getTicket,
  updateTicket,
  getComments,
  assignTicket,
  changeStatus,
} from '../../modules/tickets/tickets.controller.js';
import { ticketsRepository } from '../../modules/tickets/tickets.repository.js';
import { z } from 'zod';

const router = express.Router();

// List all tickets (admin sees all tickets, not just their own)
router.get('/', listTickets);

// Get single ticket
router.get('/:id', getTicket);

// Update ticket (status, assignedTo, etc.)
router.patch('/:id', updateTicket);

// Get ticket comments
router.get('/:id/comments', getComments);

// Add comment to ticket — admin-specific handler that bypasses userId ownership check
const AddCommentSchema = z.object({
  content: z.string().min(1),
  isInternal: z.boolean().optional().default(true),
});

router.post('/:id/comments', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const adminUserId = (req as any).user?.userId;
    const parsed = AddCommentSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ success: false, message: 'Validation failed', errors: parsed.error.issues });
    }
    const ticket = await ticketsRepository.findById(req.params.id);
    if (!ticket) {
      return res.status(404).json({ success: false, message: 'Ticket not found' });
    }
    const comment = await ticketsRepository.addComment(req.params.id, adminUserId, parsed.data.content, parsed.data.isInternal);
    res.status(201).json({ success: true, data: comment });
  } catch (error) {
    next(error);
  }
});

// Assign ticket to an agent
router.post('/:id/assign', assignTicket);

// Change ticket status
router.patch('/:id/status', changeStatus);

export default router;
