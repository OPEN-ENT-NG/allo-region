// Local stand-in for the Region's API: checks Basic auth and the JSON body like the real service,
// logs what it received and keeps its requests across restarts in the system temp directory.
// The file is read again on each call: edit statut, suite, dateAnalyse, dateCloture or commentaireLyceen there
// to move a request on.
// Never part of the image (outside src/).
import { readFileSync, writeFileSync } from "node:fs";
import { createServer, IncomingMessage, ServerResponse } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";

if (process.env.NODE_ENV === "production") {
  console.error("dev-fake-ticketing refuses to run in production");
  process.exit(1);
}

const TEXT_FIELDS = {
  // The spec says 32: the Region is asked to accept the 36 characters of ENT ids.
  userIdEnt: 36,
  codeUai: 32,
  profil: 32,
  titre: 128,
  thematique: 128,
  description: 1000,
  localisation: 128,
} as const;
const PHOTO_FIELDS = ["photo1", "photo2", "photo3"] as const;
const BASE64 = /^[A-Za-z0-9+/]*={0,2}$/;

type TextField = keyof typeof TEXT_FIELDS;
type PhotoField = (typeof PHOTO_FIELDS)[number];
type Progress = {
  statut: string;
  dateAnalyse: string | null;
  dateCloture: string | null;
  suite: string | null;
  commentaireLyceen: string | null;
};
type Demande = { id: number; createdAt: string } & Record<TextField, string> &
  Record<PhotoField, string | null> &
  Progress;
type Violation = { propertyPath: string; title: string };

// Statuses: « Demande déposée », « Demande en cours d'instruction », « Demande clôturée »;
// follow-ups: « Acceptée », « Refusée », « Ne concerne pas la collectivité ».
const NEW_PROGRESS: Progress = {
  statut: "Demande déposée",
  dateAnalyse: null,
  dateCloture: null,
  suite: null,
  commentaireLyceen: null,
};

const baseUrl = new URL(
  process.env.TICKETING_API_URL ?? "http://localhost:3005",
);
const requestsPath = `${baseUrl.pathname.replace(/\/$/, "")}/lyceen/v1/demandes`;
const expectedAuthorization = `Basic ${Buffer.from(
  `${process.env.TICKETING_API_USER ?? ""}:${process.env.TICKETING_API_PASSWORD ?? ""}`,
).toString("base64")}`;
const storePath = join(tmpdir(), "alloregion-fake-demandes.json");

const loadDemandes = (): Demande[] => {
  try {
    const stored: Demande[] = JSON.parse(readFileSync(storePath, "utf8"));
    return stored.map((demande) => ({ ...NEW_PROGRESS, ...demande }));
  } catch (error) {
    const isFirstRun =
      error instanceof Error && "code" in error && error.code === "ENOENT";
    if (!isFirstRun) console.warn(`Unreadable ${storePath}, starting empty`);
    return [];
  }
};

const reply = (response: ServerResponse, status: number, body: unknown) => {
  response.writeHead(status, { "Content-Type": "application/json" });
  response.end(JSON.stringify(body));
};

const replyProblem = (
  response: ServerResponse,
  status: number,
  detail: string,
  violations?: Violation[],
) => {
  response.writeHead(status, { "Content-Type": "application/problem+json" });
  response.end(
    JSON.stringify({ title: "An error occurred", status, detail, violations }),
  );
};

const readJson = async (request: IncomingMessage): Promise<unknown> => {
  const chunks: Buffer[] = [];
  for await (const chunk of request) chunks.push(chunk);
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
};

const validate = (input: Record<string, unknown>): Violation[] => {
  const violations: Violation[] = [];
  for (const [field, maxLength] of Object.entries(TEXT_FIELDS)) {
    const value = input[field] ?? "";
    if (typeof value !== "string") {
      violations.push({
        propertyPath: field,
        title: "This value should be of type string.",
      });
    } else if (value.length > maxLength) {
      violations.push({
        propertyPath: field,
        title: `This value is too long. It should have ${maxLength} characters or less.`,
      });
    }
  }
  if (typeof input.titre !== "string" || !input.titre.trim()) {
    violations.push({
      propertyPath: "titre",
      title: "This value should not be blank.",
    });
  }
  for (const field of PHOTO_FIELDS) {
    const value = input[field] ?? null;
    if (value !== null && (typeof value !== "string" || !BASE64.test(value))) {
      violations.push({
        propertyPath: field,
        title: "This value is not valid base64.",
      });
    }
  }
  return violations;
};

const toDemande = (
  input: Record<string, unknown>,
  demandes: Demande[],
): Demande => {
  const text = (field: TextField) => String(input[field] ?? "");
  const photo = (field: PhotoField) => {
    const value = input[field];
    return typeof value === "string" ? value : null;
  };
  return {
    ...NEW_PROGRESS,
    id: demandes.reduce((max, { id }) => Math.max(max, id), 0) + 1,
    createdAt: new Date().toISOString(),
    userIdEnt: text("userIdEnt"),
    codeUai: text("codeUai"),
    profil: text("profil"),
    titre: text("titre"),
    thematique: text("thematique"),
    description: text("description"),
    localisation: text("localisation"),
    photo1: photo("photo1"),
    photo2: photo("photo2"),
    photo3: photo("photo3"),
  };
};

const createDemande = async (
  request: IncomingMessage,
  response: ServerResponse,
) => {
  if (!request.headers["content-type"]?.startsWith("application/json")) {
    replyProblem(response, 415, "Content-Type différent de application/json.");
    return;
  }
  const input = await readJson(request).catch(() => undefined);
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    replyProblem(response, 400, "Corps de requête JSON mal formé.");
    return;
  }
  const fields = input as Record<string, unknown>;
  const violations = validate(fields);
  if (violations.length) {
    replyProblem(response, 422, "Données invalides.", violations);
    return;
  }
  const demandes = loadDemandes();
  const demande = toDemande(fields, demandes);
  demandes.push(demande);
  writeFileSync(storePath, JSON.stringify(demandes, null, 2));
  const { photo1, photo2, photo3, ...text } = demande;
  console.log(`Demande ${demande.id}`, {
    ...text,
    photos: [photo1, photo2, photo3].flatMap((photo) =>
      photo ? [`${Buffer.from(photo, "base64").length} B`] : [],
    ),
  });
  response.setHeader("Location", `${requestsPath}/${demande.id}`);
  reply(response, 201, { id: demande.id });
};

const listDemandes = (url: URL, response: ServerResponse) => {
  const userIdEnt = url.searchParams.get("userIdEnt");
  if (!userIdEnt) {
    replyProblem(response, 400, "Paramètre userIdEnt manquant.");
    return;
  }
  reply(
    response,
    200,
    loadDemandes()
      .filter((demande) => demande.userIdEnt === userIdEnt)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
  );
};

const showDemande = (id: number, url: URL, response: ServerResponse) => {
  const userIdEnt = url.searchParams.get("userIdEnt");
  if (!userIdEnt) {
    replyProblem(response, 400, "Paramètre userIdEnt manquant.");
    return;
  }
  const demande = loadDemandes().find(
    (candidate) => candidate.id === id && candidate.userIdEnt === userIdEnt,
  );
  if (!demande) {
    replyProblem(response, 404, "Demande introuvable.");
    return;
  }
  reply(response, 200, demande);
};

const demandeId = (pathname: string): number | undefined => {
  const id = pathname.slice(requestsPath.length + 1);
  return pathname.startsWith(`${requestsPath}/`) && /^\d+$/.test(id)
    ? Number(id)
    : undefined;
};

const server = createServer(async (request, response) => {
  if (request.headers.authorization !== expectedAuthorization) {
    response.setHeader("WWW-Authenticate", 'Basic realm="API ENT"');
    replyProblem(
      response,
      401,
      "Authentification HTTP Basic absente ou invalide.",
    );
    return;
  }
  const url = new URL(request.url ?? "/", baseUrl);
  const id = demandeId(url.pathname);
  try {
    if (id !== undefined && request.method === "GET") {
      showDemande(id, url, response);
    } else if (url.pathname !== requestsPath) {
      replyProblem(response, 404, "Not found.");
    } else if (request.method === "POST") {
      await createDemande(request, response);
    } else if (request.method === "GET") {
      listDemandes(url, response);
    } else {
      replyProblem(response, 405, "Method not allowed.");
    }
  } catch (error) {
    replyProblem(response, 500, String(error));
  }
});

server.listen(Number(baseUrl.port || 80), baseUrl.hostname, () => {
  console.log(
    `Fake Region API listening on ${new URL(requestsPath, baseUrl).href} (requests kept in ${storePath})`,
  );
});
