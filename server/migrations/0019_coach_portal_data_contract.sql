-- Migration: coach portal data contract improvements
-- 1. Add 'committed' to coach_prospects tier values (text column, no enum constraint needed)
-- 2. Add 'source' column to combine_stats for measured/projected/self_reported tracking
-- 3. Add view_count and like_count to player_highlights

-- combine_stats: track data provenance per row
ALTER TABLE "combine_stats" ADD COLUMN IF NOT EXISTS "source" text DEFAULT 'self_reported';
--> statement-breakpoint
ALTER TABLE "combine_stats" ADD COLUMN IF NOT EXISTS "recorded_at" timestamp DEFAULT now();
--> statement-breakpoint
ALTER TABLE "combine_stats" ADD COLUMN IF NOT EXISTS "verified" boolean DEFAULT false;
--> statement-breakpoint

-- player_highlights: engagement metrics
ALTER TABLE "player_highlights" ADD COLUMN IF NOT EXISTS "view_count" integer DEFAULT 0;
--> statement-breakpoint
ALTER TABLE "player_highlights" ADD COLUMN IF NOT EXISTS "like_count" integer DEFAULT 0;
--> statement-breakpoint
ALTER TABLE "player_highlights" ADD COLUMN IF NOT EXISTS "title" text;
--> statement-breakpoint
ALTER TABLE "player_highlights" ADD COLUMN IF NOT EXISTS "description" text;
--> statement-breakpoint

-- coach_prospects: no schema change needed for 'committed' since tier is a text
-- column, not a Postgres enum. The Zod validation + UI are the real constraint.
-- This comment documents the intent: tier values are now
-- 'top-target' | 'watching' | 'offered' | 'committed'
