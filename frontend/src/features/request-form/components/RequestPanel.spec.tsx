import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { EdificeClientTestProvider } from "~/mocks/EdificeClientTestProvider";
import { requestService } from "~/services/api/request.service";
import { RequestPanel } from "./RequestPanel";

vi.mock("~/services/api/request.service", () => ({
  requestService: { create: vi.fn(), schools: vi.fn() },
}));

// The toaster needs matchMedia, which jsdom lacks: the messages are read from a double.
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock("@edifice.io/react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@edifice.io/react")>()),
  useToast: () => toast,
}));

const LYCEE_A = { id: "s-a", name: "Lycée A", uai: "0750001A" };
const LYCEE_B = { id: "s-b", name: "Lycée B", uai: "0750002B" };
// Listed by the ENT for a group of the user, but not one of their schools.
const UMBRELLA = { id: "s-region", name: "Région", uai: "0599999X" };

const USER = { structures: [LYCEE_A.id, LYCEE_B.id] };

const SUBMIT = { name: "Transmettre le signalement" };

const renderPanel = (
  queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  }),
) =>
  render(
    <QueryClientProvider client={queryClient}>
      <EdificeClientTestProvider user={USER}>
        <MemoryRouter initialEntries={["/new"]}>
          <Routes>
            <Route path="/" element={<p>Tes signalements</p>} />
            <Route path="/new" element={<RequestPanel />} />
          </Routes>
        </MemoryRouter>
      </EdificeClientTestProvider>
    </QueryClientProvider>,
  );

// The form shows once the user's schools are read.
const renderForm = async (queryClient?: QueryClient) => {
  renderPanel(queryClient);
  await screen.findByRole("button", SUBMIT);
};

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
    vi.mocked(requestService.schools).mockResolvedValue([LYCEE_A]);
  });

  it("explains that no request can be sent without the UAI of a school", async () => {
    vi.mocked(requestService.schools).mockResolvedValue([]);
    renderPanel();

    expect(
      await screen.findByText(/Aucun établissement exploitable/),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", SUBMIT)).not.toBeInTheDocument();
  });

  it("says why the user's schools cannot be read", async () => {
    vi.mocked(requestService.schools).mockRejectedValue(
      new Error("GET /userbook/structures answered 502"),
    );
    renderPanel();

    expect(
      await screen.findByText(
        "Impossible de récupérer tes établissements. Réessaie plus tard.",
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText("GET /userbook/structures answered 502"),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", SUBMIT)).not.toBeInTheDocument();
  });

  it("offers the Region's categories", async () => {
    const user = userEvent.setup();
    await renderForm();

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
    await renderForm();

    expect(
      screen.getByText(
        "Une intervention adaptée à la situation sera mise en place.",
      ),
    ).toBeInTheDocument();
  });

  it("sends the report with the UAI of the user's only school, then goes back to the refreshed list", async () => {
    const user = userEvent.setup();
    const queryClient = new QueryClient();
    const invalidate = vi.spyOn(queryClient, "invalidateQueries");
    await renderForm(queryClient);

    expect(
      screen.queryByText("Sélectionner ton établissement"),
    ).not.toBeInTheDocument();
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
      structureId: "s-a",
      uai: "0750001A",
      photos: [],
    });
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: ["requests", "mine"],
    });
  });

  it("keeps only the schools of the userinfo, an umbrella structure left out", async () => {
    vi.mocked(requestService.schools).mockResolvedValue([UMBRELLA, LYCEE_A]);
    const user = userEvent.setup();
    await renderForm();

    expect(
      screen.queryByText("Sélectionner ton établissement"),
    ).not.toBeInTheDocument();
    await fillReport(user);
    await user.click(screen.getByRole("button", SUBMIT));

    expect(vi.mocked(requestService.create).mock.calls[0][0]).toMatchObject({
      structureId: "s-a",
      uai: "0750001A",
    });
  });

  it("asks a user with several schools which one is meant, and sends its UAI", async () => {
    vi.mocked(requestService.schools).mockResolvedValue([LYCEE_A, LYCEE_B]);
    const user = userEvent.setup();
    await renderForm();

    await fillReport(user);
    expect(screen.getByRole("button", SUBMIT)).toBeDisabled();
    await choose(user, "Sélectionner ton établissement", "Lycée B");
    await user.click(screen.getByRole("button", SUBMIT));

    expect(vi.mocked(requestService.create).mock.calls[0][0]).toMatchObject({
      structureId: "s-b",
      uai: "0750002B",
    });
  });

  it("keeps the report and says why it could not be sent", async () => {
    vi.mocked(requestService.create).mockRejectedValue(
      new Error(
        "Ticketing service answered 422: photo1: L'image est trop grande.",
      ),
    );
    const user = userEvent.setup();
    await renderForm();

    await fillReport(user);
    await user.click(screen.getByRole("button", SUBMIT));

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(expect.anything(), {
        isDismissible: true,
      }),
    );
    const { container } = render(
      <>{vi.mocked(toast.error).mock.calls[0][0]}</>,
    );
    expect(container).toHaveTextContent(
      "Le signalement n’a pas pu être envoyé. Réessaie dans quelques instants.",
    );
    expect(container).toHaveTextContent(
      "Ticketing service answered 422: photo1: L'image est trop grande.",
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
    await renderForm();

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
      [jpeg("big.jpg", 2 * 1024 * 1024 + 1)],
      "Chaque photo doit faire au plus 2 Mo.",
    ],
  ])("refuses %s before sending", async (_case, files, message) => {
    const user = userEvent.setup({ applyAccept: false });
    await renderForm();

    await fillReport(user);
    await user.upload(screen.getByTestId("photo-input"), files);

    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(screen.getByRole("button", SUBMIT)).toBeDisabled();
  });

  it("waits for a category, the detail being optional", async () => {
    const user = userEvent.setup();
    await renderForm();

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

  it("asks where in the school the problem is", async () => {
    await renderForm();

    const location = screen.getByLabelText("Localisation");
    expect(location).toHaveAttribute("maxLength", "50");
    expect(location).toHaveAccessibleDescription(
      "Précise où se trouve le problème (bâtiment, salle, chambre…).",
    );
  });

  it("keeps the detail within what the Region's service accepts", async () => {
    await renderForm();

    const detail = screen.getByLabelText("Détail du signalement :");
    expect(detail).toHaveAttribute("maxLength", "1000");
    expect(detail).toHaveAccessibleDescription(
      "Donne le plus de détails possible pour accélérer la prise en charge.",
    );
  });

  it("names the photos group and describes its limits", async () => {
    await renderForm();

    const group = screen.getByRole("group", { name: "Joindre une photo :" });
    expect(
      within(group).getByRole("button", { name: "Ajouter une photo" }),
    ).toHaveAccessibleDescription("Limité à 3 photos, 2 Mo maximum par photo.");
  });

  it("attaches up to three photos", async () => {
    const user = userEvent.setup();
    await renderForm();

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
