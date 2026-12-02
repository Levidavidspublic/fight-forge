import { renderHook, waitFor } from "@testing-library/react";
import { useDebounce } from "./useDebounce";

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

describe("useDebounce", () => {
  it("returns the first value immediately", () => {
    const { result } = renderHook(() => useDebounce("jab", 50));
    expect(result.current).toBe("jab");
  });

  it("keeps the old value until the delay has passed, then switches", async () => {
    const { result, rerender } = renderHook(({ value }) => useDebounce(value, 60), { initialProps: { value: "jab" } });
    rerender({ value: "cross" });
    expect(result.current).toBe("jab");
    // Jasmine's expect() does not throw, so poll with a throwing check.
    await waitFor(() => {
      if (result.current !== "cross") throw new Error("not yet");
    });
    expect(result.current).toBe("cross");
  });

  it("only applies the last value when it changes again before the delay ends", async () => {
    const { result, rerender } = renderHook(({ value }) => useDebounce(value, 80), { initialProps: { value: "a" } });
    rerender({ value: "b" });
    await sleep(30);
    rerender({ value: "c" });
    await sleep(30);
    expect(result.current).toBe("a");
    await waitFor(() => {
      if (result.current !== "c") throw new Error("not yet");
    });
    expect(result.current).toBe("c");
  });

  it("does not update after the hook is unmounted", async () => {
    const { result, rerender, unmount } = renderHook(({ value }) => useDebounce(value, 40), { initialProps: { value: 1 } });
    rerender({ value: 2 });
    unmount();
    await sleep(100);
    expect(result.current).toBe(1);
  });
});
