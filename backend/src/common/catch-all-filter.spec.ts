import {
  ArgumentsHost,
  HttpStatus,
  Logger,
  NotFoundException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { HttpAdapterHost } from "@nestjs/core";
import { CatchAllFilter } from "./catch-all-filter";

const setup = (showInternalErrorTrace: boolean) => {
  const reply = jest.fn();
  const response = {};
  // Partial doubles: the filter only uses reply(), get() and getResponse().
  const httpAdapterHost = {
    httpAdapter: { reply },
  } as unknown as HttpAdapterHost;
  const configService = {
    get: () => showInternalErrorTrace,
  } as unknown as ConfigService;
  const host = {
    switchToHttp: () => ({ getResponse: () => response }),
  } as unknown as ArgumentsHost;
  const filter = new CatchAllFilter(httpAdapterHost, configService);
  return { filter, reply, response, host };
};

describe("CatchAllFilter", () => {
  beforeEach(() => {
    jest.spyOn(Logger.prototype, "error").mockImplementation(() => undefined);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("replies with the status and body of an HttpException", () => {
    const { filter, reply, response, host } = setup(false);

    filter.catch(new NotFoundException("missing"), host);

    expect(reply).toHaveBeenCalledWith(
      response,
      expect.objectContaining({ statusCode: 404, message: "missing" }),
      HttpStatus.NOT_FOUND,
    );
  });

  it("replies 500 without the stack trace by default", () => {
    const { filter, reply, response, host } = setup(false);

    filter.catch(new Error("boom"), host);

    expect(reply).toHaveBeenCalledWith(
      response,
      {
        statusCode: 500,
        message: "Internal Server Error",
        stackTrace: undefined,
      },
      HttpStatus.INTERNAL_SERVER_ERROR,
    );
  });

  it("includes the stack trace when enabled", () => {
    const { filter, reply, host } = setup(true);
    const error = new Error("boom");

    filter.catch(error, host);

    expect(reply.mock.calls[0][1].stackTrace).toBe(error.stack);
  });

  it("replies 500 when a non-Error value is thrown", () => {
    const { filter, reply, response, host } = setup(true);

    filter.catch("boom", host);

    expect(reply).toHaveBeenCalledWith(
      response,
      expect.objectContaining({ statusCode: 500, stackTrace: undefined }),
      HttpStatus.INTERNAL_SERVER_ERROR,
    );
  });
});
