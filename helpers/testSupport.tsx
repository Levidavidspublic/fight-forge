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

/**
 * The rows a table answers with. A plain array is returned for every query. A function
 * is given the arguments of every `where` call made so far on that query
 * (e.g. [["sessions.id", "=", "abc"]]) and returns the rows, so a spec can prove the
 * code really filtered by the value it should have.
 */
export type StubRows = unknown[] | ((wheres: unknown[][]) => unknown[]);

/**
 * Chainable stand-in: every builder method returns itself; execute* resolve the rows.
 * `onConflict(callback)` runs the callback against a recorder, so the conflict target
 * and the update set are visible as the calls "onConflict.columns" and
 * "onConflict.doUpdateSet" (see callArgs).
 */
function queryStub(rows: StubRows, failure: unknown, record: (method: string, args: unknown[]) => void) {
  const wheres: unknown[][] = [];
  const resolveRows = () => (typeof rows === "function" ? rows(wheres) : rows);
  const stub: unknown = new Proxy(function () {}, {
    get(_target, prop) {
      if (prop === "then") return undefined;
      if (prop === "execute") return async () => (failure ? Promise.reject(failure) : resolveRows());
      if (prop === "executeTakeFirst") return async () => (failure ? Promise.reject(failure) : resolveRows()[0]);
      if (prop === "executeTakeFirstOrThrow") {
        return async () => {
          if (failure) throw failure;
          const found = resolveRows();
          if (found.length === 0) throw new Error("no result");
          return found[0];
        };
      }
      if (prop === "onConflict") {
        return (...args: unknown[]) => {
          record("onConflict", args);
          if (typeof args[0] === "function") {
            const conflict: unknown = new Proxy(
              {},
              {
                get: (_t, method) => (...conflictArgs: unknown[]) => {
                  record(`onConflict.${String(method)}`, conflictArgs);
                  return conflict;
                },
              },
            );
            (args[0] as (oc: unknown) => unknown)(conflict);
          }
          return stub;
        };
      }
      return (...args: unknown[]) => {
        record(String(prop), args);
        if (prop === "where" || prop === "whereRef") wheres.push(args);
        return stub;
      };
    },
  });
  return stub;
}

export type DbStubConfig = {
  select?: Record<string, StubRows>;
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
  const make = (op: StubCall["op"], rows: Record<string, StubRows> = {}) => (table: string) => {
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
