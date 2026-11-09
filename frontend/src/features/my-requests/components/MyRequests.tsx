import { Alert, Heading, LoadingScreen } from "@edifice.io/react";
import { useTranslation } from "react-i18next";
import { ErrorMessage } from "~/components/ErrorMessage";
import { APP_CODE } from "~/config/constants";
import { useUserRequests } from "~/services/queries/request.queries";
import { EmptyRequests } from "./EmptyRequests";
import { RequestList } from "./RequestList";

export const MyRequests = () => {
  const { t } = useTranslation(APP_CODE);
  const requests = useUserRequests();

  if (requests.isPending) return <LoadingScreen position={false} />;
  if (requests.isError) {
    return (
      <Alert type="danger">
        <ErrorMessage
          text={t("alloregion.requests.error")}
          error={requests.error}
        />
      </Alert>
    );
  }
  if (!requests.data.length) return <EmptyRequests />;

  return (
    <>
      <Heading level="h2" headingStyle="h2">
        {t("alloregion.requests.title")}
      </Heading>
      <RequestList requests={requests.data} />
    </>
  );
};
