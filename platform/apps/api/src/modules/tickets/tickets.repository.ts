import { db } from '../../config/drizzle.js';
import { tickets, ticketComments, ticketAttachments, users } from '../../db/schema.js';
import { eq, and, desc, sql } from 'drizzle-orm';
import type { CreateTicketDto } from './dto/create-ticket.dto.js';
import type { UpdateTicketDto } from './dto/update-ticket.dto.js';
import type { TicketQueryDto } from './dto/ticket-query.dto.js';

export class TicketsRepository {
  async findAll(userId: string, query: TicketQueryDto, isAdmin = false) {
    const conditions = isAdmin ? [] : [eq(tickets.userId, userId)];
    if (query.status) conditions.push(eq(tickets.status, query.status));
    if (query.priority) conditions.push(eq(tickets.priority, query.priority));
    if (query.category) conditions.push(eq(tickets.category, query.category));

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const data = await db.select().from(tickets)
      .where(whereClause)
      .orderBy(desc(tickets.createdAt))
      .limit(query.limit)
      .offset(query.offset);

    const countQuery = db.select({ value: sql<number>`count(*)::int` }).from(tickets);
    const countRows = whereClause
       ? await countQuery.where(whereClause)
       : await countQuery;

        // Type-safe extraction: if no row returned → fallback to 0
    const total = countRows[0]?.value ?? 0;
    return { data, total };
  }

  async findById(id: string) {
    const result = await db.select().from(tickets).where(eq(tickets.id, id)).limit(1);
    return result[0] ?? null;
  }

  async findByIdAndUserId(id: string, userId: string) {
    const result = await db.select().from(tickets)
      .where(and(eq(tickets.id, id), eq(tickets.userId, userId)))
      .limit(1);
    return result[0] ?? null;
  }

  async create(userId: string, data: CreateTicketDto) {
    const result = await db.insert(tickets).values({ ...data, userId }).returning();
    return result[0];
  }

  async update(id: string, data: UpdateTicketDto) {
    const updateData: any = { ...data, updatedAt: new Date() };
    if (data.status === 'resolved') updateData.resolvedAt = new Date();
    if (data.status === 'closed') updateData.closedAt = new Date();
    const result = await db.update(tickets).set(updateData).where(eq(tickets.id, id)).returning();
    return result[0] ?? null;
  }

  async delete(id: string) {
    const result = await db.delete(tickets).where(eq(tickets.id, id)).returning();
    return result[0] ?? null;
  }

  async addComment(ticketId: string, authorId: string, content: string, isInternal = false) {
    const result = await db.insert(ticketComments).values({ ticketId, authorId, content, isInternal }).returning();
    return result[0];
  }

  async findComments(ticketId: string, includeInternal = false) {
    const whereClause = includeInternal
      ? eq(ticketComments.ticketId, ticketId)
      : and(eq(ticketComments.ticketId, ticketId), eq(ticketComments.isInternal, false));

    return db.select({
      id: ticketComments.id,
      ticketId: ticketComments.ticketId,
      authorId: ticketComments.authorId,
      authorName: sql<string>`coalesce(${users.firstName}, '') || ' ' || coalesce(${users.lastName}, '')`.as('author_name'),
      content: ticketComments.content,
      isInternal: ticketComments.isInternal,
      createdAt: ticketComments.createdAt,
    }).from(ticketComments)
      .leftJoin(users, eq(ticketComments.authorId, users.id))
      .where(whereClause)
      .orderBy(ticketComments.createdAt);
  }

  async addAttachment(data: typeof ticketAttachments.$inferInsert) {
    const result = await db.insert(ticketAttachments).values(data).returning();
    return result[0];
  }

  async findAttachments(ticketId: string) {
    return db.select().from(ticketAttachments).where(eq(ticketAttachments.ticketId, ticketId));
  }
}

export const ticketsRepository = new TicketsRepository();
