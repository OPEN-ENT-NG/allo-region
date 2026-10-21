import { ERROR_CODE } from "@edifice.io/client";
import { EdificeClientProvider } from "@edifice.io/react";
import {
  QueryCache,
  QueryClient,
  QueryClientProvider,
} from "@tanstack/react-query";
import { ReactQueryDevtools } from "@tanstack/react-query-devtools";
import { ReactNode } from "react";
import { APP_CODE } from "~/config/constants";
import { HttpError } from "~/services/api/request.service";

const UNAUTHORIZED = 401;

// odeServices rejects with an error code, the module's own API with its HTTP status.
const isNotLoggedIn = (error: unknown) =>
  error === ERROR_CODE.NOT_LOGGED_IN ||
  (error instanceof HttpError && error.status === UNAUTHORIZED);

export const queryClient = new QueryClient({
  queryCache: new QueryCache({
    onError: (error) => {
      if (isNotLoggedIn(error)) {
        window.location.replace(
          `/auth/login?callback=${encodeURIComponent(window.location.href)}`,
        );
      }
    },
  }),
  defaultOptions: {
    queries: {
      retry: false,
      refetchOnWindowFocus: false,
      staleTime: 1000 * 60 * 2,
    },
  },
});

export const Providers = ({ children }: { children: ReactNode }) => {
  return (
    <QueryClientProvider client={queryClient}>
      <EdificeClientProvider
        params={{
          app: APP_CODE,
        }}
      >
        {children}
      </EdificeClientProvider>
      <ReactQueryDevtools initialIsOpen={false} />
    </QueryClientProvider>
  );
};
