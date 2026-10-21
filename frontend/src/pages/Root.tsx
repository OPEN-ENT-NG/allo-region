import { WORKFLOW_RIGHTS } from "@edifice.io/alloregion-client-rest";
import {
  Layout,
  LoadingScreen,
  useEdificeClient,
  useHasWorkflow,
} from "@edifice.io/react";
import { Outlet, ScrollRestoration } from "react-router-dom";
import { PageError } from "./PageError";

export const Root = () => {
  const { init } = useEdificeClient();
  const hasAccessRight = useHasWorkflow(WORKFLOW_RIGHTS.ALLO_REGION_ACCESS);

  // The right stays undefined until checked: a user who has it must not see the error page meanwhile.
  if (!init || hasAccessRight === undefined) {
    return <LoadingScreen position={false} />;
  }
  if (!hasAccessRight) return <PageError />;

  return (
    <Layout>
      <Outlet />
      <ScrollRestoration />
    </Layout>
  );
};
