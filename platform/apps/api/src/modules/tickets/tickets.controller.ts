import { Request, Response, NextFunction } from 'express';
import { ticketsService } from './tickets.service.js';
import { CreateTicketSchema } from './dto/create-ticket.dto.js';
import { UpdateTicketSchema } from './dto/update-ticket.dto.js';
import { TicketQuerySchema } from './dto/ticket-query.dto.js';
import { z } from 'zod';

const AddCommentSchema = z.object({ content: z.string().min(1), isInternal: z.boolean().optional().default(false) });
const AssignSchema = z.object({ agentId: z.string().uuid() });
const StatusSchema = z.object({ status: z.enum(['open', 'in_progress', 'resolved', 'closed']) });

export const listTickets = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = (req as any).user?.userId;
    const isAdmin = (req as any).user?.role === 'admin' || (req as any).user?.roles?.includes('admin');
    const query = TicketQuerySchema.parse(req.query);
    const result = await ticketsService.listTickets(userId, query, isAdmin);
    res.status(200).json({ success: true, ...result, limit: query.limit, offset: query.offset });
  } catch (error) { next(error); }
};

export const getTicket = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = (req as any).user?.userId;
    const isAdmin = (req as any).user?.role === 'admin' || (req as any).user?.roles?.includes('admin');
    const data = await ticketsService.getTicket(req.params.id, userId, isAdmin);
    res.status(200).json({ success: true, data });
  } catch (error) { next(error); }
};

export const createTicket = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = (req as any).user?.userId;
    const parsed = CreateTicketSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ success: false, message: 'Validation failed', errors: parsed.error.errors });
    const data = await ticketsService.createTicket(userId, parsed.data);
    res.status(201).json({ success: true, data });
  } catch (error) { next(error); }
};

export const updateTicket = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = (req as any).user?.userId;
    const isAdmin = (req as any).user?.role === 'admin' || (req as any).user?.roles?.includes('admin');
    const parsed = UpdateTicketSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ success: false, message: 'Validation failed', errors: parsed.error.errors });
    const data = await ticketsService.updateTicket(req.params.id, userId, parsed.data, isAdmin);
    res.status(200).json({ success: true, data });
  } catch (error) { next(error); }
};

export const deleteTicket = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = (req as any).user?.userId;
    const isAdmin = (req as any).user?.role === 'admin' || (req as any).user?.roles?.includes('admin');
    await ticketsService.deleteTicket(req.params.id, userId, isAdmin);
    res.status(200).json({ success: true, message: 'Ticket deleted' });
  } catch (error) { next(error); }
};

export const addComment = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = (req as any).user?.userId;
    const parsed = AddCommentSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ success: false, message: 'Validation failed', errors: parsed.error.errors });
    const data = await ticketsService.addComment(req.params.id, userId, parsed.data.content, parsed.data.isInternal);
    res.status(201).json({ success: true, data });
  } catch (error) { next(error); }
};

export const getComments = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = (req as any).user?.userId;
    const isAdmin = (req as any).user?.role === 'admin' || (req as any).user?.roles?.includes('admin');
    const data = await ticketsService.getComments(req.params.id, userId, isAdmin);
    res.status(200).json({ success: true, data });
  } catch (error) { next(error); }
};

export const assignTicket = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const parsed = AssignSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ success: false, message: 'Validation failed', errors: parsed.error.errors });
    const data = await ticketsService.assignTicket(req.params.id, parsed.data.agentId);
    res.status(200).json({ success: true, data });
  } catch (error) { next(error); }
};

export const changeStatus = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = (req as any).user?.userId;
    const isAdmin = (req as any).user?.role === 'admin' || (req as any).user?.roles?.includes('admin');
    const parsed = StatusSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ success: false, message: 'Validation failed', errors: parsed.error.errors });
    const data = await ticketsService.changeStatus(req.params.id, userId, parsed.data.status, isAdmin);
    res.status(200).json({ success: true, data });
  } catch (error) { next(error); }
};

export const addAttachment = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = (req as any).user?.userId;
    const { fileName, fileUrl, fileSize, mimeType, commentId } = req.body;
    if (!fileName || !fileUrl) return res.status(400).json({ success: false, message: 'fileName and fileUrl are required' });
    const data = await ticketsService.addAttachment(req.params.id, userId, { fileName, fileUrl, fileSize, mimeType, commentId });
    res.status(201).json({ success: true, data });
  } catch (error) { next(error); }
};
