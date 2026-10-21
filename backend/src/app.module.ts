import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import {
  CoreModule,
  configuration as CoreConfig,
} from "@edifice.io/edifice-nestjs-core";
import AppConfig from "./config/configuration";
import { CommonModule } from "./common/common.module";
import { RequestsModule } from "./requests/requests.module";

@Module({
  imports: [
    CoreModule,
    ConfigModule.forRoot({
      isGlobal: true,
      load: [CoreConfig, AppConfig],
    }),
    CommonModule,
    RequestsModule,
  ],
})
export class AppModule {}
