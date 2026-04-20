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
// import assert from 'assert'; // Uncomment if you prefer using assert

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
    const adminUserId = (req as any).user?.userId; // Assuming admin user ID is available here
    const parsed = AddCommentSchema.safeParse(req.body);

    if (!parsed.success) {
      // Return validation errors
      return res.status(400).json({ success: false, message: 'Validation failed', errors: parsed.error.issues });
    }

    // Ensure ticket ID is a string
    const ticketId = req.params.id;
    if (typeof ticketId !== 'string') {
      // Handle cases where id might be undefined or an array, though unlikely with default express behavior
      return res.status(400).json({ success: false, message: 'Invalid ticket ID format' });
    }
    // Alternatively, using assert:
    // assert(typeof ticketId === 'string', 'Ticket ID must be a string');


    const ticket = await ticketsRepository.findById(ticketId);
    if (!ticket) {
      // Ticket not found
      return res.status(404).json({ success: false, message: 'Ticket not found' });
    }

    // Add the comment
    const comment = await ticketsRepository.addComment(ticketId, adminUserId, parsed.data.content, parsed.data.isInternal);
    
    // Return success response and ensure function exits
    return res.status(201).json({ success: true, data: comment });

  } catch (error) {
    // Pass errors to the error handling middleware and ensure the function returns
    next(error);
    // Add a return statement here to explicitly indicate the function completes after calling next(error)
    return; 
  }
});

// Assign ticket to an agent
router.post('/:id/assign', assignTicket);

// Change ticket status
router.patch('/:id/status', changeStatus);

export default router;
