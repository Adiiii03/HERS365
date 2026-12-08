import { pgTable, text, integer, serial, boolean, timestamp, jsonb, doublePrecision } from "drizzle-orm/pg-core";
import { sql } from 'drizzle-orm';

export const players = pgTable('players', {
  id: serial('id').primaryKey(),
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash'),
  name: text('name').notNull(),
  bio: text('bio'),
  position: text('position'),
  age: integer('age'),
  state: text('state'),
  city: text('city'),
  zipCode: text('zip_code'),
  school: text('school'),
  gradYear: integer('grad_year'),
  g5Rating: integer('g5_rating'), // 1-5 stars
  nilPoints: integer('nil_points').default(0),
  xpPoints: integer('xp_points').default(0), // Progression points
  level: integer('level').default(1),
  diamondOverride: boolean('diamond_override').default(false),
  archetype: text('archetype'),
  gpa: text('gpa'),
  sport: text('sport'),
  achievements: text('achievements'),
  collegeOffers: jsonb('college_offers'),
  verificationStatus: text('verification_status').default('unverified'),
  subscriptionTier: text('subscription_tier').default('free'),
  privacySetting: text('privacy_setting').default('public'),
  segment: text('segment').default('high_school'), // youth, high_school, college, elite
  skillTier: text('skill_tier').default('beginner'), // beginner, intermediate, advanced, elite
  heightIn: integer('height_in'),
  weightLbs: integer('weight_lbs'),
  phone: text('phone'),
  isRecreational: boolean('is_recreational').default(false),
  // Date of birth: collected at signup. Drives COPPA / minor / parent-gate logic.
  dob: timestamp('dob'),
  // Optional parent email captured at signup. Used to send a parent-link invite.
  pendingParentEmail: text('pending_parent_email'),
  // Persisted user preferences (notification prefs, theme, language, etc.).
  // Server-backed replacement for localStorage-only toggles.
  preferences: jsonb('preferences').default(sql`'{}'::jsonb`),
  // Custom profile photo. Public URL returned from /api/upload/presign.
  // Falls back to the generated initials avatar when null.
  profileImage: text('profile_image'),
  // Verified when the athlete clicks the link in the sign-up confirmation email.
  // Defaults true so existing users are grandfathered. New registrations set this
  // false explicitly and must verify before appearing in coach search.
  emailVerified: boolean('email_verified').notNull().default(true),
  // Guardian gate: 'pending_guardian' | 'active' | 'deactivated'. New signups fail
  // closed as pending; a DB trigger blocks activation without verified consent.
  status: text('status').notNull().default('pending_guardian'),
  activatedAt: timestamp('activated_at'),
  deactivatedAt: timestamp('deactivated_at'),
  // Opaque token returned to the girl's client so the pending screen can advance
  // without exposing playerId.
  pendingToken: text('pending_token').unique(),
  createdAt: timestamp('created_at').default(sql`now()`),
});

export const teams = pgTable('teams', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  logo: text('logo'),
  state: text('state'),
  city: text('city'),
  conference: text('conference'),
  division: text('division'), // NAIA, NJCAA, NCAA D1, etc.
  wins: integer('wins').default(0),
  losses: integer('losses').default(0),
  titles: integer('titles').default(0),
  rating: integer('rating').default(0),
  tuitionInState: integer('tuition_in_state'),
  tuitionOutState: integer('tuition_out_state'),
  hasApplication: boolean('has_application').default(false),
  hasQuestionnaire: boolean('has_questionnaire').default(false),
  applicationUrl: text('application_url'),
  questionnaireUrl: text('questionnaire_url'),
  socials: jsonb('socials'), // { instagram, twitter, facebook, youtube }
  type: text('type').default('college'), // college, high_school
});

export const leagues = pgTable('leagues', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  state: text('state'),
  city: text('city'),
  format: text('format'),
  ageGroups: text('age_groups'),
  season: text('season'),
  website: text('website'),
  registrationOpen: boolean('registration_open').default(false),
  createdAt: timestamp('created_at').defaultNow(),
});

export const combineStats = pgTable('combine_stats', {
  id: serial('id').primaryKey(),
  playerId: integer('player_id').references(() => players.id),
  season: text('season'),
  fortyDash: text('forty_dash'),
  shuttle: text('shuttle'),
  vertical: text('vertical'),
  broadJump: text('broad_jump'),
  threeCone: text('three_cone'),
  source: text('source').default('self_reported'),
  recordedAt: timestamp('recorded_at').default(sql`now()`),
  verified: boolean('verified').default(false),
});

export const gameStats = pgTable('game_stats', {
  id: serial('id').primaryKey(),
  playerId: integer('player_id').references(() => players.id),
  gameId: integer('game_id'),
  passingAttempts: integer('passing_attempts'),
  passingCompletions: integer('passing_completions'),
  passingYards: integer('passing_yards'),
  passingTds: integer('passing_tds'),
  interceptionsThrown: integer('interceptions_thrown'),
  longestPass: integer('longest_pass'),
  rushingAttempts: integer('rushing_attempts'),
  rushingYards: integer('rushing_yards'),
  rushingTds: integer('rushing_tds'),
  longestRun: integer('longest_run'),
  receptions: integer('receptions'),
  receivingYards: integer('receiving_yards'),
  receivingTds: integer('receiving_tds'),
  longestReception: integer('longest_reception'),
  flagPulls: integer('flag_pulls'),
  interceptionsCaught: integer('interceptions_caught'),
  passBreakups: integer('pass_breakups'),
  defensiveTds: integer('defensive_tds'),
});

export const parentStatSubmissions = pgTable('parent_stat_submissions', {
  id: serial('id').primaryKey(),
  parentId: integer('parent_id').references(() => parents.id),
  playerId: integer('player_id').references(() => players.id),

  athleteEmail: text('athlete_email'),
  athleteName: text('athlete_name').notNull(),
  athleteDob: timestamp('athlete_dob'),
  gradYear: integer('grad_year'),
  position: text('position'),
  state: text('state'),
  division: text('division'),
  school: text('school'),

  season: text('season'),
  passingTds: integer('passing_tds'),
  rushingTds: integer('rushing_tds'),
  receivingTds: integer('receiving_tds'),
  defensiveTds: integer('defensive_tds'),
  sacks: doublePrecision('sacks'),
  flagPulls: integer('flag_pulls'),
  interceptions: integer('interceptions'),
  passingYards: integer('passing_yards'),
  rushingYards: integer('rushing_yards'),
  receivingYards: integer('receiving_yards'),
  hersRating: doublePrecision('hers_rating'),

  fortyYardDash: doublePrecision('forty_yard_dash'),
  verticalJump: doublePrecision('vertical_jump'),
  shuttle5105: doublePrecision('shuttle_5_10_5'),
  broadJump: doublePrecision('broad_jump'),

  maxPrepsUrl: text('max_preps_url'),
  source: text('source').default('parent_portal'),
  notes: text('notes'),
  adminNotes: text('admin_notes'),
  status: text('status').notNull().default('pending'),
  submittedAt: timestamp('submitted_at').default(sql`now()`),
  reviewedAt: timestamp('reviewed_at'),
  reviewedBy: integer('reviewed_by'),
});

export const badges = pgTable('badges', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  description: text('description'),
  icon: text('icon'),
  category: text('category'),
});

export const playerBadges = pgTable('player_badges', {
  id: serial('id').primaryKey(),
  playerId: integer('player_id').references(() => players.id),
  badgeId: integer('badge_id').references(() => badges.id),
  earnedAt: timestamp('earned_at').default(sql`now()`),
});

export const challenges = pgTable('challenges', {
  id: serial('id').primaryKey(),
  title: text('title').notNull(),
  description: text('description'),
  points: integer('points'),
  type: text('type'),
});

export const playerChallenges = pgTable('player_challenges', {
  id: serial('id').primaryKey(),
  playerId: integer('player_id').references(() => players.id),
  challengeId: integer('challenge_id').references(() => challenges.id),
  progress: integer('progress').default(0),
  completed: boolean('completed').default(false),
});

export const posts = pgTable('posts', {
  id: serial('id').primaryKey(),
  playerId: integer('player_id').references(() => players.id),
  content: text('content'),
  mediaUrl: text('media_url'),
  mediaType: text('media_type'),
  category: text('category'), // training, game, combine
  moderationStatus: text('moderation_status').default('pending'), // pending, approved, flagged
  likes: integer('likes').default(0),
  comments: integer('comments').default(0),
  createdAt: timestamp('created_at').default(sql`now()`),
});

export const stories = pgTable('stories', {
  id: serial('id').primaryKey(),
  playerId: integer('player_id').references(() => players.id),
  imageUrl: text('image_url'),
  expiresAt: timestamp('expires_at'),
  createdAt: timestamp('created_at').default(sql`now()`),
});

export const nilActivities = pgTable('nil_activities', {
  id: serial('id').primaryKey(),
  playerId: integer('player_id').references(() => players.id),
  activityType: text('activity_type'),
  pointsEarned: integer('points_earned'),
  createdAt: timestamp('created_at').default(sql`now()`),
});

export const nilOpportunities = pgTable('nil_opportunities', {
  id: serial('id').primaryKey(),
  brandName: text('brand_name'),
  requirements: text('requirements'),
  deliverables: text('deliverables'),
  estimatedEarnings: integer('estimated_earnings'),
});

export const dealApplications = pgTable('deal_applications', {
  id: serial('id').primaryKey(),
  playerId: integer('player_id').references(() => players.id),
  opportunityId: integer('opportunity_id').references(() => nilOpportunities.id),
  status: text('status'),
  aiMatchScore: integer('ai_match_score'),
});

export const dealTasks = pgTable('deal_tasks', {
  id: serial('id').primaryKey(),
  applicationId: integer('application_id').references(() => dealApplications.id),
  taskDescription: text('task_description'),
  completed: boolean('completed').default(false),
});

export const earningsTracking = pgTable('earnings_tracking', {
  id: serial('id').primaryKey(),
  playerId: integer('player_id').references(() => players.id),
  applicationId: integer('application_id').references(() => dealApplications.id),
  amount: integer('amount'),
  status: text('status'),
});

export const teamNilCampaigns = pgTable('team_nil_campaigns', {
  id: serial('id').primaryKey(),
  teamId: integer('team_id').references(() => teams.id),
  campaignName: text('campaign_name'),
  totalPool: integer('total_pool'),
});

export const mentorshipConnections = pgTable('mentorship_connections', {
  id: serial('id').primaryKey(),
  playerId: integer('player_id').references(() => players.id),
  mentorName: text('mentor_name'),
  matchedAt: timestamp('matched_at').default(sql`now()`),
});

export const playerHighlights = pgTable('player_highlights', {
  id: serial('id').primaryKey(),
  playerId: integer('player_id').references(() => players.id),
  videoUrl: text('video_url'),
  thumbnailUrl: text('thumbnail_url'),
  title: text('title'),
  description: text('description'),
  category: text('category'),
  season: text('season'),
  annotations: jsonb('annotations').default([]),
  clipSettings: jsonb('clip_settings'), // { start, end, originalVideoId }
  viewCount: integer('view_count').default(0),
  likeCount: integer('like_count').default(0),
  createdAt: timestamp('created_at').default(sql`now()`),
});

// Background FFmpeg processing jobs
export const videoJobs = pgTable('video_jobs', {
  id: serial('id').primaryKey(),

  playerId: integer('player_id')
    .notNull()
    .references(() => players.id),

  // Permanent S3 keys—not temporary signed URLs
  sourceKey: text('source_key').notNull(),
  outputKey: text('output_key'),
  thumbnailKey: text('thumbnail_key'),


  targetType: text('target_type').notNull(),
  targetId: integer('target_id').notNull(),

  // Expected shape: { start?: number, end?: number }
  clipSettings: jsonb('clip_settings'),

  // pending | processing | completed | failed
  status: text('status').notNull().default('pending'),

  attempts: integer('attempts').notNull().default(0),
  maxAttempts: integer('max_attempts').notNull().default(3),

  error: text('error'),
  lockedAt: timestamp('locked_at'),
  processedAt: timestamp('processed_at'),

  createdAt: timestamp('created_at').notNull().default(sql`now()`),
  updatedAt: timestamp('updated_at').notNull().default(sql`now()`),
});

// Parents table - for parent accounts who can manage their children's profiles and payments
export const parents = pgTable('parents', {
  id: serial('id').primaryKey(),
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  name: text('name').notNull(),
  phone: text('phone'),
  // Persisted parent-side preferences (notification toggles, visibility
  // defaults, etc.). Server-backed replacement for the local useState
  // toggles that lived in ParentHub and ParentDashboard.
  preferences: jsonb('preferences').default(sql`'{}'::jsonb`),
  emailVerified: boolean('email_verified').notNull().default(false),
  phoneVerified: boolean('phone_verified').notNull().default(false),
  phoneE164: text('phone_e164'), // normalized; `phone` stays as display
  createdAt: timestamp('created_at').default(sql`now()`),
});

// Link between parents and their children (athletes)
export const parentChildRelations = pgTable('parent_child_relations', {
  id: serial('id').primaryKey(),
  parentId: integer('parent_id').references(() => parents.id),
  playerId: integer('player_id').references(() => players.id),
  relationship: text('relationship'), // 'mother', 'father', 'guardian', etc.
  isPrimary: boolean('is_primary').default(false),
  status: text('status').notNull().default('pending'), // pending | verified | active | revoked
  consentId: integer('consent_id').references(() => guardianConsents.id),
  verifiedAt: timestamp('verified_at'),
  revokedAt: timestamp('revoked_at'),
  createdAt: timestamp('created_at').default(sql`now()`),
});



// Real backing for ConsentRecord. Rows are never deleted; revocation is an
// UPDATE to revoked_at (enforced by a DB trigger).
export const guardianConsents = pgTable('guardian_consents', {
  id: serial('id').primaryKey(),
  parentId: integer('parent_id').references(() => parents.id),
  playerId: integer('player_id').references(() => players.id),
  consentType: text('consent_type').notNull(),
  framework: text('framework').notNull(),
  consented: boolean('consented').notNull(),
  consentVersion: text('consent_version').notNull(),
  consentText: text('consent_text').notNull(),
  method: text('method'),
  grantedAt: timestamp('granted_at').default(sql`now()`),
  revokedAt: timestamp('revoked_at'),
  expiresAt: timestamp('expires_at'),
  grantedBy: text('granted_by'),
  ipAddress: text('ip_address'),
  userAgent: text('user_agent'),
  withdrawalReason: text('withdrawal_reason'),
  metadata: jsonb('metadata').default(sql`'{}'::jsonb`),
});

// Durable, peppered verification codes — replaces the in memory Maps.
export const guardianVerificationCodes = pgTable('guardian_verification_codes', {
  id: serial('id').primaryKey(),
  parentId: integer('parent_id').references(() => parents.id),
  playerId: integer('player_id').references(() => players.id),
  relationId: integer('relation_id').references(() => parentChildRelations.id),
  channel: text('channel').notNull(), // email | sms
  destination: text('destination').notNull(),
  codeHash: text('code_hash').notNull(), // keyed HMAC over CODE_PEPPER, never plaintext
  linkToken: text('link_token').unique(),
  purpose: text('purpose').notNull(), // link_consent | email_verify | phone_verify | password_reset
  attempts: integer('attempts').notNull().default(0),
  maxAttempts: integer('max_attempts').notNull().default(5),
  expiresAt: timestamp('expires_at').notNull(),
  consumedAt: timestamp('consumed_at'),
  used: boolean('used').notNull().default(false),
  metadata: jsonb('metadata').default(sql`'{}'::jsonb`),
  createdAt: timestamp('created_at').default(sql`now()`),
});

// Tracks the state of a single passwordless login attempt. The girl enters her
// email, a one-time code is issued to her guardian (via issueCode, purpose
// 'login_approval')
export const loginRequests = pgTable('login_requests', {
  id: serial('id').primaryKey(),
  playerId: integer('player_id').references(() => players.id).notNull(),
  parentId: integer('parent_id').references(() => parents.id),
  relationId: integer('relation_id').references(() => parentChildRelations.id),
  verificationCodeId: integer('verification_code_id').references(() => guardianVerificationCodes.id),
  status: text('status').notNull().default('pending'), // pending | approved | denied | expired
  ipAddress: text('ip_address'),
  userAgent: text('user_agent'),
  requestedAt: timestamp('requested_at').notNull().default(sql`now()`),
  approvedAt: timestamp('approved_at'),
  expiresAt: timestamp('expires_at').notNull(),
});

// Append only, tamper evident (row_hash chains over prev_hash). Never UPDATE or
// DELETE — enforced by DB trigger + REVOKE in migration 0009.
export const consentAuditLog = pgTable('consent_audit_log', {
  id: serial('id').primaryKey(),
  consentId: integer('consent_id').references(() => guardianConsents.id),
  parentId: integer('parent_id'),
  playerId: integer('player_id'),
  action: text('action').notNull(),
  actorType: text('actor_type'),
  actorId: integer('actor_id'),
  ipAddress: text('ip_address'),
  userAgent: text('user_agent'),
  detail: jsonb('detail').default(sql`'{}'::jsonb`),
  prevHash: text('prev_hash'),
  rowHash: text('row_hash'),
  createdAt: timestamp('created_at').default(sql`now()`),
});

// Append only, same immutability protection as consent_audit_log.
export const adminAccessLog = pgTable('admin_access_log', {
  id: serial('id').primaryKey(),
  adminId: integer('admin_id').references(() => adminUsers.id),
  action: text('action').notNull(), // pii_read | bulk_read | export
  subjectType: text('subject_type'),
  subjectId: integer('subject_id'),
  fields: text('fields'),
  count: integer('count'),
  ipAddress: text('ip_address'),
  userAgent: text('user_agent'),
  prevHash: text('prev_hash'),
  rowHash: text('row_hash'),
  createdAt: timestamp('created_at').default(sql`now()`),
});

// Double opt in: rows start pending and only become subscribed after the
// confirm link is clicked.
export const newsletterSubscribers = pgTable('newsletter_subscribers', {
  id: serial('id').primaryKey(),
  email: text('email').notNull().unique(),
  name: text('name'),
  source: text('source'), // signup | footer | landing | coming_soon
  status: text('status').notNull().default('pending'), // pending | subscribed | unsubscribed | bounced
  parentId: integer('parent_id').references(() => parents.id),
  confirmToken: text('confirm_token').unique(),
  confirmedAt: timestamp('confirmed_at'),
  consentAt: timestamp('consent_at').default(sql`now()`),
  unsubscribedAt: timestamp('unsubscribed_at'),
  unsubscribeToken: text('unsubscribe_token').unique(),
  createdAt: timestamp('created_at').default(sql`now()`),
});

export const coaches = pgTable('coaches', {
  id: serial('id').primaryKey(),
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash'),
  name: text('name'),
  university: text('university'),
  division: text('division'),
  recruitingPositions: text('recruiting_positions'),
  recruitingStates: text('recruiting_states'),
  verifiedStatus: boolean('verified_status').default(false),
  // When the coach submitted their verification request (signup time).
  verificationRequestedAt: timestamp('verification_requested_at'),
  // When an admin approved them. Null until cleared.
  verifiedAt: timestamp('verified_at'),
  // Free-text reason / staff page URL / .edu email proof, captured at signup.
  verificationNote: text('verification_note'),
  // Persisted coach-side preferences (notification toggles, etc.).
  preferences: jsonb('preferences').default(sql`'{}'::jsonb`),
});

// Coach activity events — feeds the analytics dashboard. eventType is one of
// 'player_viewed' | 'search_run' | 'profile_viewed' | 'session_ended'.
// metadata carries event-specific payload (durationMs, query, playerId, …).
export const coachEvents = pgTable('coach_events', {
  id: serial('id').primaryKey(),
  coachId: integer('coach_id').references(() => coaches.id).notNull(),
  eventType: text('event_type').notNull(),
  metadata: jsonb('metadata'),
  createdAt: timestamp('created_at').default(sql`now()`),
});

export const adminUsers = pgTable('admin_users', {
  id: serial('id').primaryKey(),
  username: text('username').notNull(),
  passwordHash: text('password_hash').notNull(),
  role: text('role'),
});

export const subscriptionPlans = pgTable('subscription_plans', {
  id: serial('id').primaryKey(),
  name: text('name'),
  price: integer('price'), // in cents
  tierLevel: text('tier_level'),
});

export const playerSubscriptions = pgTable('player_subscriptions', {
  id: serial('id').primaryKey(),
  playerId: integer('player_id').references(() => players.id),
  planId: integer('plan_id').references(() => subscriptionPlans.id),
  status: text('status'),
  stripeSubscriptionId: text('stripe_subscription_id'),
});

export const schedules = pgTable('schedules', {
  id: serial('id').primaryKey(),
  teamId: integer('team_id').references(() => teams.id),
  opponentName: text('opponent_name'),
  date: text('date'),
  result: text('result'),
});

export const follows = pgTable('follows', {
  id: serial('id').primaryKey(),
  followerId: integer('follower_id').references(() => players.id),
  followingId: integer('following_id').references(() => players.id),
});

export const comments = pgTable('comments', {
  id: serial('id').primaryKey(),
  postId: integer('post_id').references(() => posts.id),
  playerId: integer('player_id').references(() => players.id),
  content: text('content'),
  createdAt: timestamp('created_at').default(sql`now()`),
});

export const notifications = pgTable('notifications', {
  id: serial('id').primaryKey(),
  playerId: integer('player_id').references(() => players.id),
  type: text('type'), // like, comment, follow, mention, coach_interest
  actorName: text('actor_name'),
  read: boolean('read').default(false),
  createdAt: timestamp('created_at').default(sql`now()`),
});

export const aiBots = pgTable('ai_bots', {
  id: serial('id').primaryKey(),
  playerId: integer('player_id').references(() => players.id),
  botName: text('bot_name'),
  personality: text('personality'),
  interactionCount: integer('interaction_count').default(0),
});

export const botConversations = pgTable('bot_conversations', {
  id: serial('id').primaryKey(),
  botId: integer('bot_id').references(() => aiBots.id),
  role: text('role'), // 'user' | 'assistant'
  content: text('content'),
  createdAt: timestamp('created_at').default(sql`now()`),
});

export const trainingPlans = pgTable('training_plans', {
  id: serial('id').primaryKey(),
  playerId: integer('player_id').references(() => players.id),
  weeklySchedule: text('weekly_schedule'),
  goals: text('goals'),
});

export const drills = pgTable('drills', {
  id: serial('id').primaryKey(),
  position: text('position'),
  category: text('category'),
  instructions: text('instructions'),
});

export const skillChallengeCompletions = pgTable('skill_challenge_completions', {
  id: serial('id').primaryKey(),
  playerId: integer('player_id').references(() => players.id),
  drillId: integer('drill_id').references(() => drills.id),
  aiFeedback: text('ai_feedback'),
  score: integer('score'),
});

export const coachFeedback = pgTable('coach_feedback', {
  id: serial('id').primaryKey(),
  coachId: integer('coach_id').references(() => coaches.id),
  playerId: integer('player_id').references(() => players.id),
  skillRatings: text('skill_ratings'),
  notes: text('notes'),
});

export const events = pgTable('events', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  date: text('date').notNull(),
  location: text('location').notNull(),
  registrationDeadline: text('registration_deadline'),
  participantCount: integer('participant_count').default(0),
  capacity: integer('capacity').default(0),
  price: integer('price').default(0), // in cents
  description: text('description'),
  upcoming: boolean('upcoming').default(true),
});

export const eventRegistrations = pgTable('event_registrations', {
  id: serial('id').primaryKey(),
  eventId: integer('event_id').references(() => events.id),
  playerId: integer('player_id').references(() => players.id),
  checkedIn: boolean('checked_in').default(false),
});

export const eventLeaderboards = pgTable('event_leaderboards', {
  id: serial('id').primaryKey(),
  eventId: integer('event_id').references(() => events.id),
  playerId: integer('player_id').references(() => players.id),
  rank: integer('rank'),
  performanceMetrics: text('performance_metrics'),
});

export const brandPartnerships = pgTable('brand_partnerships', {
  id: serial('id').primaryKey(),
  playerId: integer('player_id').references(() => players.id),
  opportunityId: integer('opportunity_id').references(() => nilOpportunities.id),
  status: text('status'), // active, completed
});

// ----------------------
// PAYMENTS - Track kid payments
// ----------------------
export const payments = pgTable('payments', {
  id: serial('id').primaryKey(),
  playerId: integer('player_id').references(() => players.id),
  amount: integer('amount').notNull(), // in cents
  currency: text('currency').default('usd'),
  status: text('status').default('pending'), // pending, completed, failed, refunded
  paymentMethod: text('payment_method'), // card, paypal, stripe, cash, check
  paymentType: text('payment_type'), // subscription, one_time, tournament_fee, equipment, training
  description: text('description'),
  stripePaymentIntentId: text('stripe_payment_intent_id'),
  stripeCustomerId: text('stripe_customer_id'),
  receiptUrl: text('receipt_url'),
  parentName: text('parent_name'),
  parentEmail: text('parent_email'),
  parentPhone: text('parent_phone'),
  notes: text('notes'),
  createdAt: timestamp('created_at').default(sql`now()`),
  updatedAt: text('updated_at').default(sql`now()`),
  paidAt: text('paid_at'),
});

export const paymentMethods = pgTable('payment_methods', {
  id: serial('id').primaryKey(),
  playerId: integer('player_id').references(() => players.id),
  type: text('type').notNull(), // card, paypal, bank_account
  last4: text('last4'),
  brand: text('brand'), // visa, mastercard, etc.
  expiryMonth: integer('expiry_month'),
  expiryYear: integer('expiry_year'),
  stripePaymentMethodId: text('stripe_payment_method_id'),
  isDefault: boolean('is_default').default(false),
  createdAt: timestamp('created_at').default(sql`now()`),
});

export const invoices = pgTable('invoices', {
  id: serial('id').primaryKey(),
  playerId: integer('player_id').references(() => players.id),
  invoiceNumber: text('invoice_number').notNull(),
  amount: integer('amount').notNull(),
  tax: integer('tax').default(0),
  total: integer('total').notNull(),
  status: text('status').default('draft'), // draft, sent, paid, void
  dueDate: text('due_date'),
  paidAt: text('paid_at'),
  description: text('description'),
  lineItems: text('line_items'),
  createdAt: timestamp('created_at').default(sql`now()`),
});
export const messageRequests = pgTable('message_requests', {
  id: serial('id').primaryKey(),
  athleteId: integer('athlete_id').references(() => players.id),
  receiverId: integer('receiver_id'), // Coach or College ID
  content: text('content').notNull(),
  status: text('status').default('pending'), // pending, approved, rejected, sent
  parentId: integer('parent_id').references(() => parents.id),
  createdAt: timestamp('created_at').default(sql`now()`),
  updatedAt: text('updated_at').default(sql`now()`),
});

// Athlete-submitted changes to their own profile awaiting parent approval (the
// Verifications "Profile Change Requests" flow). On approve, a tight allowlist of
// fields is written to the player's profile; status/consent are never touched
// here. resolvedBy/resolvedAt are a lightweight audit for v1.
export const athleteChangeRequests = pgTable('athlete_change_requests', {
  id: serial('id').primaryKey(),
  playerId: integer('player_id').notNull().references(() => players.id),
  kind: text('kind').notNull(), // 'photo' | 'stat' | 'school'
  field: text('field'), // the players column to change (allowlisted on apply)
  currentValue: text('current_value'),
  proposedValue: text('proposed_value'),
  status: text('status').notNull().default('pending'), // pending | approved | denied
  note: text('note'),
  resolvedBy: integer('resolved_by').references(() => parents.id),
  resolvedAt: timestamp('resolved_at'),
  createdAt: timestamp('created_at').default(sql`now()`),
});

export const athleteRankings = pgTable('athlete_rankings', {
  id: serial('id').primaryKey(),
  playerId: integer('player_id').references(() => players.id).unique(),
  nationalRank: integer('national_rank'),
  stateRank: integer('state_rank'),
  positionRank: integer('position_rank'),
  percentile: integer('percentile'),
  movement: text('movement'), // up, down, same
  // Overall scores
  overallScore: doublePrecision('overall_score'),
  // Individual source scores
  combineScore: doublePrecision('combine_score'),
  maxPrepsScore: doublePrecision('max_preps_score'),
  zybekScore: doublePrecision('zybek_score'),
  usaTalentIdScore: doublePrecision('usa_talent_id_score'),
  tournamentPerformanceScore: doublePrecision('tournament_performance_score'),
  // Data source tracking
  dataSources: text('data_sources'),
  // Last update from each source
  maxPrepsLastUpdate: text('max_preps_last_update'),
  zybekLastUpdate: text('zybek_last_update'),
  usaTalentIdLastUpdate: text('usa_talent_id_last_update'),
  combineLastUpdate: text('combine_last_update'),
  // Verification status
  maxPrepsVerified: boolean('max_preps_verified').default(false),
  zybekVerified: boolean('zybek_verified').default(false),
  usaTalentIdVerified: boolean('usa_talent_id_verified').default(false),
  combineVerified: boolean('combine_verified').default(false),
  updatedAt: text('updated_at').default(sql`now()`),
});

export const coachProspects = pgTable('coach_prospects', {
  id: serial('id').primaryKey(),
  coachId: integer('coach_id').references(() => coaches.id),
  athleteId: integer('athlete_id').references(() => players.id),
  tier: text('tier').default('watching'), // target, watching, offered
  notes: text('notes'),
  createdAt: timestamp('created_at').default(sql`now()`),
});

export const messages = pgTable('messages', {
  id: serial('id').primaryKey(),
  coachId: integer('coach_id').references(() => coaches.id),
  athleteId: integer('athlete_id').references(() => players.id),
  senderId: integer('sender_id'), // coach or athlete id
  senderType: text('sender_type'), // 'coach' or 'athlete'
  content: text('content').notNull(),
  read: boolean('read').default(false),
  // Soft-delete: hidden in UI but retained for safety audits.
  deletedAt: timestamp('deleted_at'),
  deletedBy: text('deleted_by'), // 'coach' | 'athlete' | 'admin'
  createdAt: timestamp('created_at').default(sql`now()`),
});

// Safety: a user blocks a conversation partner. Either party blocking stops messaging.
export const messageBlocks = pgTable('message_blocks', {
  id: serial('id').primaryKey(),
  blockerId: integer('blocker_id').notNull(),
  blockerRole: text('blocker_role').notNull(), // 'coach' | 'athlete'
  blockedId: integer('blocked_id').notNull(),
  blockedRole: text('blocked_role').notNull(),
  createdAt: timestamp('created_at').default(sql`now()`),
});

// Safety: a user reports a conversation partner. Lands in the moderation queue.
export const messageReports = pgTable('message_reports', {
  id: serial('id').primaryKey(),
  reporterId: integer('reporter_id').notNull(),
  reporterRole: text('reporter_role').notNull(),
  reportedId: integer('reported_id').notNull(),
  reportedRole: text('reported_role').notNull(),
  reason: text('reason').notNull(), // category
  details: text('details'),
  status: text('status').default('pending'), // pending | reviewed | actioned | dismissed
  createdAt: timestamp('created_at').default(sql`now()`),
  reviewedAt: timestamp('reviewed_at'),
});

export const scholarships = pgTable('scholarships', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  amount: integer('amount').notNull(),
  deadline: text('deadline').notNull(),
  requirements: text('requirements'),
  category: text('category'),
  eligibleStates: text('eligible_states'),
  createdAt: timestamp('created_at').default(sql`now()`),
});

export const savedScholarships = pgTable('saved_scholarships', {
  id: serial('id').primaryKey(),
  playerId: integer('player_id').references(() => players.id),
  scholarshipId: integer('scholarship_id').references(() => scholarships.id),
  savedAt: text('saved_at').default(sql`now()`),
});
export const faqs = pgTable('faqs', {
  id: serial('id').primaryKey(),
  question: text('question').notNull(),
  answer: text('answer').notNull(),
  category: text('category').default('General'),
  isPublic: boolean('is_public').default(true),
  askedCount: integer('asked_count').default(1),
  lastAskedAt: text('last_asked_at').default(sql`now()`),
  createdAt: timestamp('created_at').default(sql`now()`),
});

// ──────────────────────────────────────────────────────────────────────────────
// EVENT-DRIVEN MICROSERVICES SCHEMA
// ──────────────────────────────────────────────────────────────────────────────

// Event store for reliability and idempotency
export const eventStore = pgTable('event_store', {
  id: text('id').primaryKey(),
  eventType: text('event_type').notNull(),
  aggregateId: text('aggregate_id').notNull(),
  aggregateType: text('aggregate_type').notNull(),
  timestamp: text('timestamp').notNull(),
  correlationId: text('correlation_id').notNull(),
  causationId: text('causation_id'),
  userId: text('user_id'),
  userType: text('user_type'),
  source: text('source').notNull(),
  version: integer('version').notNull(),
  metadata: text('metadata').notNull(), // JSON string
  payload: text('payload').notNull(), // JSON string
  processed: boolean('processed').default(false),
  processedAt: text('processed_at'),
  errorMessage: text('error_message'),
  retryCount: integer('retry_count').default(0),
  maxRetries: integer('max_retries').default(3),
  deadLetter: boolean('dead_letter').default(false),
  deadLetterReason: text('dead_letter_reason'),
  createdAt: text('created_at').default(sql`now()`),
});

// Saga state management for complex transactions
export const sagaInstances = pgTable('saga_instances', {
  id: text('id').primaryKey(),
  sagaType: text('saga_type').notNull(),
  correlationId: text('correlation_id').notNull(),
  aggregateId: text('aggregate_id').notNull(),
  aggregateType: text('aggregate_type').notNull(),
  status: text('status').notNull(), // 'pending', 'completed', 'failed', 'compensating'
  currentStep: text('current_step'),
  stepsCompleted: text('steps_completed').notNull(), // JSON array
  compensating: boolean('compensating').default(false),
  retryCount: integer('retry_count').default(0),
  maxRetries: integer('max_retries').default(3),
  errorMessage: text('error_message'),
  metadata: text('metadata'), // JSON additional context
  createdAt: text('created_at').default(sql`now()`),
  updatedAt: text('updated_at').default(sql`now()`),
});

// Service health and circuit breaker state
export const serviceHealth = pgTable('service_health', {
  id: text('id').primaryKey(),
  serviceName: text('service_name').notNull(),
  serviceId: text('service_id').notNull(),
  status: text('status').notNull(), // 'healthy', 'degraded', 'unhealthy'
  lastHealthCheck: text('last_health_check').default(sql`now()`),
  consecutiveFailures: integer('consecutive_failures').default(0),
  totalRequests: integer('total_requests').default(0),
  failedRequests: integer('failed_requests').default(0),
  averageResponseTime: doublePrecision('average_response_time'),
  circuitBreakerState: text('circuit_breaker_state').default('closed'), // 'closed', 'open', 'half_open'
  lastFailureAt: text('last_failure_at'),
  metadata: text('metadata'), // JSON health check details
  createdAt: text('created_at').default(sql`now()`),
  updatedAt: text('updated_at').default(sql`now()`),
});

// Idempotency keys for API requests
export const idempotencyKeys = pgTable('idempotency_keys', {
  id: text('id').primaryKey(),
  key: text('key').notNull().unique(),
  requestHash: text('request_hash').notNull(),
  responseData: text('response_data'),
  status: text('status').notNull(), // 'processing', 'completed', 'failed'
  expiresAt: text('expires_at').notNull(),
  createdAt: text('created_at').default(sql`now()`),
  completedAt: text('completed_at'),
});

// Service discovery and registration
export const serviceRegistry = pgTable('service_registry', {
  id: text('id').primaryKey(),
  serviceName: text('service_name').notNull(),
  serviceId: text('service_id').notNull().unique(),
  host: text('host').notNull(),
  port: integer('port').notNull(),
  protocol: text('protocol').default('http'),
  healthEndpoint: text('health_endpoint').default('/health'),
  status: text('status').default('starting'), // 'starting', 'healthy', 'unhealthy', 'stopped'
  lastHeartbeat: text('last_heartbeat').default(sql`now()`),
  metadata: text('metadata'), // JSON service capabilities
  tags: text('tags'), // JSON tags for service discovery
  registeredAt: text('registered_at').default(sql`now()`),
  updatedAt: text('updated_at').default(sql`now()`),
});

// Distributed locks for leader election and coordination
export const distributedLocks = pgTable('distributed_locks', {
  id: text('id').primaryKey(),
  lockKey: text('lock_key').notNull().unique(),
  ownerId: text('owner_id').notNull(),
  ttl: integer('ttl').notNull(), // Time to live in seconds
  acquiredAt: text('acquired_at').default(sql`now()`),
  metadata: text('metadata'), // JSON lock context
});

// Outbox pattern for reliable event publishing
export const eventOutbox = pgTable('event_outbox', {
  id: serial('id').primaryKey(),
  eventId: text('event_id').notNull().unique(),
  eventType: text('event_type').notNull(),
  aggregateId: text('aggregate_id').notNull(),
  payload: text('payload').notNull(), // JSON
  metadata: text('metadata').notNull(), // JSON
  published: boolean('published').default(false),
  publishedAt: text('published_at'),
  retryCount: integer('retry_count').default(0),
  maxRetries: integer('max_retries').default(5),
  errorMessage: text('error_message'),
  nextRetryAt: text('next_retry_at'),
  createdAt: text('created_at').default(sql`now()`),
});

// Inbox pattern for reliable event consumption
export const eventInbox = pgTable('event_inbox', {
  id: serial('id').primaryKey(),
  eventId: text('event_id').notNull().unique(),
  eventType: text('event_type').notNull(),
  aggregateId: text('aggregate_id').notNull(),
  payload: text('payload').notNull(), // JSON
  metadata: text('metadata').notNull(), // JSON
  processed: boolean('processed').default(false),
  processedAt: text('processed_at'),
  processingId: text('processing_id'), // UUID for concurrent processing
  retryCount: integer('retry_count').default(0),
  maxRetries: integer('max_retries').default(3),
  errorMessage: text('error_message'),
  createdAt: text('created_at').default(sql`now()`),
});

// Command store for CQRS pattern
export const commandStore = pgTable('command_store', {
  id: text('id').primaryKey(),
  commandType: text('command_type').notNull(),
  aggregateId: text('aggregate_id').notNull(),
  aggregateType: text('aggregate_type').notNull(),
  payload: text('payload').notNull(), // JSON
  metadata: text('metadata').notNull(), // JSON
  executed: boolean('executed').default(false),
  executedAt: text('executed_at'),
  result: text('result'), // JSON
  errorMessage: text('error_message'),
  retryCount: integer('retry_count').default(0),
  maxRetries: integer('max_retries').default(3),
  createdAt: text('created_at').default(sql`now()`),
});

export const supportInteractions = pgTable('support_interactions', {
  id: serial('id').primaryKey(),
  playerId: integer('player_id').references(() => players.id),
  question: text('question').notNull(),
  aiResponse: text('ai_response').notNull(),
  wasHelpful: boolean('was_helpful').default(true),
  tags: text('tags'), // Array of keywords
  createdAt: timestamp('created_at').default(sql`now()`),
});

// ──────────────────────────────────────────────────────────────────────────────
// SECURE AUTHENTICATION SYSTEM SCHEMA
// ──────────────────────────────────────────────────────────────────────────────

// Refresh tokens for JWT rotation security
export const refreshTokens = pgTable('refresh_tokens', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').notNull(), // Can reference players, parents, coaches, or admin_users
  userType: text('user_type').notNull(), // 'athlete', 'parent', 'coach', 'admin'
  tokenHash: text('token_hash').notNull().unique(), // Hashed refresh token
  familyId: text('family_id'), // rotation family; reuse of a consumed token revokes the whole family
  deviceFingerprint: text('device_fingerprint'), // Browser/device identifier
  ipAddress: text('ip_address'),
  userAgent: text('user_agent'),
  expiresAt: timestamp('expires_at').notNull(),
  isRevoked: boolean('is_revoked').default(false),
  revokedAt: timestamp('revoked_at'),
  revokedReason: text('revoked_reason'), // 'user_logout', 'suspicious_activity', 'admin_action'
  createdAt: timestamp('created_at').default(sql`now()`),
  lastUsedAt: timestamp('last_used_at'),
});

// MFA secrets and backup codes
export const mfaSecrets = pgTable('mfa_secrets', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').notNull(),
  userType: text('user_type').notNull(), // 'athlete', 'parent', 'coach', 'admin'
  secret: text('secret').notNull(), // TOTP secret key (encrypted)
  backupCodes: text('backup_codes').notNull(), // JSON array of hashed backup codes
  isEnabled: boolean('is_enabled').default(false),
  verifiedAt: timestamp('verified_at'),
  createdAt: timestamp('created_at').default(sql`now()`),
  updatedAt: timestamp('updated_at').default(sql`now()`),
});

// Active user sessions for management and revocation
export const userSessions = pgTable('user_sessions', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').notNull(),
  userType: text('user_type').notNull(),
  sessionId: text('session_id').notNull().unique(), // UUID for session tracking
  refreshTokenId: integer('refresh_token_id').references(() => refreshTokens.id),
  deviceFingerprint: text('device_fingerprint'),
  ipAddress: text('ip_address'),
  userAgent: text('user_agent'),
  location: text('location'), // Geolocation data
  isActive: boolean('is_active').default(true),
  expiresAt: timestamp('expires_at').notNull(),
  lastActivityAt: timestamp('last_activity_at').default(sql`now()`),
  createdAt: timestamp('created_at').default(sql`now()`),
});

// Failed login attempts tracking for brute force protection
export const failedLoginAttempts = pgTable('failed_login_attempts', {
  id: serial('id').primaryKey(),
  email: text('email').notNull(),
  userType: text('user_type').notNull(), // 'athlete', 'parent', 'coach', 'admin'
  ipAddress: text('ip_address').notNull(),
  userAgent: text('user_agent'),
  attemptedAt: timestamp('attempted_at').default(sql`now()`),
  failureReason: text('failure_reason'), // 'invalid_password', 'account_locked', 'mfa_failed'
});

// Account lockout tracking
export const accountLockouts = pgTable('account_lockouts', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').notNull(),
  userType: text('user_type').notNull(),
  email: text('email').notNull(),
  lockoutReason: text('lockout_reason').notNull(), // 'brute_force', 'suspicious_activity', 'admin_lock'
  lockedAt: timestamp('locked_at').default(sql`now()`),
  unlockAt: timestamp('unlock_at'),
  isPermanent: boolean('is_permanent').default(false),
  unlockedBy: text('unlocked_by'), // 'auto', 'admin', 'user_reset'
  unlockedAt: timestamp('unlocked_at'),
});

// Security audit logs for compliance and monitoring
export const securityAuditLogs = pgTable('security_audit_logs', {
  id: serial('id').primaryKey(),
  userId: integer('user_id'),
  userType: text('user_type'),
  action: text('action').notNull(), // 'login', 'logout', 'token_refresh', 'mfa_setup', 'password_change'
  resource: text('resource'), // What was accessed/modified
  ipAddress: text('ip_address'),
  userAgent: text('user_agent'),
  location: text('location'),
  success: boolean('success').default(true),
  errorMessage: text('error_message'),
  metadata: text('metadata'), // JSON additional context
  complianceFlags: text('compliance_flags'), // 'coppa', 'gdpr', 'ferpa', 'pci'
  createdAt: timestamp('created_at').default(sql`now()`),
});

// Device trust scores for risk assessment
export const deviceTrustScores = pgTable('device_trust_scores', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').notNull(),
  userType: text('user_type').notNull(),
  deviceFingerprint: text('device_fingerprint').notNull(),
  trustScore: integer('trust_score').default(50), // 0-100 scale
  factors: text('factors'), // JSON array of trust factors
  lastLoginAt: timestamp('last_login_at'),
  consecutiveFailures: integer('consecutive_failures').default(0),
  requiresMfa: boolean('requires_mfa').default(false),
  createdAt: timestamp('created_at').default(sql`now()`),
  updatedAt: timestamp('updated_at').default(sql`now()`),
});

// Suspicious activity alerts
export const securityAlerts = pgTable('security_alerts', {
  id: serial('id').primaryKey(),
  userId: integer('user_id'),
  userType: text('user_type'),
  alertType: text('alert_type').notNull(), // 'brute_force_attempt', 'unusual_location', 'multiple_devices'
  severity: text('severity').notNull(), // 'low', 'medium', 'high', 'critical'
  description: text('description').notNull(),
  ipAddress: text('ip_address'),
  userAgent: text('user_agent'),
  location: text('location'),
  metadata: text('metadata'), // JSON additional context
  resolved: boolean('resolved').default(false),
  resolvedAt: timestamp('resolved_at'),
  resolvedBy: text('resolved_by'),
  createdAt: timestamp('created_at').default(sql`now()`),
});

// programId/teamId are NOT FKs to teams — college programs are server-side
// seed data (server/api/programs.ts) with no DB table yet.
export const savedSchools = pgTable('saved_schools', {
  id: serial('id').primaryKey(),
  athleteId: integer('athlete_id').references(() => players.id).notNull(),
  programId: integer('program_id').notNull(),
  savedAt: timestamp('saved_at').default(sql`now()`),
});

export const programApplications = pgTable('program_applications', {
  id: serial('id').primaryKey(),
  athleteId: integer('athlete_id').references(() => players.id).notNull(),
  programId: integer('program_id').notNull(),
  position: text('position').notNull(),
  note: text('note'),
  status: text('status').default('pending'), // pending, reviewed, accepted, rejected
  createdAt: timestamp('created_at').default(sql`now()`),
});

// ── Recruiting feature tables (extends the existing `teams` table) ───────────

export const programDetails = pgTable('program_details', {
  id: serial('id').primaryKey(),
  teamId: integer('team_id').references(() => teams.id).unique().notNull(),
  websiteUrl: text('website_url'),
  hasScholarships: boolean('has_scholarships'),
  minGpa: text('min_gpa'),
  rosterNeeds: jsonb('roster_needs'),
  athleticBenchmarks: jsonb('athletic_benchmarks'),
  eligibilityNotes: text('eligibility_notes'),
  majorsList: jsonb('majors_list'),
  graduationRate: text('graduation_rate'),
  studentAthleteSupportNotes: text('student_athlete_support_notes'),
  conferenceStandings: jsonb('conference_standings'),
  lastScrapedAt: timestamp('last_scraped_at'),
  scrapedDataRaw: jsonb('scraped_data_raw'),
  updatedAt: timestamp('updated_at').default(sql`now()`),
});

export const programStaff = pgTable('program_staff', {
  id: serial('id').primaryKey(),
  teamId: integer('team_id').references(() => teams.id).notNull(),
  name: text('name').notNull(),
  title: text('title').notNull(),
  email: text('email'),
  phone: text('phone'),
  scrapedAt: timestamp('scraped_at').default(sql`now()`),
  scrapedFrom: text('scraped_from'),
});

export const commitmentStories = pgTable('commitment_stories', {
  id: serial('id').primaryKey(),
  athleteId: integer('athlete_id').references(() => players.id),
  athleteName: text('athlete_name').notNull(),
  position: text('position'),
  commitmentSchool: text('commitment_school').notNull(),
  commitmentDivision: text('commitment_division'),
  gradYear: integer('grad_year'),
  storyText: text('story_text'),
  imageUrl: text('image_url'),
  tags: jsonb('tags'),
  approved: boolean('approved').default(false),
  createdAt: timestamp('created_at').default(sql`now()`),
});

export const profileViews = pgTable('profile_views', {
  id: serial('id').primaryKey(),
  athleteId: integer('athlete_id').references(() => players.id).notNull(),
  viewerType: text('viewer_type').notNull(),
  viewerName: text('viewer_name'),
  viewerCoachId: integer('viewer_coach_id').references(() => coaches.id),
  viewedAt: timestamp('viewed_at').default(sql`now()`),
});


