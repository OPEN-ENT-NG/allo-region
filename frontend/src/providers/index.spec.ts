import { HttpError } from "~/services/api/request.service";
import { queryClient } from "./index";

const PAGE = "http://localhost/alloregion/";

const failWith = (error: unknown) =>
  queryClient
    .fetchQuery({ queryKey: ["failing"], queryFn: () => Promise.reject(error) })
    .catch(() => undefined);

describe("queryClient", () => {
  const replace = vi.fn();

  beforeEach(() => {
    vi.stubGlobal("location", { href: PAGE, replace });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    replace.mockReset();
    queryClient.clear();
  });

  it("sends the user to the login page once the session has expired", async () => {
    await failWith(
      new HttpError(401, "GET /alloregion/api/requests answered 401"),
    );

    expect(replace).toHaveBeenCalledWith(
      `/auth/login?callback=${encodeURIComponent(PAGE)}`,
    );
  });

  it("leaves the other errors to the page", async () => {
    await failWith(
      new HttpError(502, "GET /alloregion/api/requests answered 502"),
    );

    expect(replace).not.toHaveBeenCalled();
  });
});
