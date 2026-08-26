import { db } from '../config/drizzle.js';
import { sql } from 'drizzle-orm';
import { logger } from '../utils/logger.js';
import { saleorGraphQLWithRetry } from './payment/saleor-client.js';


import { getSecret } from './secret-store.service.js';

const SALEOR_API_URL = process.env.SALEOR_API_URL || 'http://saleor-api:8000/graphql/';

function generateSyntheticEmail(userId: string): string {
  const shortId = userId.replace(/-/g, '').slice(0, 12);
  const domain = process.env.DOMAIN_NAME || '';
  return `user-${shortId}@${domain}`;
}

async function executeSaleorGraphQL(query: string, variables: any): Promise<any> {
  const token = getSecret('SALEOR_ADMIN_AUTH_TOKEN');
  if (!token) {
    throw new Error('SALEOR_ADMIN_AUTH_TOKEN not configured in secret store');
  }
  return saleorGraphQLWithRetry(query, variables, SALEOR_API_URL, token);
}



export async function ensureSaleorCustomer(userId: string): Promise<{ saleorUserId: string; email: string } | null> {
  try {
    // Simple read — no FOR UPDATE lock. This function makes HTTP calls to Saleor
    // which must never hold a Postgres row lock (causes 30s+ timeouts under load).
    const userResult = await db.execute(sql`
      SELECT id, saleor_connected, saleor_id FROM users WHERE id = ${userId}::uuid LIMIT 1
    `);
    const user = userResult.rows[0] as any;

    if (!user) {
      logger.warn(`[SaleorUser] User ${userId} not found in local DB`);
      return null;
    }

    const syntheticEmail = generateSyntheticEmail(userId);

    // Fast path: already connected AND saleor_id saved — no Saleor call needed.
    if (user.saleor_connected && user.saleor_id) {
      logger.debug(`[SaleorUser] User ${userId} already connected to Saleor`);
      return { saleorUserId: String(user.saleor_id), email: syntheticEmail };
    }

    // Slow path: connected flag set but saleor_id missing in our DB — look it up once.
    if (user.saleor_connected && !user.saleor_id) {
      logger.debug(`[SaleorUser] User ${userId} saleor_connected but missing saleor_id — querying Saleor`);
      const existingUser = await executeSaleorGraphQL(`
        query FindCustomer($email: String!) {
          customers(first: 1, filter: { search: $email }) {
            edges { node { id email } }
          }
        }
      `, { email: syntheticEmail });

      const foundUserId = existingUser.data?.customers?.edges?.[0]?.node?.id;
      if (foundUserId) {
        // Backfill saleor_id so next call takes the fast path
        await db.execute(sql`
          UPDATE users SET saleor_id = ${foundUserId} WHERE id = ${userId}::uuid
        `);
        return { saleorUserId: foundUserId, email: syntheticEmail };
      }
    }

    logger.info(`[SaleorUser] Creating Saleor customer for user ${userId} with email ${syntheticEmail}`);

    const registerResult = await executeSaleorGraphQL(`
      mutation CustomerCreate($input: UserCreateInput!) {
        customerCreate(input: $input) {
          user { id email }
          accountErrors { field message code }
        }
      }
    `, {
      input: {
        email: syntheticEmail,
        firstName: 'Customer',
        lastName: userId.slice(0, 8),
        isActive: true,
      }
    });

    if (registerResult.errors) {
      logger.error(`[SaleorUser] Top-level GraphQL errors during customerCreate:`, JSON.stringify(registerResult.errors));
    }

    const regErrors = registerResult.data?.customerCreate?.accountErrors;
    if (regErrors?.length > 0 && !regErrors.some((e: any) => e.code === 'UNIQUE')) {
      logger.error(`[SaleorUser] Register errors:`, JSON.stringify(regErrors));
      return null;
    }

    let saleorUserId: string | null = registerResult.data?.customerCreate?.user?.id || null;

    if (!saleorUserId) {
      if (regErrors?.some((e: any) => e.code === 'UNIQUE')) {
        logger.info(`[SaleorUser] User ${userId} already existed in Saleor (UNIQUE error). Querying customer list...`);
      } else {
        logger.warn(`[SaleorUser] User ${userId} was not returned by customerCreate. Fetching via customers query...`);
      }

      // If it already existed but wasn't caught by saleor_connected flag, we must query it via token
      const findResult = await executeSaleorGraphQL(`
        query FindCustomer($email: String!) {
          customers(first: 1, filter: { search: $email }) {
            edges { node { id email } }
          }
        }
      `, { email: syntheticEmail });

      if (findResult.errors) {
        logger.error(`[SaleorUser] Top-level GraphQL errors during FindCustomer:`, JSON.stringify(findResult.errors));
      }

      saleorUserId = findResult.data?.customers?.edges?.[0]?.node?.id || null;

      if (saleorUserId) {
        logger.info(`[SaleorUser] Successfully retrieved pre-existing customer ${saleorUserId} from Saleor search`);
      }
    }

    if (saleorUserId) {
      await db.execute(sql`
        UPDATE users SET saleor_connected = true WHERE id = ${userId}::uuid
      `);
      logger.info(`[SaleorUser] Bound Saleor customer ${saleorUserId} to local user ${userId} successfully`);
      return { saleorUserId: saleorUserId, email: syntheticEmail };
    }

    // GRACEFUL GUEST DEGRADATION:
    // If Saleor blocks us due to missing MANAGE_USERS permission on the provided token,
    // we should NOT loop infinitely. Instead, mark them as a Guest so checkout can proceed unblocked!
    logger.warn(`[SaleorUser] Registration failed due to permissions or Saleor rejection. Generating fallback Guest ID for ${syntheticEmail}`);
    const fallbackId = `guest_${userId.replace(/-/g, '')}`;
    await db.execute(sql`
      UPDATE users SET saleor_connected = true WHERE id = ${userId}::uuid
    `);

    return { saleorUserId: fallbackId, email: syntheticEmail };
  } catch (error: any) {
    logger.error(`[SaleorUser] Fatal Error: ${error.message}`);
    // Even on fatal errors, attempt to unblock the checkout!
    const syntheticEmail = generateSyntheticEmail(userId);
    return { saleorUserId: `guest_${userId.replace(/-/g, '')}`, email: syntheticEmail };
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
