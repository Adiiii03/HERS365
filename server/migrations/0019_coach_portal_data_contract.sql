ALTER TABLE "combine_stats" ADD COLUMN "source" text DEFAULT 'self_reported';--> statement-breakpoint
ALTER TABLE "combine_stats" ADD COLUMN "recorded_at" timestamp DEFAULT now();--> statement-breakpoint
ALTER TABLE "combine_stats" ADD COLUMN "verified" boolean DEFAULT false;--> statement-breakpoint
ALTER TABLE "player_highlights" ADD COLUMN "title" text;--> statement-breakpoint
ALTER TABLE "player_highlights" ADD COLUMN "description" text;--> statement-breakpoint
ALTER TABLE "player_highlights" ADD COLUMN "view_count" integer DEFAULT 0;--> statement-breakpoint
ALTER TABLE "player_highlights" ADD COLUMN "like_count" integer DEFAULT 0;