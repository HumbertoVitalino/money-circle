CREATE TABLE "app"."invitation" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organizer_id" uuid NOT NULL,
	"invited_email" text NOT NULL,
	"invited_by_membership_id" uuid NOT NULL,
	"token_hash" text NOT NULL,
	"sent_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "invitation_email_normalized" CHECK (char_length("app"."invitation"."invited_email") between 3 and 254 and "app"."invitation"."invited_email" = lower(btrim("app"."invitation"."invited_email"))),
	CONSTRAINT "invitation_token_hash_format" CHECK ("app"."invitation"."token_hash" ~ '^[0-9a-f]{64}$')
);
--> statement-breakpoint
ALTER TABLE "app"."membership" ALTER COLUMN "person_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "app"."membership" ADD COLUMN "display_name" text;--> statement-breakpoint
ALTER TABLE "app"."membership" ADD COLUMN "ended_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "app"."invitation" ADD CONSTRAINT "invitation_organizer_id_organizer_id_fk" FOREIGN KEY ("organizer_id") REFERENCES "app"."organizer"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."invitation" ADD CONSTRAINT "invitation_inviter_same_organizer_fk" FOREIGN KEY ("organizer_id","invited_by_membership_id") REFERENCES "app"."membership"("organizer_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "invitation_token_hash_key" ON "app"."invitation" USING btree ("token_hash");--> statement-breakpoint
CREATE UNIQUE INDEX "invitation_organizer_email_key" ON "app"."invitation" USING btree ("organizer_id","invited_email");--> statement-breakpoint
CREATE INDEX "invitation_invited_email_idx" ON "app"."invitation" USING btree ("invited_email");--> statement-breakpoint
CREATE INDEX "membership_organizer_active_joined_idx" ON "app"."membership" USING btree ("organizer_id","joined_at") WHERE "app"."membership"."status" = 'active';