// Test-only: dummy environment for specs that import server code. Import this FIRST
// in a spec (before any endpoint or helper that reads process.env at load time).
// These values are fake and only live inside the test run: the values the process
// had before are saved here, and each describe block that calls useTestEnv() puts
// them back when it finishes.
export const TEST_JWT_SECRET = "test-secret";
export const TEST_DATABASE_URL = "postgres://test:test@127.0.0.1:1/test";

// Jasmine's globals, which only exist while specs run.
declare const beforeAll: (action: () => void) => void;
declare const afterAll: (action: () => void) => void;

const TEST_ENV: Record<string, string> = {
  JWT_SECRET: TEST_JWT_SECRET,
  FLOOT_DATABASE_URL: TEST_DATABASE_URL,
};

const env = process.env as Record<string, string | undefined>;

// In the browser preview, process.env refuses to be read; this file is only useful
// inside a test run, so a refused read just means "nothing to remember".
function readEnv(key: string): string | undefined {
  try {
    return env[key];
  } catch {
    return undefined;
  }
}

// What the process had before this file was first imported (undefined = not set).
const ORIGINAL_ENV: Record<string, string | undefined> = {};
for (const key of Object.keys(TEST_ENV)) ORIGINAL_ENV[key] = readEnv(key);

/** Sets the fake values. Safe to call again. */
export function applyTestEnv() {
  for (const [key, value] of Object.entries(TEST_ENV)) env[key] = value;
}

/** Puts back exactly what the process had before: deletes a key that was not set. */
export function restoreTestEnv() {
  for (const [key, original] of Object.entries(ORIGINAL_ENV)) {
    if (original === undefined) delete env[key];
    else env[key] = original;
  }
}

/** Call at the top of a describe block: fake env for its specs, original env afterwards. */
export function useTestEnv() {
  beforeAll(applyTestEnv);
  afterAll(restoreTestEnv);
}

// Modules that read the environment while they load need the values at import time.
applyTestEnv();
