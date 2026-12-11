CREATE TABLE "app"."income_sharing_settings" (
	"membership_id" uuid PRIMARY KEY NOT NULL,
	"organizer_id" uuid NOT NULL,
	"visibility" text DEFAULT 'proportion' NOT NULL,
	"consent_accepted_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "income_sharing_settings_visibility_valid" CHECK ("app"."income_sharing_settings"."visibility" in ('proportion', 'amount'))
);
--> statement-breakpoint
CREATE TABLE "app"."monthly_income" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organizer_id" uuid NOT NULL,
	"membership_id" uuid NOT NULL,
	"month" text NOT NULL,
	"amount_cents" integer NOT NULL,
	"reported_at" timestamp(6) with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp(6) with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "monthly_income_membership_month_key" UNIQUE("membership_id","month"),
	CONSTRAINT "monthly_income_month_format" CHECK ("app"."monthly_income"."month" ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
	CONSTRAINT "monthly_income_amount_cents_range" CHECK ("app"."monthly_income"."amount_cents" between 1 and 999999999)
);
--> statement-breakpoint
CREATE TABLE "app"."split_snapshot" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organizer_id" uuid NOT NULL,
	"month" text NOT NULL,
	"split_total_cents" bigint NOT NULL,
	"frozen_at" timestamp with time zone DEFAULT now() NOT NULL,
	"reason_membership_id" uuid NOT NULL,
	"reason" text NOT NULL,
	CONSTRAINT "split_snapshot_month_format" CHECK ("app"."split_snapshot"."month" ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
	CONSTRAINT "split_snapshot_total_non_negative" CHECK ("app"."split_snapshot"."split_total_cents" >= 0),
	CONSTRAINT "split_snapshot_reason_valid" CHECK ("app"."split_snapshot"."reason" in ('left', 'removed', 'account-deleted', 'consent-withdrawn'))
);
--> statement-breakpoint
CREATE TABLE "app"."split_snapshot_share" (
	"snapshot_id" uuid NOT NULL,
	"membership_id" uuid NOT NULL,
	"proportion_basis_points" integer NOT NULL,
	"share_cents" bigint NOT NULL,
	CONSTRAINT "split_snapshot_share_pkey" PRIMARY KEY("snapshot_id","membership_id"),
	CONSTRAINT "split_snapshot_share_proportion_range" CHECK ("app"."split_snapshot_share"."proportion_basis_points" between 0 and 10000),
	CONSTRAINT "split_snapshot_share_non_negative" CHECK ("app"."split_snapshot_share"."share_cents" >= 0)
);
--> statement-breakpoint
ALTER TABLE "app"."installment_purchase" ADD COLUMN "split_mode" text;--> statement-breakpoint
ALTER TABLE "app"."recurring_series" ADD COLUMN "split_mode" text;--> statement-breakpoint
ALTER TABLE "app"."transaction" ADD COLUMN "split_mode" text;--> statement-breakpoint
ALTER TABLE "app"."income_sharing_settings" ADD CONSTRAINT "income_sharing_settings_organizer_id_organizer_id_fk" FOREIGN KEY ("organizer_id") REFERENCES "app"."organizer"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."income_sharing_settings" ADD CONSTRAINT "income_sharing_settings_membership_same_organizer_fk" FOREIGN KEY ("organizer_id","membership_id") REFERENCES "app"."membership"("organizer_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."monthly_income" ADD CONSTRAINT "monthly_income_organizer_id_organizer_id_fk" FOREIGN KEY ("organizer_id") REFERENCES "app"."organizer"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."monthly_income" ADD CONSTRAINT "monthly_income_membership_same_organizer_fk" FOREIGN KEY ("organizer_id","membership_id") REFERENCES "app"."membership"("organizer_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."split_snapshot" ADD CONSTRAINT "split_snapshot_organizer_id_organizer_id_fk" FOREIGN KEY ("organizer_id") REFERENCES "app"."organizer"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."split_snapshot" ADD CONSTRAINT "split_snapshot_reason_same_organizer_fk" FOREIGN KEY ("organizer_id","reason_membership_id") REFERENCES "app"."membership"("organizer_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."split_snapshot_share" ADD CONSTRAINT "split_snapshot_share_snapshot_id_split_snapshot_id_fk" FOREIGN KEY ("snapshot_id") REFERENCES "app"."split_snapshot"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."split_snapshot_share" ADD CONSTRAINT "split_snapshot_share_membership_id_membership_id_fk" FOREIGN KEY ("membership_id") REFERENCES "app"."membership"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "income_sharing_settings_organizer_idx" ON "app"."income_sharing_settings" USING btree ("organizer_id");--> statement-breakpoint
CREATE INDEX "monthly_income_organizer_month_idx" ON "app"."monthly_income" USING btree ("organizer_id","month");--> statement-breakpoint
CREATE UNIQUE INDEX "split_snapshot_organizer_month_key" ON "app"."split_snapshot" USING btree ("organizer_id","month");--> statement-breakpoint
ALTER TABLE "app"."installment_purchase" ADD CONSTRAINT "installment_purchase_split_mode_valid" CHECK ("app"."installment_purchase"."split_mode" is null or "app"."installment_purchase"."split_mode" in ('split', 'individual'));--> statement-breakpoint
ALTER TABLE "app"."recurring_series" ADD CONSTRAINT "recurring_series_split_mode_valid" CHECK ("app"."recurring_series"."split_mode" is null or ("app"."recurring_series"."split_mode" in ('split', 'individual') and "app"."recurring_series"."kind" = 'expense'));--> statement-breakpoint
ALTER TABLE "app"."transaction" ADD CONSTRAINT "transaction_split_mode_valid" CHECK ("app"."transaction"."split_mode" is null or ("app"."transaction"."split_mode" in ('split', 'individual') and "app"."transaction"."kind" = 'expense'));