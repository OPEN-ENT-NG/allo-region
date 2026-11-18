import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { EdificeClientTestProvider } from "~/mocks/EdificeClientTestProvider";
import { requestService } from "~/services/api/request.service";
import { Home } from "./Home";

vi.mock("~/services/api/request.service", () => ({
  requestService: { list: vi.fn(), get: vi.fn(), create: vi.fn() },
}));

const renderHome = () =>
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <EdificeClientTestProvider>
        <MemoryRouter initialEntries={["/"]}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/new" element={<p>Formulaire de demande</p>} />
          </Routes>
        </MemoryRouter>
      </EdificeClientTestProvider>
    </QueryClientProvider>,
  );

describe("Home", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("lists the requests with their date and status under the application banner", async () => {
    vi.mocked(requestService.list).mockResolvedValue([
      {
        id: 3,
        createdAt: "2026-10-22T10:00:00.000Z",
        title: "Tableau numérique",
        status: null,
        followUp: null,
      },
      {
        id: 2,
        createdAt: "2026-10-21T10:00:00.000Z",
        title: "Radiateur en panne",
        status: "Demande déposée",
        followUp: null,
      },
      {
        id: 1,
        createdAt: "2026-10-20T09:00:00.000Z",
        title: "Vitre cassée",
        status: "Demande clôturée",
        followUp: "Acceptée",
      },
    ]);

    renderHome();

    expect(
      await screen.findByRole("heading", {
        level: 2,
        name: "Tes signalements",
      }),
    ).toBeInTheDocument();
    expect(
      screen
        .getByText("Tableau numérique")
        .closest("li")
        ?.querySelector(".badge"),
    ).toBeNull();
    expect(screen.getByText("Transmis le 22/10/2026")).toBeInTheDocument();
    expect(screen.getByText("Radiateur en panne")).toBeInTheDocument();
    expect(screen.getByText("Transmis le 21/10/2026")).toBeInTheDocument();
    expect(screen.getByText("Demande déposée")).toBeInTheDocument();
    expect(screen.getByText("Vitre cassée")).toBeInTheDocument();
    expect(screen.getByText("Transmis le 20/10/2026")).toBeInTheDocument();
    expect(screen.getByText("Demande clôturée")).toHaveClass(
      "request-status-danger",
    );
    expect(
      screen.getByRole("button", {
        name: "Afficher le détail de « Vitre cassée »",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getAllByRole("button", { name: /^Afficher le détail de « / }),
    ).toHaveLength(3);
    expect(requestService.get).not.toHaveBeenCalled();
    expect(
      screen.getByRole("heading", { level: 1, name: "Allô Région" }),
    ).toBeInTheDocument();
    expect(screen.getByAltText("Allô Région")).toHaveAttribute(
      "src",
      expect.stringContaining("app-icon"),
    );
  });

  it.each([
    ["Demande déposée", ["request-status-info"]],
    ["Demande en cours d'instruction", ["request-status-success"]],
    ["Demande clôturée", ["request-status-danger"]],
    ["en attente", []],
  ])(
    "shows the status « %s » as the Region sends it",
    async (status, levelClasses) => {
      vi.mocked(requestService.list).mockResolvedValue([
        {
          id: 1,
          createdAt: "2026-10-20T09:00:00.000Z",
          title: "Vitre cassée",
          status,
          followUp: "Acceptée",
        },
      ]);

      renderHome();

      const badge = await screen.findByText(status);
      expect(
        [...badge.classList].filter((name) =>
          name.startsWith("request-status-"),
        ),
      ).toEqual(levelClasses);
    },
  );

  it("opens the detail of a request in a modal with its processing steps, then closes it", async () => {
    vi.mocked(requestService.list).mockResolvedValue([
      {
        id: 7,
        createdAt: "2026-10-27T09:15:00.000Z",
        title: "Radiateur en panne",
        status: "Demande clôturée",
        followUp: "Acceptée",
      },
    ]);
    vi.mocked(requestService.get).mockResolvedValue({
      id: 7,
      createdAt: "2026-10-27T09:15:00.000Z",
      title: "Radiateur en panne",
      status: "Demande clôturée",
      followUp: "Acceptée",
      theme: "Chauffage / Rafraîchissement",
      description: "Salle 104,\ndepuis lundi",
      processingStartedAt: "2026-10-28T08:30:00.000Z",
      closedAt: "2026-10-30T16:00:00.000Z",
      comment: "Radiateur remplacé,\nmerci du signalement",
      photos: ["data:image/png;base64,iVBORw0KGgo="],
    });
    const user = userEvent.setup();

    renderHome();

    const opener = await screen.findByRole("button", {
      name: "Afficher le détail de « Radiateur en panne »",
    });
    await user.click(opener);

    const dialog = await screen.findByRole("dialog", {
      name: "Radiateur en panne",
    });
    const modal = within(dialog);
    expect(
      await modal.findByText("Chauffage / Rafraîchissement"),
    ).toBeInTheDocument();
    expect(requestService.get).toHaveBeenCalledWith(7);
    expect(modal.getByText("Transmis le 27/10/2026")).toBeInTheDocument();
    expect(modal.getByText("Demande clôturée")).toHaveClass(
      "request-status-danger",
    );
    expect(modal.getByText(/^Salle 104,\s+depuis lundi$/)).toBeInTheDocument();
    expect(modal.getByAltText("Photo 1 du signalement")).toHaveAttribute(
      "src",
      "data:image/png;base64,iVBORw0KGgo=",
    );
    expect(modal.getByText("Prise en charge").nextSibling).toHaveTextContent(
      "28/10/2026",
    );
    expect(modal.getByText("Clôture").nextSibling).toHaveTextContent(
      "30/10/2026",
    );
    expect(modal.getByText("Suite donnée").nextSibling).toHaveTextContent(
      "Acceptée",
    );
    expect(
      modal.getByText(/^Radiateur remplacé,\s+merci du signalement$/),
    ).toHaveClass("request-detail-text");
    expect(
      modal.getByText("Réponse de la Région").nextSibling,
    ).toHaveTextContent(/^Radiateur remplacé,\s+merci du signalement$/);

    await user.keyboard("{Escape}");

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(opener).toHaveFocus();
  });

  it("shows each photo of a request, even one attached twice", async () => {
    const consoleError = vi.spyOn(console, "error");
    const photo = "data:image/png;base64,iVBORw0KGgo=";
    vi.mocked(requestService.list).mockResolvedValue([
      {
        id: 7,
        createdAt: "2026-10-27T09:15:00.000Z",
        title: "Radiateur en panne",
        status: null,
        followUp: null,
      },
    ]);
    vi.mocked(requestService.get).mockResolvedValue({
      id: 7,
      createdAt: "2026-10-27T09:15:00.000Z",
      title: "Radiateur en panne",
      status: null,
      followUp: null,
      theme: null,
      description: null,
      processingStartedAt: null,
      closedAt: null,
      comment: null,
      photos: [photo, photo],
    });
    const user = userEvent.setup();

    renderHome();
    await user.click(
      await screen.findByRole("button", {
        name: "Afficher le détail de « Radiateur en panne »",
      }),
    );

    expect(
      await screen.findByAltText("Photo 2 du signalement"),
    ).toBeInTheDocument();
    expect(screen.getByAltText("Photo 1 du signalement")).toBeInTheDocument();
    expect(consoleError.mock.calls.flat().join(" ")).not.toMatch(/same key/);
    consoleError.mockRestore();
  });

  it("tells when the detail of a request cannot be loaded", async () => {
    vi.mocked(requestService.list).mockResolvedValue([
      {
        id: 7,
        createdAt: "2026-10-27T09:15:00.000Z",
        title: "Radiateur en panne",
        status: null,
        followUp: null,
      },
    ]);
    vi.mocked(requestService.get).mockRejectedValue(
      new Error("Request not found"),
    );
    const user = userEvent.setup();

    renderHome();
    await user.click(
      await screen.findByRole("button", {
        name: "Afficher le détail de « Radiateur en panne »",
      }),
    );

    expect(
      await screen.findByText(
        "Impossible de récupérer le détail du signalement. Réessaie plus tard.",
      ),
    ).toBeInTheDocument();
    expect(screen.getByText("Request not found")).toBeInTheDocument();
  });

  it("tells why the requests cannot be loaded", async () => {
    vi.mocked(requestService.list).mockRejectedValue(
      new Error("Ticketing service timed out"),
    );

    renderHome();

    expect(
      await screen.findByText(
        "Impossible de récupérer tes signalements. Réessaie plus tard.",
      ),
    ).toBeInTheDocument();
    expect(screen.getByText("Ticketing service timed out")).toBeInTheDocument();
  });

  it("invites the user to make a first request", async () => {
    vi.mocked(requestService.list).mockResolvedValue([]);
    const user = userEvent.setup();

    renderHome();

    expect(
      await screen.findByRole("heading", {
        level: 2,
        name: "Pas de signalement en vue !",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        /^Un équipement défectueux ou des locaux qui nécessitent des travaux dans ton lycée \?/,
      ),
    ).toBeInTheDocument();
    await user.click(
      screen.getByRole("button", { name: "Faire un signalement" }),
    );
    expect(screen.getByText("Formulaire de demande")).toBeInTheDocument();
  });
});
