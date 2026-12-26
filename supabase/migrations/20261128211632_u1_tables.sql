CREATE SCHEMA "app";
--> statement-breakpoint
CREATE TABLE "app"."category" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organizer_id" uuid NOT NULL,
	"name" text NOT NULL,
	"kind" text NOT NULL,
	"is_default" boolean DEFAULT false NOT NULL,
	"sort_order" integer NOT NULL,
	"archived_at" timestamp with time zone,
	CONSTRAINT "category_organizer_id_id_kind_key" UNIQUE("organizer_id","id","kind"),
	CONSTRAINT "category_kind_valid" CHECK ("app"."category"."kind" in ('expense', 'income')),
	CONSTRAINT "category_name_length" CHECK (char_length("app"."category"."name") between 1 and 40),
	CONSTRAINT "category_sort_order_non_negative" CHECK ("app"."category"."sort_order" >= 0)
);
--> statement-breakpoint
CREATE TABLE "app"."membership" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organizer_id" uuid NOT NULL,
	"person_id" uuid NOT NULL,
	"role" text DEFAULT 'owner' NOT NULL,
	"status" text DEFAULT 'active' NOT NULL,
	"joined_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_used_at" timestamp with time zone,
	CONSTRAINT "membership_organizer_id_id_key" UNIQUE("organizer_id","id"),
	CONSTRAINT "membership_role_valid" CHECK ("app"."membership"."role" in ('owner', 'member')),
	CONSTRAINT "membership_status_valid" CHECK ("app"."membership"."status" in ('active', 'ended'))
);
--> statement-breakpoint
CREATE TABLE "app"."organizer" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text DEFAULT 'Pessoal' NOT NULL,
	"kind" text NOT NULL,
	"personal_owner_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "organizer_personal_owner_id_key" UNIQUE("personal_owner_id"),
	CONSTRAINT "organizer_kind_valid" CHECK ("app"."organizer"."kind" in ('personal', 'shared')),
	CONSTRAINT "organizer_name_length" CHECK (char_length("app"."organizer"."name") between 1 and 60),
	CONSTRAINT "organizer_personal_owner_matches_kind" CHECK (("app"."organizer"."kind" = 'personal' and "app"."organizer"."personal_owner_id" is not null) or ("app"."organizer"."kind" = 'shared' and "app"."organizer"."personal_owner_id" is null))
);
--> statement-breakpoint
CREATE TABLE "app"."transaction" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organizer_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"amount_cents" integer NOT NULL,
	"category_id" uuid NOT NULL,
	"occurred_on" date NOT NULL,
	"description" text,
	"author_membership_id" uuid NOT NULL,
	"idempotency_key" uuid NOT NULL,
	"created_at" timestamp (6) with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "transaction_author_idempotency_key" UNIQUE("author_membership_id","idempotency_key"),
	CONSTRAINT "transaction_kind_valid" CHECK ("app"."transaction"."kind" in ('expense', 'income')),
	CONSTRAINT "transaction_amount_cents_range" CHECK ("app"."transaction"."amount_cents" between 1 and 999999999),
	CONSTRAINT "transaction_description_length" CHECK ("app"."transaction"."description" is null or char_length("app"."transaction"."description") <= 140)
);
--> statement-breakpoint
CREATE TABLE "app"."user_profile" (
	"person_id" uuid PRIMARY KEY NOT NULL,
	"display_name" text NOT NULL,
	"email" text NOT NULL,
	"activated_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "user_profile_email_key" UNIQUE("email"),
	CONSTRAINT "user_profile_display_name_length" CHECK (char_length("app"."user_profile"."display_name") between 1 and 60 and "app"."user_profile"."display_name" = btrim("app"."user_profile"."display_name"))
);
--> statement-breakpoint
ALTER TABLE "app"."category" ADD CONSTRAINT "category_organizer_id_organizer_id_fk" FOREIGN KEY ("organizer_id") REFERENCES "app"."organizer"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."membership" ADD CONSTRAINT "membership_organizer_id_organizer_id_fk" FOREIGN KEY ("organizer_id") REFERENCES "app"."organizer"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."membership" ADD CONSTRAINT "membership_person_id_user_profile_person_id_fk" FOREIGN KEY ("person_id") REFERENCES "app"."user_profile"("person_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."organizer" ADD CONSTRAINT "organizer_personal_owner_id_user_profile_person_id_fk" FOREIGN KEY ("personal_owner_id") REFERENCES "app"."user_profile"("person_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."transaction" ADD CONSTRAINT "transaction_organizer_id_organizer_id_fk" FOREIGN KEY ("organizer_id") REFERENCES "app"."organizer"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."transaction" ADD CONSTRAINT "transaction_category_same_organizer_fk" FOREIGN KEY ("organizer_id","category_id","kind") REFERENCES "app"."category"("organizer_id","id","kind") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."transaction" ADD CONSTRAINT "transaction_author_same_organizer_fk" FOREIGN KEY ("organizer_id","author_membership_id") REFERENCES "app"."membership"("organizer_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."user_profile" ADD CONSTRAINT "user_profile_person_id_users_id_fk" FOREIGN KEY ("person_id") REFERENCES "auth"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "category_normalized_name_key" ON "app"."category" USING btree ("organizer_id","kind",lower(translate("name", 'áàâãäéèêëíìîïóòôõöúùûüçñÁÀÂÃÄÉÈÊËÍÌÎÏÓÒÔÕÖÚÙÛÜÇÑ', 'aaaaaeeeeiiiiooooouuuucnAAAAAEEEEIIIIOOOOOUUUUCN')));--> statement-breakpoint
CREATE INDEX "category_organizer_kind_sort_idx" ON "app"."category" USING btree ("organizer_id","kind","sort_order");--> statement-breakpoint
CREATE UNIQUE INDEX "membership_one_active_per_person" ON "app"."membership" USING btree ("organizer_id","person_id") WHERE "app"."membership"."status" = 'active';--> statement-breakpoint
CREATE INDEX "membership_person_status_idx" ON "app"."membership" USING btree ("person_id","status");--> statement-breakpoint
CREATE INDEX "membership_organizer_status_idx" ON "app"."membership" USING btree ("organizer_id","status");--> statement-breakpoint
CREATE INDEX "transaction_organizer_list_idx" ON "app"."transaction" USING btree ("organizer_id","occurred_on" DESC NULLS LAST,"created_at" DESC NULLS LAST,"id" DESC NULLS LAST);