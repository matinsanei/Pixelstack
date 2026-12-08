// src/api/services/cart.service.js

export {
  fetchProductBySlug,
  fetchCartById,
  addItemToCart,
  updateCartItem,
  removeFromCart,
  createCheckoutWithLines,
  updateCartEmail,
  updateCartAddresses,
  setCartDeliveryMethod,
  initializeSaleorTransaction,
  CheckoutConflictError,
  InsufficientStockError,
  ensureGlobalVariantId,
  normalizeSaleorId,
} from './cart-service/index.js';