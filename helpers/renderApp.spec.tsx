// Test-only: render a component the way the app does (query client, language, router).
// Lives in a .spec file so @testing-library stays out of the app's own bundle.
import React from "react";
import { render } from "@testing-library/react";
import { AppProviders, makeQueryClient } from "./testRender";

export function renderApp(ui: React.ReactElement, route = "/") {
  const client = makeQueryClient();
  const view = render(
    <AppProviders client={client} route={route}>
      {ui}
    </AppProviders>,
  );
  return { ...view, client };
}

describe("renderApp test helper", () => {
  it("renders a component inside the app's providers", () => {
    const { container } = renderApp(<p>inside providers</p>);
    expect(container.textContent).toBe("inside providers");
  });
});
