DROP INDEX "idx_orders_finalizer_scan";--> statement-breakpoint
DROP INDEX "idx_cms_templates_single_active";--> statement-breakpoint
DROP INDEX "idx_cms_presets_single_default";--> statement-breakpoint
DROP INDEX "idx_hub_applications_suspended";--> statement-breakpoint
DROP INDEX "idx_hub_notifications_user";--> statement-breakpoint
DROP INDEX "idx_hub_notifications_unread";--> statement-breakpoint
DROP INDEX "idx_cms_templates_active";--> statement-breakpoint
DROP INDEX "idx_cms_presets_slug";--> statement-breakpoint
DROP INDEX "idx_cms_presets_default";--> statement-breakpoint
ALTER TABLE "hub_notifications" ALTER COLUMN "created_at" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "cms_default_templates" ALTER COLUMN "is_active" SET DEFAULT false;--> statement-breakpoint
ALTER TABLE "cms_theme_presets" ALTER COLUMN "is_default" SET DEFAULT false;--> statement-breakpoint
ALTER TABLE "cms_theme_presets" ALTER COLUMN "is_active" SET DEFAULT true;--> statement-breakpoint
CREATE INDEX "idx_hub_applications_suspended" ON "hub_applications" USING btree ("suspended");--> statement-breakpoint
CREATE INDEX "idx_hub_notifications_user" ON "hub_notifications" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE INDEX "idx_hub_notifications_unread" ON "hub_notifications" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "idx_cms_templates_active" ON "cms_default_templates" USING btree ("is_active");--> statement-breakpoint
CREATE UNIQUE INDEX "idx_cms_presets_slug" ON "cms_theme_presets" USING btree ("slug");--> statement-breakpoint
CREATE INDEX "idx_cms_presets_default" ON "cms_theme_presets" USING btree ("is_default");--> statement-breakpoint
ALTER TABLE "cms_theme_presets" ADD CONSTRAINT "cms_theme_presets_slug_unique" UNIQUE("slug");