
// src/api/services/cart.service.js

import { executeGraphQL } from './saleor.client.js';
import { logger } from '../utils/logger.js';

// 查询产品详情
const PRODUCT_DETAIL_QUERY = `
    query GetProductDetails($slug: String!, $channel: String!) {
        product(slug: $slug, channel: $channel) {
            id
            name
            slug
            description
            seoDescription
            seoTitle
            rating
            isAvailable
            externalReference
            category {
                id
                name
                slug
            }
            media {
                url
                alt
            }
            variants {
                id
                name
                sku
                quantityAvailable
                pricing {
                    price {
                        gross {
                            amount
                            currency
                        }
                    }
                    priceUndiscounted {
                        gross {
                            amount
                            currency
                        }
                    }
                }
                media {
                    url
                    alt
                }
            }
        }
    }
`;

// 查询购物车
const GET_CART_QUERY = `
  query GetCart($id: ID!) {
    checkout(id: $id) {
      id
      token
      email
      billingAddress {
        id
        firstName
        lastName
        city
        country {
          code
        }
      }
      availableShippingMethods {
        id
        name
        price {
          amount
          currency
        }
      }
      deliveryMethod {
        ... on ShippingMethod {
          id
        }
      }
      lines {
        id
        quantity
        totalPrice {
          gross {
            amount
          }
        }
        variant {
          id
          name
          product {
            name
            thumbnail {
              url
              alt
            }
          }
          pricing {
            price {
              gross {
                amount
              }
            }
            priceUndiscounted {
              gross {
                amount
              }
            }
          }
          quantityAvailable
        }
      }
      subtotalPrice {
        gross {
          amount
        }
      }
      shippingPrice {
        gross {
          amount
        }
      }
      totalPrice {
        gross {
          amount
          currency
        }
      }
    }
  }
`;

// 变异：创建购物车
const CHECKOUT_CREATE_MUTATION = `
  mutation CheckoutCreate($input: CheckoutCreateInput!) {
    checkoutCreate(input: $input) {
      checkout {
        id
        token
      }
      errors {
        field
        message
      }
    }
  }
`;

// 变异：添加购物车项
const CHECKOUT_LINES_ADD_MUTATION = `
  mutation AddToCart($id: ID!, $lines: [CheckoutLineInput!]!) {
    checkoutLinesAdd(id: $id, lines: $lines) {
      checkout {
        id
        totalPrice {
          gross {
            amount
          }
        }
      }
      errors {
        field
        message
      }
    }
  }
`;

// 变异：更新购物车项
const CHECKOUT_LINES_UPDATE_MUTATION = `
  mutation UpdateCartItem($id: ID!, $lines: [CheckoutLineUpdateInput!]!) {
    checkoutLinesUpdate(id: $id, lines: $lines) {
      checkout {
        id
        lines {
          id
          quantity
        }
      }
      errors {
        field
        message
      }
    }
  }
`;

// 变异：از购物车删除项
const CHECKOUT_LINE_DELETE_MUTATION = `
  mutation RemoveFromCart($id: ID!, $lineId: ID!) {
    checkoutLineDelete(id: $id, lineId: $lineId) {
      checkout {
        id
        lines {
          id
        }
      }
      errors {
        field
        message
      }
    }
  }
`;

// 变异：更新账单地址
const CHECKOUT_BILLING_ADDRESS_UPDATE_MUTATION = `
  mutation CheckoutBillingAddressUpdate($checkoutId: ID!, $billingAddress: AddressInput!) {
    checkoutBillingAddressUpdate(id: $checkoutId, billingAddress: $billingAddress) {
      checkout {
        id
      }
      errors {
        field
        message
      }
    }
  }
`;

// 变异：更新送货地址
const CHECKOUT_SHIPPING_ADDRESS_UPDATE_MUTATION = `
  mutation CheckoutShippingAddressUpdate($checkoutId: ID!, $shippingAddress: AddressInput!) {
    checkoutShippingAddressUpdate(id: $checkoutId, shippingAddress: $shippingAddress) {
      checkout {
        id
      }
      errors {
        field
        message
      }
    }
  }
`;

// 变异：更新配送方式
const CHECKOUT_DELIVERY_METHOD_UPDATE_MUTATION = `
  mutation CheckoutDeliveryMethodUpdate($checkoutId: ID!, $deliveryMethodId: ID!) {
    checkoutDeliveryMethodUpdate(id: $checkoutId, deliveryMethodId: $deliveryMethodId) {
      checkout {
        id
        deliveryMethod {
          ... on ShippingMethod {
            id
            name
          }
        }
      }
      errors {
        field
        message
      }
    }
  }
`;

// 变异：初始化交易
const TRANSACTION_INITIALIZE_MUTATION = `
  mutation TransactionInitialize($checkoutId: ID!, $amount: PositiveDecimal!, $paymentGateway: PaymentGatewayToInitialize!) {
    transactionInitialize(
      id: $checkoutId,
      amount: $amount,
      paymentGateway: $paymentGateway
    ) {
      transaction {
        id
        token
      }
      errors {
        field
        message
        code
      }
    }
  }
`;

/**
 * 根据Slug获取产品详情
 * @param {string} slug - 产品Slug
 * @param {string} channel - 销售渠道
 * @returns {Promise<object|null>}
 */
export async function fetchProductBySlug(slug, channel) {
  if (!slug || !channel) {
    logger.warn('[CART_SERVICE] fetchProductBySlug called without slug or channel.');
    return null;
  }

  try {
    const response = await executeGraphQL(PRODUCT_DETAIL_QUERY, { slug, channel });
    
    if (response.errors || !response.data.product) {
      logger.error(`[CART_SERVICE] Failed to fetch product with slug ${slug}`, { errors: response.errors });
      return null;
    }

    logger.info(`[CART_SERVICE] Successfully fetched product with slug ${slug}.`);
    return response.data.product;
  } catch (error) {
    logger.error(`[CART_SERVICE] Critical error in fetchProductBySlug for slug ${slug}`, error);
    throw error;
  }
}

/**
 * 根据ID获取购物车信息
 * @param {string} checkoutId - 购物车ID
 * @returns {Promise<object|null>}
 */
export async function fetchCartById(checkoutId) {
  if (!checkoutId) {
    logger.warn('[CART_SERVICE] fetchCartById called without a checkoutId.');
    return null;
  }

  try {
    const response = await executeGraphQL(GET_CART_QUERY, { id: checkoutId });
    
    if (response.errors || !response.data.checkout) {
      logger.error(`[CART_SERVICE] Failed to fetch cart ${checkoutId}`, { errors: response.errors });
      return null;
    }

    // Fix image URLs in cart items
    const checkout = response.data.checkout;
    if (checkout?.lines) {
      checkout.lines = checkout.lines.map(line => ({
        ...line,
        variant: {
          ...line.variant,
          product: {
            ...line.variant?.product,
            thumbnail: line.variant?.product?.thumbnail
          }
        }
      }));
    }

    logger.info(`[CART_SERVICE] Successfully fetched cart ${checkoutId}.`);
    return checkout;
  } catch (error) {
    logger.error(`[CART_SERVICE] Critical error in fetchCartById for ${checkoutId}`, error);
    throw error;
  }
}

/**
 * 创建新购物车或向现有购物车添加项目
 * @param {string} variantId - 产品变体ID
 * @param {number} quantity - 数量
 * @param {string} channel - 销售渠道
 * @param {string} [checkoutId] - 现有购物车ID（可选）
 * @returns {Promise<object>} 购物车信息
 */
export async function addItemToCart(variantId, quantity, channel, checkoutId) {
  if (!variantId || !quantity || !channel) {
    logger.warn('[CART_SERVICE] addItemToCart called with missing parameters.', { variantId, quantity, channel, checkoutId });
    throw new Error('Variant ID, quantity, and channel are required.');
  }

  try {
    let currentCheckoutId = checkoutId;

    if (!currentCheckoutId) {
      logger.info('[CART_SERVICE] No existing checkoutId, creating new checkout', { variantId, quantity, channel });
      const response = await executeGraphQL(CHECKOUT_CREATE_MUTATION, {
        input: {
          channel,
          lines: [{ variantId, quantity }],
        },
      });

      logger.info('[CART_SERVICE] Raw response from CHECKOUT_CREATE_MUTATION:', { response });

      if (response.errors || !response.data.checkoutCreate.checkout) {
        logger.error('[CART_SERVICE] Failed to create checkout', { errors: response.errors });
        throw new Error(response.errors?.[0]?.message || 'Failed to create checkout');
      }

      currentCheckoutId = response.data.checkoutCreate.checkout.id;
      logger.info(`[CART_SERVICE] Created new checkout ${currentCheckoutId}`);
    } else {
      logger.info('[CART_SERVICE] Adding item to existing checkout', { checkoutId: currentCheckoutId, variantId, quantity });
      const response = await executeGraphQL(CHECKOUT_LINES_ADD_MUTATION, {
        id: currentCheckoutId,
        lines: [{ variantId, quantity }],
      });

      logger.info('[CART_SERVICE] Raw response from CHECKOUT_LINES_ADD_MUTATION:', { response });

      if (response.errors || !response.data.checkoutLinesAdd.checkout) {
        logger.error(`[CART_SERVICE] Failed to add lines to checkout ${currentCheckoutId}`, {
          errors: response.errors,
        });
        throw new Error(response.errors?.[0]?.message || 'Failed to add lines to checkout');
      }

      logger.info(`[CART_SERVICE] Added item to checkout ${currentCheckoutId}`);
    }

    const cart = await fetchCartById(currentCheckoutId);
    logger.info('[CART_SERVICE] Fetched cart after adding item:', { checkoutId: currentCheckoutId, cart });

    return { checkoutId: currentCheckoutId, cart };
  } catch (error) {
    logger.error('[CART_SERVICE] Critical error in addItemToCart', { error: error.message, variantId, quantity, channel, checkoutId });
    throw error;
  }
}

/**
 * 更新购物车中项目的数量
 * @param {string} checkoutId - 购物车ID
 * @param {Array} lines - 项目列表，包含ID和新数量
 * @returns {Promise<object>} 购物车信息
 */
export async function updateCartItem(checkoutId, lines) {
  if (!checkoutId || !lines || !Array.isArray(lines)) {
    logger.warn('[CART_SERVICE] updateCartItem called with invalid parameters.');
    throw new Error('Checkout ID and lines are required.');
  }

  try {
    const response = await executeGraphQL(CHECKOUT_LINES_UPDATE_MUTATION, {
      id: checkoutId,
      lines,
    });

    if (response.errors || !response.data.checkoutLinesUpdate.checkout) {
      logger.error(`[CART_SERVICE] Failed to update lines in checkout ${checkoutId}`, {
        errors: response.errors,
      });
      throw new Error(response.errors?.[0]?.message || 'Failed to update cart items');
    }

    logger.info(`[CART_SERVICE] Updated items in checkout ${checkoutId}`);
    const cart = await fetchCartById(checkoutId);
    return cart;
  } catch (error) {
    logger.error('[CART_SERVICE] Critical error in updateCartItem', error);
    throw error;
  }
}

/**
 * از购物车删除项目
 * @param {string} checkoutId - 购物车ID
 * @param {string} lineId - 项目行ID
 * @returns {Promise<object>} 购物车信息
 */
export async function removeFromCart(checkoutId, lineId) {
  if (!checkoutId || !lineId) {
    logger.warn('[CART_SERVICE] removeFromCart called with missing parameters.');
    throw new Error('Checkout ID and line ID are required.');
  }

  try {
    const response = await executeGraphQL(CHECKOUT_LINE_DELETE_MUTATION, {
      id: checkoutId,
      lineId,
    });

    if (response.errors || !response.data.checkoutLineDelete.checkout) {
      logger.error(`[CART_SERVICE] Failed to remove line from checkout ${checkoutId}`, {
        errors: response.errors,
      });
      throw new Error(response.errors?.[0]?.message || 'Failed to remove item from cart');
    }

    logger.info(`[CART_SERVICE] Removed item from checkout ${checkoutId}`);
    const cart = await fetchCartById(checkoutId);
    return cart;
  } catch (error) {
    logger.error('[CART_SERVICE] Critical error in removeFromCart', error);
    throw error;
  }
}

/**
 * 更新购物车电子邮件
 * @param {string} checkoutId - 购物车ID
 * @param {string} email - 新电子邮件
 * @returns {Promise<object>} 购物车信息
 */
export async function updateCartEmail(checkoutId, email) {
  if (!checkoutId || !email) {
    logger.warn('[CART_SERVICE] updateCartEmail called with missing parameters.');
    throw new Error('Checkout ID and email are required.');
  }

  try {
    const response = await executeGraphQL(
      `mutation CheckoutEmailUpdate($id: ID!, $email: String!) {
        checkoutEmailUpdate(id: $id, email: $email) {
          checkout {
            id
            email
          }
          errors {
            field
            message
          }
        }
      }`,
      { id: checkoutId, email }
    );

    if (response.errors || !response.data.checkoutEmailUpdate.checkout) {
      logger.error(`[CART_SERVICE] Failed to update email for checkout ${checkoutId}`, {
        errors: response.errors,
      });
      throw new Error(response.errors?.[0]?.message || 'Failed to update email');
    }

    logger.info(`[CART_SERVICE] Updated email for checkout ${checkoutId}`);
    const cart = await fetchCartById(checkoutId);
    return cart;
  } catch (error) {
    logger.error('[CART_SERVICE] Critical error in updateCartEmail', error);
    throw error;
  }
}

/**
 * 更新账单和送货地址
 * @param {string} checkoutId - 购物车ID
 * @param {object} address - 地址信息
 * @returns {Promise<object>} 购物车信息
 */
export async function updateCartAddresses(checkoutId, address) {
  if (!checkoutId || !address) {
    logger.warn('[CART_SERVICE] updateCartAddresses called with missing parameters.');
    throw new Error('Checkout ID and address are required.');
  }

  try {
    const billingResponse = await executeGraphQL(CHECKOUT_BILLING_ADDRESS_UPDATE_MUTATION, {
      checkoutId,
      billingAddress: address,
    });

    if (billingResponse.errors || !billingResponse.data.checkoutBillingAddressUpdate.checkout) {
      logger.error(`[CART_SERVICE] Failed to update billing address for checkout ${checkoutId}`, {
        errors: billingResponse.errors,
      });
      throw new Error(billingResponse.errors?.[0]?.message || 'Failed to update billing address');
    }

    const shippingResponse = await executeGraphQL(CHECKOUT_SHIPPING_ADDRESS_UPDATE_MUTATION, {
      checkoutId,
      shippingAddress: address,
    });

    if (shippingResponse.errors || !shippingResponse.data.checkoutShippingAddressUpdate.checkout) {
      logger.error(`[CART_SERVICE] Failed to update shipping address for checkout ${checkoutId}`, {
        errors: shippingResponse.errors,
      });
      throw new Error(shippingResponse.errors?.[0]?.message || 'Failed to update shipping address');
    }

    logger.info(`[CART_SERVICE] Updated addresses for checkout ${checkoutId}`);
    const cart = await fetchCartById(checkoutId);
    return cart;
  } catch (error) {
    logger.error('[CART_SERVICE] Critical error in updateCartAddresses', error);
    throw error;
  }
}

/**
 * 设置购物车配送方式
 * @param {string} checkoutId - 购物车ID
 * @param {string} deliveryMethodId - 配送方式ID
 * @returns {Promise<object>} 购物车信息
 */
export async function setCartDeliveryMethod(checkoutId, deliveryMethodId) {
  if (!checkoutId || !deliveryMethodId) {
    logger.warn('[CART_SERVICE] setCartDeliveryMethod called with missing parameters.');
    throw new Error('Checkout ID and delivery method ID are required.');
  }

  try {
    const response = await executeGraphQL(CHECKOUT_DELIVERY_METHOD_UPDATE_MUTATION, {
      checkoutId,
      deliveryMethodId,
    });

    if (response.errors || !response.data.checkoutDeliveryMethodUpdate.checkout) {
      logger.error(`[CART_SERVICE] Failed to update delivery method for checkout ${checkoutId}`, {
        errors: response.errors,
      });
      throw new Error(response.errors?.[0]?.message || 'Failed to update delivery method');
    }

    logger.info(`[CART_SERVICE] Updated delivery method for checkout ${checkoutId}`);
    const cart = await fetchCartById(checkoutId);
    return cart;
  } catch (error) {
    logger.error('[CART_SERVICE] Critical error in setCartDeliveryMethod', error);
    throw error;
  }
}

/**
 * 初始化支付交易
 * @param {string} checkoutId - 购物车ID
 * @param {number} amount - 支付金额
 * @param {object} paymentGateway - 支付网关信息
 * @returns {Promise<object>} 交易信息
 */
export async function initializeSaleorTransaction(checkoutId, amount, paymentGateway) {
  if (!checkoutId || !amount || !paymentGateway) {
    logger.warn('[CART_SERVICE] initializeSaleorTransaction called with missing parameters.');
    throw new Error('Checkout ID, amount, and payment gateway are required.');
  }

  try {
    const response = await executeGraphQL(TRANSACTION_INITIALIZE_MUTATION, {
      checkoutId,
      amount,
      paymentGateway,
    });

    if (response.errors || !response.data.transactionInitialize.transaction) {
      logger.error(`[CART_SERVICE] Failed to initialize transaction for checkout ${checkoutId}`, {
        errors: response.errors,
      });
      throw new Error(response.errors?.[0]?.message || 'Failed to initialize transaction');
    }

    logger.info(`[CART_SERVICE] Initialized transaction for checkout ${checkoutId}`);
    return response.data.transactionInitialize.transaction;
  } catch (error) {
    logger.error('[CART_SERVICE] Critical error in initializeSaleorTransaction', error);
    throw error;
  }
}
