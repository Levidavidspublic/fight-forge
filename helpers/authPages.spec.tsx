import React from "react";
import { fireEvent, screen } from "@testing-library/react";
import { Route, Routes } from "react-router-dom";
import { AuthProvider } from "./useAuth";
import { PasswordLoginForm } from "../components/PasswordLoginForm";
import { PasswordRegisterForm } from "../components/PasswordRegisterForm";
import AccountPage from "../pages/account";
import { apiRoutes, jsonResponse } from "./testRender";
import { renderApp } from "./renderApp.spec";

type Routes_ = Parameters<typeof apiRoutes>[0];

const signedOut = () => jsonResponse({ error: "Not authenticated" }, 401);
const fighter = { id: 7, email: "fighter@example.com", displayName: "Test Fighter", avatarUrl: null, role: "user" as const };
// A throwaway value that exists only inside this test run.
const password = "Throwaway-pass-1";

function mount(ui: React.ReactElement, routes: Routes_, path = "/form") {
  const spy = spyOn(globalThis, "fetch").and.callFake(apiRoutes({ "GET /_api/auth/session": signedOut, ...routes }) as typeof fetch);
  const view = renderApp(
    <AuthProvider>
      <Routes>
        <Route path="/form" element={ui} />
        <Route path="/" element={<p>home screen</p>} />
        <Route path="/login" element={<p>login screen</p>} />
        <Route path="/account" element={ui} />
      </Routes>
    </AuthProvider>,
    path,
  );
  return { spy, ...view };
}

const posted = (spy: jasmine.Spy, path: string) =>
  spy.calls.allArgs().filter(([input, init]) => String(input).endsWith(path) && (init as RequestInit | undefined)?.method === "POST");

const type = (placeholder: string, value: string) => fireEvent.change(screen.getByPlaceholderText(placeholder), { target: { value } });

describe("Login form", () => {
  beforeEach(() => window.localStorage.clear());

  it("shows the server's message for a wrong password and stays on the form", async () => {
    const { spy } = mount(<PasswordLoginForm />, {
      "POST /_api/auth/login_with_password": () => jsonResponse({ message: "Invalid email or password" }, 401),
    });
    spyOn(console, "error");
    type("your@email.com", "fighter@example.com");
    type("••••••••", password);
    fireEvent.click(screen.getByRole("button", { name: "Log in" }));
    expect(await screen.findByText("Invalid email or password")).toBeTruthy();
    expect(posted(spy, "/auth/login_with_password").length).toBe(1);
    expect(screen.queryByText("home screen")).toBeNull();
  });

  it("does not call the server for an invalid email", async () => {
    const { spy } = mount(<PasswordLoginForm />, {});
    // "nobody@x" passes the browser's own email check but fails the app's schema.
    type("your@email.com", "nobody@x");
    type("••••••••", "x");
    fireEvent.click(screen.getByRole("button", { name: "Log in" }));
    expect(await screen.findByText("Email is required")).toBeTruthy();
    expect(posted(spy, "/auth/login_with_password").length).toBe(0);
  });

  it("signs in and goes to the home screen", async () => {
    mount(<PasswordLoginForm />, { "POST /_api/auth/login_with_password": () => jsonResponse({ user: fighter }) });
    type("your@email.com", "fighter@example.com");
    type("••••••••", password);
    fireEvent.click(screen.getByRole("button", { name: "Log in" }));
    expect(await screen.findByText("home screen", {}, { timeout: 3000 })).toBeTruthy();
  });

  it("offers the password reset form from 'Forgot password?'", () => {
    mount(<PasswordLoginForm />, {});
    fireEvent.click(screen.getByRole("button", { name: "Forgot password?" }));
    expect(screen.queryByRole("button", { name: "Log in" })).toBeNull();
  });
});

describe("Register form", () => {
  beforeEach(() => window.localStorage.clear());

  const fill = (over: { email?: string; name?: string; password?: string } = {}) => {
    type("your@email.com", over.email ?? "new@example.com");
    type("Your Name", over.name ?? "New Fighter");
    type("••••••••", over.password ?? password);
    fireEvent.click(screen.getByRole("button", { name: "Create account" }));
  };

  it("creates the account and goes to the home screen", async () => {
    const { spy } = mount(<PasswordRegisterForm />, {
      "POST /_api/auth/register_with_password": () => jsonResponse({ user: { ...fighter, email: "new@example.com" } }),
    });
    spyOn(console, "log");
    fill();
    expect(await screen.findByText("home screen", {}, { timeout: 3000 })).toBeTruthy();
    expect(posted(spy, "/auth/register_with_password").length).toBe(1);
  });

  it("tells the visitor the email is already registered (server answers 409 'email already in use')", async () => {
    mount(<PasswordRegisterForm />, {
      "POST /_api/auth/register_with_password": () => jsonResponse({ message: "email already in use" }, 409),
    });
    spyOn(console, "error");
    fill();
    expect(await screen.findByText("This email is already registered. Please try logging in instead.")).toBeTruthy();
  });

  it("matches the duplicate message on the normalized text (case and spaces), still requiring 409", async () => {
    mount(<PasswordRegisterForm />, {
      "POST /_api/auth/register_with_password": () => jsonResponse({ message: "  Email Already In Use " }, 409),
    });
    spyOn(console, "error");
    fill();
    expect(await screen.findByText("This email is already registered. Please try logging in instead.")).toBeTruthy();
  });

  const genericFailure = "Registration failed. Please try again.";
  const emailTaken = "This email is already registered. Please try logging in instead.";

  it("shows a fixed message, never the raw server text, for an unexpected server error", async () => {
    mount(<PasswordRegisterForm />, {
      "POST /_api/auth/register_with_password": () => jsonResponse({ message: 'duplicate key value violates unique constraint "users_pkey"' }, 500),
    });
    spyOn(console, "error");
    fill();
    expect(await screen.findByText(genericFailure)).toBeTruthy();
    expect(screen.queryByText(/duplicate key/)).toBeNull();
    expect(screen.queryByText("home screen")).toBeNull();
  });

  it("shows the fixed message when a 400 carries text that merely mentions the email or a name", async () => {
    mount(<PasswordRegisterForm />, {
      "POST /_api/auth/register_with_password": () => jsonResponse({ message: "column display_name: email already in use by index" }, 400),
    });
    spyOn(console, "error");
    fill();
    expect(await screen.findByText(genericFailure)).toBeTruthy();
    expect(screen.queryByText(emailTaken)).toBeNull();
    expect(screen.queryByText(/column display_name/)).toBeNull();
  });

  it("does not claim the email is taken unless the server answered 409 with exactly that message", async () => {
    const { unmount } = mount(<PasswordRegisterForm />, {
      "POST /_api/auth/register_with_password": () => jsonResponse({ message: "email already in use" }, 400),
    });
    spyOn(console, "error");
    fill();
    expect(await screen.findByText(genericFailure)).toBeTruthy();
    expect(screen.queryByText(emailTaken)).toBeNull();
    unmount();
  });

  it("does not claim the email is taken when a 409 only contains the duplicate phrase inside a longer message", async () => {
    mount(<PasswordRegisterForm />, {
      "POST /_api/auth/register_with_password": () => jsonResponse({ message: "conflict: email already in use by a pending invite" }, 409),
    });
    spyOn(console, "error");
    fill();
    expect(await screen.findByText(genericFailure)).toBeTruthy();
    expect(screen.queryByText(emailTaken)).toBeNull();
    expect(screen.queryByText(/pending invite/)).toBeNull();
  });

  it("shows the fixed message when the server answers with something that is not JSON", async () => {
    mount(<PasswordRegisterForm />, {
      "POST /_api/auth/register_with_password": () => new Response("<html>Bad gateway</html>", { status: 502 }),
    });
    spyOn(console, "error");
    fill();
    expect(await screen.findByText(genericFailure)).toBeTruthy();
    expect(screen.queryByText(/Bad gateway/)).toBeNull();
  });

  it("does not call the server for a short password", async () => {
    const { spy } = mount(<PasswordRegisterForm />, {});
    fill({ password: "short" });
    expect(await screen.findByText("Password must be at least 8 characters")).toBeTruthy();
    expect(posted(spy, "/auth/register_with_password").length).toBe(0);
  });

  it("does not call the server for an empty display name", async () => {
    const { spy } = mount(<PasswordRegisterForm />, {});
    fill({ name: "" });
    expect(await screen.findByText("Name is required")).toBeTruthy();
    expect(posted(spy, "/auth/register_with_password").length).toBe(0);
  });
});

describe("Account page", () => {
  beforeEach(() => window.localStorage.clear());

  const accountRoutes = (logout: Routes_[string]): Routes_ => ({
    "GET /_api/auth/session": () => jsonResponse({ user: fighter }),
    "POST /_api/auth/logout": logout,
  });

  it("shows who is signed in", async () => {
    mount(<AccountPage />, accountRoutes(() => jsonResponse({ success: true })), "/account");
    expect(await screen.findByText("Test Fighter")).toBeTruthy();
    expect(screen.getByText("fighter@example.com")).toBeTruthy();
    expect(screen.getByText("Signed in as")).toBeTruthy();
  });

  it("signs out and goes to the login page", async () => {
    const { spy } = mount(<AccountPage />, accountRoutes(() => jsonResponse({ success: true })), "/account");
    await screen.findByText("Test Fighter");
    fireEvent.click(screen.getByRole("button", { name: "Sign out" }));
    expect(await screen.findByText("login screen")).toBeTruthy();
    expect(posted(spy, "/auth/logout").length).toBe(1);
  });

  it("still ends on the login page when the sign-out call fails", async () => {
    mount(<AccountPage />, accountRoutes(() => jsonResponse({ error: "Logout failed" }, 500)), "/account");
    spyOn(console, "error");
    await screen.findByText("Test Fighter");
    fireEvent.click(screen.getByRole("button", { name: "Sign out" }));
    expect(await screen.findByText("login screen")).toBeTruthy();
  });
});
