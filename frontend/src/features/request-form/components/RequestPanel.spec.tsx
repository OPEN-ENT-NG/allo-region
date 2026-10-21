import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { EdificeClientTestProvider } from "~/mocks/EdificeClientTestProvider";
import { requestService } from "~/services/api/request.service";
import { RequestPanel } from "./RequestPanel";

vi.mock("~/services/api/request.service", () => ({
  requestService: { create: vi.fn() },
}));

// The toaster needs matchMedia, which jsdom lacks: the messages are read from a double.
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock("@edifice.io/react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@edifice.io/react")>()),
  useToast: () => toast,
}));

const STUDENT = { externalId: "0750001A" };

const SUBMIT = { name: "Transmettre le signalement" };

const renderPanel = (
  user: { externalId?: string } = STUDENT,
  queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  }),
) =>
  render(
    <QueryClientProvider client={queryClient}>
      <EdificeClientTestProvider user={user}>
        <MemoryRouter initialEntries={["/new"]}>
          <Routes>
            <Route path="/" element={<p>Tes signalements</p>} />
            <Route path="/new" element={<RequestPanel />} />
          </Routes>
        </MemoryRouter>
      </EdificeClientTestProvider>
    </QueryClientProvider>,
  );

// The Select trigger is a combobox named by nothing but its text; its options render once it is open.
const choose = async (
  user: ReturnType<typeof userEvent.setup>,
  placeholder: string,
  option: string,
) => {
  await user.click(await screen.findByText(placeholder));
  await user.click(await screen.findByText(option));
};

const fillReport = async (user: ReturnType<typeof userEvent.setup>) => {
  await choose(
    user,
    "Sélectionner une thématique",
    "Chauffage / Rafraîchissement",
  );
  await user.type(
    screen.getByLabelText(/Titre du signalement/),
    "Radiateur en panne",
  );
};

const jpeg = (name: string, size = 16) =>
  new File([new Uint8Array(size)], name, { type: "image/jpeg" });

describe("RequestPanel", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(requestService.create).mockResolvedValue({ id: 42 });
  });

  it("explains that no request can be sent without a UAI", () => {
    renderPanel({});

    expect(
      screen.getByText(/Aucun établissement exploitable/),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", SUBMIT)).not.toBeInTheDocument();
  });

  it("offers the Region's categories", async () => {
    const user = userEvent.setup();
    renderPanel();

    await user.click(screen.getByText("Sélectionner une thématique"));

    expect(
      within(screen.getByRole("listbox"))
        .getAllByRole("menuitem")
        .map((item) => item.textContent),
    ).toEqual([
      "Restauration",
      "Internat",
      "Chauffage / Rafraîchissement",
      "Sanitaires",
      "Éclairage / Électricité",
      "Aménagement extérieur",
      "Cadre de vie",
      "Mobilier / Equipement",
      "Numérique/informatique",
    ]);
  });

  it("tells what follows a report", async () => {
    renderPanel();

    expect(
      await screen.findByText(
        "Une intervention adaptée à la situation sera mise en place.",
      ),
    ).toBeInTheDocument();
  });

  it("sends the category, title and detail, then goes back to the refreshed list", async () => {
    const user = userEvent.setup();
    const queryClient = new QueryClient();
    const invalidate = vi.spyOn(queryClient, "invalidateQueries");
    renderPanel(STUDENT, queryClient);

    await choose(
      user,
      "Sélectionner une thématique",
      "Chauffage / Rafraîchissement",
    );
    await user.type(
      screen.getByLabelText(/Titre du signalement/),
      "  Radiateur en panne ",
    );
    await user.type(
      screen.getByLabelText("Localisation"),
      "Bâtiment B, chambre 12",
    );
    await user.type(
      screen.getByLabelText("Détail du signalement :"),
      "Salle 104",
    );
    await user.click(screen.getByRole("button", SUBMIT));

    expect(await screen.findByText("Tes signalements")).toBeInTheDocument();
    expect(toast.success).toHaveBeenCalledWith(
      "Signalement transmis sous le numéro 42.",
    );
    expect(vi.mocked(requestService.create).mock.calls[0][0]).toEqual({
      category: "heating",
      title: "Radiateur en panne",
      description: "Salle 104",
      location: "Bâtiment B, chambre 12",
      photos: [],
    });
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: ["requests", "mine"],
    });
  });

  it("keeps the report and says so when it could not be sent", async () => {
    vi.mocked(requestService.create).mockRejectedValue(new Error("502"));
    const user = userEvent.setup();
    renderPanel();

    await fillReport(user);
    await user.click(screen.getByRole("button", SUBMIT));

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(
        "Le signalement n’a pas pu être envoyé. Réessaie dans quelques instants.",
        { isDismissible: true },
      ),
    );
    expect(screen.getByLabelText(/Titre du signalement/)).toHaveValue(
      "Radiateur en panne",
    );
    expect(screen.getByRole("button", SUBMIT)).toBeEnabled();
    expect(screen.queryByText("Tes signalements")).not.toBeInTheDocument();
  });

  it("sends a report once, the form being locked meanwhile", async () => {
    let answer: (created: { id: number }) => void = () => undefined;
    vi.mocked(requestService.create).mockReturnValue(
      new Promise((resolve) => {
        answer = resolve;
      }),
    );
    const user = userEvent.setup();
    renderPanel();

    await fillReport(user);
    await user.click(screen.getByRole("button", SUBMIT));
    await user.click(screen.getByRole("button", SUBMIT));

    expect(screen.getByRole("button", SUBMIT)).toBeDisabled();
    expect(screen.getByRole("button", { name: "Annuler" })).toBeDisabled();
    expect(requestService.create).toHaveBeenCalledTimes(1);
    answer({ id: 42 });
    expect(await screen.findByText("Tes signalements")).toBeInTheDocument();
  });

  it.each([
    [
      "more photos than allowed",
      ["a", "b", "c", "d"].map((name) => jpeg(`${name}.jpg`)),
      "Tu peux joindre au plus 3 photos.",
    ],
    [
      "a file that is not a photo",
      [new File(["%PDF"], "notes.pdf", { type: "application/pdf" })],
      "Seules les photos JPEG, PNG ou WebP sont acceptées.",
    ],
    [
      "a photo above the size limit",
      [jpeg("big.jpg", 5 * 1024 * 1024 + 1)],
      "Chaque photo doit faire au plus 5 Mo.",
    ],
  ])("refuses %s before sending", async (_case, files, message) => {
    const user = userEvent.setup({ applyAccept: false });
    renderPanel();

    await fillReport(user);
    await user.upload(screen.getByTestId("photo-input"), files);

    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(screen.getByRole("button", SUBMIT)).toBeDisabled();
  });

  it("waits for a category, the detail being optional", async () => {
    const user = userEvent.setup();
    renderPanel();

    await user.type(
      screen.getByLabelText(/Titre du signalement/),
      "Chaise cassée",
    );
    expect(screen.getByRole("button", SUBMIT)).toBeDisabled();
    await choose(user, "Sélectionner une thématique", "Mobilier / Equipement");
    await user.click(screen.getByRole("button", SUBMIT));

    expect(vi.mocked(requestService.create).mock.calls[0][0]).toMatchObject({
      category: "furniture",
      description: "",
      location: "",
    });
  });

  it("asks where in the school the problem is", () => {
    renderPanel();

    const location = screen.getByLabelText("Localisation");
    expect(location).toHaveAttribute("maxLength", "50");
    expect(location).toHaveAccessibleDescription(
      "Précise où se trouve le problème (bâtiment, salle, chambre…).",
    );
  });

  it("keeps the detail within what the Region's service accepts", () => {
    renderPanel();

    const detail = screen.getByLabelText("Détail du signalement :");
    expect(detail).toHaveAttribute("maxLength", "255");
    expect(detail).toHaveAccessibleDescription(
      "Donne le plus de détails possible pour accélérer la prise en charge.",
    );
  });

  it("names the photos group and describes its limits", () => {
    renderPanel();

    const group = screen.getByRole("group", { name: "Joindre une photo :" });
    expect(
      within(group).getByRole("button", { name: "Ajouter une photo" }),
    ).toHaveAccessibleDescription("Limité à 3 photos, 5 Mo maximum par photo.");
  });

  it("attaches up to three photos", async () => {
    const user = userEvent.setup();
    renderPanel();

    const input = screen.getByTestId("photo-input");
    expect(input).toHaveAttribute("accept", "image/jpeg,image/png,image/webp");
    await user.upload(input, [jpeg("a.jpg"), jpeg("b.jpg"), jpeg("c.jpg")]);

    expect(screen.getByText("c.jpg")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Ajouter une photo" }),
    ).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Retirer b.jpg" }));
    expect(screen.queryByText("b.jpg")).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Ajouter une photo" }),
    ).toHaveFocus();
  });
});
