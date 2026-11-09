import type { ENTUserSession } from "@edifice.io/edifice-nestjs-core";
import {
  CreateRequestDto,
  RequestCategory,
  RequestCreatedDto,
  UserRequestDetailDto,
  UserRequestDto,
} from "@edifice.io/alloregion-client-rest";
import {
  BadRequestException,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import { TicketingClient, TicketPhoto } from "@app/ticketing/ticketing.client";

export const REQUEST_ERRORS = {
  UNKNOWN_SCHOOL: "alloregion.request.school.unknown",
} as const;

// The Region's API receives the French label of the category as thematique.
const THEMES: Record<RequestCategory, string> = {
  catering: "Restauration",
  boarding: "Internat",
  heating: "Chauffage / Rafraîchissement",
  sanitary: "Sanitaires",
  "lighting-electricity": "Éclairage / Électricité",
  "outdoor-areas": "Aménagement extérieur",
  "living-environment": "Cadre de vie",
  furniture: "Mobilier / Equipement",
  digital: "Numérique/informatique",
};

@Injectable()
export class RequestsService {
  constructor(private readonly ticketing: TicketingClient) {}

  async list(session: ENTUserSession | undefined): Promise<UserRequestDto[]> {
    if (!session?.userId) throw new UnauthorizedException();
    return this.ticketing.listTickets(session.userId);
  }

  // The Region's service only answers for a request of the given user.
  async get(
    session: ENTUserSession | undefined,
    id: number,
  ): Promise<UserRequestDetailDto> {
    if (!session?.userId) throw new UnauthorizedException();
    return this.ticketing.getTicket(session.userId, id);
  }

  async create(
    session: ENTUserSession | undefined,
    dto: CreateRequestDto,
    photos: TicketPhoto[],
  ): Promise<RequestCreatedDto> {
    if (!session?.userId) throw new UnauthorizedException();
    const school = session.structures?.find(({ id }) => id === dto.structureId);
    if (!school) {
      throw new BadRequestException(REQUEST_ERRORS.UNKNOWN_SCHOOL);
    }
    const id = await this.ticketing.createTicket({
      entId: session.userId,
      // The session holds no UAI: the browser sends the one the ENT lists with this school.
      uai: dto.uai.trim(),
      profile: session.type ?? "",
      title: dto.title.trim(),
      theme: THEMES[dto.category],
      description: dto.description?.trim() ?? "",
      location: [school.name, dto.location?.trim()].filter(Boolean).join(", "),
      photos,
    });
    return { id };
  }
}
