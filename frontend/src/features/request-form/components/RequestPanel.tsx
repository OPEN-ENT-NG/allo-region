import { Alert, LoadingScreen, useToast } from "@edifice.io/react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { ErrorMessage } from "~/components/ErrorMessage";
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
    return (
      <Alert type="danger">
        <ErrorMessage
          text={t("alloregion.request.school.error")}
          error={schools.error}
        />
      </Alert>
    );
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
          onError: (error) =>
            toast.error(
              <ErrorMessage
                text={t("alloregion.request.error")}
                error={error}
              />,
              { isDismissible: true },
            ),
        })
      }
    />
  );
};
