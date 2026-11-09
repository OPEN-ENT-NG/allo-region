import { Alert, LoadingScreen, useToast } from "@edifice.io/react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { APP_CODE } from "~/config/constants";
import {
  useCreateRequest,
  useUserSchools,
} from "~/services/queries/request.queries";
import { RequestForm } from "./RequestForm";

export const RequestPanel = () => {
  const { t } = useTranslation(APP_CODE);
  const toast = useToast();
  const navigate = useNavigate();
  const schools = useUserSchools();
  const createRequest = useCreateRequest();

  if (schools.isPending) return <LoadingScreen position={false} />;
  if (schools.isError) {
    return <Alert type="danger">{t("alloregion.request.school.error")}</Alert>;
  }
  // The Region's service takes no request without the UAI of a school.
  if (!schools.data.length) {
    return <Alert type="warning">{t("alloregion.request.uai.none")}</Alert>;
  }

  return (
    <RequestForm
      schools={schools.data}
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
