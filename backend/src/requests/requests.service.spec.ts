import { BadRequestException, UnauthorizedException } from "@nestjs/common";
import { TicketingClient } from "@app/ticketing/ticketing.client";
import { REQUEST_ERRORS, RequestsService } from "./requests.service";

const SESSION = {
  userId: "user-1",
  externalId: "4",
  type: "Student",
  structures: [{ id: "s-a", name: "Lycée A" }],
};

const SCHOOL_A = { structureId: "s-a", uai: " 0750001A " };

const DTO = {
  category: "heating" as const,
  title: "  Radiateur en panne ",
  description: " Salle 104 ",
  location: " Bâtiment B, chambre 12 ",
  ...SCHOOL_A,
};
const PHOTOS = [
  {
    buffer: Buffer.from("jpeg"),
    mimetype: "image/jpeg",
    originalname: "radiateur.jpg",
  },
];

const setup = () => {
  const createTicket = jest.fn().mockResolvedValue(42);
  const listTickets = jest.fn().mockResolvedValue([]);
  const getTicket = jest.fn();
  // Partial double: the service only calls these three methods.
  const service = new RequestsService({
    createTicket,
    listTickets,
    getTicket,
  } as unknown as TicketingClient);
  return { service, createTicket, listTickets, getTicket };
};

describe("RequestsService", () => {
  it("lists the requests the Region's service has for the user", async () => {
    const { service, listTickets } = setup();
    const requests = [
      {
        id: 2,
        createdAt: "2026-10-30T09:57:49.604Z",
        title: "Radiateur en panne",
      },
    ];
    listTickets.mockResolvedValue(requests);

    await expect(service.list(SESSION)).resolves.toEqual(requests);
    expect(listTickets).toHaveBeenCalledWith("user-1");
  });

  it("reads a request of the user from the Region's service", async () => {
    const { service, getTicket } = setup();
    const detail = { id: 7, title: "Radiateur en panne" };
    getTicket.mockResolvedValue(detail);

    await expect(service.get(SESSION, 7)).resolves.toBe(detail);
    expect(getTicket).toHaveBeenCalledWith("user-1", 7);
  });

  it("rejects a missing session", async () => {
    const { service } = setup();

    await expect(service.list(undefined)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    await expect(service.get(undefined, 7)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    await expect(service.create(undefined, DTO, [])).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it("sends the request with the user's ENT id, the school's UAI, the profile and the school, then returns its id", async () => {
    const { service, createTicket } = setup();

    await expect(service.create(SESSION, DTO, PHOTOS)).resolves.toEqual({
      id: 42,
    });

    expect(createTicket).toHaveBeenCalledWith({
      entId: "user-1",
      uai: "0750001A",
      profile: "Student",
      title: "Radiateur en panne",
      theme: "Chauffage / Rafraîchissement",
      description: "Salle 104",
      location: "Lycée A, Bâtiment B, chambre 12",
      photos: PHOTOS,
    });
  });

  it("sends an empty detail, and the school alone as location, when the user gave neither", async () => {
    const { service, createTicket } = setup();

    await service.create(
      SESSION,
      { category: "furniture", title: "Chaise cassée", ...SCHOOL_A },
      [],
    );

    expect(createTicket).toHaveBeenCalledWith(
      expect.objectContaining({
        theme: "Mobilier / Equipement",
        description: "",
        location: "Lycée A",
      }),
    );
  });

  it("ignores a blank location", async () => {
    const { service, createTicket } = setup();

    await service.create(SESSION, { ...DTO, location: "   " }, []);

    expect(createTicket).toHaveBeenCalledWith(
      expect.objectContaining({ location: "Lycée A" }),
    );
  });

  it("sends the school the user chose among several, with its UAI", async () => {
    const { service, createTicket } = setup();

    await service.create(
      {
        ...SESSION,
        structures: [
          { id: "s-a", name: "Lycée A" },
          { id: "s-b", name: "Lycée B" },
        ],
      },
      { ...DTO, structureId: "s-b", uai: "0750002B" },
      [],
    );

    expect(createTicket).toHaveBeenCalledWith(
      expect.objectContaining({
        uai: "0750002B",
        location: "Lycée B, Bâtiment B, chambre 12",
      }),
    );
  });

  it("refuses a school that is not the user's", async () => {
    const { service, createTicket } = setup();

    const result = service.create(
      SESSION,
      { ...DTO, structureId: "s-z", uai: "0759999Z" },
      [],
    );

    await expect(result).rejects.toBeInstanceOf(BadRequestException);
    await expect(result).rejects.toThrow(REQUEST_ERRORS.UNKNOWN_SCHOOL);
    expect(createTicket).not.toHaveBeenCalled();
  });
});
