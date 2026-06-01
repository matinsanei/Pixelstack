// src/api/services/cart.service.js

export {
  fetchProductBySlug,
  fetchCartById,
  addItemToCart,
  updateCartItem,
  removeFromCart,
  updateCartEmail,
  updateCartAddresses,
  setCartDeliveryMethod,
  initializeSaleorTransaction,
} from './cart-service/index.js';