// Test-only: providers the app's components expect, and a fake fetch that answers the
// app's /_api calls from a table instead of the network. Deliberately free of any
// @testing-library import so the app's own bundle never sees test-only packages;
// the render function itself lives in helpers/renderApp.spec.tsx.
import React from "react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import superjson from "superjson";
import { LanguageProvider } from "./i18n";

export function makeQueryClient() {
  return new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 }, mutations: { retry: false } } });
}

export const AppProviders: React.FC<{ client: QueryClient; route: string; children: React.ReactNode }> = ({ client, route, children }) => (
  <QueryClientProvider client={client}>
    <LanguageProvider>
      <MemoryRouter initialEntries={[route]}>{children}</MemoryRouter>
    </LanguageProvider>
  </QueryClientProvider>
);

export function jsonResponse(body: unknown, status = 200) {
  return new Response(superjson.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

type RouteHandler = (init?: RequestInit) => Response | Promise<Response>;

/** A fake fetch: "GET /_api/ff/attempts" -> handler. Anything not listed fails the test loudly. */
export function apiRoutes(routes: Record<string, RouteHandler>) {
  return async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url, "http://localhost");
    const key = `${(init?.method ?? "GET").toUpperCase()} ${url.pathname}`;
    const handler = routes[key];
    if (!handler) throw new Error(`Unmocked request: ${key}`);
    return handler(init);
  };
}
