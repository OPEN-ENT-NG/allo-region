import {
  REQUEST_CONSTRAINTS,
  WORKFLOW_RIGHTS,
} from "@edifice.io/alloregion-client-rest";
import { EventService, PERMISSION_KEY } from "@edifice.io/edifice-nestjs-core";
import multipart from "@fastify/multipart";
import { UnprocessableEntityException, ValidationPipe } from "@nestjs/common";
import {
  FastifyAdapter,
  NestFastifyApplication,
} from "@nestjs/platform-fastify";
import { Test } from "@nestjs/testing";
import { PHOTO_TYPE_ERROR } from "./photo-upload";
import { RequestsController } from "./requests.controller";
import { RequestsService } from "./requests.service";

const SESSION = { userId: "user-1", type: "Teacher", structures: [] };

type TestPhoto = { name: string; type: string; content: Buffer };

const JPEG_START = Buffer.from([0xff, 0xd8, 0xff]);
const PNG_START = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

const jpeg = (name: string, size = 16): TestPhoto => ({
  name,
  type: "image/jpeg",
  content: Buffer.concat([JPEG_START, Buffer.alloc(size - JPEG_START.length)]),
});

const toForm = (fields: Record<string, string>, photos: TestPhoto[] = []) => {
  const form = new FormData();
  for (const [name, value] of Object.entries(fields)) form.append(name, value);
  for (const { name, type, content } of photos) {
    form.append("photos", new Blob([new Uint8Array(content)], { type }), name);
  }
  return form;
};

const SCHOOL = { structureId: "s-a", uai: "0750001A" };

const FIELDS = {
  category: "heating",
  title: "Radiateur en panne",
  description: "Salle 104",
  location: "Bâtiment B, chambre 12",
  ...SCHOOL,
};

// The core answers 401 to a route without a permission: each one must declare the access right.
describe("RequestsController permissions", () => {
  it.each(["list", "get", "create"] as const)(
    "requires the access right to %s",
    (route) => {
      expect(
        Reflect.getMetadata(
          PERMISSION_KEY,
          RequestsController.prototype[route],
        ),
      ).toBe(WORKFLOW_RIGHTS.ALLO_REGION_ACCESS);
    },
  );
});

describe("RequestsController (multipart)", () => {
  let app: NestFastifyApplication;
  let baseUrl: string;
  const create = jest.fn();
  const list = jest.fn();
  const get = jest.fn();
  const createCreateEvent = jest.fn();

  // A real HTTP server: fastify.inject() loads ESM-only dependencies that Jest cannot require.
  const post = (fields: Record<string, string>, photos?: TestPhoto[]) =>
    fetch(`${baseUrl}/api/requests`, {
      method: "POST",
      body: toForm(fields, photos),
    });

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [RequestsController],
      providers: [
        {
          provide: RequestsService,
          useValue: { create, list, get },
        },
        { provide: EventService, useValue: { createCreateEvent } },
      ],
    }).compile();
    app = moduleRef.createNestApplication<NestFastifyApplication>(
      new FastifyAdapter(),
    );
    await app.register(multipart);
    app.useGlobalPipes(
      new ValidationPipe({
        transform: true,
        whitelist: true,
        transformOptions: { enableImplicitConversion: true },
      }),
    );
    app
      .getHttpAdapter()
      .getInstance()
      .addHook("onRequest", async (request) => {
        request.raw.entSession = SESSION;
      });
    await app.listen(0, "127.0.0.1");
    baseUrl = await app.getUrl();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    create.mockReset().mockResolvedValue({ id: 1 });
    get.mockReset();
    createCreateEvent.mockReset().mockResolvedValue(undefined);
  });

  it("lists the requests of the current user", async () => {
    const requests = [
      {
        id: 1,
        createdAt: "2026-10-20T09:00:00.000Z",
        title: "Radiateur en panne",
      },
    ];
    list.mockResolvedValue(requests);

    const response = await fetch(`${baseUrl}/api/requests`);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(requests);
    expect(list).toHaveBeenCalledWith(SESSION);
  });

  it("reads one request of the current user", async () => {
    const detail = { id: 7, title: "Radiateur en panne", photos: [] };
    get.mockResolvedValue(detail);

    const response = await fetch(`${baseUrl}/api/requests/7`);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(detail);
    expect(get).toHaveBeenCalledWith(SESSION, 7);
  });

  it("rejects a request id that is not a number", async () => {
    const response = await fetch(`${baseUrl}/api/requests/abc`);

    expect(response.status).toBe(400);
    expect(get).not.toHaveBeenCalled();
  });

  it("passes the fields and photos to the service", async () => {
    const response = await post(FIELDS, [
      jpeg("a.jpg"),
      jpeg("b.jpg"),
      jpeg("c.jpg"),
    ]);

    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({ id: 1 });
    const [session, dto, photos] = create.mock.calls[0];
    expect(session).toEqual(SESSION);
    expect(dto).toEqual(FIELDS);
    expect(photos).toHaveLength(3);
    expect(photos[0]).toMatchObject({
      mimetype: "image/jpeg",
      originalname: "a.jpg",
    });
    expect(Buffer.isBuffer(photos[0].buffer)).toBe(true);
  });

  it("accepts a request without photos", async () => {
    const response = await post(FIELDS);

    expect(response.status).toBe(201);
    expect(create.mock.calls[0][2]).toEqual([]);
  });

  it("accepts a request without detail", async () => {
    const response = await post({
      category: "furniture",
      title: "Chaise cassée",
      ...SCHOOL,
    });

    expect(response.status).toBe(201);
    expect(create.mock.calls[0][1]).toEqual({
      category: "furniture",
      title: "Chaise cassée",
      ...SCHOOL,
    });
  });

  it.each(["structureId", "uai"])(
    "rejects a request without %s",
    async (field) => {
      const response = await post({ ...FIELDS, [field]: " " });

      expect(response.status).toBe(400);
      expect(create).not.toHaveBeenCalled();
    },
  );

  it("rejects an unknown category", async () => {
    const response = await post({ ...FIELDS, category: "travaux" });

    expect(response.status).toBe(400);
    expect(create).not.toHaveBeenCalled();
  });

  it("rejects a blank title", async () => {
    const response = await post({ ...FIELDS, title: "   " });

    expect(response.status).toBe(400);
    expect(create).not.toHaveBeenCalled();
  });

  it("rejects a title above the length limit", async () => {
    const response = await post({
      ...FIELDS,
      title: "x".repeat(REQUEST_CONSTRAINTS.titleMaxLength + 1),
    });

    expect(response.status).toBe(400);
    expect(create).not.toHaveBeenCalled();
  });

  it("rejects a detail above the length limit", async () => {
    const response = await post({
      ...FIELDS,
      description: "x".repeat(REQUEST_CONSTRAINTS.descriptionMaxLength + 1),
    });

    expect(response.status).toBe(400);
    expect(create).not.toHaveBeenCalled();
  });

  it("rejects a location above the length limit", async () => {
    const response = await post({
      ...FIELDS,
      location: "x".repeat(REQUEST_CONSTRAINTS.locationMaxLength + 1),
    });

    expect(response.status).toBe(400);
    expect(create).not.toHaveBeenCalled();
  });

  it("counts a line break of the detail as one character", async () => {
    // One character over the limit as sent, at the limit once the CRLF is counted once.
    const firstLine = "x".repeat(REQUEST_CONSTRAINTS.descriptionMaxLength - 3);

    const response = await post({
      ...FIELDS,
      description: `${firstLine}\r\nyy`,
    });

    expect(response.status).toBe(201);
    expect(create.mock.calls[0][1].description).toBe(`${firstLine}\nyy`);
  });

  it("rejects a fourth photo", async () => {
    const response = await post(
      FIELDS,
      Array.from({ length: 4 }, (_, i) => jpeg(`${i}.jpg`)),
    );

    expect(response.status).toBe(400);
    expect(create).not.toHaveBeenCalled();
  });

  it("records a creation event for each report sent, even one the Region refuses", async () => {
    create.mockRejectedValue(
      new UnprocessableEntityException("Ticketing service answered 422"),
    );

    await post(FIELDS);

    expect(createCreateEvent).toHaveBeenCalledTimes(1);
    expect(createCreateEvent).toHaveBeenCalledWith(
      expect.anything(),
      "alloregion",
    );
  });

  it("records no creation event for a form refused before sending", async () => {
    await post({ ...FIELDS, title: " " });

    expect(createCreateEvent).not.toHaveBeenCalled();
  });

  it("passes on to the browser why the Region refused the request", async () => {
    const reason = "Ticketing service answered 422: Unprocessable Content";
    create.mockRejectedValue(new UnprocessableEntityException(reason));

    const response = await post(FIELDS);

    expect(response.status).toBe(422);
    expect((await response.json()).message).toBe(reason);
  });

  it.each([
    ["a file that is not a photo", "notes.txt", "text/plain"],
    [
      "a HEIC photo, which the Region's service does not take",
      "photo.heic",
      "image/heic",
    ],
  ])("rejects %s", async (_case, name, type) => {
    const response = await post(FIELDS, [
      { name, type, content: Buffer.from("hello") },
    ]);

    expect(response.status).toBe(400);
    expect((await response.json()).message).toBe(PHOTO_TYPE_ERROR);
    expect(create).not.toHaveBeenCalled();
  });

  it("rejects a file declared as a photo whose content is not one", async () => {
    const response = await post(FIELDS, [
      {
        name: "photo.png",
        type: "image/png",
        content: Buffer.from("<html><script>alert(1)</script></html>"),
      },
    ]);

    expect(response.status).toBe(400);
    expect((await response.json()).message).toBe(PHOTO_TYPE_ERROR);
    expect(create).not.toHaveBeenCalled();
  });

  it("accepts a photo whose extension does not match its content", async () => {
    const response = await post(FIELDS, [
      {
        name: "photo.jpg",
        type: "image/jpeg",
        content: Buffer.concat([PNG_START, Buffer.alloc(8)]),
      },
    ]);

    expect(response.status).toBe(201);
    expect(create.mock.calls[0][2]).toHaveLength(1);
  });

  it("rejects a photo above the size limit", async () => {
    const response = await post(FIELDS, [
      jpeg("big.jpg", REQUEST_CONSTRAINTS.maxPhotoBytes + 1),
    ]);

    expect(response.status).toBe(413);
    expect(create).not.toHaveBeenCalled();
  });
});
