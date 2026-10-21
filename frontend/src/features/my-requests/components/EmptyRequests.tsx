import { Flex, Heading } from "@edifice.io/react";
import { useTranslation } from "react-i18next";
import emptyRequests from "~/assets/empty-requests.svg";
import { APP_CODE } from "~/config/constants";

// Not EmptyScreen: its title takes the secondary color and its text is narrower than the design.
export const EmptyRequests = () => {
  const { t } = useTranslation(APP_CODE);

  return (
    <Flex direction="column" align="center" gap="16" className="text-center">
      <img
        src={emptyRequests}
        alt=""
        width={250}
        height={250}
        className="mw-100 h-auto"
      />
      <Heading level="h2" headingStyle="h2">
        {t("alloregion.requests.empty.title")}
      </Heading>
      <p className="mb-0">
        {t("alloregion.requests.empty.text")}
        <br />
        {t("alloregion.requests.empty.hint")}
      </p>
    </Flex>
  );
};
