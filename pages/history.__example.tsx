import { defineScreens, httpError } from "@floot/examples";
import { exampleFixtures } from "../helpers/exampleFixtures";

export default defineScreens({
  backend: { "auth/session_GET": exampleFixtures.session },
  screens: [
    { title: "With runs", backend: { "ff/attempts_GET": { attempts: exampleFixtures.attempts } } },
    { title: "Empty", backend: { "ff/attempts_GET": { attempts: [] } } },
    { title: "Load failed", backend: { "ff/attempts_GET": httpError(500) } },
  ],
});