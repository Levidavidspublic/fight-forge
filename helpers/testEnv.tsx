// Test-only: dummy environment for specs that import server code. Import this FIRST
// in a spec (before any endpoint or helper that reads process.env at load time).
// These values are fake and only live inside the test run.
export const TEST_JWT_SECRET = "test-secret";
export const TEST_DATABASE_URL = "postgres://test:test@127.0.0.1:1/test";

process.env.JWT_SECRET = TEST_JWT_SECRET;
process.env.FLOOT_DATABASE_URL = TEST_DATABASE_URL;
