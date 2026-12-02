import { act, renderHook } from "@testing-library/react";
import { useDebounce } from "./useDebounce";

// Time is driven by jasmine's fake clock, so nothing here sleeps for real.
const advance = (ms: number) =>
  act(() => {
    jasmine.clock().tick(ms);
  });

describe("useDebounce", () => {
  beforeEach(() => jasmine.clock().install());
  afterEach(() => jasmine.clock().uninstall());

  it("returns the first value immediately", () => {
    const { result } = renderHook(() => useDebounce("jab", 50));
    expect(result.current).toBe("jab");
  });

  it("keeps the old value until the delay has passed, then switches", () => {
    const { result, rerender } = renderHook(({ value }) => useDebounce(value, 60), { initialProps: { value: "jab" } });
    rerender({ value: "cross" });
    expect(result.current).toBe("jab");
    advance(59);
    expect(result.current).toBe("jab");
    advance(1);
    expect(result.current).toBe("cross");
  });

  it("only applies the last value when it changes again before the delay ends", () => {
    const { result, rerender } = renderHook(({ value }) => useDebounce(value, 80), { initialProps: { value: "a" } });
    rerender({ value: "b" });
    advance(30);
    rerender({ value: "c" });
    advance(30);
    expect(result.current).toBe("a");
    // 79 ms after the change to "c": still waiting. "b" never shows up.
    advance(49);
    expect(result.current).toBe("a");
    advance(1);
    expect(result.current).toBe("c");
  });

  it("cancels its pending timer when the hook is unmounted", () => {
    const { rerender, unmount } = renderHook(({ value }) => useDebounce(value, 40), { initialProps: { value: 1 } });

    // Watch the (fake) timer functions the hook calls from here on.
    const fakeSetTimeout = globalThis.setTimeout;
    const fakeClearTimeout = globalThis.clearTimeout;
    const started: unknown[] = [];
    const cancelled: unknown[] = [];
    globalThis.setTimeout = ((...args: Parameters<typeof setTimeout>) => {
      const handle = fakeSetTimeout(...args);
      started.push(handle);
      return handle;
    }) as typeof setTimeout;
    globalThis.clearTimeout = ((handle?: Parameters<typeof clearTimeout>[0]) => {
      cancelled.push(handle);
      return fakeClearTimeout(handle);
    }) as typeof clearTimeout;

    try {
      rerender({ value: 2 });
      expect(started.length).toBe(1);
      const pendingTimer = started[0];
      // Fake timer handles are objects that look equal to each other, so compare by identity.
      const wasCancelled = () => cancelled.some((handle) => handle === pendingTimer);
      expect(wasCancelled()).toBe(false); // still waiting, not yet cancelled

      unmount();
      expect(wasCancelled()).toBe(true); // unmount cancelled exactly that timer

      // Letting the delay pass afterwards must not start or run anything else.
      advance(100);
      expect(started.length).toBe(1);
    } finally {
      globalThis.setTimeout = fakeSetTimeout;
      globalThis.clearTimeout = fakeClearTimeout;
    }
  });
});
