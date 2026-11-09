import {
  REQUEST_CATEGORIES,
  REQUEST_CONSTRAINTS,
} from "@edifice.io/alloregion-client-rest";
import {
  Button,
  Flex,
  FormControl,
  Input,
  Label,
  TextArea,
} from "@edifice.io/react";
import { IconSend } from "@edifice.io/react/icons";
import { useMemo } from "react";
import { Controller } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { APP_CODE } from "~/config/constants";
import type { RequestPayload, School } from "~/services/api/request.service";
import { useRequestForm } from "../hooks/useRequestForm";
import { PHOTO_LIMITS, validatePhotos } from "../photo-rules";
import { PhotoPicker } from "./PhotoPicker";
import { RequiredSelect } from "./RequiredSelect";

const NOT_BLANK = /\S/;
const SECTION_LABEL = "fw-bold fs-5";
const SECTION_HELP = "small fst-italic text-subtext mb-12";
const LOCATION_HELP_ID = "requestLocation-help";
const DESCRIPTION_HELP_ID = "requestDescription-help";
const PHOTOS_LABEL_ID = "requestPhotos-label";
const PHOTOS_HELP_ID = "requestPhotos-help";
const PHOTOS_ERROR_ID = "requestPhotos-error";

type RequestFormProps = {
  schools: School[];
  isSubmitting: boolean;
  onSubmit: (payload: RequestPayload) => void;
  onCancel: () => void;
};

export const RequestForm = ({
  schools,
  isSubmitting,
  onSubmit,
  onCancel,
}: RequestFormProps) => {
  const { t } = useTranslation(APP_CODE);
  const { form, submit } = useRequestForm(schools, onSubmit);
  const {
    register,
    control,
    formState: { isValid, errors },
  } = form;
  // Stable options: Select reports its value again whenever its selected option changes identity.
  const categoryOptions = useMemo(
    () =>
      REQUEST_CATEGORIES.map((category) => ({
        value: category,
        label: t(`alloregion.request.category.${category}`),
      })),
    [t],
  );
  const schoolOptions = useMemo(
    () => schools.map(({ id, name }) => ({ value: id, label: name })),
    [schools],
  );

  return (
    <form onSubmit={submit} noValidate>
      <Flex direction="column" gap="24">
        {schools.length > 1 && (
          <FormControl id="requestSchool" isRequired>
            <Label>{t("alloregion.request.school.label")}</Label>
            <RequiredSelect
              name="structureId"
              control={control}
              options={schoolOptions}
              placeholder={t("alloregion.request.school.placeholder")}
            />
          </FormControl>
        )}

        <FormControl id="requestCategory" isRequired>
          <Label>{t("alloregion.request.category.label")}</Label>
          <RequiredSelect
            name="category"
            control={control}
            options={categoryOptions}
            placeholder={t("alloregion.request.category.placeholder")}
          />
        </FormControl>

        <FormControl id="requestTitle" isRequired>
          <Label>{t("alloregion.request.title.label")}</Label>
          <Input
            type="text"
            size="lg"
            maxLength={REQUEST_CONSTRAINTS.titleMaxLength}
            showCounter
            placeholder={t("alloregion.request.title.placeholder")}
            {...register("title", {
              required: true,
              maxLength: REQUEST_CONSTRAINTS.titleMaxLength,
              pattern: NOT_BLANK,
            })}
          />
        </FormControl>

        <FormControl id="requestLocation">
          <Label>{t("alloregion.request.location.label")}</Label>
          <p id={LOCATION_HELP_ID} className={SECTION_HELP}>
            {t("alloregion.request.location.help")}
          </p>
          <Input
            type="text"
            size="lg"
            aria-describedby={LOCATION_HELP_ID}
            maxLength={REQUEST_CONSTRAINTS.locationMaxLength}
            showCounter
            placeholder={t("alloregion.request.location.placeholder")}
            {...register("location", {
              maxLength: REQUEST_CONSTRAINTS.locationMaxLength,
            })}
          />
        </FormControl>

        <FormControl id="requestDescription">
          <Label className={SECTION_LABEL}>
            {t("alloregion.request.description.label")}
          </Label>
          <p id={DESCRIPTION_HELP_ID} className={SECTION_HELP}>
            {t("alloregion.request.description.help")}
          </p>
          <TextArea
            size="md"
            height="lg"
            aria-describedby={DESCRIPTION_HELP_ID}
            maxLength={REQUEST_CONSTRAINTS.descriptionMaxLength}
            showCounter
            placeholder={t("alloregion.request.description.placeholder")}
            {...register("description", {
              maxLength: REQUEST_CONSTRAINTS.descriptionMaxLength,
            })}
          />
        </FormControl>

        {/* No single control to label: the label names the group of photos instead. */}
        <FormControl
          id="requestPhotos"
          status={errors.photos ? "invalid" : undefined}
          role="group"
          aria-labelledby={PHOTOS_LABEL_ID}
        >
          <Label className={SECTION_LABEL}>
            <span id={PHOTOS_LABEL_ID}>
              {t("alloregion.request.photos.label")}
            </span>
          </Label>
          <p id={PHOTOS_HELP_ID} className={SECTION_HELP}>
            {t("alloregion.request.photos.help", PHOTO_LIMITS)}
          </p>
          <Controller
            name="photos"
            control={control}
            rules={{
              validate: (photos) =>
                validatePhotos(photos.map(({ file }) => file)),
            }}
            render={({ field }) => (
              <PhotoPicker
                photos={field.value}
                onChange={field.onChange}
                disabled={isSubmitting}
                describedBy={
                  errors.photos
                    ? `${PHOTOS_HELP_ID} ${PHOTOS_ERROR_ID}`
                    : PHOTOS_HELP_ID
                }
              />
            )}
          />
          <div id={PHOTOS_ERROR_ID} aria-live="polite">
            {errors.photos?.message && (
              <FormControl.Text>
                {t(errors.photos.message, PHOTO_LIMITS)}
              </FormControl.Text>
            )}
          </div>
        </FormControl>

        <p className="mb-0 text-subtext">
          {t("alloregion.request.intervention")}
        </p>

        <Flex justify="end" gap="12">
          <Button
            type="button"
            color="primary"
            variant="ghost"
            disabled={isSubmitting}
            onClick={onCancel}
          >
            {t("alloregion.request.cancel")}
          </Button>
          <Button
            type="submit"
            color="primary"
            variant="filled"
            leftIcon={<IconSend />}
            isLoading={isSubmitting}
            disabled={!isValid || isSubmitting}
          >
            {t("alloregion.request.submit")}
          </Button>
        </Flex>
      </Flex>
    </form>
  );
};
