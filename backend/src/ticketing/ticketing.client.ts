import {
  BadGatewayException,
  GatewayTimeoutException,
  HttpStatus,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
  UnprocessableEntityException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { imageType } from "@app/common/image-type";

export type TicketPhoto = {
  buffer: Buffer;
  mimetype: string;
  originalname: string;
};

export type TicketRequest = {
  entId: string;
  uai: string;
  profile: string;
  title: string;
  theme: string;
  description: string;
  location: string;
  photos: TicketPhoto[];
};

export type Ticket = {
  id: number;
  createdAt: string;
  title: string;
  status: string | null;
  followUp: string | null;
};

export type TicketDetail = Ticket & {
  theme: string | null;
  description: string | null;
  processingStartedAt: string | null;
  closedAt: string | null;
  comment: string | null;
  // Data URLs.
  photos: string[];
};

type TicketingConfig = {
  url: string;
  user: string;
  password: string;
  timeoutMs: number;
};

type ReceivedTicket = {
  id: number;
  createdAt: string;
  titre: string;
  statut?: unknown;
  thematique?: unknown;
  description?: unknown;
  dateAnalyse?: unknown;
  dateCloture?: unknown;
  suite?: unknown;
  commentaireLyceen?: unknown;
  photo1?: unknown;
  photo2?: unknown;
  photo3?: unknown;
};

const REQUESTS_PATH = "/lyceen/v1/demandes";

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

// A request without status, dates or detail is still shown: those fields only tell more about it.
const textOrNull = (value: unknown): string | null =>
  typeof value === "string" && value.trim() ? value.trim() : null;

const toTicket = ({
  id,
  createdAt,
  titre,
  statut,
  suite,
}: ReceivedTicket): Ticket => ({
  id,
  createdAt,
  title: titre,
  status: textOrNull(statut),
  followUp: textOrNull(suite),
});

// The service keeps the photos as raw base64 without their type: it is read from their first bytes,
// which also keeps anything but these images (such as SVG) out of the page.
const photoType = (base64: string): string | undefined =>
  imageType(Buffer.from(base64.slice(0, 16), "base64"));

const isReceivedTicket = (value: unknown): value is ReceivedTicket =>
  isObject(value) &&
  typeof value.id === "number" &&
  typeof value.createdAt === "string" &&
  typeof value.titre === "string";

// Problem details (RFC 7807) tell why the service refused, such as a field too long or an unknown school.
// Their detail often repeats the violations, said once here.
const describeProblem = (body: unknown): string => {
  if (!isObject(body)) return "";
  const violations = Array.isArray(body.violations)
    ? body.violations
        .filter(isObject)
        .map(({ propertyPath, title }) => `${propertyPath}: ${title}`)
    : [];
  const parts = [body.detail, ...violations].filter(
    (part): part is string => typeof part === "string" && part !== "",
  );
  return [...new Set(parts)].join("; ");
};

// Contract of the Region's API (OpenAPI "API ENT" 1.0.0, Basic auth), known only by this class:
// - POST {url}/lyceen/v1/demandes: JSON body, photos as raw base64, answered by { id };
// - GET {url}/lyceen/v1/demandes?userIdEnt=: the user's requests, newest first, with their statut
//   (« Demande déposée », « Demande en cours d'instruction », « Demande clôturée ») and suite
//   (« Acceptée », « Refusée », « Ne concerne pas la collectivité »);
// - GET {url}/lyceen/v1/demandes/{id}?userIdEnt=: one of them, with dateAnalyse (processing started),
//   dateCloture (closed), commentaireLyceen (the Region's comment for the user) and its photos;
//   404 when it belongs to another user.
@Injectable()
export class TicketingClient {
  private readonly logger = new Logger(TicketingClient.name);
  private readonly config: TicketingConfig;
  private readonly authorization: string;

  constructor(configService: ConfigService) {
    this.config = configService.getOrThrow<TicketingConfig>("ticketing");
    this.authorization = `Basic ${Buffer.from(`${this.config.user}:${this.config.password}`).toString("base64")}`;
    // Not thrown at boot: the migration job starts the same app without the ticketing settings.
    if (!this.isConfigured()) {
      this.logger.error(
        "TICKETING_API_URL, TICKETING_API_USER or TICKETING_API_PASSWORD is missing or invalid",
      );
    }
  }

  async createTicket(request: TicketRequest): Promise<number> {
    const response = await this.send(this.endpoint(), {
      method: "POST",
      body: JSON.stringify(this.toInput(request)),
    });
    const body = await this.readJson(response);
    if (!isObject(body) || typeof body.id !== "number") {
      this.logger.error("Ticketing service response has no request id");
      throw new BadGatewayException("Ticketing service returned no request id");
    }
    return body.id;
  }

  async listTickets(entId: string): Promise<Ticket[]> {
    const response = await this.send(
      `${this.endpoint()}?userIdEnt=${encodeURIComponent(entId)}`,
      { method: "GET" },
    );
    const body = await this.readJson(response);
    if (!Array.isArray(body)) {
      this.logger.error("Ticketing service response is not a list");
      throw new BadGatewayException("Ticketing service returned no list");
    }
    const tickets = body.filter(isReceivedTicket);
    if (tickets.length < body.length) {
      this.logger.error(
        `Ticketing service returned ${body.length - tickets.length} malformed requests`,
      );
    }
    // Each request comes with its photos: the list only keeps what it shows.
    return tickets.map(toTicket);
  }

  async getTicket(entId: string, id: number): Promise<TicketDetail> {
    const response = await this.send(
      `${this.endpoint()}/${id}?userIdEnt=${encodeURIComponent(entId)}`,
      { method: "GET" },
    );
    if (response.status === HttpStatus.NOT_FOUND) {
      throw new NotFoundException("Request not found");
    }
    const body = await this.readJson(response);
    if (!isReceivedTicket(body)) {
      this.logger.error("Ticketing service returned a malformed request");
      throw new BadGatewayException(
        "Ticketing service returned a malformed request",
      );
    }
    return {
      ...toTicket(body),
      theme: textOrNull(body.thematique),
      description: textOrNull(body.description),
      processingStartedAt: textOrNull(body.dateAnalyse),
      closedAt: textOrNull(body.dateCloture),
      comment: textOrNull(body.commentaireLyceen),
      photos: [body.photo1, body.photo2, body.photo3].flatMap((photo) =>
        this.toPhotoUrl(photo),
      ),
    };
  }

  private isConfigured(): boolean {
    const { url, user, password } = this.config;
    return URL.canParse(url) && user !== "" && password !== "";
  }

  private endpoint(): string {
    return `${this.config.url.replace(/\/$/, "")}${REQUESTS_PATH}`;
  }

  private toPhotoUrl(photo: unknown): string[] {
    if (typeof photo !== "string" || !photo) return [];
    const type = photoType(photo);
    if (!type) {
      this.logger.warn("Ticketing service returned a photo of unknown type");
      return [];
    }
    return [`data:${type};base64,${photo}`];
  }

  private toInput({
    entId,
    uai,
    profile,
    title,
    theme,
    description,
    location,
    photos,
  }: TicketRequest) {
    const [photo1 = null, photo2 = null, photo3 = null] = photos.map(
      ({ buffer }) => buffer.toString("base64"),
    );
    return {
      userIdEnt: entId,
      codeUai: uai,
      profil: profile,
      titre: title,
      thematique: theme,
      description,
      localisation: location,
      photo1,
      photo2,
      photo3,
    };
  }

  private async readJson(response: Response): Promise<unknown> {
    if (!response.ok) {
      // A refusal may come without problem details: its status alone is then logged and passed on.
      const problem = describeProblem(
        await response.json().catch(() => undefined),
      );
      const reason = `Ticketing service answered ${response.status}${problem ? `: ${problem}` : ""}`;
      this.logger.error(reason);
      // The ENT's nginx replaces the body of a 404 or a 5xx (proxy_intercept_errors):
      // a refusal goes out as a 422 so that the browser gets its reason.
      if (response.status < HttpStatus.INTERNAL_SERVER_ERROR) {
        throw new UnprocessableEntityException(reason);
      }
      throw new BadGatewayException(reason);
    }
    try {
      return await response.json();
    } catch (error) {
      // After a POST the request may exist anyway: this log tells it from a refusal.
      this.logger.error(
        `Ticketing service answered ${response.status} but its body could not be read: ${error instanceof Error ? error.message : String(error)}`,
      );
      throw new BadGatewayException(
        "Ticketing service returned an unreadable answer",
      );
    }
  }

  private async send(
    url: string,
    init: { method: string; body?: string },
  ): Promise<Response> {
    if (!this.isConfigured()) {
      throw new ServiceUnavailableException(
        "Ticketing service is not configured",
      );
    }
    try {
      return await fetch(url, {
        ...init,
        headers: {
          Authorization: this.authorization,
          Accept: "application/json",
          ...(init.body ? { "Content-Type": "application/json" } : {}),
        },
        redirect: "error",
        signal: AbortSignal.timeout(this.config.timeoutMs),
      });
    } catch (error) {
      if (error instanceof DOMException && error.name === "TimeoutError") {
        this.logger.error(
          `Ticketing service timed out after ${this.config.timeoutMs} ms`,
        );
        throw new GatewayTimeoutException("Ticketing service timed out");
      }
      this.logger.error(
        `Ticketing service unreachable: ${error instanceof Error ? error.message : String(error)}`,
      );
      throw new BadGatewayException("Ticketing service unreachable");
    }
  }
}
