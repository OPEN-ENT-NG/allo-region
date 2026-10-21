import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { HttpAdapterHost } from "@nestjs/core";
import { inspect } from "node:util";

@Catch()
export class CatchAllFilter implements ExceptionFilter {
  private readonly logger = new Logger(CatchAllFilter.name);
  private readonly showInternalErrorTrace: boolean;

  constructor(
    private readonly httpAdapterHost: HttpAdapterHost,
    configService: ConfigService,
  ) {
    this.showInternalErrorTrace = configService.get<boolean>(
      "showInternalErrorTrace",
      false,
    );
  }

  catch(exception: unknown, host: ArgumentsHost): void {
    const { httpAdapter } = this.httpAdapterHost;
    const response = host.switchToHttp().getResponse();

    if (exception instanceof HttpException) {
      httpAdapter.reply(
        response,
        exception.getResponse(),
        exception.getStatus(),
      );
      return;
    }

    if (exception instanceof Error) {
      this.logger.error(
        `${exception.name}: ${exception.message}`,
        exception.stack,
      );
    } else {
      this.logger.error(`Non-Error value thrown: ${inspect(exception)}`);
    }

    const stackTrace =
      this.showInternalErrorTrace && exception instanceof Error
        ? exception.stack
        : undefined;
    httpAdapter.reply(
      response,
      {
        statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
        message: "Internal Server Error",
        stackTrace,
      },
      HttpStatus.INTERNAL_SERVER_ERROR,
    );
  }
}
