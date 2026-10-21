import type { IUserInfo, IWebApp } from "@edifice.io/client";
import {
  EdificeClientContext,
  type EdificeClientContextProps,
} from "@edifice.io/react";
import type { ReactNode } from "react";

// Partial doubles: components under test only read these fields of the app, the user and the client context.
export const TEST_APP = {
  name: "AlloRegion",
  displayName: "Allô Région",
  address: "/alloregion",
  icon: "alloregion-large",
} as IWebApp;

const TEST_CONTEXT = {
  appCode: "alloregion",
  currentApp: TEST_APP,
  currentLanguage: "fr",
  init: true,
} as EdificeClientContextProps;

export const EdificeClientTestProvider = ({
  children,
  user,
}: {
  children: ReactNode;
  user?: Partial<IUserInfo>;
}) => (
  <EdificeClientContext.Provider
    value={{ ...TEST_CONTEXT, user: user as IUserInfo | undefined }}
  >
    {children}
  </EdificeClientContext.Provider>
);
