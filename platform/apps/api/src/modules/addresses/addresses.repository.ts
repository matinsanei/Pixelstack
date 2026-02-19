import { db } from '../../config/drizzle.js';
import { addresses } from '../../db/schema.js';
import { eq, and } from 'drizzle-orm';
import { logger } from '../../utils/logger.js';
import type { CreateAddressDto } from './dto/create-address.dto.js';
import type { UpdateAddressDto } from './dto/update-address.dto.js';

export class AddressesRepository {
  async findAllByUserId(userId: string) {
    return db.select().from(addresses).where(eq(addresses.userId, userId));
  }

  async findById(id: string) {
    const result = await db.select().from(addresses).where(eq(addresses.id, id)).limit(1);
    return result[0] ?? null;
  }

  async findByIdAndUserId(id: string, userId: string) {
    const result = await db.select().from(addresses)
      .where(and(eq(addresses.id, id), eq(addresses.userId, userId)))
      .limit(1);
    return result[0] ?? null;
  }

  async create(userId: string, data: CreateAddressDto) {
    const result = await db.insert(addresses).values({ ...data, userId, updatedAt: new Date() }).returning();
    return result[0];
  }

  async update(id: string, data: UpdateAddressDto) {
    const result = await db.update(addresses)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(addresses.id, id))
      .returning();
    return result[0] ?? null;
  }

  async delete(id: string) {
    const result = await db.delete(addresses).where(eq(addresses.id, id)).returning();
    return result[0] ?? null;
  }

  async clearDefaultForUser(userId: string, type: string) {
    await db.update(addresses)
      .set({ isDefault: false, updatedAt: new Date() })
      .where(and(eq(addresses.userId, userId), eq(addresses.isDefault, true)));
  }

  async setDefault(id: string, userId: string) {
    await this.clearDefaultForUser(userId, '');
    const result = await db.update(addresses)
      .set({ isDefault: true, updatedAt: new Date() })
      .where(and(eq(addresses.id, id), eq(addresses.userId, userId)))
      .returning();
    return result[0] ?? null;
  }
}

export const addressesRepository = new AddressesRepository();
