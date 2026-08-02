ALTER TABLE "carts" ALTER COLUMN "user_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "carts" ADD COLUMN "guest_id" varchar(36);--> statement-breakpoint
CREATE INDEX "idx_carts_guest_id" ON "carts" USING btree ("guest_id");--> statement-breakpoint
ALTER TABLE "carts" ADD CONSTRAINT "carts_guest_id_unique" UNIQUE("guest_id");