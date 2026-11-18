import { ApiProperty } from "@edifice.io/rest-client-base";
import { Transform } from "class-transformer";
import {
  IsIn,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from "class-validator";
import {
  REQUEST_CATEGORIES,
  REQUEST_CONSTRAINTS,
  type RequestCategory,
} from "../utils/request.utils";

const NOT_BLANK = /\S/;

export class CreateRequestDto {
  @ApiProperty({
    description: "What the request is about (provisional list)",
    enum: REQUEST_CATEGORIES,
  })
  @IsIn(REQUEST_CATEGORIES)
  category: RequestCategory;

  @ApiProperty({
    description: "Title of the request",
    maxLength: REQUEST_CONSTRAINTS.titleMaxLength,
  })
  @IsString()
  @Matches(NOT_BLANK)
  @MaxLength(REQUEST_CONSTRAINTS.titleMaxLength)
  title: string;

  @ApiProperty({
    description: "Detail of the request, as plain text",
    maxLength: REQUEST_CONSTRAINTS.descriptionMaxLength,
    required: false,
  })
  // Browsers send the line breaks of a multipart field as CRLF, which the length limit would count twice.
  @Transform(({ value }) =>
    typeof value === "string" ? value.replace(/\r\n/g, "\n") : value,
  )
  @IsOptional()
  @IsString()
  @MaxLength(REQUEST_CONSTRAINTS.descriptionMaxLength)
  description?: string;

  @ApiProperty({
    description:
      "Where in the school, such as a building or a room: sent after the school's name",
    maxLength: REQUEST_CONSTRAINTS.locationMaxLength,
    required: false,
  })
  @IsOptional()
  @IsString()
  @MaxLength(REQUEST_CONSTRAINTS.locationMaxLength)
  location?: string;

  @ApiProperty({
    description: "ENT id of the school the request is about, one of the user's",
  })
  @IsString()
  @Matches(NOT_BLANK)
  structureId: string;

  @ApiProperty({
    description: "UAI of that school, as the ENT lists it among the user's",
  })
  @IsString()
  @Matches(NOT_BLANK)
  uai: string;
}

export class CreateRequestFormDto extends CreateRequestDto {
  @ApiProperty({
    description: "Photos of the request (JPEG, PNG or WebP)",
    type: "array",
    items: { type: "string", format: "binary" },
    required: false,
  })
  photos?: unknown[];
}

export class RequestCreatedDto {
  @ApiProperty({ description: "Id of the request in the Region's service" })
  id: number;
}

export class UserRequestDto {
  @ApiProperty({ description: "Id of the request in the Region's service" })
  id: number;

  @ApiProperty({
    description: "Date the request was sent",
    type: String,
    format: "date-time",
  })
  createdAt: string;

  @ApiProperty({ description: "Title of the request" })
  title: string;

  @ApiProperty({
    description:
      "Status given by the Region's service: « Demande déposée », « Demande en cours d'instruction » or « Demande clôturée »",
    type: String,
    nullable: true,
  })
  status: string | null;

  @ApiProperty({
    description:
      "Follow-up the Region gave to the request: « Acceptée », « Refusée » or « Ne concerne pas la collectivité »",
    type: String,
    nullable: true,
  })
  followUp: string | null;
}

export class UserRequestDetailDto extends UserRequestDto {
  @ApiProperty({
    description: "Theme of the request, as sent to the Region",
    type: String,
    nullable: true,
  })
  theme: string | null;

  @ApiProperty({
    description: "Detail of the request, as plain text",
    type: String,
    nullable: true,
  })
  description: string | null;

  @ApiProperty({
    description: "Date the Region started processing the request",
    type: String,
    format: "date-time",
    nullable: true,
  })
  processingStartedAt: string | null;

  @ApiProperty({
    description: "Date the Region closed the request",
    type: String,
    format: "date-time",
    nullable: true,
  })
  closedAt: string | null;

  @ApiProperty({
    description: "Comment the Region left for the user",
    type: String,
    nullable: true,
  })
  comment: string | null;

  @ApiProperty({
    description: "Photos of the request, as data URLs (JPEG, PNG or WebP)",
    type: String,
    isArray: true,
  })
  photos: string[];
}
