import { useDate } from "@edifice.io/react";
import { useTranslation } from "react-i18next";
import { APP_CODE } from "~/config/constants";

type RequestSentDateProps = {
  createdAt: string;
};

export const RequestSentDate = ({ createdAt }: RequestSentDateProps) => {
  const { t } = useTranslation(APP_CODE);
  const { formatDate } = useDate();

  return (
    <span className="fst-italic text-subtext">
      {t("alloregion.requests.sent", { date: formatDate(createdAt, "L") })}
    </span>
  );
};
