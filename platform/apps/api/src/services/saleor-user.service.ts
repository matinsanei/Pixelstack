import { db } from '../config/drizzle.js';
import { sql } from 'drizzle-orm';
import { logger } from '../utils/logger.js';
import crypto from 'crypto';
import { saleorGraphQLWithRetry, saleorGraphQLPublic } from './payment/saleor-client.js';


const SALEOR_API_URL = process.env.SALEOR_API_URL || 'http://saleor-api:8000/graphql/';
const PAYMENT_APP_TOKEN = process.env.SALEOR_PAYMENT_APP_TOKEN || '';

function generateSyntheticEmail(userId: string): string {
  const shortId = userId.replace(/-/g, '').slice(0, 12);
  const domain = process.env.DOMAIN_NAME || '';
  return `user-${shortId}@${domain}`;
}

async function executeSaleorGraphQL(query: string, variables: any): Promise<any> {
  if (!PAYMENT_APP_TOKEN) {
    throw new Error('SALEOR_PAYMENT_APP_TOKEN not configured');
  }
  return saleorGraphQLWithRetry(query, variables, SALEOR_API_URL, PAYMENT_APP_TOKEN);
}

async function executePublicSaleorGraphQL(query: string, variables: any): Promise<any> {
  return saleorGraphQLPublic(query, variables, SALEOR_API_URL);
}

export async function ensureSaleorCustomer(userId: string, channel: string = 'default-channel'): Promise<{ saleorUserId: string; email: string } | null> {
  try {
    // Lock user row to prevent race condition between check and update
    const userResult = await db.execute(sql`
      SELECT id, saleor_connected FROM users WHERE id = ${userId}::uuid LIMIT 1 FOR UPDATE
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
        query FindCustomer($email: String!) {
          customers(first: 1, filter: { search: $email }) {
            edges { node { id email } }
          }
        }
      `, { email: syntheticEmail });

      const foundUserId = existingUser.data?.customers?.edges?.[0]?.node?.id;
      if (foundUserId) {
        return { saleorUserId: foundUserId, email: syntheticEmail };
      }
    }

    logger.info(`[SaleorUser] Creating Saleor customer for user ${userId} with email ${syntheticEmail}`);

    const registerResult = await executePublicSaleorGraphQL(`
      mutation RegisterUser($input: AccountRegisterInput!) {
        accountRegister(input: $input) {
          user { id email }
          requiresConfirmation
          errors { message field code }
        }
      }
    `, {
      input: {
        email: syntheticEmail,
        password: `pxs_${crypto.randomBytes(16).toString('hex')}_!`,
        channel,
        firstName: 'Customer',
        lastName: userId.slice(0, 8),
        redirectUrl: process.env.FRONTEND_URL || (process.env.DOMAIN_NAME ? `https://${process.env.DOMAIN_NAME}` : 'http://localhost:3000'),
      }
    });

    const regErrors = registerResult.data?.accountRegister?.errors;
    if (regErrors?.length > 0 && !regErrors.some((e: any) => e.code === 'UNIQUE')) {
      logger.error(`[SaleorUser] Register errors:`, JSON.stringify(regErrors));
      return null;
    }

    let saleorUserId: string | null = registerResult.data?.accountRegister?.user?.id || null;

    if (!saleorUserId) {
      // If it already existed but wasn't caught by saleor_connected flag, we must query it via token
      const findResult = await executeSaleorGraphQL(`
        query FindCustomer($email: String!) {
          customers(first: 1, filter: { search: $email }) {
            edges { node { id email } }
          }
        }
      `, { email: syntheticEmail });
      saleorUserId = findResult.data?.customers?.edges?.[0]?.node?.id || null;
    }

    if (saleorUserId) {
      await db.execute(sql`
        UPDATE users SET saleor_connected = true WHERE id = ${userId}::uuid
      `);
      logger.info(`[SaleorUser] Successfully attached Saleor customer ${saleorUserId} to user ${userId}`);
      return { saleorUserId: saleorUserId, email: syntheticEmail };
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
