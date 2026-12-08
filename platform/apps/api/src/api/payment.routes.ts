import { Router } from 'express';
import { authMiddleware } from '../middlewares/auth.middleware.js';
import { optionalAuthMiddleware } from '../middlewares/optionalAuth.middleware.js';
import { paymentCheckoutRateLimit, paymentCallbackRateLimit } from '../middleware/rate-limiter.middleware.js';
import { listGateways, initiatePaymentHandler, handleRedirect, getStatus } from './payment/payment.controller.js';
import { resumePayment, getOrderPaymentStatus, retryOrderFinalization } from './payment/payment.resume.controller.js';
import { handleCheckout } from './payment/payment.checkout.controller.js';
import { handlePaymentCallback, handlePostCallback, handleWebhook } from './payment/payment.callback.controller.js';

const router = Router();

router.get('/gateways', listGateways);
router.post('/initiate', authMiddleware, initiatePaymentHandler);
router.get('/redirect/:txId', handleRedirect);

router.post('/checkout', optionalAuthMiddleware, paymentCheckoutRateLimit.middleware(), handleCheckout);

router.get('/callback/:gatewaySlug', paymentCallbackRateLimit.middleware(), handlePaymentCallback);
router.post('/callback/:gatewaySlug', paymentCallbackRateLimit.middleware(), handlePostCallback);
router.post('/webhook/:gatewaySlug', paymentCallbackRateLimit.middleware(), handleWebhook);

router.get('/status/:txId', authMiddleware, getStatus);

// Resume payment routes — rate-limited (T-10) to prevent intent spam / enumeration
router.get('/order/:orderId/status', authMiddleware, paymentCheckoutRateLimit.middleware(), getOrderPaymentStatus);
router.post('/resume/:orderId', authMiddleware, paymentCheckoutRateLimit.middleware(), resumePayment);
// Retry Saleor finalization only — never charges gateway (paid_but_saleor_failed)
router.post('/retry-finalize/:orderId', authMiddleware, paymentCheckoutRateLimit.middleware(), retryOrderFinalization);

export default router;
