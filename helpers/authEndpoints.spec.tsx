import { useTestEnv } from "./testEnv";
import { createHash } from "crypto";
import { compare } from "bcryptjs";
import { sendEmail } from "@floot/email";
import { db } from "./db";
import { handle as register } from "../endpoints/auth/register_with_password_POST";
import { handle as login } from "../endpoints/auth/login_with_password_POST";
import { handle as logout } from "../endpoints/auth/logout_POST";
import { handle as session } from "../endpoints/auth/session_GET";
import { handle as requestReset } from "../endpoints/auth/request_password_reset_POST";
import { handle as resetPassword } from "../endpoints/auth/reset_password_POST";
import { apiGet, apiPost, callArgs, dbStubs, readBody, sessionCookie, sessionUserRow, type DbStubConfig } from "./testSupport";

function stubDb(config: DbStubConfig = {}) {
  const stubs = dbStubs(config);
  spyOn(db, "selectFrom").and.callFake(stubs.select as never);
  spyOn(db, "insertInto").and.callFake(stubs.insert as never);
  spyOn(db, "deleteFrom").and.callFake(stubs.remove as never);
  spyOn(db, "updateTable").and.callFake(stubs.update as never);
  spyOn(db, "transaction").and.callFake(stubs.transaction as never);
  return stubs;
}

const message = async (response: Response) => (await readBody<{ message: string }>(response)).message;
const throwawayPassword = "Throwaway-pass-1";

describe("POST /auth/register_with_password", () => {
  useTestEnv();
  const body = { email: "New@Example.COM", password: throwawayPassword, displayName: "New Fighter" };

  it("creates the account, a hashed password and a session cookie", async () => {
    const stubs = stubDb({
      select: { users: [] },
      insert: { users: [{ id: 9, email: "new@example.com", displayName: "New Fighter", createdAt: new Date() }] },
    });
    const response = await register(apiPost("/auth/register_with_password", body));
    expect(response.status).toBe(200);
    const result = await readBody<{ user: { email: string; role: string; displayName: string } }>(response);
    expect(result.user.email).toBe("new@example.com");
    expect(result.user.role).toBe("user");
    expect(result.user.displayName).toBe("New Fighter");

    const cookie = response.headers.get("set-cookie") ?? "";
    expect(cookie).toContain("floot_built_app_session=");
    expect(cookie).toContain("HttpOnly");
    expect(cookie).toContain("Secure");

    const [user] = callArgs(stubs.calls, "insert", "users", "values")[0] as [Record<string, unknown>];
    expect(user["email"]).toBe("new@example.com"); // stored lowercase
    expect(user["role"]).toBe("user"); // never admin from sign-up
    const [password] = callArgs(stubs.calls, "insert", "userPasswords", "values")[0] as [Record<string, string | number>];
    expect(password["userId"]).toBe(9);
    expect(password["passwordHash"]).not.toBe(throwawayPassword);
    expect(await compare(throwawayPassword, String(password["passwordHash"]))).toBeTrue();
    expect(callArgs(stubs.calls, "insert", "sessions", "values").length).toBe(1);
  });

  it("answers 409 when the email is already registered, and creates nothing", async () => {
    const stubs = stubDb({ select: { users: [{ id: 1 }] } });
    const response = await register(apiPost("/auth/register_with_password", body));
    expect(response.status).toBe(409);
    expect(await message(response)).toBe("email already in use");
    expect(callArgs(stubs.calls, "insert", "users", "values").length).toBe(0);
  });

  it("answers 409 when two sign-ups race and the unique index refuses the second", async () => {
    stubDb({ select: { users: [] }, transactionError: { code: "23505" } });
    const response = await register(apiPost("/auth/register_with_password", body));
    expect(response.status).toBe(409);
  });

  const invalid: [string, Record<string, unknown>, RegExp][] = [
    ["an email without an @", { email: "nobody" }, /Email is required/],
    ["a password under 8 characters", { password: "short" }, /at least 8 characters/],
    ["an empty display name", { displayName: "" }, /Name is required/],
  ];
  for (const [label, patch, expected] of invalid) {
    it(`answers 400 for ${label} and creates nothing`, async () => {
      const stubs = stubDb({ select: { users: [] } });
      const response = await register(apiPost("/auth/register_with_password", { ...body, ...patch }));
      expect(response.status).toBe(400);
      expect(await message(response)).toMatch(expected);
      expect(callArgs(stubs.calls, "insert", "users", "values").length).toBe(0);
    });
  }

  it("answers 400 for a body that is not JSON", async () => {
    stubDb();
    expect((await register(apiPost("/auth/register_with_password", "oops"))).status).toBe(400);
  });
});

describe("POST /auth/login_with_password", () => {
  useTestEnv();

  it("answers 400 for a malformed email and never reaches the database", async () => {
    const stubs = stubDb();
    const response = await login(apiPost("/auth/login_with_password", { email: "nobody", password: "x" }));
    expect(response.status).toBe(400);
    expect(await message(response)).toBe("Authentication failed");
    expect(stubs.calls.length).toBe(0);
  });

  it("answers 400 for an empty password and for a body that is not JSON", async () => {
    stubDb();
    expect((await login(apiPost("/auth/login_with_password", { email: "a@example.com", password: "" }))).status).toBe(400);
    expect((await login(apiPost("/auth/login_with_password", "oops"))).status).toBe(400);
  });
});

describe("GET /auth/session", () => {
  useTestEnv();

  // The sessions table only answers when the query filtered on exactly this session id.
  const SESSION_ID = "session-id-from-the-cookie";
  const sessionFor = (id: string) => (wheres: unknown[][]) =>
    wheres.some(([column, operator, value]) => column === "sessions.id" && operator === "=" && value === id)
      ? [sessionUserRow({ sessionId: id })]
      : [];

  it("answers 401 without a cookie", async () => {
    stubDb();
    const response = await session(apiGet("/auth/session"));
    expect(response.status).toBe(401);
    expect((await readBody<{ error: string }>(response)).error).toBe("Not authenticated");
  });

  it("answers 401 when the session was revoked in the database", async () => {
    stubDb({ select: { sessions: [] } });
    expect((await session(apiGet("/auth/session", await sessionCookie(SESSION_ID)))).status).toBe(401);
  });

  it("looks the session up by the id in the cookie, and by nothing else", async () => {
    const stubs = stubDb({ select: { sessions: sessionFor(SESSION_ID) } });
    const response = await session(apiGet("/auth/session", await sessionCookie(SESSION_ID)));
    expect(response.status).toBe(200);
    expect(callArgs(stubs.calls, "select", "sessions", "where")).toContain(["sessions.id", "=", SESSION_ID]);
  });

  it("answers 401 for a signed cookie whose session id is not the stored one", async () => {
    // The table holds a row for SESSION_ID only; a different id must not find it.
    stubDb({ select: { sessions: sessionFor(SESSION_ID) } });
    expect((await session(apiGet("/auth/session", await sessionCookie("some-other-session")))).status).toBe(401);
  });

  it("returns the signed-in user (and nothing private) and refreshes the cookie", async () => {
    stubDb({ select: { sessions: sessionFor(SESSION_ID) } });
    const response = await session(apiGet("/auth/session", await sessionCookie(SESSION_ID)));
    expect(response.status).toBe(200);
    const result = await readBody<{ user: Record<string, unknown> }>(response);
    expect(result.user).toEqual({ id: 7, email: "fighter@example.com", displayName: "Test Fighter", avatarUrl: null, role: "user" });
    expect(response.headers.get("set-cookie")).toContain("floot_built_app_session=");
  });
});

describe("POST /auth/logout", () => {
  useTestEnv();

  it("answers 401 without a session", async () => {
    stubDb();
    expect((await logout(apiPost("/auth/logout", {}))).status).toBe(401);
  });

  it("deletes the session row and clears the cookie", async () => {
    const stubs = stubDb();
    const response = await logout(apiPost("/auth/logout", {}, await sessionCookie("abc")));
    expect(response.status).toBe(200);
    expect(response.headers.get("set-cookie")).toContain("Max-Age=0");
    expect(callArgs(stubs.calls, "delete", "sessions", "where")[0]).toEqual(["id", "=", "abc"]);
  });
});

describe("POST /auth/request_password_reset", () => {
  useTestEnv();
  const sha = (userId: number, code: string) => createHash("sha256").update(`${userId}:${code}`).digest("hex");

  // sendEmail is a spy owned by the test runtime. Start every spec from a clean one:
  // no recorded calls and a fresh behaviour that answers "sent".
  beforeEach(() => {
    const emailSpy = sendEmail as jasmine.Spy;
    emailSpy.calls.reset();
    emailSpy.and.resolveTo({ ok: true, messageId: "default" });
  });

  it("answers 400 for a malformed email", async () => {
    stubDb();
    const response = await requestReset(apiPost("/auth/request_password_reset", { email: "nobody" }));
    expect(response.status).toBe(400);
    expect(await message(response)).toBe("Could not send a reset code");
  });

  it("gives the same 200 answer for an unknown address and sends no email", async () => {
    stubDb({ select: { users: [] } });
    const response = await requestReset(apiPost("/auth/request_password_reset", { email: "ghost@example.com" }));
    expect(response.status).toBe(200);
    expect(await readBody(response)).toEqual({ ok: true });
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it("emails an 8-digit code to a known user and stores only its hash", async () => {
    (sendEmail as jasmine.Spy).and.resolveTo({ ok: true, messageId: "m1" });
    const stubs = stubDb({ select: { users: [{ id: 3, email: "fighter@example.com" }], passwordResetCodes: [{ count: 0 }] } });
    const response = await requestReset(apiPost("/auth/request_password_reset", { email: "Fighter@Example.com" }));
    expect(response.status).toBe(200);
    expect(sendEmail).toHaveBeenCalledTimes(1);
    const sent = (sendEmail as jasmine.Spy).calls.mostRecent().args[0] as { to: string; text: string };
    expect(sent.to).toBe("fighter@example.com");
    const code = /is (\d{8})\n/.exec(sent.text)?.[1] ?? "";
    expect(code).toMatch(/^\d{8}$/);
    const [stored] = callArgs(stubs.calls, "insert", "passwordResetCodes", "values")[0] as [Record<string, unknown>];
    expect(stored["codeHash"]).toBe(sha(3, code));
    expect(stored["codeHash"]).not.toContain(code);
  });

  it("stops sending after 3 codes in an hour but still answers 200", async () => {
    stubDb({ select: { users: [{ id: 3, email: "fighter@example.com" }], passwordResetCodes: [{ count: 3 }] } });
    const response = await requestReset(apiPost("/auth/request_password_reset", { email: "fighter@example.com" }));
    expect(response.status).toBe(200);
    expect(sendEmail).not.toHaveBeenCalled();
  });
});

describe("POST /auth/reset_password", () => {
  useTestEnv();
  const sha = (userId: number, code: string) => createHash("sha256").update(`${userId}:${code}`).digest("hex");
  const input = { email: "fighter@example.com", code: "12345678", newPassword: "Brand-new-pass-1" };
  const wrongOrExpired = "That code is wrong or has expired. Request a new one.";
  const future = () => new Date(Date.now() + 10 * 60 * 1000);

  it("answers 400 for a short new password or a missing code", async () => {
    stubDb();
    expect((await resetPassword(apiPost("/auth/reset_password", { ...input, newPassword: "short" }))).status).toBe(400);
    expect((await resetPassword(apiPost("/auth/reset_password", { ...input, code: "   " }))).status).toBe(400);
  });

  it("answers 400 'wrong or expired' for an unknown email (no account leak)", async () => {
    stubDb({ select: { users: [] } });
    const response = await resetPassword(apiPost("/auth/reset_password", input));
    expect(response.status).toBe(400);
    expect(await message(response)).toBe(wrongOrExpired);
  });

  it("rejects an expired code", async () => {
    stubDb({
      select: { users: [{ id: 3 }], passwordResetCodes: [{ id: 1, codeHash: sha(3, "12345678"), expiresAt: new Date(Date.now() - 1000), attempts: 0 }] },
    });
    const response = await resetPassword(apiPost("/auth/reset_password", input));
    expect(response.status).toBe(400);
    expect(await message(response)).toBe(wrongOrExpired);
  });

  it("rejects a wrong code and counts the attempt", async () => {
    const stubs = stubDb({
      select: { users: [{ id: 3 }], passwordResetCodes: [{ id: 1, codeHash: sha(3, "87654321"), expiresAt: future(), attempts: 1 }] },
    });
    const response = await resetPassword(apiPost("/auth/reset_password", input));
    expect(response.status).toBe(400);
    expect(callArgs(stubs.calls, "update", "passwordResetCodes", "set")[0]).toEqual([{ attempts: 2 }]);
    expect(callArgs(stubs.calls, "insert", "userPasswords", "values").length).toBe(0);
  });

  it("locks a code after 5 wrong attempts even when the code is right", async () => {
    const stubs = stubDb({
      select: { users: [{ id: 3 }], passwordResetCodes: [{ id: 1, codeHash: sha(3, "12345678"), expiresAt: future(), attempts: 5 }] },
    });
    const response = await resetPassword(apiPost("/auth/reset_password", input));
    expect(response.status).toBe(400);
    expect(callArgs(stubs.calls, "insert", "userPasswords", "values").length).toBe(0);
  });

  it("sets the new password, burns the code and signs the user out everywhere on a right code", async () => {
    const stubs = stubDb({
      select: { users: [{ id: 3 }], passwordResetCodes: [{ id: 1, codeHash: sha(3, "12345678"), expiresAt: future(), attempts: 0 }] },
    });
    const response = await resetPassword(apiPost("/auth/reset_password", { ...input, code: "1234 5678" }));
    expect(response.status).toBe(200);
    expect(await readBody(response)).toEqual({ ok: true });
    const [stored] = callArgs(stubs.calls, "insert", "userPasswords", "values")[0] as [Record<string, string | number>];
    expect(stored["userId"]).toBe(3);
    expect(await compare(input.newPassword, String(stored["passwordHash"]))).toBeTrue();
    expect(callArgs(stubs.calls, "update", "passwordResetCodes", "set")[0]).toEqual([jasmine.objectContaining({ usedAt: jasmine.any(Date) })]);
    expect(callArgs(stubs.calls, "delete", "sessions", "where")[0]).toEqual(["userId", "=", 3]);
  });
});
