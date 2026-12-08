// apps/api/src/services/cart-service/queries.js

// 查询产品详情
export const PRODUCT_DETAIL_QUERY = `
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

// GET_CART_QUERY — Saleor SSOT for all checkout pricing.
// `discount` exposes amount+currency only (Money type — no `type` field).
// The voucher type is read from `checkout.voucher` (requires MANAGE_DISCOUNTS,
// satisfied by the admin token used in payment flow). `voucher.type === 'SHIPPING'`
// is the authoritative signal for free-shipping vouchers; `discountValueType`
// indicates FIXED vs PERCENTAGE. Requires the checkout to have a voucher applied.
// NOTE: `checkout.voucher` may be null when permission is missing or no voucher
// is applied — callers must fall back to the discount==0 && shipping==0 heuristic.
export const GET_CART_QUERY = `
  query GetCart($id: ID!) {
    checkout(id: $id) {
      id
      token
      email
      voucherCode
      voucher {
        id
        code
        name
        type
        discountValueType
        discountValue
      }
      discount {
        amount
        currency
      }
      billingAddress {
        id
        firstName
        lastName
        city
        country {
          code
        }
      }
      shippingAddress {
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
            currency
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
          quantityAvailable
        }
      }
      subtotalPrice {
        gross {
          amount
          currency
        }
      }
      shippingPrice {
        gross {
          amount
          currency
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
export const CHECKOUT_CREATE_MUTATION = `
  mutation CheckoutCreate($input: CheckoutCreateInput!) {
    checkoutCreate(input: $input) {
      checkout {
        id
        token
      }
      errors {
        field
        message
        code
        variants
      }
    }
  }
`;

// 变异：添加购物车项
export const CHECKOUT_LINES_ADD_MUTATION = `
  mutation AddToCart($id: ID!, $lines: [CheckoutLineInput!]!) {
    checkoutLinesAdd(id: $id, lines: $lines) {
      checkout {
        id
        lines {
          id
          quantity
          variant {
            id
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
                  currency
                }
              }
            }
          }
        }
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
export const CHECKOUT_LINES_UPDATE_MUTATION = `
  mutation UpdateCartItem($id: ID!, $lines: [CheckoutLineUpdateInput!]!) {
    checkoutLinesUpdate(id: $id, lines: $lines) {
      checkout {
        id
        lines {
          id
          quantity
          variant {
            id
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
                  currency
                }
              }
            }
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

// 变异：从购物车删除项
export const CHECKOUT_LINE_DELETE_MUTATION = `
  mutation RemoveFromCart($id: ID!, $lineId: ID!) {
    checkoutLineDelete(id: $id, lineId: $lineId) {
      checkout {
        id
        lines {
          id
          quantity
          variant {
            id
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
                  currency
                }
              }
            }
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

// 变异：更新账单地址
export const CHECKOUT_BILLING_ADDRESS_UPDATE_MUTATION = `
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
export const CHECKOUT_SHIPPING_ADDRESS_UPDATE_MUTATION = `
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
export const CHECKOUT_DELIVERY_METHOD_UPDATE_MUTATION = `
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
export const TRANSACTION_INITIALIZE_MUTATION = `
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

export const CHECKOUT_COMPLETE_MUTATION = `
  mutation CheckoutComplete($checkoutId: ID!, $paymentData: JSONString) {
    checkoutComplete(
      id: $checkoutId,
      paymentData: $paymentData
    ) {
      order {
        id
        number
        status
        total {
          gross {
            amount
            currency
          }
        }
      }
      errors {
        field
        message
        code
      }
    }
  }
`;

// ── Voucher / Promo-code mutations ────────────────────────────────────────────

export const CHECKOUT_ADD_PROMO_CODE_MUTATION = `
  mutation CheckoutAddPromoCode($checkoutId: ID!, $promoCode: String!) {
    checkoutAddPromoCode(id: $checkoutId, promoCode: $promoCode) {
      checkout {
        id
        voucherCode
        voucher {
          id
          code
          name
          type
          discountValueType
          discountValue
        }
        discount {
          amount
          currency
        }
        shippingPrice {
          gross { amount }
        }
        subtotalPrice {
          gross { amount }
        }
        totalPrice {
          gross { amount currency }
        }
      }
      errors {
        field
        message
        code
      }
    }
  }
`;

export const CHECKOUT_REMOVE_PROMO_CODE_MUTATION = `
  mutation CheckoutRemovePromoCode($checkoutId: ID!, $promoCode: String!) {
    checkoutRemovePromoCode(id: $checkoutId, promoCode: $promoCode) {
      checkout {
        id
        voucherCode
        discount {
          amount
          currency
        }
        subtotalPrice {
          gross { amount }
        }
        totalPrice {
          gross { amount currency }
        }
      }
      errors {
        field
        message
        code
      }
    }
  }
`;

export const TRANSACTION_EVENT_REPORT_MUTATION = `
  mutation TransactionReportEvent($transactionId: ID!, $type: TransactionEventTypeEnum!, $amount: PositiveDecimal, $currency: String!) {
    transactionReportEvent(
      transactionId: $transactionId
      type: $type
      amount: $amount
      currency: $currency
    ) {
      transaction {
        id
        events {
          type
          amount {
            amount
            currency
          }
        }
      }
      errors {
        field
        message
        code
      }
    }
  }
`;

export const TRANSACTION_CREATE_MUTATION = `
  mutation TransactionCreate($id: ID!, $transaction: TransactionCreateInput!) {
    transactionCreate(id: $id, transaction: $transaction) {
      transaction {
        id
        chargedAmount {
          amount
          currency
        }
      }
      errors {
        field
        message
        code
      }
    }
  }
`;