import crypto from 'crypto';
import { and, eq } from 'drizzle-orm';
import { db } from '../db';
import * as schema from '../schema';
import { validateAthleteSignup } from './athleteGate';
import { issueCode } from './verificationCodes';
import { appendConsentAudit } from './auditChain';
import { sendGuardianConsentEmail } from '../email';

const CODE_EXPIRY_MINUTES = 15;

export type CreatePendingAthleteInput = {
  email: string;
  passwordHash: string | null;
  name: string;
  dob: unknown;
  guardianEmail: unknown;
  guardianPhone?: string | null;
  relationship?: string | null;
  emailVerified?: boolean;
  signupIp: string | null;
  signupUserAgent: string | null;
};

export type CreatePendingAthleteResult =
  | { ok: true; pendingToken: string; guardianEmailMasked: string; preloadedAccount?: boolean }
  | { ok: false; code: 'VALIDATION'; error: string }
  | { ok: false; code: 'GUARDIAN_EMAIL_IS_SELF' }
  | { ok: false; code: 'CODE_LIFETIME_CAP' }
  | { ok: false; code: 'CODE_DAILY_CAP' }
  | { ok: false; code: 'CODE_RATE_LIMITED'; retryAfterSeconds?: number };

function normalize(email: string): string {
  return email.toLowerCase().trim();
}

export function maskEmail(email: string): string {
  const [local, domain] = email.split('@');
  const dot = domain.lastIndexOf('.');
  const domainName = dot > 0 ? domain.slice(0, dot) : domain;
  const tld = dot > 0 ? domain.slice(dot) : '';
  const maskedLocal = local.length > 1 ? `${local[0]}***${local[local.length - 1]}` : `${local[0] ?? ''}***`;
  return `${maskedLocal}@${domainName[0] ?? ''}***${tld}`;
}

export function guardianFailureResponse(
  result: Exclude<CreatePendingAthleteResult, { ok: true }>,
): { status: number; body: Record<string, unknown> } {
  switch (result.code) {
    case 'VALIDATION':
      return { status: 400, body: { error: result.error } };
    case 'GUARDIAN_EMAIL_IS_SELF':
      return { status: 400, body: { code: 'GUARDIAN_EMAIL_IS_SELF', error: 'The guardian email cannot be the same as the athlete email.' } };
    case 'CODE_LIFETIME_CAP':
      return { status: 429, body: { code: 'CODE_LIFETIME_CAP', error: 'Too many verification codes have been sent for this signup. Please contact support.' } };
    case 'CODE_DAILY_CAP':
      return { status: 429, body: { code: 'CODE_DAILY_CAP', error: 'Too many verification codes have been sent to this email today. Please try again tomorrow.' } };
    case 'CODE_RATE_LIMITED':
      return {
        status: 429,
        body: {
          code: 'CODE_RATE_LIMITED',
          error: 'A verification code was sent recently. Please wait before requesting another.',
          ...(result.retryAfterSeconds ? { retryAfterSeconds: result.retryAfterSeconds } : {}),
        },
      };
  }
}

function validateGuardianInput(input: CreatePendingAthleteInput) {
  const gate = validateAthleteSignup(input.dob, input.guardianEmail);
  if (!gate.ok) return { ok: false as const, error: { ok: false as const, code: 'VALIDATION' as const, error: gate.error } };

  const rawGuardian = typeof input.guardianEmail === 'string' ? input.guardianEmail.trim() : '';
  if (!rawGuardian) {
    return {
      ok: false as const,
      error: { ok: false as const, code: 'VALIDATION' as const, error: 'A parent or guardian email is required for athlete accounts.' },
    };
  }

  const athleteEmail = normalize(input.email);
  const guardianEmail = normalize(rawGuardian);
  if (guardianEmail === athleteEmail) {
    return { ok: false as const, error: { ok: false as const, code: 'GUARDIAN_EMAIL_IS_SELF' as const } };
  }

  return {
    ok: true as const,
    dob: gate.dob,
    athleteEmail,
    guardianEmail,
    sameDomain: athleteEmail.split('@')[1] === guardianEmail.split('@')[1],
  };
}

async function setupGuardianConsent(opts: {
  playerId: number;
  childName: string;
  guardianEmail: string;
  sameDomain: boolean;
  input: CreatePendingAthleteInput;
  pendingToken: string;
  deletePlayerOnFailure: boolean;
  preloadedAccount?: boolean;
}): Promise<CreatePendingAthleteResult> {
  const { playerId, childName, guardianEmail, sameDomain, input, pendingToken, deletePlayerOnFailure, preloadedAccount } = opts;

  let parentId: number | undefined;
  let relationId: number | undefined;
  let createdRelation = false;

  const [existingParent] = await db.select({ id: schema.parents.id })
    .from(schema.parents)
    .where(eq(schema.parents.email, guardianEmail))
    .limit(1);

  if (existingParent) {
    parentId = existingParent.id;
    const [existingRelation] = await db.select({ id: schema.parentChildRelations.id })
      .from(schema.parentChildRelations)
      .where(and(
        eq(schema.parentChildRelations.parentId, existingParent.id),
        eq(schema.parentChildRelations.playerId, playerId),
      ))
      .limit(1);

    if (existingRelation) {
      relationId = existingRelation.id;
    } else {
      const [relation] = await db.insert(schema.parentChildRelations).values({
        parentId: existingParent.id,
        playerId,
        relationship: input.relationship || 'guardian',
        status: 'pending',
      }).returning({ id: schema.parentChildRelations.id });
      relationId = relation.id;
      createdRelation = true;
    }
  }

  const issued = await issueCode({
    playerId,
    parentId,
    relationId,
    channel: 'email',
    destination: guardianEmail,
    purpose: 'link_consent',
    metadata: { signupIp: input.signupIp, signupUserAgent: input.signupUserAgent, same_domain: sameDomain },
  });

  if (!issued.ok) {
    if (createdRelation && relationId) {
      await db.delete(schema.parentChildRelations).where(eq(schema.parentChildRelations.id, relationId));
    }
    if (deletePlayerOnFailure) {
      await db.delete(schema.players).where(eq(schema.players.id, playerId));
    }
    if (issued.reason === 'lifetime_cap') return { ok: false, code: 'CODE_LIFETIME_CAP' };
    if (issued.reason === 'daily_cap') return { ok: false, code: 'CODE_DAILY_CAP' };
    return {
      ok: false,
      code: 'CODE_RATE_LIMITED',
      retryAfterSeconds: issued.reason === 'cooldown' ? issued.retryAfterSeconds : undefined,
    };
  }

  const linkUrl = `${process.env.FRONTEND_URL || 'http://localhost:5173'}/guardian-verify?token=${issued.linkToken}`;

  sendGuardianConsentEmail(guardianEmail, {
    childName,
    code: issued.code,
    linkUrl,
    expiresMinutes: CODE_EXPIRY_MINUTES,
  }).catch(() => console.error('[guardianRegistration] consent email dispatch failed'));

  const auditBase = {
    playerId,
    parentId: parentId ?? null,
    actorType: 'athlete',
    ipAddress: input.signupIp,
    userAgent: input.signupUserAgent,
  };
  await db.transaction(async (tx) => {
    await appendConsentAudit(tx, [
      { ...auditBase, action: 'code_sent', detail: { channel: 'email', purpose: 'link_consent', same_domain: sameDomain } },
      { ...auditBase, action: 'link_created', detail: { purpose: 'link_consent' } },
    ]);
  });

  return {
    ok: true,
    pendingToken,
    guardianEmailMasked: maskEmail(guardianEmail),
    ...(preloadedAccount ? { preloadedAccount: true } : {}),
  };
}

export async function createPendingAthlete(input: CreatePendingAthleteInput): Promise<CreatePendingAthleteResult> {
  const validated = validateGuardianInput(input);
  if (!validated.ok) return validated.error;

  const pendingToken = crypto.randomBytes(32).toString('base64url');

  const [player] = await db.insert(schema.players).values({
    email: validated.athleteEmail,
    passwordHash: input.passwordHash,
    name: input.name,
    dob: validated.dob,
    pendingParentEmail: validated.guardianEmail,
    phone: input.guardianPhone ?? undefined,
    emailVerified: input.emailVerified ?? false,
    status: 'pending_guardian',
    activatedAt: null,
    pendingToken,
  }).returning({ id: schema.players.id });

  return setupGuardianConsent({
    playerId: player.id,
    childName: input.name,
    guardianEmail: validated.guardianEmail,
    sameDomain: validated.sameDomain,
    input,
    pendingToken,
    deletePlayerOnFailure: true,
  });
}

export async function claimExistingPendingAthlete(
  existingPlayer: { id: number; name: string | null; phone: string | null },
  input: CreatePendingAthleteInput,
): Promise<CreatePendingAthleteResult> {
  const validated = validateGuardianInput(input);
  if (!validated.ok) return validated.error;

  const pendingToken = crypto.randomBytes(32).toString('base64url');
  const displayName = existingPlayer.name?.trim() || input.name;

  await db.update(schema.players).set({
    passwordHash: input.passwordHash,
    name: displayName,
    dob: validated.dob,
    pendingParentEmail: validated.guardianEmail,
    phone: existingPlayer.phone ?? input.guardianPhone ?? undefined,
    status: 'pending_guardian',
    activatedAt: null,
    pendingToken,
  }).where(eq(schema.players.id, existingPlayer.id));

  return setupGuardianConsent({
    playerId: existingPlayer.id,
    childName: displayName,
    guardianEmail: validated.guardianEmail,
    sameDomain: validated.sameDomain,
    input,
    pendingToken,
    deletePlayerOnFailure: false,
    preloadedAccount: true,
  });
}
