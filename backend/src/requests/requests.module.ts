import { EventModule } from "@edifice.io/edifice-nestjs-core";
import { Module } from "@nestjs/common";
import { TicketingModule } from "@app/ticketing/ticketing.module";
import { RequestsController } from "./requests.controller";
import { RequestsService } from "./requests.service";

@Module({
  imports: [TicketingModule, EventModule],
  controllers: [RequestsController],
  providers: [RequestsService],
})
export class RequestsModule {}
