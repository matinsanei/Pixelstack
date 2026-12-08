ALTER TABLE "users" DROP CONSTRAINT "users_email_unique";--> statement-breakpoint
ALTER TABLE "users" DROP CONSTRAINT "users_phone_unique";--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_shop_email_unique" UNIQUE("shop_id","email");--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_shop_phone_unique" UNIQUE("shop_id","phone");