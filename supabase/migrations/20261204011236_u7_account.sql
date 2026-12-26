CREATE TABLE "app"."account_deletion_log" (
	"person_id" uuid PRIMARY KEY NOT NULL,
	"deleted_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "app"."policy_acceptance" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"person_id" uuid NOT NULL,
	"policy_version" text NOT NULL,
	"terms_version" text NOT NULL,
	"accepted_at" timestamp with time zone NOT NULL,
	"channel" text NOT NULL,
	CONSTRAINT "policy_acceptance_person_versions_key" UNIQUE("person_id","policy_version","terms_version"),
	CONSTRAINT "policy_acceptance_channel_valid" CHECK ("app"."policy_acceptance"."channel" in ('signup-form', 'before-you-start')),
	CONSTRAINT "policy_acceptance_versions_format" CHECK (char_length("app"."policy_acceptance"."policy_version") between 1 and 40 and char_length("app"."policy_acceptance"."terms_version") between 1 and 40)
);
--> statement-breakpoint
CREATE TABLE "app"."recovery_link_use" (
	"token_hash_hmac" text PRIMARY KEY NOT NULL,
	"used_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "recovery_link_use_hmac_format" CHECK ("app"."recovery_link_use"."token_hash_hmac" ~ '^[0-9a-f]{64}$')
);
--> statement-breakpoint
ALTER TABLE "app"."policy_acceptance" ADD CONSTRAINT "policy_acceptance_person_id_user_profile_person_id_fk" FOREIGN KEY ("person_id") REFERENCES "app"."user_profile"("person_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "account_deletion_log_deleted_at_idx" ON "app"."account_deletion_log" USING btree ("deleted_at");--> statement-breakpoint
CREATE INDEX "policy_acceptance_person_accepted_idx" ON "app"."policy_acceptance" USING btree ("person_id","accepted_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "recovery_link_use_used_at_idx" ON "app"."recovery_link_use" USING btree ("used_at");