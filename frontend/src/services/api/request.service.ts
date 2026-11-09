import type {
  RequestCategory,
  RequestCreatedDto,
  UserRequestDetailDto,
  UserRequestDto,
} from "@edifice.io/alloregion-client-rest";

const BASE_URL = "/alloregion/api/requests";
const SCHOOLS_URL = "/userbook/structures";

export type RequestPayload = {
  category: RequestCategory;
  title: string;
  description: string;
  location: string;
  structureId: string;
  uai: string;
  photos: File[];
};

export type School = { id: string; name: string; uai: string };

type UserStructure = { id: string; name: string; UAI: string | null };

// Carries the status: an expired session (401) sends the user to the login page.
export class HttpError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "HttpError";
    this.status = status;
  }
}

// The backend says why in { message }: a sentence, or a list of them from the validation pipe.
const messageOf = (body: unknown): string | undefined => {
  if (typeof body !== "object" || body === null || !("message" in body)) {
    return undefined;
  }
  const { message } = body;
  if (Array.isArray(message)) return message.join("; ");
  return typeof message === "string" && message ? message : undefined;
};

// Native fetch: odeServices.http() resolves with the error response on HTTP errors,
// so react-query would take a refused request for a success.
const send = async <T>(url: string, init?: RequestInit): Promise<T> => {
  const response = await fetch(url, {
    ...init,
    headers: { Accept: "application/json" },
  });
  if (!response.ok) {
    const body: unknown = await response.json().catch(() => undefined);
    throw new HttpError(
      response.status,
      messageOf(body) ??
        `${init?.method ?? "GET"} ${url} answered ${response.status}`,
    );
  }
  return response.json();
};

// The generated REST client only sends JSON: the request with its photos goes as multipart.
export const requestService = {
  list: () => send<UserRequestDto[]>(BASE_URL),
  get: (id: number) => send<UserRequestDetailDto>(`${BASE_URL}/${id}`),
  create: ({ photos, ...fields }: RequestPayload) => {
    const form = new FormData();
    for (const [name, value] of Object.entries(fields))
      form.append(name, value);
    for (const photo of photos) form.append("photos", photo);
    return send<RequestCreatedDto>(BASE_URL, { method: "POST", body: form });
  },
  // The userinfo lists the UAIs as a set, in no given order: this ENT route gives each school its own.
  schools: async (): Promise<School[]> =>
    (await send<UserStructure[]>(SCHOOLS_URL)).flatMap(({ id, name, UAI }) =>
      UAI ? [{ id, name, uai: UAI }] : [],
    ),
};
