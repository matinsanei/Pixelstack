ALTER TABLE "printer_agents" ADD COLUMN "printers" jsonb DEFAULT '[]'::jsonb;--> statement-breakpoint
ALTER TABLE "printer_agents" ADD COLUMN "test_requested_at" timestamp;--> statement-breakpoint
ALTER TABLE "printer_agents" ADD COLUMN "test_ack_at" timestamp;