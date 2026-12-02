import { expect, vi } from "vitest";

expect.extend({
  toBeTrue(received: unknown) {
    const pass = received === true;
    return { pass, message: () => `expected ${String(received)} to be true` };
  },
  toBeFalse(received: unknown) {
    const pass = received === false;
    return { pass, message: () => `expected ${String(received)} to be false` };
  },
});

function createSpy(name?: string) {
  void name;
  const fn = vi.fn();
  const spy = Object.assign(fn, {
    and: {
      returnValue(value: unknown) {
        fn.mockReturnValue(value);
        return spy;
      },
    },
  });
  return spy;
}

Object.assign(globalThis, {
  jasmine: {
    createSpy,
    any: (expected: unknown) => expect.any(expected as never),
  },
});
