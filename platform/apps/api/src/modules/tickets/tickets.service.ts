import { ticketsRepository } from './tickets.repository.js';
import { logger } from '../../utils/logger.js';
import type { CreateTicketDto } from './dto/create-ticket.dto.js';
import type { UpdateTicketDto } from './dto/update-ticket.dto.js';
import type { TicketQueryDto } from './dto/ticket-query.dto.js';

export class TicketsService {
  async listTickets(userId: string, query: TicketQueryDto, isAdmin = false) {
    return ticketsRepository.findAll(userId, query, isAdmin);
  }

  async getTicket(id: string, userId: string, isAdmin = false) {
    const ticket = isAdmin
      ? await ticketsRepository.findById(id)
      : await ticketsRepository.findByIdAndUserId(id, userId);
    if (!ticket) {
      const err: any = new Error('Ticket not found');
      err.statusCode = 404;
      throw err;
    }
    return ticket;
  }

  async createTicket(userId: string, dto: CreateTicketDto) {
    logger.info(`[Tickets] Creating ticket for user ${userId}`);
    return ticketsRepository.create(userId, dto);
  }

  async updateTicket(id: string, userId: string, dto: UpdateTicketDto, isAdmin = false) {
    await this.getTicket(id, userId, isAdmin);
    if (!isAdmin) {
      const { assignedTo: _assignedTo, status: _status, priority: _priority, ...safeDto } = dto;
      return ticketsRepository.update(id, safeDto);
    }
    return ticketsRepository.update(id, dto);
  }

  async deleteTicket(id: string, userId: string, isAdmin = false) {
    await this.getTicket(id, userId, isAdmin);
    return ticketsRepository.delete(id);
  }

  async addComment(ticketId: string, userId: string, content: string, isInternal = false, isAdmin = false) {
    await this.getTicket(ticketId, userId, isAdmin);
    if (isInternal && !isAdmin) {
      const err: any = new Error('Only admins can post internal comments');
      err.statusCode = 403;
      throw err;
    }
    return ticketsRepository.addComment(ticketId, userId, content, isAdmin ? isInternal : false);
  }

  async getComments(ticketId: string, userId: string, isAdmin = false) {
    await this.getTicket(ticketId, userId, isAdmin);
    return ticketsRepository.findComments(ticketId, isAdmin);
  }

  async assignTicket(id: string, agentId: string) {
    const ticket = await ticketsRepository.findById(id);
    if (!ticket) {
      const err: any = new Error('Ticket not found');
      err.statusCode = 404;
      throw err;
    }
    return ticketsRepository.update(id, { assignedTo: agentId, status: 'in_progress' });
  }

  async changeStatus(id: string, userId: string, status: UpdateTicketDto['status'], isAdmin = false) {
    if (!isAdmin && status !== 'closed') {
      const err: any = new Error('Forbidden: only admins can set this ticket status');
      err.statusCode = 403;
      throw err;
    }
    await this.getTicket(id, userId, isAdmin);
    return ticketsRepository.update(id, { status });
  }

  async addAttachment(ticketId: string, userId: string, data: { fileName: string; fileUrl: string; fileSize?: number; mimeType?: string; commentId?: string }) {
    await this.getTicket(ticketId, userId);
    return ticketsRepository.addAttachment({
      ticketId,
      commentId: data.commentId ?? null,
      fileName: data.fileName,
      fileUrl: data.fileUrl,
      fileSize: data.fileSize ?? null,
      mimeType: data.mimeType ?? null,
    });
  }
}

export const ticketsService = new TicketsService();
