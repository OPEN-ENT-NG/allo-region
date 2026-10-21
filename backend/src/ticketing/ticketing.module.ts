import { Module } from "@nestjs/common";
import { TicketingClient } from "./ticketing.client";

@Module({
  providers: [TicketingClient],
  exports: [TicketingClient],
})
export class TicketingModule {}
