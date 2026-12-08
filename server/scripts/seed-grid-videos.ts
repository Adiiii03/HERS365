/**
 * Seed / sync local Grid highlight videos into `player_highlights` and `posts`.
 *
 * Usage:
 *   1. Drop `.mp4`, `.mov`, or `.webm` files into `client/public/grid-videos/`
 *      (for example Jonte's retro highlight & 5-10-5 drill clips).
 *   2. Run from `server/`:
 *        npx tsx scripts/seed-grid-videos.ts
 *
 * Idempotent: skips any file already present in `player_highlights` or `posts`
 * by `videoUrl` / `mediaUrl`.
 */
import '../load-env';
import fs from 'fs';
import path from 'path';
import { eq } from 'drizzle-orm';
import { db } from '../db';
import * as schema from '../schema';

const VIDEO_EXTS = new Set(['.mp4', '.mov', '.webm', '.m4v']);

function humanizeTitle(filename: string): string {
  const base = path.basename(filename, path.extname(filename));
  return base
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim() || 'Highlight Clip';
}

async function run() {
  const videoDir = path.resolve(process.cwd(), '..', 'client', 'public', 'grid-videos');
  if (!fs.existsSync(videoDir)) {
    console.log(`Directory not found: ${videoDir}`);
    console.log('Create client/public/grid-videos/ and copy .mp4/.mov/.webm videos there first.');
    process.exit(0);
  }

  const files = fs
    .readdirSync(videoDir)
    .filter((f) => VIDEO_EXTS.has(path.extname(f).toLowerCase()))
    .sort();

  if (files.length === 0) {
    console.log(`No video files found in ${videoDir}`);
    process.exit(0);
  }

  const players = await db
    .select({ id: schema.players.id, name: schema.players.name })
    .from(schema.players)
    .where(eq(schema.players.status, 'active'));

  if (players.length === 0) {
    console.error('No active athletes found in database. Seed athletes first.');
    process.exit(1);
  }

  let addedHighlights = 0;
  let addedPosts = 0;

  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    const url = `/grid-videos/${encodeURIComponent(file)}`;
    const title = humanizeTitle(file);
    const athlete = players[i % players.length];
    const category = /5[-_\s]*10[-_\s]*5|drill|combine/i.test(file) ? 'combine' : 'highlight';

    const [existingHighlight] = await db
      .select({ id: schema.playerHighlights.id })
      .from(schema.playerHighlights)
      .where(eq(schema.playerHighlights.videoUrl, url))
      .limit(1);

    if (!existingHighlight) {
      await db.insert(schema.playerHighlights).values({
        playerId: athlete.id,
        videoUrl: url,
        title,
        description: `${athlete.name} — ${title}`,
        category,
        season: String(new Date().getFullYear()),
      });
      addedHighlights++;
    }

    const [existingPost] = await db
      .select({ id: schema.posts.id })
      .from(schema.posts)
      .where(eq(schema.posts.mediaUrl, url))
      .limit(1);

    if (!existingPost) {
      await db.insert(schema.posts).values({
        playerId: athlete.id,
        content: `${title} #HERS365 #GridDrop`,
        mediaUrl: url,
        mediaType: 'video',
        category: category === 'combine' ? 'combine' : 'game',
        moderationStatus: 'approved',
      });
      addedPosts++;
    }
  }

  console.log(`Processed ${files.length} video(s): +${addedHighlights} player_highlights, +${addedPosts} posts.`);
  process.exit(0);
}

run().catch((err) => {
  console.error('seed-grid-videos failed:', err);
  process.exit(1);
});
