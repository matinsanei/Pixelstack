CREATE TABLE "printer_agents" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" varchar(100) NOT NULL,
	"token" text NOT NULL,
	"printer_name" varchar(200),
	"status" varchar(20) DEFAULT 'offline',
	"last_health_at" timestamp,
	"last_seen_ip" varchar(64),
	"created_at" timestamp DEFAULT now(),
	"revoked_at" timestamp,
	CONSTRAINT "printer_agents_token_unique" UNIQUE("token")
);
--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "print_status" varchar(20) DEFAULT 'pending';--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "printed_at" timestamp;--> statement-breakpoint
CREATE INDEX "idx_printer_agents_token" ON "printer_agents" USING btree ("token");--> statement-breakpoint
CREATE INDEX "idx_orders_print_status" ON "orders" USING btree ("print_status");