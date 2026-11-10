import {
  CreateRequestDto,
  CreateRequestFormDto,
  RequestCreatedDto,
  REQUEST_CONSTRAINTS,
  UserRequestDetailDto,
  UserRequestDto,
  WORKFLOW_RIGHTS,
} from "@edifice.io/alloregion-client-rest";
import {
  EventService,
  RequirePermission,
} from "@edifice.io/edifice-nestjs-core";
import { File, FilesInterceptor } from "@nest-lab/fastify-multer";
import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Post,
  Req,
  UploadedFiles,
  UseInterceptors,
} from "@nestjs/common";
import {
  ApiBody,
  ApiConsumes,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from "@nestjs/swagger";
import { FastifyRequest } from "fastify";
import {
  PHOTO_UPLOAD_OPTIONS,
  PHOTOS_FIELD,
  toTicketPhotos,
} from "./photo-upload";
import { RequestsService } from "./requests.service";

// Resource type of the CREATE events, named after the application as in the sister apps.
const RESOURCE_TYPE = "alloregion";

// The ACCESS event is the core's: it records one each time it serves the front.
@ApiTags("requests")
@Controller("api/requests")
export class RequestsController {
  constructor(
    private readonly requestsService: RequestsService,
    private readonly eventService: EventService,
  ) {}

  @Get()
  @ApiOperation({
    summary: "List the requests of the current user, newest first",
  })
  @ApiResponse({ status: HttpStatus.OK, type: UserRequestDto, isArray: true })
  @RequirePermission(WORKFLOW_RIGHTS.ALLO_REGION_ACCESS)
  list(@Req() request: FastifyRequest): Promise<UserRequestDto[]> {
    return this.requestsService.list(request.raw.entSession);
  }

  @Get(":id")
  @ApiOperation({ summary: "Detail of one of the current user's requests" })
  @ApiResponse({ status: HttpStatus.OK, type: UserRequestDetailDto })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: "Unknown request, or a request of another user",
  })
  @RequirePermission(WORKFLOW_RIGHTS.ALLO_REGION_ACCESS)
  get(
    @Param("id", ParseIntPipe) id: number,
    @Req() request: FastifyRequest,
  ): Promise<UserRequestDetailDto> {
    return this.requestsService.get(request.raw.entSession, id);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: "Send a request to the Region's service" })
  @ApiConsumes("multipart/form-data")
  @ApiBody({ type: CreateRequestFormDto })
  @ApiResponse({ status: HttpStatus.CREATED, type: RequestCreatedDto })
  @UseInterceptors(
    FilesInterceptor(
      PHOTOS_FIELD,
      REQUEST_CONSTRAINTS.maxPhotos,
      PHOTO_UPLOAD_OPTIONS,
    ),
  )
  @RequirePermission(WORKFLOW_RIGHTS.ALLO_REGION_ACCESS)
  async create(
    @Body() dto: CreateRequestDto,
    @UploadedFiles() photos: File[] | undefined,
    @Req() request: FastifyRequest,
  ): Promise<RequestCreatedDto> {
    // Each report sent counts, whether the Region takes it or not.
    await this.eventService.createCreateEvent(request, RESOURCE_TYPE);
    return this.requestsService.create(
      request.raw.entSession,
      dto,
      toTicketPhotos(photos),
    );
  }
}
