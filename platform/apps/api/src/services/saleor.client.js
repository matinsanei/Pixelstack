import fetch from 'node-fetch';
import { logger } from '../utils/logger.js';
import { getSecret } from './secret-store.service.js';
import { saleorGraphqlBreaker } from './circuit-breaker.service.js';
import { RequestContextStore } from '../core/request-context.js';
import { getShop, requireShopNode } from '../config/shops.js';

  const SALEOR_TIMEOUT_MS = 10000;

  /**
   * یک تابع عمومی برای اجرای هر کوئری یا میوتیشن GraphQL در مقابل API Saleor.
   * این تابع به صورت خودکار توکن احراز هویت ادمین را به درخواست‌ها اضافه می‌کند.
   * @param {string} query - رشته کوئری GraphQL.
   * @param {object} variables - متغیرهای کوئری GraphQL.
   * @returns {Promise<object>} پاسخ JSON از API Saleor.
   */
  export const executeGraphQL = async (query, variables) => {
    // Fleet: engine URL + admin token resolve from the request's shop.
    // Single-shop deployments get the legacy values (identical behavior).
    // Fail-closed: unprovisioned shops throw instead of sharing an engine.
    const shopId = RequestContextStore.get().shopId;
    const shop = getShop(shopId);
    const engineUrl = requireShopNode(shop?.id || shopId).engineUrl;
    const tokenKey = shop?.adminTokenKey || 'SALEOR_ADMIN_AUTH_TOKEN';
    const saleorToken = getSecret(tokenKey);
    // چک می‌کنیم که توکن تنظیم شده باشد (از .env یا دیتابیس)
    if (!saleorToken) {
      logger.error(`${tokenKey} is not defined. The application cannot communicate with Saleor.`);
      throw new Error('Saleor admin token is not configured.');
    }

    // Hard 10s timeout so a hung Saleor never blocks a cart/admin request, plus
    // a circuit breaker: 5 consecutive failures open the circuit → subsequent
    // calls fail fast instead of hammering a down Saleor during an outage.
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), SALEOR_TIMEOUT_MS);

    try {
      return await saleorGraphqlBreaker.execute(async () => {
        const response = await fetch(engineUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${saleorToken}`,
          },
          body: JSON.stringify({ query, variables }),
          signal: controller.signal,
        });

        const jsonResponse = await response.json();

        // اگر Saleor خطایی برگرداند، آن را در لاگ ثبت می‌کنیم
        if (jsonResponse.errors) {
          logger.error('Saleor API returned errors:', JSON.stringify(jsonResponse.errors, null, 2));
        }

        return jsonResponse;
      });
    } catch (error) {
      if (error?.name === 'AbortError') {
        logger.error(`Saleor GraphQL timeout after ${SALEOR_TIMEOUT_MS}ms`);
        throw new Error('Saleor API timed out.');
      }
      logger.error('Failed to execute GraphQL query:', error);
      throw new Error('Could not connect to the Saleor API.');
    } finally {
      clearTimeout(timer);
    }
  };

  /**
   * اطلاعات یک محصول را برای استفاده در ماژول سئو از Saleor واکشی می‌کند.
   */
  export const getProductByIdForSeo = async (productId) => {
    try {
      const response = await executeGraphQL(
        `
          query GetProductForSeo($id: ID!) {
            product(id: $id) {
              id
              name
              slug
              description
              seoDescription
              thumbnail {
                url
              }
              variants {
                pricing {
                  price {
                    gross {
                      amount
                      currency
                    }
                  }
                }
              }
            }
          }
        `,
        { id: productId }
      );

      if (!response.data || !response.data.product) {
        return null;
      }
      
      const product = response.data.product;
      return {
        id: product.id,
        name: product.name,
        slug: product.slug,
        description: product.seoDescription || product.description,
        imageUrl: product.thumbnail?.url,
        price: product.variants?.[0]?.pricing?.price?.gross?.amount,
        currency: product.variants?.[0]?.pricing?.price?.gross?.currency,
      };

    } catch (error) {
      logger.error(`Error fetching product from Saleor: ${error.message}`);
      throw new Error('Could not fetch product data from Saleor.');
    }
  };

  /**
   * اطلاعات یک مقاله را برای استفاده در ماژول سئو از Saleor واکشی می‌کند.
   * این یک تابع placeholder برای آینده است تا خطای import برطرف شود.
   */
  export const getArticleBySlugForSeo = async (articleSlug) => {
    try {
      logger.info(`Fetching article with slug: ${articleSlug} for SEO...`);
      // در آینده، کوئری GraphQL واقعی برای گرفتن اطلاعات مقاله در اینجا قرار می‌گیرد.
      
      // فعلاً یک نتیجه شبیه‌سازی شده برمی‌گردانیم.
      return {
          slug: articleSlug,
          title: `مقاله نمونه: ${articleSlug}`,
          imageUrl: '/images/fallback-article.jpg',
          publishedAt: new Date().toISOString(),
          author: 'تیم PixelStack'
      };

    } catch (error) {
      logger.error(`Error fetching article from Saleor: ${error.message}`);
      throw new Error('Could not fetch article data.');
    }
  };

  // این توابع برای مدیریت کاربران مفید هستند و بهتر است باقی بمانند
  const FIND_USER_BY_EMAIL_QUERY = `
    query UserByEmail($email: String!) {
      user(email: $email) { id email }
    }
  `;

  export const saleorRegisterUser = async ({ email, channel, firstName, lastName }) => {
      const randomPassword = `${Math.random().toString(36).slice(-8)}A1!`;
      const registerResult = await executeGraphQL(
        `mutation AccountRegister($input: AccountRegisterInput!) {
          accountRegister(input: $input) {
            errors: accountErrors { field, message, code }
          }
        }`,
        { input: { email, password: randomPassword, channel, firstName, lastName } }
      );
    
      if (registerResult.data?.accountRegister?.errors?.length > 0) {
        throw new Error(registerResult.data.accountRegister.errors.map(e => e.message).join(', '));
      }
    
      const findUserResult = await executeGraphQL(FIND_USER_BY_EMAIL_QUERY, { email });
      const foundUser = findUserResult.data?.user;
    
      if (!foundUser?.id) {
        throw new Error('Failed to create user in Saleor or retrieve their ID.');
      }
    
      return { user: foundUser };
  };

  export const saleorUpdateUserMetadata = async (userId, metadata) => {
      const result = await executeGraphQL(
          `mutation UpdateMetadata($id: ID!, $input: [MetadataInput!]!) {
              updateMetadata(id: $id, input: $input) {
                  item { ... on User { id } }
                  metadataErrors { field, message }
              }
          }`,
          { id: userId, input: metadata }
      );

      const errors = result.data?.updateMetadata?.metadataErrors;
      if (errors?.length > 0) {
          logger.error('Saleor metadata update failed:', errors);
          throw new Error(errors.map(e => e.message).join(', '));
      }
      logger.info(`Successfully updated metadata for user ${userId}`);
      return true;
  };