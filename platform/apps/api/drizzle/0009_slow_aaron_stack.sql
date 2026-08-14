ALTER TABLE "payment_gateways" ALTER COLUMN "supported_currencies" SET DEFAULT '[]'::jsonb;--> statement-breakpoint
ALTER TABLE "payment_transactions" ALTER COLUMN "currency" DROP DEFAULT;