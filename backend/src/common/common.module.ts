import { Module } from "@nestjs/common";
import { APP_FILTER } from "@nestjs/core";
import { CatchAllFilter } from "./catch-all-filter";

@Module({
  providers: [
    {
      provide: APP_FILTER,
      useClass: CatchAllFilter,
    },
  ],
})
export class CommonModule {}
