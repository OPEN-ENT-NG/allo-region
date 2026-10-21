import { Module } from "@nestjs/common";
import { TicketingModule } from "@app/ticketing/ticketing.module";
import { RequestsController } from "./requests.controller";
import { RequestsService } from "./requests.service";

@Module({
  imports: [TicketingModule],
  controllers: [RequestsController],
  providers: [RequestsService],
})
export class RequestsModule {}
