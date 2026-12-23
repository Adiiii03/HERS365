/**
 * Seed / upsert all updated women's collegiate flag football varsity programs
 * (`teams` + `program_details`) and collegiate `scholarships`.
 * Safe to re-run — updates division/conference/state/scholarship metadata on match.
 *
 * Usage (from server/): npx tsx scripts/seed-programs.ts
 */
import '../load-env';
import { eq } from 'drizzle-orm';
import { db, pool } from '../db';
import * as schema from '../schema';

const SCHOOLS = [
  { name: 'Alabama State University', website: 'https://bamastatesports.com/sports/womens-flag-football/roster', division: 'NCAA DI', conference: 'Independent', city: 'Montgomery', state: 'AL', hasScholarships: true },
  { name: 'Long Island University (LIU)', website: 'https://liuathletics.com/sports/womens-flag-football', division: 'NCAA DI', conference: 'ECAC', city: 'Brookville', state: 'NY', hasScholarships: true },
  { name: 'Mercyhurst University', website: 'https://hurstathletics.com/sports/womens-flag-football', division: 'NCAA DI', conference: 'ECAC', city: 'Erie', state: 'PA', hasScholarships: true },
  { name: "Mount St. Mary's University", website: 'https://mountathletics.com/sports/womens-flag-football', division: 'NCAA DI', conference: 'ECAC', city: 'Emmitsburg', state: 'MD', hasScholarships: true },
  { name: 'University of Nebraska-Lincoln', website: 'https://huskers.com', division: 'NCAA DI', conference: 'Independent', city: 'Lincoln', state: 'NE', hasScholarships: true },
  { name: 'Eastern Michigan University', website: 'https://emueagles.com', division: 'NCAA DI', conference: 'Independent', city: 'Ypsilanti', state: 'MI', hasScholarships: true },
  { name: 'Delaware State University', website: 'https://dsuhornets.com', division: 'NCAA DI', conference: 'ECAC', city: 'Dover', state: 'DE', hasScholarships: true },
  { name: 'Lindenwood University', website: 'https://lindenwood.edu/athletics/sports/womens-flag-football', division: 'NCAA DI', conference: 'Ohio Valley', city: 'St. Charles', state: 'MO', hasScholarships: true },
  { name: 'Wingate University', website: 'https://wingatebulldogs.com/sports/womens-flag-football', division: 'NCAA DII', conference: 'Conference Carolinas', city: 'Wingate', state: 'NC', hasScholarships: true },
  { name: 'Chowan University', website: 'https://gocuhawks.com', division: 'NCAA DII', conference: 'Conference Carolinas', city: 'Murfreesboro', state: 'NC', hasScholarships: true },
  { name: 'University of Mount Olive', website: 'https://umotrojans.com', division: 'NCAA DII', conference: 'Conference Carolinas', city: 'Mount Olive', state: 'NC', hasScholarships: true },
  { name: 'Barton College', website: 'https://bartonbulldogs.com', division: 'NCAA DII', conference: 'Conference Carolinas', city: 'Wilson', state: 'NC', hasScholarships: true },
  { name: 'Emmanuel University', website: 'https://goeulions.com', division: 'NCAA DII', conference: 'Conference Carolinas', city: 'Franklin Springs', state: 'GA', hasScholarships: true },
  { name: 'King University', website: 'https://kingtornado.com', division: 'NCAA DII', conference: 'Conference Carolinas', city: 'Bristol', state: 'TN', hasScholarships: true },
  { name: 'Lees-McRae College', website: 'https://lmcbobcats.com', division: 'NCAA DII', conference: 'Conference Carolinas', city: 'Banner Elk', state: 'NC', hasScholarships: true },
  { name: 'Mars Hill University', website: 'https://marshilllions.com', division: 'NCAA DII', conference: 'Conference Carolinas', city: 'Mars Hill', state: 'NC', hasScholarships: true },
  { name: 'Newberry College', website: 'https://newberrywolves.com', division: 'NCAA DII', conference: 'Conference Carolinas', city: 'Newberry', state: 'SC', hasScholarships: true },
  { name: 'Erskine College', website: 'https://erskinesports.com', division: 'NCAA DII', conference: 'Conference Carolinas', city: 'Due West', state: 'SC', hasScholarships: true },
  { name: 'Ferrum College', website: 'https://ferrumpanthers.com/sports/flag-football/stats', division: 'NCAA DII', conference: 'Conference Carolinas', city: 'Ferrum', state: 'VA', hasScholarships: true },
  { name: 'Chestnut Hill College', website: 'https://griffinathletics.com/sports/womens-flag-football/roster', division: 'NCAA DII', conference: 'Atlantic East', city: 'Philadelphia', state: 'PA', hasScholarships: true },
  { name: 'Ottawa University', website: 'https://ottawabraves.com/sports/womens-flag-football', division: 'NAIA', conference: 'KCAC', city: 'Ottawa', state: 'KS', hasScholarships: true },
  { name: 'Keiser University', website: 'https://kuseahawks.com/sports/flag-football/stats', division: 'NAIA', conference: 'Sun Conference', city: 'West Palm Beach', state: 'FL', hasScholarships: true },
  { name: 'St. Thomas University', website: 'https://stubobcats.com/sports/womens-flag-football/stats', division: 'NAIA', conference: 'Sun Conference', city: 'Miami Gardens', state: 'FL', hasScholarships: true },
  { name: 'Warner University', website: 'https://warnerroyals.com/sports/womens-flag-football', division: 'NAIA', conference: 'Sun Conference', city: 'Lake Wales', state: 'FL', hasScholarships: true },
  { name: 'Webber International University', website: 'https://webberathletics.com/sports/womens-flag-football', division: 'NAIA', conference: 'Sun Conference', city: 'Babson Park', state: 'FL', hasScholarships: true },
  { name: 'Southeastern University', website: 'https://fire.seu.edu', division: 'NAIA', conference: 'Sun Conference', city: 'Lakeland', state: 'FL', hasScholarships: true },
  { name: 'Florida Memorial University', website: 'https://fmuathletics.com', division: 'NAIA', conference: 'Sun Conference', city: 'Miami Gardens', state: 'FL', hasScholarships: true },
  { name: 'Ave Maria University', website: 'https://avemariagyrenes.com', division: 'NAIA', conference: 'Sun Conference', city: 'Ave Maria', state: 'FL', hasScholarships: true },
  { name: 'SCAD Savannah', website: 'https://savannah.scadathletics.com', division: 'NAIA', conference: 'Sun Conference', city: 'Savannah', state: 'GA', hasScholarships: true },
  { name: 'Thomas University', website: 'https://tunighthawks.com', division: 'NAIA', conference: 'Sun Conference', city: 'Thomasville', state: 'GA', hasScholarships: true },
  { name: 'Reinhardt University', website: 'https://reinhardteagles.com', division: 'NAIA', conference: 'Sun Conference', city: 'Waleska', state: 'GA', hasScholarships: true },
  { name: 'Life University', website: 'https://liferunningeagles.com', division: 'NAIA', conference: 'Sun Conference', city: 'Marietta', state: 'GA', hasScholarships: true },
  { name: 'Point University', website: 'https://pointskyhawks.com', division: 'NAIA', conference: 'Sun Conference', city: 'West Point', state: 'GA', hasScholarships: true },
  { name: 'Kansas Wesleyan University', website: 'https://kwucoyotes.com/sports/flag-football/roster', division: 'NAIA', conference: 'KCAC', city: 'Salina', state: 'KS', hasScholarships: true },
  { name: 'Baker University', website: 'https://www.bakerwildcats.com/sports/flagfball/2025-26/roster', division: 'NAIA', conference: 'KCAC', city: 'Baldwin City', state: 'KS', hasScholarships: true },
  { name: 'Midland University', website: 'https://midlandathletics.com', division: 'NAIA', conference: 'KCAC', city: 'Fremont', state: 'NE', hasScholarships: true },
  { name: 'Milligan University', website: 'https://milliganbuffs.com/sports/womens-flag-football/roster', division: 'NAIA', conference: 'Sun Conference', city: 'Milligan', state: 'TN', hasScholarships: true },
  { name: 'Cumberland University', website: 'https://gocumberlandathletics.com/sports/womens-flag-football/stats/', division: 'NAIA', conference: 'Mid-South', city: 'Lebanon', state: 'TN', hasScholarships: true },
  { name: 'Lindsey Wilson College', website: 'https://lindseyathletics.com/sports/flag-football/roster', division: 'NAIA', conference: 'Mid-South', city: 'Columbia', state: 'KY', hasScholarships: true },
  { name: 'Graceland University', website: 'https://gujackets.com', division: 'NAIA', conference: 'KCAC', city: 'Lamoni', state: 'IA', hasScholarships: true },
  { name: 'William Woods University', website: 'https://wwuowls.com', division: 'NAIA', conference: 'KCAC', city: 'Fulton', state: 'MO', hasScholarships: true },
  { name: 'Cottey College', website: 'https://cotteycomets.com', division: 'NAIA', conference: 'KCAC', city: 'Nevada', state: 'MO', hasScholarships: true },
  { name: 'Shorter University', website: 'https://shorterathletics.com/sports/womens-flag-football', division: 'NAIA', conference: 'SSAC', city: 'Rome', state: 'GA', hasScholarships: true },
  { name: 'Benedictine College', website: 'https://ravenssports.com/sports/womens-flag-football', division: 'NAIA', conference: 'HAAC', city: 'Atchison', state: 'KS', hasScholarships: true },
  { name: 'Bethel College', website: 'https://bethelthreshers.com', division: 'NAIA', conference: 'KCAC', city: 'North Newton', state: 'KS', hasScholarships: true },
  { name: 'Marymount University', website: 'https://marymountsaints.com', division: 'NCAA DIII', conference: 'Atlantic East', city: 'Arlington', state: 'VA', hasScholarships: false },
  { name: 'Immaculata University', website: 'https://gomightymacs.com', division: 'NCAA DIII', conference: 'Atlantic East', city: 'Immaculata', state: 'PA', hasScholarships: false },
  { name: 'SUNY Brockport', website: 'https://gobrockport.com/sports/womens-flag-football/stats', division: 'NCAA DIII', conference: 'Empire 8', city: 'Brockport', state: 'NY', hasScholarships: false },
  { name: 'SUNY Geneseo', website: 'https://geneseoknights.com', division: 'NCAA DIII', conference: 'Empire 8', city: 'Geneseo', state: 'NY', hasScholarships: false },
  { name: 'St. John Fisher University', website: 'https://sjfathletics.com', division: 'NCAA DIII', conference: 'Empire 8', city: 'Rochester', state: 'NY', hasScholarships: false },
  { name: 'Elmira College', website: 'https://athletics.elmira.edu', division: 'NCAA DIII', conference: 'Empire 8', city: 'Elmira', state: 'NY', hasScholarships: false },
  { name: 'North Park University', website: 'https://athletics.northpark.edu/sports/womens-flag-football/roster', division: 'NCAA DIII', conference: 'Independent', city: 'Chicago', state: 'IL', hasScholarships: false },
  { name: 'Hardin-Simmons University', website: 'https://hsuathletics.com/sports/womens-flag-football', division: 'NCAA DIII', conference: 'Independent', city: 'Abilene', state: 'TX', hasScholarships: false },
  { name: 'Florida Gateway College', website: 'https://fgctimberwolves.com', division: 'NJCAA', conference: 'FCSAA', city: 'Lake City', state: 'FL', hasScholarships: true },
  { name: 'Daytona State College', website: 'https://dscfalcons.com', division: 'NJCAA', conference: 'FCSAA', city: 'Daytona Beach', state: 'FL', hasScholarships: true },
  { name: 'Wallace State Community College', website: 'https://athletics.wallacestate.edu', division: 'NJCAA', conference: 'ACCC', city: 'Hanceville', state: 'AL', hasScholarships: true },
  { name: 'Calhoun Community College', website: 'https://calhounwarhawks.com', division: 'NJCAA', conference: 'ACCC', city: 'Tanner', state: 'AL', hasScholarships: true },
  { name: 'Dallas College Brookhaven', website: 'https://brookhavenbears.com', division: 'NJCAA', conference: 'DAC', city: 'Farmers Branch', state: 'TX', hasScholarships: true },
] as const;

const SCHOLARSHIPS = [
  {
    name: "NAIA Women's Flag Football Athletic Equivalency Award",
    amount: 15000,
    deadline: '2027-04-15',
    requirements: 'Varsity roster signees across 60+ NAIA schools (Sun Conference, KCAC, Mid-South, SSAC). Minimum 2.0 GPA & NAIA Eligibility Center registration.',
    category: 'NAIA Athletic Aid',
    eligibleStates: 'National',
  },
  {
    name: 'NCAA Division I Emerging Sport Flag Football Scholarship',
    amount: 25000,
    deadline: '2027-03-31',
    requirements: "Full or partial NCAA DI equivalency aid at sponsoring institutions (Alabama State, LIU, Mercyhurst, Mount St. Mary's, Nebraska, EMU, Lindenwood).",
    category: 'NCAA D1 Athletic Aid',
    eligibleStates: 'National',
  },
  {
    name: 'Conference Carolinas NCAA DII Flag Football Scholarship',
    amount: 14000,
    deadline: '2027-04-30',
    requirements: 'Athletic and academic stackable aid at Conference Carolinas & Atlantic East DII varsity programs (Wingate, Mount Olive, Chowan, Barton, Chestnut Hill).',
    category: 'NCAA D2 Athletic Aid',
    eligibleStates: 'NC, SC, GA, TN, VA, PA',
  },
  {
    name: 'NJCAA Division I/II Full Tuition & Books Flag Football Grant',
    amount: 8500,
    deadline: '2027-05-15',
    requirements: 'Up to 15 athletic grants per roster at FCSAA (FL), ACCC (AL), and DAC (TX) two-year varsity colleges.',
    category: 'NJCAA Grant',
    eligibleStates: 'FL, AL, TX, KS, IL',
  },
  {
    name: 'NCAA DIII Academic & Leadership Flag Football Merit Award',
    amount: 18000,
    deadline: '2027-03-15',
    requirements: 'Academic & leadership merit packages at Atlantic East & Empire 8 NCAA DIII varsity programs (3.0+ GPA).',
    category: 'Merit Scholarship',
    eligibleStates: 'NY, PA, VA, IL, TX',
  },
  {
    name: 'HERS365 Trailblazer Combine & Showcase Scholarship',
    amount: 2500,
    deadline: '2027-06-01',
    requirements: 'Verified high school seniors (Class of 2027/2028) with a completed HERS365 Combine profile, highlight reel, and guardian verification.',
    category: 'HERS365 Grant',
    eligibleStates: 'National',
  },
];

async function seed() {
  console.log(`Seeding ${SCHOOLS.length} flag football programs...`);
  for (const school of SCHOOLS) {
    const existing = await db.select({ id: schema.teams.id }).from(schema.teams)
      .where(eq(schema.teams.name, school.name)).limit(1);

    let teamId: number;
    if (existing.length > 0) {
      teamId = existing[0].id;
      await db.update(schema.teams).set({
        division: school.division,
        conference: school.conference,
        city: school.city,
        state: school.state,
        type: 'college',
      }).where(eq(schema.teams.id, teamId));
      console.log(`  sync  ${school.name} (id=${teamId})`);
    } else {
      const inserted = await db.insert(schema.teams).values({
        name: school.name,
        division: school.division,
        conference: school.conference,
        city: school.city,
        state: school.state,
        type: 'college',
      }).returning({ id: schema.teams.id });
      teamId = inserted[0].id;
      console.log(`  added ${school.name} (id=${teamId})`);
    }

    const existingDetail = await db.select({ id: schema.programDetails.id }).from(schema.programDetails)
      .where(eq(schema.programDetails.teamId, teamId)).limit(1);
    if (existingDetail.length === 0) {
      await db.insert(schema.programDetails).values({
        teamId,
        websiteUrl: school.website,
        hasScholarships: school.hasScholarships,
      });
    } else {
      await db.update(schema.programDetails).set({
        websiteUrl: school.website,
        hasScholarships: school.hasScholarships,
      }).where(eq(schema.programDetails.teamId, teamId));
    }
  }

  console.log(`Seeding ${SCHOLARSHIPS.length} scholarships...`);
  for (const sch of SCHOLARSHIPS) {
    const existing = await db.select({ id: schema.scholarships.id }).from(schema.scholarships)
      .where(eq(schema.scholarships.name, sch.name)).limit(1);
    if (existing.length === 0) {
      await db.insert(schema.scholarships).values(sch);
      console.log(`  added scholarship: ${sch.name}`);
    } else {
      console.log(`  skip  scholarship: ${sch.name}`);
    }
  }

  console.log('Done!');
  await pool.end();
}

seed().catch(err => { console.error('Seed failed:', err); process.exit(1); });
