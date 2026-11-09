import { requestService } from "./request.service";

const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });

describe("requestService", () => {
  const fetchMock = vi.spyOn(globalThis, "fetch");

  afterEach(() => fetchMock.mockReset());

  it("returns the user's requests", async () => {
    const requests = [
      { id: 7, title: "Fuite", createdAt: "2026-11-03", status: null },
    ];
    fetchMock.mockResolvedValue(jsonResponse(requests));

    await expect(requestService.list()).resolves.toEqual(requests);
    expect(fetchMock).toHaveBeenCalledWith(
      "/alloregion/api/requests",
      expect.objectContaining({ headers: { Accept: "application/json" } }),
    );
  });

  it("sends the request and its photos as multipart", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ id: 12 }, 201));
    const photo = new File(["jpeg"], "fuite.jpg", { type: "image/jpeg" });

    await expect(
      requestService.create({
        category: "heating",
        title: "Radiateur froid",
        description: "Salle B12",
        location: "Bâtiment B",
        structureId: "s-a",
        uai: "0750001A",
        photos: [photo],
      }),
    ).resolves.toEqual({ id: 12 });

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("/alloregion/api/requests");
    expect(init?.method).toBe("POST");
    const form = init?.body;
    if (!(form instanceof FormData)) throw new Error("multipart body expected");
    expect(form.get("category")).toBe("heating");
    expect(form.get("title")).toBe("Radiateur froid");
    expect(form.get("location")).toBe("Bâtiment B");
    expect(form.get("structureId")).toBe("s-a");
    expect(form.get("uai")).toBe("0750001A");
    expect(form.getAll("photos")).toHaveLength(1);
  });

  it("returns the user's schools that have a UAI, each with its own", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse([
        { id: "s-a", UAI: "0750001A", name: "Lycée A", parents: null },
        { id: "s-x", UAI: null, name: "Collectivité", parents: null },
      ]),
    );

    await expect(requestService.schools()).resolves.toEqual([
      { id: "s-a", name: "Lycée A", uai: "0750001A" },
    ]);
    expect(fetchMock).toHaveBeenCalledWith(
      "/userbook/structures",
      expect.objectContaining({ headers: { Accept: "application/json" } }),
    );
  });

  // The Region refusing the call comes back as a 502: it must not pass for a success.
  it.each([
    ["list", () => requestService.list()],
    ["get", () => requestService.get(7)],
    [
      "create",
      () =>
        requestService.create({
          category: "heating",
          title: "Radiateur froid",
          description: "Salle B12",
          location: "",
          structureId: "s-a",
          uai: "0750001A",
          photos: [],
        }),
    ],
    ["schools", () => requestService.schools()],
  ])("rejects %s with the server's reason", async (_name, call) => {
    const reason = "Ticketing service answered 422: Unprocessable Content";
    fetchMock.mockImplementation(async () =>
      jsonResponse({ message: reason }, 502),
    );

    await expect(call()).rejects.toThrow(reason);
    await expect(call()).rejects.toMatchObject({ status: 502 });
  });

  it("joins the reasons of a refused form", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(
        { message: ["title must not be blank", "uai must be a string"] },
        400,
      ),
    );

    await expect(requestService.list()).rejects.toThrow(
      "title must not be blank; uai must be a string",
    );
  });

  it("names the call and its status when the error has no reason", async () => {
    fetchMock.mockResolvedValue(new Response("Bad Gateway", { status: 502 }));

    await expect(requestService.list()).rejects.toThrow(
      "GET /alloregion/api/requests answered 502",
    );
  });
});
