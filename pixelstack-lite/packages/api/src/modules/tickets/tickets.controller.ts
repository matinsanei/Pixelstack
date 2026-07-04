import { Request, Response, NextFunction } from 'express';
import { ticketsService } from './tickets.service.js';
import { CreateTicketSchema } from './dto/create-ticket.dto.js';
import { UpdateTicketSchema } from './dto/update-ticket.dto.js';
import { TicketQuerySchema } from './dto/ticket-query.dto.js';
import { z } from 'zod';

const AddCommentSchema = z.object({
  content: z.string().min(1),
  isInternal: z.boolean().optional().default(false),
});

const AssignSchema = z.object({
  agentId: z.string().uuid(),
});

const StatusSchema = z.object({
  status: z.enum(['open', 'in_progress', 'resolved', 'closed']),
});

const AddAttachmentSchema = z.object({
  fileName: z.string().min(1).max(255),
  fileUrl: z.string().url().max(500),
  fileSize: z.number().int().positive().optional(),
  mimeType: z.string().max(100).optional(),
  commentId: z.string().uuid().optional(),
});

/* ----------------------------------------------------------
   LIST TICKETS
---------------------------------------------------------- */
export const listTickets = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const userId = (req as any).user?.userId;
    const isAdmin =
      (req as any).user?.role === 'admin' ||
      (req as any).user?.roles?.includes('admin');

    const query = TicketQuerySchema.parse(req.query);
    const result = await ticketsService.listTickets(userId, query, isAdmin);

    res.status(200).json({ success: true, ...result, limit: query.limit, offset: query.offset });
    return;
  } catch (error) {
    next(error);
  }
};

/* ----------------------------------------------------------
   GET TICKET
---------------------------------------------------------- */
export const getTicket = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const userId = (req as any).user?.userId;
    const isAdmin =
      (req as any).user?.role === 'admin' ||
      (req as any).user?.roles?.includes('admin');

    const data = await ticketsService.getTicket(req.params.id as string, userId, isAdmin);
    res.status(200).json({ success: true, data });
    return;
  } catch (error) {
    next(error);
  }
};

/* ----------------------------------------------------------
   CREATE TICKET
---------------------------------------------------------- */
export const createTicket = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const userId = (req as any).user?.userId;
    const parsed = CreateTicketSchema.safeParse(req.body);

    if (!parsed.success) {
      res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: parsed.error.issues,
      });
      return;
    }

    const data = await ticketsService.createTicket(userId, parsed.data);
    res.status(201).json({ success: true, data });
    return;
  } catch (error) {
    next(error);
  }
};

/* ----------------------------------------------------------
   UPDATE TICKET
---------------------------------------------------------- */
export const updateTicket = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const userId = (req as any).user?.userId;
    const isAdmin =
      (req as any).user?.role === 'admin' ||
      (req as any).user?.roles?.includes('admin');

    const parsed = UpdateTicketSchema.safeParse(req.body);

    if (!parsed.success) {
      res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: parsed.error.issues,
      });
      return;
    }

    const data = await ticketsService.updateTicket(
      req.params.id as string,
      userId,
      parsed.data,
      isAdmin
    );

    res.status(200).json({ success: true, data });
    return;
  } catch (error) {
    next(error);
  }
};

/* ----------------------------------------------------------
   DELETE TICKET
---------------------------------------------------------- */
export const deleteTicket = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const userId = (req as any).user?.userId;
    const isAdmin =
      (req as any).user?.role === 'admin' ||
      (req as any).user?.roles?.includes('admin');

    await ticketsService.deleteTicket(req.params.id as string, userId, isAdmin);

    res.status(200).json({ success: true, message: 'Ticket deleted' });
    return;
  } catch (error) {
    next(error);
  }
};

/* ----------------------------------------------------------
   ADD COMMENT
---------------------------------------------------------- */
export const addComment = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const userId = (req as any).user?.userId;
    const parsed = AddCommentSchema.safeParse(req.body);

    if (!parsed.success) {
      res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: parsed.error.issues,
      });
      return;
    }

    const data = await ticketsService.addComment(
      req.params.id as string,
      userId,
      parsed.data.content,
      parsed.data.isInternal
    );

    res.status(201).json({ success: true, data });
    return;
  } catch (error) {
    next(error);
  }
};

/* ----------------------------------------------------------
   GET COMMENTS
---------------------------------------------------------- */
export const getComments = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const userId = (req as any).user?.userId;
    const isAdmin =
      (req as any).user?.role === 'admin' ||
      (req as any).user?.roles?.includes('admin');

    const data = await ticketsService.getComments(req.params.id as string, userId, isAdmin);
    res.status(200).json({ success: true, data });
    return;
  } catch (error) {
    next(error);
  }
};

/* ----------------------------------------------------------
   ASSIGN TICKET
---------------------------------------------------------- */
export const assignTicket = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const parsed = AssignSchema.safeParse(req.body);

    if (!parsed.success) {
      res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: parsed.error.issues,
      });
      return;
    }

    const data = await ticketsService.assignTicket(
      req.params.id as string,
      parsed.data.agentId
    );

    res.status(200).json({ success: true, data });
    return;
  } catch (error) {
    next(error);
  }
};

/* ----------------------------------------------------------
   CHANGE STATUS
---------------------------------------------------------- */
export const changeStatus = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const userId = (req as any).user?.userId;
    const isAdmin =
      (req as any).user?.role === 'admin' ||
      (req as any).user?.roles?.includes('admin');

    const parsed = StatusSchema.safeParse(req.body);

    if (!parsed.success) {
      res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: parsed.error.issues,
      });
      return;
    }

    const data = await ticketsService.changeStatus(
      req.params.id as string,
      userId,
      parsed.data.status,
      isAdmin
    );

    res.status(200).json({ success: true, data });
    return;
  } catch (error) {
    next(error);
  }
};

/* ----------------------------------------------------------
   ADD ATTACHMENT
---------------------------------------------------------- */
export const addAttachment = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const userId = (req as any).user?.userId;
    const parsed = AddAttachmentSchema.safeParse(req.body);

    if (!parsed.success) {
      res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: parsed.error.issues,
      });
      return;
    }

    const data = await ticketsService.addAttachment(
      req.params.id as string,
      userId,
      parsed.data
    );

    res.status(201).json({ success: true, data });
    return;
  } catch (error) {
    next(error);
  }
};
