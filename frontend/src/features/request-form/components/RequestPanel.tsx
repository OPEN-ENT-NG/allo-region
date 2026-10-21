import { Alert, useEdificeClient, useToast } from "@edifice.io/react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { APP_CODE } from "~/config/constants";
import { useCreateRequest } from "~/services/queries/request.queries";
import { RequestForm } from "./RequestForm";

export const RequestPanel = () => {
  const { t } = useTranslation(APP_CODE);
  const { user } = useEdificeClient();
  const toast = useToast();
  const navigate = useNavigate();
  const createRequest = useCreateRequest();

  // The backend sends the user's externalId as UAI: the Region's service takes no request without it.
  if (!user?.externalId) {
    return <Alert type="warning">{t("alloregion.request.uai.none")}</Alert>;
  }

  return (
    <RequestForm
      isSubmitting={createRequest.isPending}
      onCancel={() => navigate("/")}
      onSubmit={(payload) =>
        createRequest.mutate(payload, {
          onSuccess: ({ id }) => {
            toast.success(t("alloregion.request.success", { id }));
            navigate("/");
          },
          onError: () =>
            toast.error(t("alloregion.request.error"), { isDismissible: true }),
        })
      }
    />
  );
};
