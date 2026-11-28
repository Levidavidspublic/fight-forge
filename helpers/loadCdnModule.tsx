// Loads an ES module from a CDN through an injected <script type="module">, so the
// app bundler never tries to resolve it. Cached per URL. (From Form Coach.)
const cache = new Map<string, Promise<unknown>>();
let counter = 0;

export function loadCdnModule<T>(url: string): Promise<T> {
  const cached = cache.get(url);
  if (cached) return cached as Promise<T>;
  const promise = new Promise<T>((resolve, reject) => {
    const key = `__fightForgeModule${++counter}`;
    const script = document.createElement("script");
    script.type = "module";
    script.textContent = `import * as m from ${JSON.stringify(url)}; window[${JSON.stringify(key)}] = m; window.dispatchEvent(new Event(${JSON.stringify(key)}));`;
    const timer = setTimeout(() => {
      cache.delete(url);
      reject(new Error("A required library could not load. Check your connection and try again."));
    }, 30_000);
    window.addEventListener(
      key,
      () => {
        clearTimeout(timer);
        resolve((window as unknown as Record<string, T>)[key]);
      },
      { once: true },
    );
    document.head.appendChild(script);
  });
  cache.set(url, promise);
  return promise;
}