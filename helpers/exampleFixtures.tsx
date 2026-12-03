// Dev fixtures shared by page examples (sample data for screenshots only).
import type { AttemptRow } from "../endpoints/ff/attempts_GET.schema";

export const exampleFixtures = {
  session: { user: { id: 1, email: "competitor@example.com", displayName: "Sample competitor", avatarUrl: null, role: "user" as const } },
  attempts: [
    { id: 4, techniqueKey: "jab", discipline: "striking", score: 84, balance: 91, timing: 88, extension: 69, guard: 86, weakest: "extension",
      segments: [{ segment: "Right forearm", degrees: 22 }, { segment: "Right upper arm", degrees: 17 }, { segment: "Torso", degrees: 9 }], createdAt: new Date("2026-11-26T12:10:00Z") },
    { id: 3, techniqueKey: "jab", discipline: "striking", score: 78, balance: 85, timing: 80, extension: 62, guard: 90, weakest: "extension",
      segments: [{ segment: "Right forearm", degrees: 28 }, { segment: "Left shin", degrees: 14 }, { segment: "Hips", degrees: 10 }], createdAt: new Date("2026-11-25T18:40:00Z") },
    { id: 2, techniqueKey: "sprawl", discipline: "grappling", score: 71, balance: 64, timing: 77, extension: 80, guard: 72, weakest: "balance",
      segments: [{ segment: "Left thigh", degrees: 25 }, { segment: "Hips", degrees: 19 }, { segment: "Torso", degrees: 12 }], createdAt: new Date("2026-11-24T09:05:00Z") },
    { id: 1, techniqueKey: "front-kick", discipline: "striking", score: 66, balance: 70, timing: 58, extension: 74, guard: 61, weakest: "timing",
      segments: [{ segment: "Right shin", degrees: 31 }, { segment: "Right thigh", degrees: 20 }, { segment: "Head", degrees: 8 }], createdAt: new Date("2026-11-23T16:20:00Z") },
  ] satisfies AttemptRow[],
};