import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { EdificeClientTestProvider } from "~/mocks/EdificeClientTestProvider";
import { NewRequest } from "./NewRequest";

vi.mock("~/features/request-form/components/RequestPanel", () => ({
  RequestPanel: () => null,
}));

describe("NewRequest", () => {
  it("names the page in the application banner, without other action", () => {
    render(
      <EdificeClientTestProvider>
        <MemoryRouter>
          <NewRequest />
        </MemoryRouter>
      </EdificeClientTestProvider>,
    );

    expect(
      screen.getByRole("heading", { level: 1, name: "Faire un signalement" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Allô Région" })).toHaveAttribute(
      "href",
      "/alloregion",
    );
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });
});
