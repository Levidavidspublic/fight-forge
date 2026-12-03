import { defineScreens } from "@floot/examples";
import { exampleFixtures } from "../helpers/exampleFixtures";

const frame = Array.from({ length: 33 }, (_, i) => ({ x: 0.3 + (i % 7) * 0.05, y: 0.1 + Math.floor(i / 7) * 0.18, z: 0 }));

export default defineScreens({
  backend: { "auth/session_GET": exampleFixtures.session, "ff/attempts_GET": { attempts: exampleFixtures.attempts } },
  screens: [
    { title: "No reference yet", route: "/technique/roundhouse-kick", backend: { "ff/reference_GET": { pose: null, savedAt: null } } },
    {
      title: "Reference saved",
      route: "/technique/jab",
      backend: { "ff/reference_GET": { pose: { fps: 12, frames: [frame, frame, frame] }, savedAt: new Date("2026-11-25T10:00:00Z") } },
    },
  ],
});