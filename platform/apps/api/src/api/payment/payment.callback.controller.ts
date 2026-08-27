// src/api/payment/payment.callback.controller.ts
// GET /payments/callback/:gatewaySlug — browser redirect after gateway payment
// Extracted verbatim from payment.routes.ts — behavior preserved.

import { Request, Response } from 'express';
import { paymentService } from '../../services/payment/payment.service.js';
import { logger } from '../../utils/logger.js';
import { safeErrorMessage } from './payment.constants.js';
import { FRONTEND_URL, DOMAIN } from './payment.constants.js';

export async function handlePaymentCallback(req: Request, res: Response): Promise<void> {
  try {
    const gatewaySlug = String(req.params.gatewaySlug);
    const txId = String(req.query.txId || '');
    const callbackData = req.query as Record<string, string>;

    if (!txId) {
      res.redirect(`${FRONTEND_URL}/fa/payment/failed?reason=missing_tx_id`);
      return;
    }

    const { db: txDb } = await import('../../config/drizzle.js');
    const { sql: txSql } = await import('drizzle-orm');
    const txLocaleResult = await txDb.execute(txSql`
      SELECT metadata->>'locale' AS locale FROM payment_transactions WHERE id = ${txId}::uuid LIMIT 1
    `).catch(() => ({ rows: [] as any[] }));
    const txLocale = (txLocaleResult.rows[0] as any)?.locale === 'en' ? 'en' : 'fa';

    const result = await paymentService.handleCallback(gatewaySlug, txId, callbackData);

    if (result.status === 'success') {
      const { db } = await import('../../config/drizzle.js');
      const { sql } = await import('drizzle-orm');

      const gatewayNameResult = await db.execute(sql`
        SELECT g.name FROM payment_transactions t
        JOIN payment_gateways g ON t.gateway_id = g.id
        WHERE t.id = ${txId}::uuid
        LIMIT 1
      `);
      const gatewayDisplayName = String(
        (gatewayNameResult.rows[0] as any)?.name || gatewaySlug
      );

      const orderResult = await db.execute(sql`
        SELECT o.id, o.user_id, o.saleor_order_id, o.saleor_checkout_id, o.total_amount, o.currency, o.voucher_code, o.discount_amount
        FROM orders o
        JOIN payment_transactions t ON t.order_id = o.id
        WHERE t.id = ${txId}::uuid
        FOR UPDATE OF o
        LIMIT 1
      `);

      const order = orderResult.rows[0] as any;

      if (order && order.saleor_order_id) {
        logger.warn(`[PaymentCallback] DUPLICATE CALLBACK: order ${order.id} already has Saleor order ${order.saleor_order_id} — skipping`);
      }

      if (order && !order.saleor_order_id) {
        const claimed = await db.execute(sql`
          UPDATE orders SET saleor_order_id = 'pending'
          WHERE id = ${order.id}::uuid AND (saleor_order_id IS NULL OR saleor_order_id = '')
          RETURNING id
        `);
        if ((claimed.rows as any[]).length === 0) {
          logger.warn(`[PaymentCallback] Order ${order.id} already claimed by another process — skipping`);
        } else {
          const itemsResult = await db.execute(sql`
          SELECT variant_id, quantity FROM order_items WHERE order_id = ${order.id}::uuid
        `);

          const lines = (itemsResult.rows as any[])
            .filter(r => r.variant_id)
            .map(r => ({ variantId: r.variant_id, quantity: r.quantity }));

          if (lines.length > 0) {
            try {
              const cartService = await import('../../services/cart.service.js');
              const { ensureSaleorCustomer, attachCustomerToCheckout } = await import('../../services/saleor-user.service.js');
              const userId = order.user_id ? String(order.user_id) : undefined;
              const { RequestContextStore } = await import('../../core/request-context.js');
              const { channelSlug: callbackChannel } = RequestContextStore.get();
              const saleorResult = order.saleor_checkout_id
                ? { checkoutId: String(order.saleor_checkout_id) }
                : await cartService.createCheckoutWithLines(lines, callbackChannel, userId);
              let orderCreated = false;

              const orderMeta = await db.execute(sql`
              SELECT notes FROM orders WHERE id = ${order.id}::uuid
            `);
              const orderData = (() => {
                try { return JSON.parse((orderMeta.rows[0] as any)?.notes || '{}'); } catch { return {}; }
              })();
              const shippingAddress = {
                firstName: orderData.firstName || 'Customer',
                lastName: orderData.lastName || '',
                streetAddress1: orderData.streetAddress1 || '',
                city: orderData.city || '',
                postalCode: orderData.postalCode || '',
                phone: orderData.phone || '',
              };

              let saleorEmail = `guest@${DOMAIN}`;
              if (userId) {
                const saleorUser = await ensureSaleorCustomer(userId);
                if (saleorUser) {
                  saleorEmail = saleorUser.email;
                  await attachCustomerToCheckout(saleorResult.checkoutId, saleorEmail);
                }
              } else {
                if (orderData.email) {
                  saleorEmail = orderData.email;
                }
              }

              await cartService.updateCartEmail(saleorResult.checkoutId, saleorEmail);

              if (shippingAddress.firstName) {
                const rawPostal = (shippingAddress.postalCode || '').replace(/\D/g, '');
                const saleorAddress = {
                  firstName: shippingAddress.firstName,
                  lastName: shippingAddress.lastName || '',
                  streetAddress1: shippingAddress.streetAddress1 || '',
                  streetAddress2: '',
                  city: shippingAddress.city || 'Tehran',
                  postalCode: rawPostal.length >= 10 ? rawPostal.slice(0, 10) : rawPostal.padEnd(10, '0'),
                  country: 'IR',
                  countryArea: '',
                  phone: shippingAddress.phone || '',
                };
                try {
                  await cartService.updateCartAddresses(saleorResult.checkoutId, saleorAddress);
                  logger.info(`[PaymentCallback] Saleor addresses set for checkout ${saleorResult.checkoutId}`);
                } catch (addrErr: any) {
                  logger.error(`[PaymentCallback] Failed to set addresses: ${addrErr.message}`);
                }
              }

              try {
                const { TRANSACTION_CREATE_MUTATION, CHECKOUT_COMPLETE_MUTATION } = await import('../../services/cart-service/queries.js');

                const { getSecret } = await import('../../services/secret-store.service.js');
                const PAYMENT_APP_TOKEN = getSecret('SALEOR_ADMIN_AUTH_TOKEN');
                if (!PAYMENT_APP_TOKEN) {
                  logger.warn('[PaymentCallback] SALEOR_ADMIN_AUTH_TOKEN not set — configure it via Admin Panel → Settings → Environment');
                } else {
                  const { saleorGraphQLWithRetry } = await import('../../services/payment/saleor-client.js');
                  const SALEOR_API_URL = process.env.SALEOR_API_URL || 'http://saleor-api:8000/graphql/';
                  const paymentExecuteGraphQL = (query: string, variables: any) =>
                    saleorGraphQLWithRetry(query, variables, SALEOR_API_URL, PAYMENT_APP_TOKEN);

                  const voucherToReapply: string | null =
                    (orderData.voucherCode as string) ||
                    (orderData.voucher_code as string) ||
                    (order as any)?.voucher_code ||
                    null;
                  if (voucherToReapply) {
                    try {
                      const { CHECKOUT_ADD_PROMO_CODE_MUTATION } = await import('../../services/cart-service/queries.js');
                      const voucherRes: any = await saleorGraphQLWithRetry(
                        CHECKOUT_ADD_PROMO_CODE_MUTATION,
                        { checkoutId: saleorResult.checkoutId, promoCode: voucherToReapply },
                        SALEOR_API_URL,
                        PAYMENT_APP_TOKEN,
                      );
                      const vErrors = voucherRes?.data?.checkoutAddPromoCode?.errors;
                      if (vErrors?.length) {
                        logger.warn(`[PaymentCallback] checkoutAddPromoCode voucher '${voucherToReapply}' errors: ${JSON.stringify(vErrors)}`);
                      } else {
                        const vDisc = voucherRes?.data?.checkoutAddPromoCode?.checkout?.discount?.amount ?? '0';
                        logger.info(`[PaymentCallback] Voucher '${voucherToReapply}' re-applied to checkout ${saleorResult.checkoutId} — discount: ${vDisc}`);
                      }
                    } catch (vErr: any) {
                      logger.warn(`[PaymentCallback] Voucher re-apply non-critical: ${vErr.message}`);
                    }
                  }

                  const checkoutQuery = await paymentExecuteGraphQL(`
                  query GetCheckoutInfo($id: ID!) {
                    checkout(id: $id) {
                      totalPrice { gross { amount currency } }
                      availableShippingMethods { id name }
                    }
                  }
                `, { id: saleorResult.checkoutId });

                  // Saleor transaction should be without Node shipping (user request: "قیمتی که واسه تایید تراکتش به saleor اعمال میکنی رو از قیمت شیپینگ کم بکنی")
                  // order.total_amount includes Node shipping (except free/postpaid where shipping=0), so subtract it for Saleor verification.
                  const rawTotal = Number(order.total_amount) || checkoutQuery.data?.checkout?.totalPrice?.gross?.amount || 0;
                  const shippingForSaleor = Number(order.shipping_cost || 0);
                  const saleorTotal = Math.round(rawTotal - shippingForSaleor);
                  const saleorCurrency =
                    checkoutQuery.data?.checkout?.totalPrice?.gross?.currency || order.currency;
                  logger.info(`[PaymentCallback] Saleor checkout total (without shipping ${shippingForSaleor}): ${saleorTotal} ${saleorCurrency} (order total ${rawTotal})`);

                  const availableShippingMethods: Array<{ id: string; name: string }> =
                    checkoutQuery.data?.checkout?.availableShippingMethods || [];

                  if (availableShippingMethods.length > 0) {
                    const deliverySlug = (orderData.deliveryMethodSlug || 'LOCAL_COURIER').toUpperCase();
                    const SLUG_KEYWORDS: Record<string, string[]> = {
                      LOCAL_COURIER: ['local', 'courier', 'express', 'پیک'],
                      NATIONAL_FREIGHT: ['national', 'freight', 'standard', 'postal', 'پست', 'باربری'],
                      IN_PERSON: ['in-person', 'pickup', 'store', 'walk', 'حضوری'],
                    };
                    const keywords = SLUG_KEYWORDS[deliverySlug] ?? [];
                    const selectedMethod =
                      availableShippingMethods.find(m =>
                        keywords.some(kw => m.name.toLowerCase().includes(kw))
                      ) ?? availableShippingMethods[0]!;

                    try {
                      const { CHECKOUT_DELIVERY_METHOD_UPDATE_MUTATION } =
                        await import('../../services/cart-service/queries.js');
                      const dmResult = await paymentExecuteGraphQL(
                        CHECKOUT_DELIVERY_METHOD_UPDATE_MUTATION,
                        { checkoutId: saleorResult.checkoutId, deliveryMethodId: selectedMethod.id },
                      );
                      const dmErrors = dmResult.data?.checkoutDeliveryMethodUpdate?.errors;
                      if (dmErrors?.length) {
                        logger.warn(`[PaymentCallback] checkoutDeliveryMethodUpdate errors: ${JSON.stringify(dmErrors)}`);
                      } else {
                        logger.info(`[PaymentCallback] Delivery method set: "${selectedMethod.name}" (${selectedMethod.id})`);
                      }
                    } catch (dmErr: any) {
                      logger.warn(`[PaymentCallback] Delivery method update non-critical error: ${dmErr.message}`);
                    }
                  } else {
                    logger.info(`[PaymentCallback] No shipping methods available — checkout may be digital-only`);
                  }

                  const updateMetadataQuery = `
                    mutation UpdateCheckoutMetadata($id: ID!, $input: [MetadataInput!]!) {
                      updateMetadata(id: $id, input: $input) {
                        errors { message }
                      }
                    }
                  `;
                  try {
                    const metadataInput = [
                      { key: "LogisticsEngineProvider", value: String(orderData.deliveryMethodName || 'LOCAL_COURIER') },
                      { key: "ShippingCost", value: String(orderData.baseShippingCost || 0) },
                      { key: "IsPostPaid", value: String(orderData.isPostPaid ? "true" : "false") }
                    ];

                    await paymentExecuteGraphQL(updateMetadataQuery, {
                      id: saleorResult.checkoutId,
                      input: metadataInput
                    });
                    logger.info(`[PaymentCallback] Injected Node Logistics metadata into Saleor checkout ${saleorResult.checkoutId}`);
                  } catch (metaErr: any) {
                    logger.warn(`[PaymentCallback] Failed to inject metadata: ${metaErr.message}`);
                  }

                  const txResult: any = await paymentExecuteGraphQL(TRANSACTION_CREATE_MUTATION, {
                    id: saleorResult.checkoutId,
                    transaction: {
                      name: gatewayDisplayName,
                      message: `Payment completed via ${gatewayDisplayName}.`,
                      pspReference: txId,
                      amountCharged: {
                        currency: saleorCurrency,
                        amount: saleorTotal,
                      },
                    },
                  });

                  const tx = txResult.data?.transactionCreate?.transaction;
                  if (tx?.id) {
                    logger.info(`[PaymentCallback] Saleor transaction injected: ${tx.id}`);

                    let completeResult: any = null;
                    for (let attempt = 0; attempt < 3; attempt++) {
                      completeResult = await paymentExecuteGraphQL(CHECKOUT_COMPLETE_MUTATION, {
                        checkoutId: saleorResult.checkoutId,
                      });
                      const saleorOrder = completeResult.data?.checkoutComplete?.order;
                      if (saleorOrder) {
                        orderCreated = true;
                        await db.execute(sql`
                        UPDATE orders SET saleor_order_id = ${saleorOrder.id}, saleor_checkout_id = NULL
                        WHERE id = ${order.id}::uuid
                      `);
                        logger.info(`[PaymentCallback] Saleor order #${saleorOrder.number} created for order ${order.id} (attempt ${attempt + 1})`);

                        if (orderData.customMetadata && Object.keys(orderData.customMetadata).length > 0) {
                          try {
                            const pubMeta = [];
                            const privMeta = [];
                            for (const [k, v] of Object.entries(orderData.customMetadata)) {
                              if (k.startsWith('secret_')) privMeta.push({ key: k, value: String(v) });
                              else pubMeta.push({ key: k, value: String(v) });
                            }

                            if (pubMeta.length > 0) {
                              await paymentExecuteGraphQL(
                                `mutation UpdateMeta($id: ID!, $input: [MetadataInput!]!) { updateMetadata(id: $id, input: $input) { metadataErrors { message } } }`,
                                { id: saleorOrder.id, input: pubMeta }
                              );
                            }
                            if (privMeta.length > 0) {
                              await paymentExecuteGraphQL(
                                `mutation UpdatePrivMeta($id: ID!, $input: [MetadataInput!]!) { updatePrivateMetadata(id: $id, input: $input) { metadataErrors { message } } }`,
                                { id: saleorOrder.id, input: privMeta }
                              );
                            }
                            logger.info(`[PaymentCallback] Custom metadata injected to Saleor Order ${saleorOrder.id}`);
                          } catch (metaErr: any) {
                            logger.warn(`[PaymentCallback] Failed to set order metadata: ${metaErr.message}`);
                          }
                        }

                        if (order.user_id) {
                          try {
                            const paidResult = await db.execute(sql`
                            SELECT variant_id FROM order_items WHERE order_id = ${order.id}::uuid
                          `);
                            const paidVariantIds = (paidResult.rows as any[])
                              .map((r) => String(r.variant_id))
                              .filter(Boolean);
                            if (paidVariantIds.length > 0) {
                              const cartLocalService = await import('../../services/cartLocal.service.js');
                              await cartLocalService.removeCartVariantIds(
                                { type: 'user', id: String(order.user_id) },
                                paidVariantIds,
                              );
                            }
                          } catch (cartErr: any) {
                            logger.warn(`[PaymentCallback] Failed to clear paid items from cart: ${cartErr.message}`);
                          }
                        }
                        break;
                      }
                      const errs = completeResult.data?.checkoutComplete?.errors;
                      logger.warn(`[PaymentCallback] checkoutComplete attempt ${attempt + 1} failed: ${JSON.stringify(errs)}`);
                      if (attempt < 2) await new Promise(r => setTimeout(r, 1000 * (attempt + 1)));
                    }
                  } else {
                    const txErrs = txResult.data?.transactionCreate?.errors;
                    const rawData = txResult.data ?? txResult.errors ?? txResult;
                    if (txErrs?.length) {
                      logger.error(`[PaymentCallback] transactionCreate errors: ${JSON.stringify(txErrs)}`);
                    } else {
                      logger.error(`[PaymentCallback] transactionCreate returned no transaction and no errors — likely a permission issue (HANDLE_PAYMENTS). Raw: ${JSON.stringify(rawData)}`);
                    }
                  }
                }
              } catch (txErr: any) {
                logger.error(`[PaymentCallback] Saleor transaction flow failed (non-critical): ${txErr.message}`);
              }

              if (!orderCreated) {
                logger.error(`[PaymentCallback] PAYMENT TAKEN BUT SALEOR ORDER FAILED — order ${order.id}, tx ${txId}`);
                await db.execute(sql`
                UPDATE payment_transactions SET status = 'paid_but_saleor_failed'
                WHERE id = ${txId}::uuid
              `);
                await db.execute(sql`
                UPDATE orders SET payment_status = 'paid_but_saleor_failed'
                WHERE id = ${order.id}::uuid
              `);
                if (userId) {
                  try {
                    const { WalletService } = await import('../../modules/wallet/wallet.service.js');
                    await new WalletService().credit(String(userId), {
                      amount: Number(order.total_amount),
                      category: 'refund',
                      description: 'Payment succeeded but order finalization failed',
                      referenceId: order.id,
                    });
                    logger.info(`[PaymentCallback] Credited ${order.total_amount} to wallet for user ${userId}`);
                  } catch (wErr: any) {
                    logger.error(`[PaymentCallback] Wallet credit failed: ${wErr.message}`);
                  }
                }
                res.redirect(`${FRONTEND_URL}/${txLocale}/payment/failed?reason=paid_but_saleor_failed&txId=${txId}`);
                return;
              }

              logger.info(`[PaymentCallback] Saleor checkout ${saleorResult.checkoutId} linked to order ${order.id}`);
            } catch (saleorErr: any) {
              logger.error(`[PaymentCallback] Failed to create Saleor checkout: ${saleorErr.message}`);
            }
          }
        }
      }

      res.redirect(`${FRONTEND_URL}/${txLocale}/order-success?txId=${txId}`);
    } else {
      res.redirect(`${FRONTEND_URL}/${txLocale}/payment/failed?txId=${txId}`);
    }
  } catch (error: any) {
    logger.error('[PaymentRoutes] Error in callback:', error);
    res.redirect(`${FRONTEND_URL}/fa/payment/failed?reason=verification_error`);
  }
}

export async function handlePostCallback(req: Request, res: Response): Promise<void> {
  try {
    const gatewaySlug = String(req.params.gatewaySlug);
    const txId = String(req.body.txId || req.query.txId || '');

    if (!txId) {
      res.status(400).json({ error: 'txId is required' });
      return;
    }

    const result = await paymentService.handleCallback(gatewaySlug, txId, req.body);
    res.json({ success: true, data: result });
  } catch (error: any) {
    logger.error('[PaymentRoutes] Error in callback handler:', error);
    res.status(400).json({ error: safeErrorMessage(error) });
  }
}

export async function handleWebhook(req: Request, res: Response): Promise<void> {
  try {
    const gatewaySlug = String(req.params.gatewaySlug);

    const result = await paymentService.handleWebhook(
      gatewaySlug,
      req.headers as Record<string, string>,
      req.body
    );
    res.json({ success: true, processed: result.processed });
  } catch (error: any) {
    logger.error('[PaymentRoutes] Error in webhook handler:', error);
    res.status(400).json({ error: safeErrorMessage(error) });
  }
}
