import React from "react";
import { screen } from "@testing-library/react";
import { Route, Routes } from "react-router-dom";
import { AuthProvider } from "./useAuth";
import { AdminRoute, UserRoute } from "../components/ProtectedRoute";
import { apiRoutes, jsonResponse } from "./testRender";
import { renderApp } from "./renderApp.spec";

const user = (role: "user" | "admin") => ({ id: 7, email: "fighter@example.com", displayName: "Test Fighter", avatarUrl: null, role });

function mockSession(response: () => Response | Promise<Response>) {
  spyOn(globalThis, "fetch").and.callFake(apiRoutes({ "GET /_api/auth/session": response }) as typeof fetch);
}

function app(Guard: typeof UserRoute) {
  return renderApp(
    <AuthProvider>
      <Routes>
        <Route path="/secret" element={<Guard><p>secret content</p></Guard>} />
        <Route path="/login" element={<p>login screen</p>} />
      </Routes>
    </AuthProvider>,
    "/secret",
  );
}

describe("Protected routes", () => {
  it("shows a loading state while the session is being checked", () => {
    mockSession(() => new Promise<Response>(() => {}));
    app(UserRoute);
    expect(screen.getByText("Authenticating")).toBeTruthy();
    expect(screen.queryByText("secret content")).toBeNull();
  });

  it("lets a signed-in user through", async () => {
    mockSession(() => jsonResponse({ user: user("user") }));
    app(UserRoute);
    expect(await screen.findByText("secret content")).toBeTruthy();
  });

  it("sends a signed-out visitor to the login page and never renders the content", async () => {
    mockSession(() => jsonResponse({ error: "Not authenticated" }, 401));
    app(UserRoute);
    expect(await screen.findByText("login screen", {}, { timeout: 4000 })).toBeTruthy();
    expect(screen.queryByText("secret content")).toBeNull();
  }, 9000);

  it("blocks a normal user from an admin-only route with an access-denied page naming the role", async () => {
    mockSession(() => jsonResponse({ user: user("user") }));
    app(AdminRoute);
    expect(await screen.findByText("Access Denied")).toBeTruthy();
    expect(screen.getByText("Access denied. Your role (user) lacks required permissions.")).toBeTruthy();
    expect(screen.queryByText("secret content")).toBeNull();
  });

  it("lets an admin into the admin-only route", async () => {
    mockSession(() => jsonResponse({ user: user("admin") }));
    app(AdminRoute);
    expect(await screen.findByText("secret content")).toBeTruthy();
  });

  it("lets an admin into a normal user route as well", async () => {
    mockSession(() => jsonResponse({ user: user("admin") }));
    app(UserRoute);
    expect(await screen.findByText("secret content")).toBeTruthy();
  });
});
