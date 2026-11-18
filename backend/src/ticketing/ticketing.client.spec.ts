import {
  BadGatewayException,
  GatewayTimeoutException,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
  UnprocessableEntityException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { TicketingClient, TicketRequest } from "./ticketing.client";

const CONFIG = {
  url: "https://api.example.org/",
  user: "alloregion",
  password: "secret",
  timeoutMs: 1000,
};
const ENDPOINT = "https://api.example.org/lyceen/v1/demandes";
const AUTHORIZATION = `Basic ${Buffer.from("alloregion:secret").toString("base64")}`;

const REQUEST: TicketRequest = {
  entId: "4f8c2b1e-0d3a-4c5b-9e7f-112233445566",
  uai: "0750001A",
  profile: "Student",
  title: "Radiateur en panne",
  theme: "Chauffage",
  description: "Salle 104, depuis lundi",
  location: "Lycée Victor Hugo",
  photos: [
    {
      buffer: Buffer.from("fake-jpeg"),
      mimetype: "image/jpeg",
      originalname: "radiateur.jpg",
    },
    {
      buffer: Buffer.from("fake-png"),
      mimetype: "image/png",
      originalname: "salle.png",
    },
  ],
};

const createClient = (config = CONFIG) =>
  // Partial double: the client only reads the "ticketing" key.
  new TicketingClient({
    getOrThrow: () => config,
  } as unknown as ConfigService);

const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });

describe("TicketingClient", () => {
  let fetchMock: jest.SpyInstance;
  let logError: jest.SpyInstance;

  beforeEach(() => {
    logError = jest
      .spyOn(Logger.prototype, "error")
      .mockImplementation(() => undefined);
    fetchMock = jest.spyOn(global, "fetch");
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("posts the request as JSON with basic auth and returns its id", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ id: 42 }, 201));

    await expect(createClient().createTicket(REQUEST)).resolves.toBe(42);

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(ENDPOINT);
    expect(init.method).toBe("POST");
    expect(init.headers).toMatchObject({
      Authorization: AUTHORIZATION,
      "Content-Type": "application/json",
    });
    expect(JSON.parse(init.body)).toEqual({
      userIdEnt: REQUEST.entId,
      codeUai: "0750001A",
      profil: "Student",
      titre: "Radiateur en panne",
      thematique: "Chauffage",
      description: "Salle 104, depuis lundi",
      localisation: "Lycée Victor Hugo",
      photo1: Buffer.from("fake-jpeg").toString("base64"),
      photo2: Buffer.from("fake-png").toString("base64"),
      photo3: null,
    });
  });

  it("logs and passes on why the service refused a request", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(
        {
          status: 422,
          detail: "Données invalides.",
          violations: [
            { propertyPath: "userIdEnt", title: "This value is too long." },
          ],
        },
        422,
      ),
    );
    const reason =
      "Ticketing service answered 422: Données invalides.; userIdEnt: This value is too long.";

    const refusal = createClient().createTicket(REQUEST);

    // Not a 5xx, whose body the ENT's nginx replaces.
    await expect(refusal).rejects.toBeInstanceOf(UnprocessableEntityException);
    await expect(refusal).rejects.toThrow(reason);
    expect(logError).toHaveBeenCalledWith(reason);
  });

  it("says once a violation the detail repeats", async () => {
    const violation = "photo1: L'image dépasse la taille maximale.";
    fetchMock.mockResolvedValue(
      jsonResponse(
        {
          status: 422,
          detail: violation,
          violations: [
            {
              propertyPath: "photo1",
              title: "L'image dépasse la taille maximale.",
            },
          ],
        },
        422,
      ),
    );

    await expect(createClient().createTicket(REQUEST)).rejects.toThrow(
      `Ticketing service answered 422: ${violation}`,
    );
  });

  it("passes on the status of a refusal without problem details", async () => {
    fetchMock.mockResolvedValue(new Response("Forbidden", { status: 403 }));

    const refusal = createClient().createTicket(REQUEST);

    await expect(refusal).rejects.toBeInstanceOf(UnprocessableEntityException);
    await expect(refusal).rejects.toThrow("Ticketing service answered 403");
  });

  it("maps a failure of the service to a bad gateway, with its reason", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({ status: 500, detail: "Internal error" }, 500),
    );

    const failure = createClient().createTicket(REQUEST);

    await expect(failure).rejects.toBeInstanceOf(BadGatewayException);
    await expect(failure).rejects.toThrow(
      "Ticketing service answered 500: Internal error",
    );
  });

  it("maps a response without id to a bad gateway", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ ticketNumber: "T-1" }, 201));

    await expect(createClient().createTicket(REQUEST)).rejects.toBeInstanceOf(
      BadGatewayException,
    );
  });

  it("logs a creation whose answer cannot be read apart from a refusal", async () => {
    fetchMock.mockResolvedValue(new Response("<html>", { status: 201 }));

    await expect(createClient().createTicket(REQUEST)).rejects.toBeInstanceOf(
      BadGatewayException,
    );
    expect(logError).toHaveBeenCalledWith(
      expect.stringMatching(
        /^Ticketing service answered 201 but its body could not be read: /,
      ),
    );
  });

  it("maps a timeout to a gateway timeout", async () => {
    fetchMock.mockRejectedValue(
      new DOMException("The operation timed out.", "TimeoutError"),
    );

    await expect(createClient().createTicket(REQUEST)).rejects.toBeInstanceOf(
      GatewayTimeoutException,
    );
  });

  it("maps a network failure to a bad gateway", async () => {
    fetchMock.mockRejectedValue(new TypeError("fetch failed"));

    await expect(createClient().createTicket(REQUEST)).rejects.toBeInstanceOf(
      BadGatewayException,
    );
  });

  it("lists the user's requests with their status and follow-up", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse([
        {
          id: 2,
          createdAt: "2026-10-30T09:57:49.604Z",
          userIdEnt: "user 1/2",
          titre: "Radiateur en panne",
          photo1: "ZmFrZS1qcGVn",
          statut: "Demande clôturée",
          dateAnalyse: "2026-10-31T08:00:00+01:00",
          dateCloture: "2026-11-02T16:30:00+01:00",
          suite: "Acceptée",
        },
        {
          id: 1,
          createdAt: "2026-10-29T08:00:00.000Z",
          userIdEnt: "user 1/2",
          titre: "Vitre cassée",
          photo1: null,
          statut: "Demande en cours d'instruction",
          dateAnalyse: "2026-10-30T10:00:00+01:00",
          dateCloture: null,
          suite: null,
        },
      ]),
    );

    await expect(createClient().listTickets("user 1/2")).resolves.toEqual([
      {
        id: 2,
        createdAt: "2026-10-30T09:57:49.604Z",
        title: "Radiateur en panne",
        status: "Demande clôturée",
        followUp: "Acceptée",
      },
      {
        id: 1,
        createdAt: "2026-10-29T08:00:00.000Z",
        title: "Vitre cassée",
        status: "Demande en cours d'instruction",
        followUp: null,
      },
    ]);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(`${ENDPOINT}?userIdEnt=user%201%2F2`);
    expect(init.method).toBe("GET");
    expect(init.headers.Authorization).toBe(AUTHORIZATION);
  });

  it("keeps a request whose status or follow-up is missing or blank", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse([
        {
          id: 1,
          createdAt: "2026-10-29T08:00:00.000Z",
          titre: "Vitre cassée",
          statut: "  ",
          suite: "",
        },
      ]),
    );

    await expect(createClient().listTickets("user-1")).resolves.toEqual([
      {
        id: 1,
        createdAt: "2026-10-29T08:00:00.000Z",
        title: "Vitre cassée",
        status: null,
        followUp: null,
      },
    ]);
    expect(logError).not.toHaveBeenCalled();
  });

  it("drops the malformed requests of a list", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse([
        {
          id: 1,
          createdAt: "2026-10-29T08:00:00.000Z",
          titre: "Vitre cassée",
          statut: "Demande déposée",
        },
        { id: "2", titre: 3 },
      ]),
    );

    await expect(createClient().listTickets("user-1")).resolves.toEqual([
      {
        id: 1,
        createdAt: "2026-10-29T08:00:00.000Z",
        title: "Vitre cassée",
        status: "Demande déposée",
        followUp: null,
      },
    ]);
    expect(logError).toHaveBeenCalledWith(
      "Ticketing service returned 1 malformed requests",
    );
  });

  it.each([
    ["an error status", jsonResponse({ detail: "boom" }, 500)],
    ["a response that is not a list", jsonResponse({ id: 1 })],
  ])("maps %s to a bad gateway when listing", async (_case, response) => {
    fetchMock.mockResolvedValue(response);

    await expect(createClient().listTickets("user-1")).rejects.toBeInstanceOf(
      BadGatewayException,
    );
  });

  describe("detail of a request", () => {
    const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2]).toString("base64");
    const PNG = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2,
    ]).toString("base64");
    const WEBP = Buffer.from("RIFF\x10\x00\x00\x00WEBPVP8 ", "latin1").toString(
      "base64",
    );
    const DEMANDE = {
      id: 7,
      createdAt: "2026-10-27T09:15:00.000Z",
      userIdEnt: "user 1/2",
      titre: "Radiateur en panne",
      thematique: "Chauffage",
      description: "Salle 104,\ndepuis lundi",
      statut: "Demande clôturée",
      dateAnalyse: "2026-10-28T08:30:00+01:00",
      dateCloture: "2026-10-30T17:00:00+01:00",
      suite: "Acceptée",
      commentaireLyceen: "Radiateur remplacé,\nmerci du signalement",
      photo1: JPEG,
      photo2: PNG,
      photo3: WEBP,
    };

    it("reads one request of the user with its follow-up, the Region's comment and photos", async () => {
      fetchMock.mockResolvedValue(jsonResponse(DEMANDE));

      await expect(createClient().getTicket("user 1/2", 7)).resolves.toEqual({
        id: 7,
        createdAt: "2026-10-27T09:15:00.000Z",
        title: "Radiateur en panne",
        status: "Demande clôturée",
        followUp: "Acceptée",
        theme: "Chauffage",
        description: "Salle 104,\ndepuis lundi",
        processingStartedAt: "2026-10-28T08:30:00+01:00",
        closedAt: "2026-10-30T17:00:00+01:00",
        comment: "Radiateur remplacé,\nmerci du signalement",
        photos: [
          `data:image/jpeg;base64,${JPEG}`,
          `data:image/png;base64,${PNG}`,
          `data:image/webp;base64,${WEBP}`,
        ],
      });
      const [url, init] = fetchMock.mock.calls[0];
      expect(url).toBe(`${ENDPOINT}/7?userIdEnt=user%201%2F2`);
      expect(init.method).toBe("GET");
      expect(init.headers.Authorization).toBe(AUTHORIZATION);
    });

    it.each([undefined, null, "  "])(
      "gives no comment when the Region's is %p",
      async (commentaireLyceen) => {
        fetchMock.mockResolvedValue(
          jsonResponse({ ...DEMANDE, commentaireLyceen }),
        );

        const ticket = await createClient().getTicket("user-1", 7);

        expect(ticket.comment).toBeNull();
      },
    );

    it("leaves out a photo that is not a JPEG, PNG or WebP image", async () => {
      const svg = Buffer.from("<svg onload='alert(1)'/>").toString("base64");
      fetchMock.mockResolvedValue(
        jsonResponse({ ...DEMANDE, photo1: svg, photo2: null, photo3: "" }),
      );
      const logWarn = jest
        .spyOn(Logger.prototype, "warn")
        .mockImplementation(() => undefined);

      const ticket = await createClient().getTicket("user-1", 7);

      expect(ticket.photos).toEqual([]);
      expect(logWarn).toHaveBeenCalledWith(
        "Ticketing service returned a photo of unknown type",
      );
    });

    it("maps an unknown request, or one of another user, to a not found", async () => {
      fetchMock.mockResolvedValue(
        jsonResponse({ status: 404, detail: "Demande introuvable." }, 404),
      );

      await expect(
        createClient().getTicket("user-1", 7),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it("maps a malformed request to a bad gateway", async () => {
      fetchMock.mockResolvedValue(jsonResponse({ id: "7" }));

      await expect(
        createClient().getTicket("user-1", 7),
      ).rejects.toBeInstanceOf(BadGatewayException);
    });
  });

  it.each(["url", "user", "password"] as const)(
    "refuses to call, and says so at boot, when the %s is not configured",
    async (setting) => {
      const client = createClient({ ...CONFIG, [setting]: "" });

      expect(logError).toHaveBeenCalledWith(
        "TICKETING_API_URL, TICKETING_API_USER or TICKETING_API_PASSWORD is missing or invalid",
      );
      await expect(client.createTicket(REQUEST)).rejects.toBeInstanceOf(
        ServiceUnavailableException,
      );
      await expect(client.listTickets("user-1")).rejects.toBeInstanceOf(
        ServiceUnavailableException,
      );
      expect(fetchMock).not.toHaveBeenCalled();
    },
  );
});
