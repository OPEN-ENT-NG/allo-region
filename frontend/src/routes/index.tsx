import { RouteObject, createBrowserRouter } from "react-router-dom";
import { NotFound } from "~/pages/NotFound";
import { PageError } from "~/pages/PageError";
import "./index.css";

const routes: RouteObject[] = [
  {
    path: "/",
    async lazy() {
      const { Root } = await import("~/pages/Root");
      return { Component: Root };
    },
    errorElement: <PageError />,
    children: [
      {
        index: true,
        async lazy() {
          const { Home } = await import("~/pages/Home");
          return { Component: Home };
        },
      },
      {
        path: "new",
        async lazy() {
          const { NewRequest } = await import("~/pages/NewRequest");
          return { Component: NewRequest };
        },
      },
    ],
  },
  { path: "*", element: <NotFound /> },
];

export const router = () =>
  createBrowserRouter(routes, { basename: import.meta.env.BASE_URL });
