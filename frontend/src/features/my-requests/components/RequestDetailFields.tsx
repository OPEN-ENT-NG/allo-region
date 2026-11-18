import type { UserRequestDetailDto } from "@edifice.io/alloregion-client-rest";
import { Flex, Image, useDate } from "@edifice.io/react";
import { Fragment, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { APP_CODE } from "~/config/constants";

type RequestDetailFieldsProps = {
  detail: UserRequestDetailDto;
};

export const RequestDetailFields = ({ detail }: RequestDetailFieldsProps) => {
  const { t } = useTranslation(APP_CODE);
  const { formatDate } = useDate();
  const dateOrPending = (date: string | null) =>
    date ? formatDate(date, "L") : t("alloregion.request.detail.pending");

  // Fields the Region left empty are not shown, except the processing steps.
  const fields: { label: string; value: ReactNode }[] = [
    { label: t("alloregion.request.detail.theme"), value: detail.theme },
    {
      label: t("alloregion.request.detail.description"),
      value: detail.description && (
        <span className="request-detail-text">{detail.description}</span>
      ),
    },
    {
      label: t("alloregion.request.detail.photos"),
      value: detail.photos.length > 0 && (
        <Flex as="span" wrap="wrap" gap="8">
          {/* The same photo can be attached twice: its data URL is no key. */}
          {detail.photos.map((src, index) => (
            <Image
              key={index}
              src={src}
              alt={t("alloregion.request.detail.photo", { index: index + 1 })}
              objectFit="cover"
              className="request-photo rounded"
            />
          ))}
        </Flex>
      ),
    },
    {
      label: t("alloregion.request.detail.processing"),
      value: dateOrPending(detail.processingStartedAt),
    },
    {
      label: t("alloregion.request.detail.closed"),
      value: dateOrPending(detail.closedAt),
    },
    { label: t("alloregion.request.detail.followUp"), value: detail.followUp },
    {
      label: t("alloregion.request.detail.comment"),
      value: detail.comment && (
        <span className="request-detail-text">{detail.comment}</span>
      ),
    },
  ];

  return (
    <dl className="row gx-0 mb-0">
      {fields
        .filter(({ value }) => value)
        .map(({ label, value }) => (
          <Fragment key={label}>
            <dt className="col-12 col-md-3">{label}</dt>
            <dd className="col-12 col-md-9 text-break">{value}</dd>
          </Fragment>
        ))}
    </dl>
  );
};
