import { db } from '../config/drizzle.js';
import { sql } from 'drizzle-orm';
import { logger } from '../utils/logger.js';

const SALEOR_API_URL = process.env.SALEOR_API_URL || 'http://saleor-api:8000/graphql/';
const PAYMENT_APP_TOKEN = process.env.SALEOR_PAYMENT_APP_TOKEN || '';

function generateSyntheticEmail(userId: string): string {
  const shortId = userId.replace(/-/g, '').slice(0, 12);
  return `user-${shortId}@pixelstack.cloud`;
}

async function executeSaleorGraphQL(query: string, variables: any): Promise<any> {
  if (!PAYMENT_APP_TOKEN) {
    throw new Error('SALEOR_PAYMENT_APP_TOKEN not configured');
  }
  const fetch = (await import('node-fetch')).default;
  const response = await fetch(SALEOR_API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${PAYMENT_APP_TOKEN}`,
    },
    body: JSON.stringify({ query, variables }),
  });
  return response.json();
}

async function executePublicSaleorGraphQL(query: string, variables: any): Promise<any> {
  const fetch = (await import('node-fetch')).default;
  const response = await fetch(SALEOR_API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, variables }),
  });
  return response.json();
}

export async function ensureSaleorCustomer(userId: string): Promise<{ saleorUserId: string; email: string } | null> {
  try {
    const userResult = await db.execute(sql`
      SELECT id, saleor_connected FROM users WHERE id = ${userId}::uuid LIMIT 1
    `);
    const user = userResult.rows[0] as any;

    if (!user) {
      logger.warn(`[SaleorUser] User ${userId} not found in local DB`);
      return null;
    }

    const syntheticEmail = generateSyntheticEmail(userId);

    if (user.saleor_connected) {
      logger.debug(`[SaleorUser] User ${userId} already connected to Saleor`);
      const existingUser = await executeSaleorGraphQL(`
        query FindUser($email: String!) {
          user(email: $email) { id email }
        }
      `, { email: syntheticEmail });

      if (existingUser.data?.user?.id) {
        return { saleorUserId: existingUser.data.user.id, email: syntheticEmail };
      }
    }

    logger.info(`[SaleorUser] Creating Saleor customer for user ${userId} with email ${syntheticEmail}`);

    const registerResult = await executePublicSaleorGraphQL(`
      mutation RegisterUser($input: AccountRegisterInput!) {
        accountRegister(input: $input) {
          requiresConfirmation
          errors { message field code }
        }
      }
    `, {
      input: {
        email: syntheticEmail,
        password: `pxs_${userId.replace(/-/g, '').slice(0, 16)}_!`,
        channel: 'default-channel',
        firstName: 'Customer',
        lastName: userId.slice(0, 8),
        redirectUrl: 'https://pixelstack.cloud',
      }
    });

    const regErrors = registerResult.data?.accountRegister?.errors;
    if (regErrors?.length > 0 && !regErrors.some((e: any) => e.code === 'UNIQUE')) {
      logger.error(`[SaleorUser] Register errors:`, JSON.stringify(regErrors));
      return null;
    }

    const findResult = await executeSaleorGraphQL(`
      query FindUser($email: String!) {
        user(email: $email) { id email }
      }
    `, { email: syntheticEmail });

    const saleorUser = findResult.data?.user;
    if (saleorUser?.id) {
      await db.execute(sql`
        UPDATE users SET saleor_connected = true WHERE id = ${userId}::uuid
      `);
      logger.info(`[SaleorUser] Created Saleor customer ${saleorUser.id} for user ${userId}`);
      return { saleorUserId: saleorUser.id, email: syntheticEmail };
    }

    logger.error(`[SaleorUser] User not found after registration for ${syntheticEmail}`);
    return null;
  } catch (error: any) {
    logger.error(`[SaleorUser] Error: ${error.message}`);
    return null;
  }
}

export async function attachCustomerToCheckout(checkoutId: string, email: string): Promise<boolean> {
  try {
    const userResult = await executeSaleorGraphQL(`
      query FindUser($email: String!) {
        user(email: $email) { id }
      }
    `, { email });

    const saleorUserId = userResult.data?.user?.id;
    if (!saleorUserId) {
      logger.warn(`[SaleorUser] No Saleor user found for email ${email}`);
      return false;
    }

    const attachResult = await executeSaleorGraphQL(`
      mutation AttachCustomer($checkoutId: ID!, $customerId: ID!) {
        checkoutCustomerAttach(id: $checkoutId, customerId: $customerId) {
          checkout { id }
          errors { message code }
        }
      }
    `, { checkoutId, customerId: saleorUserId });

    const errors = attachResult.data?.checkoutCustomerAttach?.errors;
    if (errors?.length > 0) {
      logger.warn(`[SaleorUser] attachCustomer errors:`, errors);
      return false;
    }

    logger.info(`[SaleorUser] Attached customer ${saleorUserId} to checkout ${checkoutId}`);
    return true;
  } catch (error: any) {
    logger.error(`[SaleorUser] attachCustomer error: ${error.message}`);
    return false;
  }
}
