import type { InsForgeClient } from "@insforge/sdk";
import { expect, vi } from "vitest";
import {
  listAttempts,
  listReferenceKeys,
  loginWithPassword,
  logout,
  clearLoginLockouts,
  setLoginLockoutClock,
  readReference,
  readSession,
  registerWithPassword,
  requestPasswordReset,
  resetPassword,
  saveAttempt,
  saveReference,
  setFightForgeBackend,
} from "./insforge";

type AuthUser = {
  id: string;
  email: string;
  emailVerified: boolean;
  createdAt: string;
  updatedAt: string;
  profile: { name?: string; avatar_url?: string; role?: string } | null;
  metadata: null;
};

const ada: AuthUser = {
  id: "00000000-0000-4000-8000-000000000001",
  email: "ada@example.com",
  emailVerified: true,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
  profile: { name: "Ada", avatar_url: "https://example.com/ada.png" },
  metadata: null,
};

type DbResult = { data: unknown; error: { message?: string; code?: string } | null };

function queryChain(result: DbResult) {
  const builder = {
    select: vi.fn(() => builder),
    insert: vi.fn(() => builder),
    upsert: vi.fn(() => builder),
    eq: vi.fn(() => builder),
    order: vi.fn(() => builder),
    limit: vi.fn(() => builder),
    maybeSingle: vi.fn(() => Promise.resolve(result)),
    single: vi.fn(() => Promise.resolve(result)),
    then: (
      onFulfilled?: (value: DbResult) => unknown,
      onRejected?: (reason: unknown) => unknown,
    ) => Promise.resolve(result).then(onFulfilled, onRejected),
  };
  return builder;
}

function install(options: {
  user?: AuthUser | null;
  signInError?: { statusCode: number; message: string } | null;
  signUp?: { data: unknown; error: { statusCode: number; message: string } | null };
  db?: Record<string, DbResult>;
}) {
  const tables = new Map<string, ReturnType<typeof queryChain>>();
  const from = vi.fn((table: string) => {
    const chain = queryChain(options.db?.[table] ?? { data: [], error: null });
    tables.set(table, chain);
    return chain;
  });
  const auth = {
    signInWithPassword: vi.fn(async () =>
      options.signInError
        ? { data: null, error: options.signInError }
        : { data: { user: options.user ?? ada, accessToken: "session" }, error: null },
    ),
    signUp: vi.fn(async () => options.signUp ?? { data: { user: ada, accessToken: "session" }, error: null }),
    getCurrentUser: vi.fn(async () => ({
      data: { user: options.user === undefined ? ada : options.user },
      error: null,
    })),
    signOut: vi.fn(async () => ({ error: null })),
    sendResetPasswordEmail: vi.fn(async () => ({ data: { success: true, message: "sent" }, error: null })),
    exchangeResetPasswordToken: vi.fn(
      async (): Promise<{
        data: { token: string; expiresAt: string } | null;
        error: { statusCode: number; message: string } | null;
      }> => ({ data: { token: "reset-token", expiresAt: "2026-01-01T00:15:00.000Z" }, error: null }),
    ),
    resetPassword: vi.fn(async () => ({ data: { message: "ok" }, error: null })),
  };
  setFightForgeBackend({ auth, database: { from } } as unknown as InsForgeClient);
  return { auth, from, tables };
}

describe("insforge data module", () => {
  afterEach(() => {
    setFightForgeBackend(null);
    setLoginLockoutClock(null);
    clearLoginLockouts();
  });

  it("signs in with email and password and maps the InsForge user", async () => {
    const { auth } = install({});
    const result = await loginWithPassword({ email: " Ada@Example.com ", password: "secret-pass" });
    expect(auth.signInWithPassword).toHaveBeenCalledWith({
      method: "password",
      email: "ada@example.com",
      password: "secret-pass",
    });
    expect(result.user).toEqual({
      id: ada.id,
      email: ada.email,
      displayName: "Ada",
      avatarUrl: "https://example.com/ada.png",
      role: "user",
    });
  });

  it("rejects a bad password with the same message the login form already shows", async () => {
    install({ signInError: { statusCode: 401, message: "nope" } });
    await expect(loginWithPassword({ email: "ada@example.com", password: "wrong" })).rejects.toThrow(
      "Invalid email or password",
    );
  });

  it("locks an address for 15 minutes after five bad passwords and does not ask InsForge again", async () => {
    const start = Date.parse("2026-12-02T12:00:00.000Z");
    let now = start;
    setLoginLockoutClock(() => now);
    install({ signInError: { statusCode: 401, message: "nope" } });
    for (let attempt = 0; attempt < 5; attempt += 1) {
      await expect(loginWithPassword({ email: "Ada@Example.com", password: "wrong" })).rejects.toThrow(
        "Invalid email or password",
      );
    }
    const { auth } = install({ signInError: { statusCode: 401, message: "nope" } });
    await expect(loginWithPassword({ email: " ada@example.com ", password: "wrong" })).rejects.toThrow(
      "Too many failed login attempts. Account locked for 15 more minutes.",
    );
    expect(auth.signInWithPassword).not.toHaveBeenCalled();
    now = start + 14 * 60 * 1000;
    await expect(loginWithPassword({ email: "ada@example.com", password: "wrong" })).rejects.toThrow(
      "Too many failed login attempts. Account locked for 1 more minutes.",
    );
    expect(auth.signInWithPassword).not.toHaveBeenCalled();
    now = start + 15 * 60 * 1000;
    await expect(loginWithPassword({ email: "ada@example.com", password: "wrong" })).rejects.toThrow(
      "Invalid email or password",
    );
    expect(auth.signInWithPassword).toHaveBeenCalledTimes(1);
  });

  it("clears the login lockout after a successful sign-in", async () => {
    setLoginLockoutClock(() => Date.parse("2026-12-02T12:00:00.000Z"));
    install({ signInError: { statusCode: 401, message: "nope" } });
    for (let attempt = 0; attempt < 4; attempt += 1) {
      await expect(loginWithPassword({ email: "ada@example.com", password: "wrong" })).rejects.toThrow(
        "Invalid email or password",
      );
    }
    install({});
    await loginWithPassword({ email: "ada@example.com", password: "secret-pass" });
    install({ signInError: { statusCode: 401, message: "nope" } });
    for (let attempt = 0; attempt < 4; attempt += 1) {
      await expect(loginWithPassword({ email: "ada@example.com", password: "wrong" })).rejects.toThrow(
        "Invalid email or password",
      );
    }
  });

  it("clears the login lockout after a password reset", async () => {
    setLoginLockoutClock(() => Date.parse("2026-12-02T12:00:00.000Z"));
    install({ signInError: { statusCode: 401, message: "nope" } });
    for (let attempt = 0; attempt < 4; attempt += 1) {
      await expect(loginWithPassword({ email: "ada@example.com", password: "wrong" })).rejects.toThrow(
        "Invalid email or password",
      );
    }
    await resetPassword({ email: "Ada@Example.com", code: "12345678", newPassword: "new-secret" });
    for (let attempt = 0; attempt < 4; attempt += 1) {
      await expect(loginWithPassword({ email: "ada@example.com", password: "wrong" })).rejects.toThrow(
        "Invalid email or password",
      );
    }
  });

  it("does not count an InsForge outage toward the login lockout", async () => {
    install({ signInError: { statusCode: 500, message: "down" } });
    for (let attempt = 0; attempt < 5; attempt += 1) {
      await expect(loginWithPassword({ email: "ada@example.com", password: "wrong" })).rejects.toThrow(
        "Authentication failed",
      );
    }
    const { auth } = install({ signInError: { statusCode: 401, message: "nope" } });
    await expect(loginWithPassword({ email: "ada@example.com", password: "wrong" })).rejects.toThrow(
      "Invalid email or password",
    );
    expect(auth.signInWithPassword).toHaveBeenCalledTimes(1);
  });

  it("registers and signs in when InsForge returns a session", async () => {
    const { auth } = install({});
    const result = await registerWithPassword({
      email: "Ada@Example.com",
      password: "secret-pass",
      displayName: "Ada",
    });
    expect(auth.signUp).toHaveBeenCalledWith({
      email: "ada@example.com",
      password: "secret-pass",
      name: "Ada",
    });
    expect(result.user.displayName).toBe("Ada");
    expect(result.user.role).toBe("user");
  });

  it("reports an email that is already in use", async () => {
    install({ signUp: { data: null, error: { statusCode: 409, message: "already registered" } } });
    await expect(
      registerWithPassword({ email: "ada@example.com", password: "secret-pass", displayName: "Ada" }),
    ).rejects.toThrow("email already in use");
  });

  it("does not pretend a session exists when email verification is still required", async () => {
    install({
      signUp: {
        data: { user: ada, accessToken: null, requireEmailVerification: true },
        error: null,
      },
    });
    await expect(
      registerWithPassword({ email: "ada@example.com", password: "secret-pass", displayName: "Ada" }),
    ).rejects.toThrow("Check your email to verify this account, then sign in.");
  });

  it("reads the current session and reports a missing one without throwing", async () => {
    install({});
    await expect(readSession()).resolves.toEqual({
      user: {
        id: ada.id,
        email: ada.email,
        displayName: "Ada",
        avatarUrl: "https://example.com/ada.png",
        role: "user",
      },
    });
    install({ user: null });
    await expect(readSession()).resolves.toEqual({ error: "Not authenticated" });
  });

  it("signs out through InsForge auth", async () => {
    const { auth } = install({});
    await expect(logout()).resolves.toEqual({ success: true, message: "Logged out successfully" });
    expect(auth.signOut).toHaveBeenCalled();
  });

  it("asks InsForge to email a reset code and then exchanges that code", async () => {
    const { auth } = install({});
    await expect(requestPasswordReset({ email: " Ada@Example.com " })).resolves.toEqual({ ok: true });
    expect(auth.sendResetPasswordEmail).toHaveBeenCalledWith({ email: "ada@example.com" });
    await expect(
      resetPassword({ email: "ada@example.com", code: "1234 5678", newPassword: "new-secret" }),
    ).resolves.toEqual({ ok: true });
    expect(auth.exchangeResetPasswordToken).toHaveBeenCalledWith({
      email: "ada@example.com",
      code: "12345678",
    });
    expect(auth.resetPassword).toHaveBeenCalledWith({ otp: "reset-token", newPassword: "new-secret" });
  });

  it("rejects an unusable reset code", async () => {
    const { auth } = install({});
    auth.exchangeResetPasswordToken.mockResolvedValue({ data: null, error: { statusCode: 400, message: "bad" } });
    await expect(
      resetPassword({ email: "ada@example.com", code: "00000000", newPassword: "new-secret" }),
    ).rejects.toThrow("That code is wrong or has expired. Request a new one.");
    expect(auth.resetPassword).not.toHaveBeenCalled();
  });

  it("refuses an unknown move before inserting an attempt", async () => {
    const { from } = install({});
    await expect(
      saveAttempt({
        techniqueKey: "not-a-move",
        score: 10,
        breakdown: { balance: 10, timing: 10, extension: 10, guard: 10 },
        weakest: "guard",
        segments: [],
      }),
    ).rejects.toThrow("Unknown move");
    expect(from).not.toHaveBeenCalled();
  });

  it("inserts an attempt for the signed-in user", async () => {
    const { tables } = install({
      db: { attempts: { data: { id: 7 }, error: null } },
    });
    await expect(
      saveAttempt({
        techniqueKey: "jab",
        score: 90,
        breakdown: { balance: 91, timing: 92, extension: 93, guard: 94 },
        weakest: "balance",
        segments: [{ segment: "Left forearm", degrees: 4 }],
      }),
    ).resolves.toEqual({ id: 7 });
    expect(tables.get("attempts")?.insert).toHaveBeenCalledWith({
      user_id: ada.id,
      technique_key: "jab",
      discipline: "striking",
      score: 90,
      balance: 91,
      timing: 92,
      extension: 93,
      guard: 94,
      weakest: "balance",
      segments: [{ segment: "Left forearm", degrees: 4 }],
    });
  });

  it("lists only the signed-in user's attempts", async () => {
    const { tables } = install({
      db: {
        attempts: {
          data: [
            {
              id: 7,
              technique_key: "jab",
              discipline: "striking",
              score: 90,
              balance: 91,
              timing: 92,
              extension: 93,
              guard: 94,
              weakest: "balance",
              segments: [{ segment: "Left forearm", degrees: 4 }],
              created_at: "2026-11-26T12:00:00.000Z",
            },
          ],
          error: null,
        },
      },
    });
    const listed = await listAttempts();
    expect(listed.attempts[0].techniqueKey).toBe("jab");
    expect(listed.attempts[0].createdAt.toISOString()).toBe("2026-11-26T12:00:00.000Z");
    expect(tables.get("attempts")?.eq).toHaveBeenCalledWith("user_id", ada.id);
  });

  it("saves and reads one reference pose per move for the signed-in user", async () => {
    const pose = { fps: 12, frames: [] };
    const { tables } = install({
      db: {
        reference_poses: {
          data: { pose, created_at: "2026-11-26T12:00:00.000Z" },
          error: null,
        },
      },
    });
    await expect(saveReference({ techniqueKey: "cross", pose })).resolves.toEqual({ ok: true });
    const table = tables.get("reference_poses");
    expect(table?.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        user_id: ada.id,
        technique_key: "cross",
        pose,
      }),
      { onConflict: "user_id,technique_key" },
    );
    const reference = await readReference({ techniqueKey: "cross" });
    expect(reference.pose).toEqual(pose);
    expect(reference.savedAt?.toISOString()).toBe("2026-11-26T12:00:00.000Z");
    install({
      db: { reference_poses: { data: null, error: null } },
    });
    await expect(readReference({ techniqueKey: "jab" })).resolves.toEqual({ pose: null, savedAt: null });
  });

  it("lists the signed-in user's reference keys", async () => {
    const { tables } = install({
      db: {
        reference_poses: {
          data: [{ technique_key: "jab" }, { technique_key: "cross" }],
          error: null,
        },
      },
    });
    await expect(listReferenceKeys()).resolves.toEqual({ keys: ["jab", "cross"] });
    expect(tables.get("reference_poses")?.eq).toHaveBeenCalledWith("user_id", ada.id);
  });

  it("requires a session before reading attempts", async () => {
    install({ user: null });
    await expect(listAttempts()).rejects.toThrow("Not authenticated");
  });
});
