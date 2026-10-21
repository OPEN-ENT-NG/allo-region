import { useHasWorkflow } from "@edifice.io/react";
import { render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { RouterProvider, createMemoryRouter } from "react-router-dom";
import { EdificeClientTestProvider } from "~/mocks/EdificeClientTestProvider";
import { Root } from "./Root";

vi.mock("@edifice.io/react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@edifice.io/react")>()),
  useHasWorkflow: vi.fn(),
  // The real Layout loads the ENT header and its services.
  Layout: ({ children }: { children: ReactNode }) => <>{children}</>,
}));

const renderRoot = () =>
  render(
    <EdificeClientTestProvider>
      <RouterProvider
        router={createMemoryRouter([
          {
            path: "/",
            element: <Root />,
            children: [{ index: true, element: <p>Tes signalements</p> }],
          },
        ])}
      />
    </EdificeClientTestProvider>,
  );

describe("Root", () => {
  beforeEach(() => {
    // ScrollRestoration scrolls the window, which jsdom does not implement.
    vi.spyOn(window, "scrollTo").mockImplementation(() => undefined);
  });

  it("waits for the access right before showing anything", () => {
    vi.mocked(useHasWorkflow).mockReturnValue(undefined);

    renderRoot();

    expect(screen.getByAltText("loading")).toBeInTheDocument();
    expect(screen.queryByRole("heading")).not.toBeInTheDocument();
    expect(screen.queryByText("Tes signalements")).not.toBeInTheDocument();
  });

  it("shows the error page to a user without the access right", () => {
    vi.mocked(useHasWorkflow).mockReturnValue(false);

    renderRoot();

    expect(screen.getByRole("heading", { level: 2 })).toBeInTheDocument();
    expect(screen.queryByText("Tes signalements")).not.toBeInTheDocument();
  });

  it("opens the application to a user with the access right", () => {
    vi.mocked(useHasWorkflow).mockReturnValue(true);

    renderRoot();

    expect(screen.getByText("Tes signalements")).toBeInTheDocument();
    expect(useHasWorkflow).toHaveBeenCalledWith("alloregion.access");
  });
});
