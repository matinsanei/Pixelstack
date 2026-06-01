// src/services/saleorCustomer.service.js
import { db } from '../config/drizzle.js';
import { users } from '../db/schema.js';
import { eq } from 'drizzle-orm';
import { executeGraphQL } from './saleor.client.js';
import { logger } from '../utils/logger.js';

const CUSTOMER_CREATE_MUTATION = `
  mutation CustomerCreate($input: UserCreateInput!) {
    customerCreate(input: $input) {
      user {
        id
        email
      }
      accountErrors {
        field
        message
        code
      }
    }
  }
`;

/**
 * Lazy Creation: فقط در صورت نیاز یک Saleor Customer می‌سازد.
 * @param {string} userId - شناسه کاربر داخلی (UUID)
 * @returns {Promise<string>} - شناسه Saleor Customer
 */
export async function getOrCreateSaleorCustomer(userId) {
  // ۱. گرفتن کاربر از DB
  const [user] = await db
    .select()
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);

  if (!user) {
    logger.error(`[SaleorCustomer] User not found: ${userId}`);
    throw new Error('User not found');
  }

  // ۲. اگر saleorId داشت، همان را برگردان
  if (user.saleorId) {
    return user.saleorId;
  }

  // ۳. اگر نداشت، در Saleor مشتری بساز
  logger.info(`[SaleorCustomer] Creating Saleor customer for user: ${userId}`);
  
  const result = await executeGraphQL(CUSTOMER_CREATE_MUTATION, {
    input: {
      email: user.email,
      firstName: user.firstName || '',
      lastName: user.lastName || '',
    },
  });

  const customerUser = result.data?.customerCreate?.user;
  const errors = result.data?.customerCreate?.accountErrors;

  if (errors?.length > 0) {
    logger.error('[SaleorCustomer] Saleor customerCreate errors:', errors);
    throw new Error(errors[0].message || 'Failed to create Saleor customer');
  }

  if (!customerUser?.id) {
    throw new Error('Failed to create Saleor customer: no ID returned');
  }

  // ۴. ذخیره saleorId در DB
  await db
    .update(users)
    .set({ saleorId: customerUser.id })
    .where(eq(users.id, userId));

  logger.info(`[SaleorCustomer] Saleor customer created: ${customerUser.id}`);
  return customerUser.id;
}