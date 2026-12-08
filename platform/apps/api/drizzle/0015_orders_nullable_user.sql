-- Migration: 0015_orders_nullable_user
-- Make orders.user_id nullable so guest checkouts and expired-token sessions
-- can create orders without a linked user account.
-- Previously NOT NULL caused a hard crash whenever userId was null.

ALTER TABLE "orders" ALTER COLUMN "user_id" DROP NOT NULL;
