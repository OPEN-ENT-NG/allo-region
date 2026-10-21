import { useTranslation } from "react-i18next";
import { AppBanner } from "~/components/AppBanner";
import { APP_CODE } from "~/config/constants";
import { RequestPanel } from "~/features/request-form/components/RequestPanel";

export const NewRequest = () => {
  const { t } = useTranslation(APP_CODE);

  return (
    <>
      <AppBanner name={t("alloregion.requests.new")} />
      <div className="row justify-content-center">
        <div className="col-12 col-lg-8 col-xl-7 py-16">
          <RequestPanel />
        </div>
      </div>
    </>
  );
};
