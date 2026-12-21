import '../load-env';
import { db } from '../db.js';
import { coaches } from '../schema.js';
import { hashPassword } from '../auth.js';
import { eq } from 'drizzle-orm';

async function main() {
  const email = (process.env.TEST_COACH_EMAIL || 'testcoach@hers365.app').toLowerCase().trim();
  const plainPassword = process.env.TEST_COACH_PASSWORD || 'password123';
  const hashedPassword = await hashPassword(plainPassword);

  const [existing] = await db.select().from(coaches).where(eq(coaches.email, email)).limit(1);

  if (existing) {
    await db
      .update(coaches)
      .set({
        name: 'Test Coach',
        passwordHash: hashedPassword,
        university: 'HERS365 Scouting Demo',
        division: 'NCAA D1',
        verifiedStatus: true,
        verifiedAt: existing.verifiedAt ?? new Date(),
      })
      .where(eq(coaches.id, existing.id));
  } else {
    await db.insert(coaches).values({
      email,
      name: 'Test Coach',
      passwordHash: hashedPassword,
      university: 'HERS365 Scouting Demo',
      division: 'NCAA D1',
      verifiedStatus: true,
      verifiedAt: new Date(),
    });
  }

  console.log(`✅ Verified test coach account ready!`);
  console.log(`Email: ${email}`);
  console.log(`Password: ${plainPassword}`);
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
