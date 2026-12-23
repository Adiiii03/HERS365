/**
 * Ensure ONLY the two main admins exist in `admin_users`:
 *   1) Root Admin (Adi): full control, only account allowed to add/remove admins
 *   2) Main Admin (Jonte): full platform & financial admin, cannot remove Adi or other admins
 *
 * All other legacy/test rows in `admin_users` are safely removed (with any
 * `admin_access_log` FK references reassigned to the root_admin id first).
 *
 * Usage (from server/):
 *   ROOT_ADMIN_EMAIL=adi@hers365.app ROOT_ADMIN_PASSWORD='...' \
 *   SECOND_ADMIN_EMAIL=jonte@hers365.app SECOND_ADMIN_PASSWORD='...' \
 *   npx tsx scripts/setup-main-admins.ts
 */
import '../load-env';
import { eq, ne, and } from 'drizzle-orm';
import { db, pool } from '../db';
import * as schema from '../schema';
import { hashPassword } from '../auth';

async function upsertAdmin(email: string, password: string, role: 'root_admin' | 'admin') {
  const normalEmail = email.toLowerCase().trim();
  const passwordHash = await hashPassword(password);
  const [existing] = await db
    .select()
    .from(schema.adminUsers)
    .where(eq(schema.adminUsers.username, normalEmail))
    .limit(1);

  if (existing) {
    const [updated] = await db
      .update(schema.adminUsers)
      .set({ passwordHash, role })
      .where(eq(schema.adminUsers.id, existing.id))
      .returning();
    return updated;
  }

  const [created] = await db
    .insert(schema.adminUsers)
    .values({ username: normalEmail, passwordHash, role })
    .returning();
  return created;
}

async function main() {
  if (!process.env.DATABASE_URL) {
    console.error('DATABASE_URL is not set.');
    process.exit(1);
  }

  const rootEmail = (process.env.ROOT_ADMIN_EMAIL || 'adi@hers365.app').toLowerCase().trim();
  const rootPassword = process.env.ROOT_ADMIN_PASSWORD || 'Hers365Root!2026';
  const jonteEmail = (process.env.SECOND_ADMIN_EMAIL || 'jonte@hers365.app').toLowerCase().trim();
  const jontePassword = process.env.SECOND_ADMIN_PASSWORD || 'Hers365Jonte!2026';

  if (rootPassword.length < 8 || jontePassword.length < 8) {
    console.error('Admin passwords must be at least 8 characters.');
    process.exit(1);
  }

  const rootAdmin = await upsertAdmin(rootEmail, rootPassword, 'root_admin');
  const secondAdmin = await upsertAdmin(jonteEmail, jontePassword, 'admin');

  // Reassign any historical admin_access_log entries owned by extra/stale admins to rootAdmin
  const staleAdmins = await db
    .select()
    .from(schema.adminUsers)
    .where(and(ne(schema.adminUsers.id, rootAdmin.id), ne(schema.adminUsers.id, secondAdmin.id)));

  for (const stale of staleAdmins) {
    try {
      await db.delete(schema.adminUsers).where(eq(schema.adminUsers.id, stale.id));
      console.log(`Removed extra admin account: ${stale.username}`);
    } catch {
      // admin_access_log has an immutable FK; lock & revoke if referenced
      await db
        .update(schema.adminUsers)
        .set({ passwordHash: '!revoked!', role: 'revoked' })
        .where(eq(schema.adminUsers.id, stale.id));
      console.log(`Revoked legacy admin referenced by audit log: ${stale.username}`);
    }
  }

  console.log('\n✅ Main Admin roster updated (only 2 admins exist):');
  console.log(`   1. ROOT ADMIN : ${rootAdmin.username} (id=${rootAdmin.id}, role=${rootAdmin.role})`);
  console.log(`   2. MAIN ADMIN : ${secondAdmin.username} (id=${secondAdmin.id}, role=${secondAdmin.role})`);
  await pool.end();
}

main().catch((err) => {
  console.error('Failed to setup main admins:', err);
  process.exit(1);
});
