// Test-only support for endpoint specs: signed session cookies, Request builders and
// a chainable stand-in for the Kysely query builder. No project module that reads
// process.env at load time is imported here, so this file is safe to import after
// helpers/testEnv.
import { SignJWT } from "jose";
import superjson from "superjson";
import { TEST_JWT_SECRET } from "./testEnv";

export const SESSION_COOKIE = "floot_built_app_session";

/** A `cookie` header value carrying a validly signed session token. */
export async function sessionCookie(sessionId = "test-session") {
  const now = Date.now();
  const token = await new SignJWT({ id: sessionId, createdAt: now, lastAccessed: now })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("1d")
    .sign(new TextEncoder().encode(TEST_JWT_SECRET));
  return `${SESSION_COOKIE}=${token}`;
}

export function apiGet(path: string, cookie?: string) {
  return new Request(`http://localhost/_api${path}`, { method: "GET", headers: cookie ? { cookie } : {} });
}

export function apiPost(path: string, body: unknown, cookie?: string) {
  return new Request(`http://localhost/_api${path}`, {
    method: "POST",
    body: typeof body === "string" ? body : superjson.stringify(body),
    headers: { "Content-Type": "application/json", ...(cookie ? { cookie } : {}) },
  });
}

export async function readBody<T = Record<string, unknown>>(response: Response): Promise<T> {
  return superjson.parse<T>(await response.text());
}

export type StubCall = { op: "select" | "insert" | "delete" | "update"; table: string; method: string; args: unknown[] };

/** Chainable stand-in: every builder method returns itself; execute* resolve the rows. */
function queryStub(rows: unknown[], failure: unknown, record: (method: string, args: unknown[]) => void) {
  const stub: unknown = new Proxy(function () {}, {
    get(_target, prop) {
      if (prop === "then") return undefined;
      if (prop === "execute") return async () => (failure ? Promise.reject(failure) : rows);
      if (prop === "executeTakeFirst") return async () => (failure ? Promise.reject(failure) : rows[0]);
      if (prop === "executeTakeFirstOrThrow") {
        return async () => {
          if (failure) throw failure;
          if (rows.length === 0) throw new Error("no result");
          return rows[0];
        };
      }
      return (...args: unknown[]) => {
        record(String(prop), args);
        return stub;
      };
    },
  });
  return stub;
}

export type DbStubConfig = {
  select?: Record<string, unknown[]>;
  insert?: Record<string, unknown[]>;
  delete?: Record<string, unknown[]>;
  update?: Record<string, unknown[]>;
  /** A table name -> error that every query on it rejects with. */
  failures?: Record<string, unknown>;
  /** Makes db.transaction().execute(...) reject with this. */
  transactionError?: unknown;
};

/** Functions to hand to spyOn(db, ...).and.callFake(...). `calls` records every builder call. */
export function dbStubs(config: DbStubConfig = {}) {
  const calls: StubCall[] = [];
  const make = (op: StubCall["op"], rows: Record<string, unknown[]> = {}) => (table: string) => {
    calls.push({ op, table, method: op, args: [table] });
    return queryStub(rows[table] ?? [], config.failures?.[table], (method, args) => calls.push({ op, table, method, args }));
  };
  const select = make("select", config.select);
  const insert = make("insert", config.insert);
  const remove = make("delete", config.delete);
  const update = make("update", config.update);
  const trx = { selectFrom: select, insertInto: insert, deleteFrom: remove, updateTable: update };
  const transaction = () => ({
    execute: async (run: (t: typeof trx) => Promise<unknown>) => {
      if (config.transactionError) throw config.transactionError;
      return run(trx);
    },
  });
  return { calls, select, insert, remove, update, transaction };
}

/** The joined session + user row getServerUserSession reads. */
export function sessionUserRow(overrides: Record<string, unknown> = {}) {
  const now = new Date();
  return {
    sessionId: "test-session",
    sessionCreatedAt: now,
    sessionLastAccessed: now,
    id: 7,
    email: "fighter@example.com",
    displayName: "Test Fighter",
    role: "user",
    avatarUrl: null,
    ...overrides,
  };
}

/** Arguments passed to a builder method, e.g. callArgs(calls, "insert", "attempts", "values"). */
export function callArgs(calls: StubCall[], op: StubCall["op"], table: string, method: string) {
  return calls.filter((c) => c.op === op && c.table === table && c.method === method).map((c) => c.args);
}
