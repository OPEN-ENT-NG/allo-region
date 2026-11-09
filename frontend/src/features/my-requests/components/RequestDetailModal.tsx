import type { UserRequestDto } from "@edifice.io/alloregion-client-rest";
import { Alert, Flex, LoadingScreen, Modal } from "@edifice.io/react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import { ErrorMessage } from "~/components/ErrorMessage";
import { APP_CODE } from "~/config/constants";
import { useRequestDetail } from "~/services/queries/request.queries";
import { RequestDetailFields } from "./RequestDetailFields";
import { RequestSentDate } from "./RequestSentDate";
import { RequestStatus } from "./RequestStatus";

type RequestDetailModalProps = {
  request: UserRequestDto;
  onClose: () => void;
};

export const RequestDetailModal = ({
  request,
  onClose,
}: RequestDetailModalProps) => {
  const { t } = useTranslation(APP_CODE);
  const detail = useRequestDetail(request.id);

  return createPortal(
    <Modal
      id={`request-detail-${request.id}`}
      isOpen
      onModalClose={onClose}
      size="lg"
      scrollable
    >
      <Modal.Header onModalClose={onClose}>{request.title}</Modal.Header>
      <Modal.Subtitle>
        <Flex as="span" wrap="wrap" align="center" gap="12">
          <RequestSentDate createdAt={request.createdAt} />
          {request.status && <RequestStatus status={request.status} />}
        </Flex>
      </Modal.Subtitle>
      <Modal.Body>
        {detail.isPending && <LoadingScreen position={false} />}
        {detail.isError && (
          <Alert type="danger">
            <ErrorMessage
              text={t("alloregion.request.detail.error")}
              error={detail.error}
            />
          </Alert>
        )}
        {detail.isSuccess && <RequestDetailFields detail={detail.data} />}
      </Modal.Body>
    </Modal>,
    // index.html always declares the #portal element.
    document.getElementById("portal") as HTMLElement,
  );
};
