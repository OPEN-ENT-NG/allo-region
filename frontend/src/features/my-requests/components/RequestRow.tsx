import type { UserRequestDto } from "@edifice.io/alloregion-client-rest";
import { Flex, IconButton } from "@edifice.io/react";
import { IconFullScreen } from "@edifice.io/react/icons";
import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { APP_CODE } from "~/config/constants";
import { RequestDetailModal } from "./RequestDetailModal";
import { RequestSentDate } from "./RequestSentDate";
import { RequestStatus } from "./RequestStatus";

type RequestRowProps = {
  request: UserRequestDto;
};

export const RequestRow = ({ request }: RequestRowProps) => {
  const { t } = useTranslation(APP_CODE);
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const openerRef = useRef<HTMLButtonElement>(null);
  const showLabel = t("alloregion.request.detail.show", {
    title: request.title,
  });

  const closeDetail = () => {
    setIsDetailOpen(false);
    // The Modal does not give the focus back to what opened it.
    openerRef.current?.focus();
  };

  return (
    <Flex align="center" gap="12" className="border rounded-4 px-24 py-16">
      <Flex direction="column" fill className="text-break">
        <span className="fw-bold">{request.title}</span>
        <RequestSentDate createdAt={request.createdAt} />
      </Flex>
      {request.status && <RequestStatus status={request.status} />}
      <IconButton
        ref={openerRef}
        icon={<IconFullScreen />}
        color="tertiary"
        variant="ghost"
        title={showLabel}
        aria-haspopup="dialog"
        onClick={() => setIsDetailOpen(true)}
      />
      {isDetailOpen && (
        <RequestDetailModal request={request} onClose={closeDetail} />
      )}
    </Flex>
  );
};
