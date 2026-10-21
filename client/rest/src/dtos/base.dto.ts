import { ApiProperty, Type } from "@edifice.io/rest-client-base";
import { IsInt, IsOptional, Min, Max } from "class-validator";

export enum SortDirection {
  ASC = "ASC",
  DESC = "DESC",
}

export class PaginationQueryDto {
  @ApiProperty({
    description: "Page number (one-indexed)",
    default: 1,
    required: false,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiProperty({
    description: "Number of items per page",
    default: 20,
    required: false,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  size?: number = 20;
}

export class PageMetadataDto {
  @ApiProperty()
  totalItems: number;

  @ApiProperty()
  itemCount: number;

  @ApiProperty()
  itemsPerPage: number;

  @ApiProperty()
  totalPages: number;

  @ApiProperty()
  currentPage: number;
}

export class PaginatedListDto<T> {
  @ApiProperty({
    isArray: true,
  })
  items: T[];

  @ApiProperty({
    description: "Metadata about the pagination",
  })
  meta: PageMetadataDto;
}
