-- Custom SQL migration — wallet tables (idempotent).
-- Safe against a DB that already has some/all wallet objects (e.g. via a
-- previous drizzle-kit push): enums are guarded (Postgres has no
-- CREATE TYPE IF NOT EXISTS), tables use IF NOT EXISTS, and FK constraints
-- are added only when missing.
DO $wallet$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'wallet_transaction_type' AND typnamespace = 'public'::regnamespace) THEN
    CREATE TYPE "public"."wallet_transaction_type" AS ENUM('credit', 'debit');
  END IF;
END $wallet$;--> statement-breakpoint
DO $wallet$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'wallet_transaction_category' AND typnamespace = 'public'::regnamespace) THEN
    CREATE TYPE "public"."wallet_transaction_category" AS ENUM('purchase', 'refund', 'reward', 'withdrawal', 'deposit');
  END IF;
END $wallet$;--> statement-breakpoint
DO $wallet$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'wallet_transaction_status' AND typnamespace = 'public'::regnamespace) THEN
    CREATE TYPE "public"."wallet_transaction_status" AS ENUM('pending', 'completed', 'failed', 'reversed');
  END IF;
END $wallet$;--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "wallets" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"balance" numeric(15, 2) DEFAULT '0',
	"locked_balance" numeric(15, 2) DEFAULT '0',
	"currency" varchar(3) DEFAULT 'IRR',
	"is_active" boolean DEFAULT true,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now(),
	CONSTRAINT "wallets_user_id_unique" UNIQUE("user_id")
);--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "wallet_transactions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"wallet_id" uuid NOT NULL,
	"type" "public"."wallet_transaction_type" NOT NULL,
	"category" "public"."wallet_transaction_category" NOT NULL,
	"amount" numeric(15, 2) NOT NULL,
	"balance_before" numeric(15, 2) NOT NULL,
	"balance_after" numeric(15, 2) NOT NULL,
	"status" "public"."wallet_transaction_status" DEFAULT 'pending',
	"description" text,
	"reference_id" varchar(255),
	"metadata" jsonb DEFAULT '{}'::jsonb,
	"created_at" timestamp DEFAULT now(),
	"completed_at" timestamp
);--> statement-breakpoint
DO $wallet$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'wallets_user_id_users_id_fk') THEN
    ALTER TABLE "wallets" ADD CONSTRAINT "wallets_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  END IF;
END $wallet$;--> statement-breakpoint
DO $wallet$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'wallet_transactions_wallet_id_wallets_id_fk') THEN
    ALTER TABLE "wallet_transactions" ADD CONSTRAINT "wallet_transactions_wallet_id_wallets_id_fk" FOREIGN KEY ("wallet_id") REFERENCES "public"."wallets"("id") ON DELETE cascade ON UPDATE no action;
  END IF;
END $wallet$;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_wallets_user_id" ON "wallets" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_wallet_transactions_wallet_id" ON "wallet_transactions" USING btree ("wallet_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_wallet_transactions_status" ON "wallet_transactions" USING btree ("status");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_wallet_transactions_created_at" ON "wallet_transactions" USING btree ("created_at");