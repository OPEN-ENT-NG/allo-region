import { AppHeader, Breadcrumb, useEdificeClient } from "@edifice.io/react";
import type { ReactNode } from "react";
import appIcon from "~/assets/app-icon.svg";

type AppBannerProps = {
  name?: string;
  actions?: ReactNode;
};

export const AppBanner = ({ name, actions }: AppBannerProps) => {
  const { currentApp } = useEdificeClient();

  return (
    <div className="alloregion-banner">
      <AppHeader render={actions ? () => <>{actions}</> : undefined}>
        {currentApp && (
          // TODO: drop the override once the @edifice.io/react version in use ships IconAlloregion (added on develop-integration).
          <Breadcrumb app={{ ...currentApp, icon: appIcon }} name={name} />
        )}
      </AppHeader>
    </div>
  );
};
