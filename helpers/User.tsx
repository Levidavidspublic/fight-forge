// If you need to update this type, make sure to also update
// components/ProtectedRoute
// endpoints/auth/login_with_password_POST.schema.ts
// endpoints/auth/register_with_password_POST.schema.ts
// endpoints/auth/session_GET.schema.ts
// lib/insforge.ts
// together with this in one toolcall.
// id is the InsForge auth user id (uuid). Floot used an integer.

export interface User {
  id: string;
  email: string;
  displayName: string;
  avatarUrl: string | null;
  role: "admin" | "user";
}
