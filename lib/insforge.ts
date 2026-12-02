import { createClient, type InsForgeClient } from "@insforge/sdk";
import type { Pose } from "../helpers/corePose";
import { techniqueByKey } from "../helpers/techniqueLibrary";
import type { User } from "../helpers/User";

/**
 * The one data module. Pages keep calling the endpoint schema helpers; those
 * helpers call here. InsForge auth replaces the Floot password tables, and
 * row-level security replaces the server session checks.
 *
 * No edge function: password hashing, reset email, and sessions are InsForge
 * auth calls, and the technique list is enforced here and by a table check.
 * Nothing in this module needs a server-only secret.
 */

type AuthUser = {
  id: string;
  email: string;
  profile: { name?: string; avatar_url?: string; role?: unknown } | null;
};

type AuthFailure = { statusCode: number; message: string } | null;

export type AttemptWrite = {
  techniqueKey: string;
  score: number;
  breakdown: { balance: number; timing: number; extension: number; guard: number };
  weakest: string;
  segments: { segment: string; degrees: number }[];
};

export type AttemptRecord = {
  id: number;
  techniqueKey: string;
  discipline: string;
  score: number;
  balance: number;
  timing: number;
  extension: number;
  guard: number;
  weakest: string;
  segments: { segment: string; degrees: number }[];
  createdAt: Date;
};

let override: InsForgeClient | null = null;

export function setFightForgeBackend(client: InsForgeClient | null): void {
  override = client;
}

function publicConfig(): { baseUrl: string; anonKey: string } {
  const baseUrl = import.meta.env.VITE_INSFORGE_URL?.trim() ?? "";
  const anonKey = import.meta.env.VITE_INSFORGE_ANON_KEY?.trim() ?? "";
  if (!baseUrl || !anonKey) {
    throw new Error("VITE_INSFORGE_URL and VITE_INSFORGE_ANON_KEY must be set");
  }
  return { baseUrl, anonKey };
}

function backend(): InsForgeClient {
  if (override) return override;
  const { baseUrl, anonKey } = publicConfig();
  return createClient({ baseUrl, anonKey });
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

// Same rule as the archived Floot login: five bad passwords inside 15 minutes
// lock that address for 15 minutes. A blocked try is not recorded, so the
// lock does not grow. The old login_attempts table is not recreated. This
// counter stays on the device, because a shared counter would need a server
// secret and this branch does not create an InsForge project.
const LOGIN_LOCKOUT = {
  maxFailedAttempts: 5,
  windowMs: 15 * 60 * 1000,
} as const;

const FAILURE_KEY_PREFIX = "ff.login-failures.v1:";

const memoryFailures = new Map<string, number[]>();
let loginClock: () => number = () => Date.now();

export function setLoginLockoutClock(clock: (() => number) | null): void {
  loginClock = clock ?? (() => Date.now());
}

export function clearLoginLockouts(): void {
  memoryFailures.clear();
  try {
    const storage = globalThis.localStorage;
    const keys: string[] = [];
    for (let index = 0; index < storage.length; index += 1) {
      const key = storage.key(index);
      if (key?.startsWith(FAILURE_KEY_PREFIX)) keys.push(key);
    }
    for (const key of keys) storage.removeItem(key);
  } catch {
    // Storage can be unavailable. The memory copy is already clear.
  }
}

function failureKey(email: string): string {
  return `${FAILURE_KEY_PREFIX}${email}`;
}

function readFailures(email: string): number[] {
  const key = failureKey(email);
  const cached = memoryFailures.get(key);
  if (cached) return cached;
  try {
    const raw = globalThis.localStorage.getItem(key);
    const parsed: unknown = raw ? JSON.parse(raw) : null;
    if (Array.isArray(parsed) && parsed.every((item) => typeof item === "number")) {
      memoryFailures.set(key, parsed);
      return parsed;
    }
  } catch {
    // Fall through to an empty list.
  }
  return [];
}

function writeFailures(email: string, attempts: number[]): void {
  const key = failureKey(email);
  const now = loginClock();
  const kept = attempts.filter((at) => at >= now - LOGIN_LOCKOUT.windowMs);
  if (kept.length === 0) memoryFailures.delete(key);
  else memoryFailures.set(key, kept);
  try {
    if (kept.length === 0) globalThis.localStorage.removeItem(key);
    else globalThis.localStorage.setItem(key, JSON.stringify(kept));
  } catch {
    // The memory copy still enforces the lockout for this page.
  }
}

function lockoutError(email: string): Error | null {
  const now = loginClock();
  const recent = readFailures(email).filter((at) => at >= now - LOGIN_LOCKOUT.windowMs);
  if (recent.length < LOGIN_LOCKOUT.maxFailedAttempts) return null;
  const last = Math.max(...recent);
  const ends = last + LOGIN_LOCKOUT.windowMs;
  if (now >= ends) return null;
  const remainingMinutes = Math.ceil((ends - now) / 60_000);
  return new Error(
    `Too many failed login attempts. Account locked for ${remainingMinutes} more minutes.`,
  );
}

function recordLoginFailure(email: string): void {
  writeFailures(email, [...readFailures(email), loginClock()]);
}

function clearLoginFailures(email: string): void {
  writeFailures(email, []);
}

function mapUser(user: AuthUser): User {
  const role = user.profile?.role === "admin" ? "admin" : "user";
  const name = user.profile?.name?.trim();
  return {
    id: user.id,
    email: user.email,
    displayName: name && name.length > 0 ? name : user.email,
    avatarUrl: user.profile?.avatar_url ?? null,
    role,
  };
}

function duplicateEmail(error: AuthFailure): boolean {
  if (!error) return false;
  return error.statusCode === 409 || /already/i.test(error.message);
}

async function currentUser(): Promise<User | null> {
  const { data, error } = await backend().auth.getCurrentUser();
  if (error || !data.user) return null;
  return mapUser(data.user);
}

export async function loginWithPassword(input: {
  email: string;
  password: string;
}): Promise<{ user: User }> {
  const email = normalizeEmail(input.email);
  const locked = lockoutError(email);
  if (locked) throw locked;
  const { data, error } = await backend().auth.signInWithPassword({
    method: "password",
    email,
    password: input.password,
  });
  if (error || !data?.user) {
    const invalid = !error || error.statusCode === 401;
    if (invalid) recordLoginFailure(email);
    throw new Error(invalid ? "Invalid email or password" : "Authentication failed");
  }
  clearLoginFailures(email);
  return { user: mapUser(data.user) };
}

export async function registerWithPassword(input: {
  email: string;
  password: string;
  displayName: string;
}): Promise<{ user: User }> {
  const { data, error } = await backend().auth.signUp({
    email: normalizeEmail(input.email),
    password: input.password,
    name: input.displayName,
  });
  if (error) {
    throw new Error(duplicateEmail(error) ? "email already in use" : error.message || "Registration failed");
  }
  if (!data?.user || !data.accessToken || data.requireEmailVerification) {
    throw new Error("Check your email to verify this account, then sign in.");
  }
  return { user: mapUser(data.user) };
}

export async function readSession(): Promise<{ user: User } | { error: string }> {
  try {
    const user = await currentUser();
    if (!user) return { error: "Not authenticated" };
    return { user };
  } catch {
    return { error: "Session validation failed" };
  }
}

export async function logout(): Promise<
  { success: true; message: string } | { error: string; message?: string }
> {
  const { error } = await backend().auth.signOut();
  if (error) return { error: "Logout failed", message: error.message };
  return { success: true, message: "Logged out successfully" };
}

export async function requestPasswordReset(input: { email: string }): Promise<{ ok: true }> {
  const { error } = await backend().auth.sendResetPasswordEmail({
    email: normalizeEmail(input.email),
  });
  if (error && error.statusCode !== 404) {
    throw new Error("Could not send a reset code");
  }
  return { ok: true };
}

const RESET_REJECTED = "That code is wrong or has expired. Request a new one.";

export async function resetPassword(input: {
  email: string;
  code: string;
  newPassword: string;
}): Promise<{ ok: true }> {
  const exchanged = await backend().auth.exchangeResetPasswordToken({
    email: normalizeEmail(input.email),
    code: input.code.replace(/\s/g, ""),
  });
  if (exchanged.error || !exchanged.data?.token) throw new Error(RESET_REJECTED);
  const reset = await backend().auth.resetPassword({
    otp: exchanged.data.token,
    newPassword: input.newPassword,
  });
  if (reset.error) throw new Error(RESET_REJECTED);
  clearLoginFailures(normalizeEmail(input.email));
  return { ok: true };
}

type DbError = { message?: string; code?: string } | null;

function failed(error: DbError, fallback: string): never {
  if (error?.code === "23514") throw new Error("Unknown move");
  throw new Error(fallback);
}

function asNumber(value: unknown): number {
  const number = typeof value === "number" ? value : typeof value === "string" ? Number(value) : NaN;
  if (!Number.isFinite(number)) throw new Error("Failed");
  return number;
}

function asSegments(value: unknown): { segment: string; degrees: number }[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const row = item as { segment?: unknown; degrees?: unknown };
    if (typeof row.segment !== "string" || typeof row.degrees !== "number") return [];
    return [{ segment: row.segment, degrees: row.degrees }];
  });
}

function asPose(value: unknown): Pose | null {
  if (!value || typeof value !== "object") return null;
  return value as Pose;
}

export async function saveAttempt(input: AttemptWrite): Promise<{ id: number }> {
  const user = await currentUser();
  if (!user) throw new Error("Not authenticated");
  const technique = techniqueByKey(input.techniqueKey);
  if (!technique) throw new Error("Unknown move");
  const { data, error } = await backend()
    .database.from("attempts")
    .insert({
      user_id: user.id,
      technique_key: input.techniqueKey,
      discipline: technique.discipline,
      score: input.score,
      balance: input.breakdown.balance,
      timing: input.breakdown.timing,
      extension: input.breakdown.extension,
      guard: input.breakdown.guard,
      weakest: input.weakest,
      segments: input.segments,
    })
    .select("id")
    .single();
  if (error || !data) failed(error, "Failed");
  return { id: asNumber((data as { id: unknown }).id) };
}

export async function listAttempts(): Promise<{ attempts: AttemptRecord[] }> {
  const user = await currentUser();
  if (!user) throw new Error("Not authenticated");
  const { data, error } = await backend()
    .database.from("attempts")
    .select("id, technique_key, discipline, score, balance, timing, extension, guard, weakest, segments, created_at")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(200);
  if (error || !data) failed(error, "Failed");
  const attempts = (data as Record<string, unknown>[]).map((row) => ({
    id: asNumber(row.id),
    techniqueKey: String(row.technique_key),
    discipline: String(row.discipline),
    score: asNumber(row.score),
    balance: asNumber(row.balance),
    timing: asNumber(row.timing),
    extension: asNumber(row.extension),
    guard: asNumber(row.guard),
    weakest: String(row.weakest),
    segments: asSegments(row.segments),
    createdAt: new Date(String(row.created_at)),
  }));
  return { attempts };
}

export async function readReference(input: {
  techniqueKey: string;
}): Promise<{ pose: Pose | null; savedAt: Date | null }> {
  const user = await currentUser();
  if (!user) throw new Error("Not authenticated");
  const { data, error } = await backend()
    .database.from("reference_poses")
    .select("pose, created_at")
    .eq("user_id", user.id)
    .eq("technique_key", input.techniqueKey)
    .maybeSingle();
  if (error) failed(error, "Failed");
  if (!data) return { pose: null, savedAt: null };
  const row = data as { pose?: unknown; created_at?: unknown };
  return {
    pose: asPose(row.pose),
    savedAt: row.created_at ? new Date(String(row.created_at)) : null,
  };
}

export async function saveReference(input: { techniqueKey: string; pose: Pose }): Promise<{ ok: true }> {
  const user = await currentUser();
  if (!user) throw new Error("Not authenticated");
  if (!techniqueByKey(input.techniqueKey)) throw new Error("Unknown move");
  const { error } = await backend()
    .database.from("reference_poses")
    .upsert(
      {
        user_id: user.id,
        technique_key: input.techniqueKey,
        pose: input.pose,
        created_at: new Date().toISOString(),
      },
      { onConflict: "user_id,technique_key" },
    );
  if (error) failed(error, "Failed");
  return { ok: true };
}

export async function listReferenceKeys(): Promise<{ keys: string[] }> {
  const user = await currentUser();
  if (!user) throw new Error("Not authenticated");
  const { data, error } = await backend()
    .database.from("reference_poses")
    .select("technique_key")
    .eq("user_id", user.id);
  if (error || !data) failed(error, "Failed");
  return { keys: (data as { technique_key?: unknown }[]).map((row) => String(row.technique_key)) };
}
