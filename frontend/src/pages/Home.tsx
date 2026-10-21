import { Button, Flex } from "@edifice.io/react";
import { IconPlus } from "@edifice.io/react/icons";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { AppBanner } from "~/components/AppBanner";
import { APP_CODE } from "~/config/constants";
import { MyRequests } from "~/features/my-requests/components/MyRequests";

export const Home = () => {
  const { t } = useTranslation(APP_CODE);
  const navigate = useNavigate();

  return (
    <>
      <AppBanner
        actions={
          <Button
            color="primary"
            variant="filled"
            leftIcon={<IconPlus />}
            onClick={() => navigate("/new")}
          >
            {t("alloregion.requests.new")}
          </Button>
        }
      />
      <div className="row justify-content-center">
        <Flex direction="column" gap="16" className="col-12 col-lg-10 py-16">
          <MyRequests />
        </Flex>
      </div>
    </>
  );
};
