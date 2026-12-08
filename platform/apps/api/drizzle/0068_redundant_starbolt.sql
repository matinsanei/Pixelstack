ALTER TABLE "admin_operations_log" DROP CONSTRAINT "admin_operations_log_admin_id_users_id_fk";
--> statement-breakpoint
ALTER TABLE "encryption_key_rotations" DROP CONSTRAINT "encryption_key_rotations_rotated_by_users_id_fk";
--> statement-breakpoint
ALTER TABLE "admin_operations_log" ALTER COLUMN "admin_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "encryption_key_rotations" ALTER COLUMN "rotated_by" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "admin_operations_log" ADD CONSTRAINT "admin_operations_log_admin_id_users_id_fk" FOREIGN KEY ("admin_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "encryption_key_rotations" ADD CONSTRAINT "encryption_key_rotations_rotated_by_users_id_fk" FOREIGN KEY ("rotated_by") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;