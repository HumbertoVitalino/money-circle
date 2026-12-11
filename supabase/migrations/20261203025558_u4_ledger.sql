CREATE TABLE "app"."card" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"person_id" uuid NOT NULL,
	"name" text NOT NULL,
	"closing_day" integer NOT NULL,
	"archived_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "card_name_length" CHECK (char_length("app"."card"."name") between 1 and 40 and "app"."card"."name" = btrim("app"."card"."name")),
	CONSTRAINT "card_closing_day_range" CHECK ("app"."card"."closing_day" between 1 and 31)
);
--> statement-breakpoint
CREATE TABLE "app"."installment_purchase" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organizer_id" uuid NOT NULL,
	"kind" text DEFAULT 'expense' NOT NULL,
	"total_amount_cents" integer NOT NULL,
	"installment_count" integer NOT NULL,
	"card_id" uuid,
	"purchased_on" date NOT NULL,
	"first_installment_month" text NOT NULL,
	"category_id" uuid NOT NULL,
	"description" text,
	"author_membership_id" uuid NOT NULL,
	"closing_day_used" integer NOT NULL,
	"idempotency_key" uuid NOT NULL,
	"created_at" timestamp(6) with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "installment_purchase_organizer_id_id_key" UNIQUE("organizer_id","id"),
	CONSTRAINT "installment_purchase_author_idempotency_key" UNIQUE("author_membership_id","idempotency_key"),
	CONSTRAINT "installment_purchase_kind_expense" CHECK ("app"."installment_purchase"."kind" = 'expense'),
	CONSTRAINT "installment_purchase_count_range" CHECK ("app"."installment_purchase"."installment_count" between 2 and 24),
	CONSTRAINT "installment_purchase_total_range" CHECK ("app"."installment_purchase"."total_amount_cents" >= "app"."installment_purchase"."installment_count" and "app"."installment_purchase"."total_amount_cents" <= 999999999),
	CONSTRAINT "installment_purchase_closing_day_range" CHECK ("app"."installment_purchase"."closing_day_used" between 1 and 31),
	CONSTRAINT "installment_purchase_description_length" CHECK ("app"."installment_purchase"."description" is null or char_length("app"."installment_purchase"."description") <= 140),
	CONSTRAINT "installment_purchase_month_format" CHECK ("app"."installment_purchase"."first_installment_month" ~ '^[0-9]{4}-(0[1-9]|1[0-2])$')
);
--> statement-breakpoint
CREATE TABLE "app"."recurring_series" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organizer_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"amount_cents" integer NOT NULL,
	"category_id" uuid NOT NULL,
	"description" text,
	"day_of_month" integer NOT NULL,
	"start_month" text NOT NULL,
	"end_month" text,
	"last_materialized_month" text NOT NULL,
	"author_membership_id" uuid NOT NULL,
	"idempotency_key" uuid,
	"created_at" timestamp(6) with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "recurring_series_organizer_id_id_key" UNIQUE("organizer_id","id"),
	CONSTRAINT "recurring_series_author_idempotency_key" UNIQUE("author_membership_id","idempotency_key"),
	CONSTRAINT "recurring_series_kind_valid" CHECK ("app"."recurring_series"."kind" in ('expense', 'income')),
	CONSTRAINT "recurring_series_amount_cents_range" CHECK ("app"."recurring_series"."amount_cents" between 1 and 999999999),
	CONSTRAINT "recurring_series_description_length" CHECK ("app"."recurring_series"."description" is null or char_length("app"."recurring_series"."description") <= 140),
	CONSTRAINT "recurring_series_day_range" CHECK ("app"."recurring_series"."day_of_month" between 1 and 31),
	CONSTRAINT "recurring_series_month_format" CHECK ("app"."recurring_series"."start_month" ~ '^[0-9]{4}-(0[1-9]|1[0-2])$' and "app"."recurring_series"."last_materialized_month" ~ '^[0-9]{4}-(0[1-9]|1[0-2])$' and ("app"."recurring_series"."end_month" is null or "app"."recurring_series"."end_month" ~ '^[0-9]{4}-(0[1-9]|1[0-2])$')),
	CONSTRAINT "recurring_series_end_after_start" CHECK ("app"."recurring_series"."end_month" is null or "app"."recurring_series"."end_month" > "app"."recurring_series"."start_month")
);
--> statement-breakpoint
ALTER TABLE "app"."transaction" ALTER COLUMN "idempotency_key" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "app"."transaction" ADD COLUMN "recurring_series_id" uuid;--> statement-breakpoint
ALTER TABLE "app"."transaction" ADD COLUMN "occurrence_month" text;--> statement-breakpoint
ALTER TABLE "app"."transaction" ADD COLUMN "installment_purchase_id" uuid;--> statement-breakpoint
ALTER TABLE "app"."transaction" ADD COLUMN "installment_number" integer;--> statement-breakpoint
ALTER TABLE "app"."card" ADD CONSTRAINT "card_person_id_user_profile_person_id_fk" FOREIGN KEY ("person_id") REFERENCES "app"."user_profile"("person_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."installment_purchase" ADD CONSTRAINT "installment_purchase_organizer_id_organizer_id_fk" FOREIGN KEY ("organizer_id") REFERENCES "app"."organizer"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."installment_purchase" ADD CONSTRAINT "installment_purchase_card_id_card_id_fk" FOREIGN KEY ("card_id") REFERENCES "app"."card"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."installment_purchase" ADD CONSTRAINT "installment_purchase_category_same_organizer_fk" FOREIGN KEY ("organizer_id","category_id","kind") REFERENCES "app"."category"("organizer_id","id","kind") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."installment_purchase" ADD CONSTRAINT "installment_purchase_author_same_organizer_fk" FOREIGN KEY ("organizer_id","author_membership_id") REFERENCES "app"."membership"("organizer_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."recurring_series" ADD CONSTRAINT "recurring_series_organizer_id_organizer_id_fk" FOREIGN KEY ("organizer_id") REFERENCES "app"."organizer"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."recurring_series" ADD CONSTRAINT "recurring_series_category_same_organizer_fk" FOREIGN KEY ("organizer_id","category_id","kind") REFERENCES "app"."category"("organizer_id","id","kind") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."recurring_series" ADD CONSTRAINT "recurring_series_author_same_organizer_fk" FOREIGN KEY ("organizer_id","author_membership_id") REFERENCES "app"."membership"("organizer_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "card_person_idx" ON "app"."card" USING btree ("person_id");--> statement-breakpoint
CREATE INDEX "installment_purchase_organizer_idx" ON "app"."installment_purchase" USING btree ("organizer_id");--> statement-breakpoint
CREATE INDEX "installment_purchase_card_idx" ON "app"."installment_purchase" USING btree ("card_id");--> statement-breakpoint
CREATE INDEX "recurring_series_organizer_last_idx" ON "app"."recurring_series" USING btree ("organizer_id","last_materialized_month");--> statement-breakpoint
ALTER TABLE "app"."transaction" ADD CONSTRAINT "transaction_series_same_organizer_fk" FOREIGN KEY ("organizer_id","recurring_series_id") REFERENCES "app"."recurring_series"("organizer_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."transaction" ADD CONSTRAINT "transaction_purchase_same_organizer_fk" FOREIGN KEY ("organizer_id","installment_purchase_id") REFERENCES "app"."installment_purchase"("organizer_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."transaction" ADD CONSTRAINT "transaction_series_month_key" UNIQUE("recurring_series_id","occurrence_month");--> statement-breakpoint
ALTER TABLE "app"."transaction" ADD CONSTRAINT "transaction_purchase_number_key" UNIQUE("installment_purchase_id","installment_number");--> statement-breakpoint
ALTER TABLE "app"."transaction" ADD CONSTRAINT "transaction_idempotency_key_required" CHECK ("app"."transaction"."idempotency_key" is not null or "app"."transaction"."recurring_series_id" is not null or "app"."transaction"."installment_purchase_id" is not null);--> statement-breakpoint
ALTER TABLE "app"."transaction" ADD CONSTRAINT "transaction_series_with_month" CHECK (("app"."transaction"."recurring_series_id" is null) = ("app"."transaction"."occurrence_month" is null));--> statement-breakpoint
ALTER TABLE "app"."transaction" ADD CONSTRAINT "transaction_occurrence_month_format" CHECK ("app"."transaction"."occurrence_month" is null or "app"."transaction"."occurrence_month" ~ '^[0-9]{4}-(0[1-9]|1[0-2])$');--> statement-breakpoint
ALTER TABLE "app"."transaction" ADD CONSTRAINT "transaction_purchase_with_number" CHECK (("app"."transaction"."installment_purchase_id" is null) = ("app"."transaction"."installment_number" is null));--> statement-breakpoint
ALTER TABLE "app"."transaction" ADD CONSTRAINT "transaction_not_occurrence_and_installment" CHECK ("app"."transaction"."recurring_series_id" is null or "app"."transaction"."installment_purchase_id" is null);--> statement-breakpoint
ALTER TABLE "app"."transaction" ADD CONSTRAINT "transaction_installment_number_range" CHECK ("app"."transaction"."installment_number" is null or "app"."transaction"."installment_number" between 1 and 24);