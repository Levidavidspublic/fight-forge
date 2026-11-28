import { defineScreens, pending } from "@floot/examples";
import { exampleFixtures } from "../helpers/exampleFixtures";

export default defineScreens({
  backend: { "auth/session_GET": exampleFixtures.session },
  screens: [
    { title: "Library", backend: { "ff/references_GET": { keys: ["jab", "cross", "sprawl"] } } },
    { title: "Loading references", backend: { "ff/references_GET": pending } },
  ],
});