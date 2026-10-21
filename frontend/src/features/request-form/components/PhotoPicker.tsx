import { REQUEST_CONSTRAINTS } from "@edifice.io/alloregion-client-rest";
import {
  Attachment,
  Button,
  Flex,
  IconButton,
  type SingleAttachmentType,
  useFileToAttachment,
} from "@edifice.io/react";
import { IconDelete, IconPlus } from "@edifice.io/react/icons";
import { type ChangeEvent, useRef } from "react";
import { flushSync } from "react-dom";
import { useTranslation } from "react-i18next";
import { APP_CODE } from "~/config/constants";

type PhotoPickerProps = {
  photos: SingleAttachmentType[];
  onChange: (photos: SingleAttachmentType[]) => void;
  disabled?: boolean;
  describedBy: string;
};

// Same box as AddAttachments, which cannot be labelled for photos nor restricted to images.
export const PhotoPicker = ({
  photos,
  onChange,
  disabled,
  describedBy,
}: PhotoPickerProps) => {
  const { t } = useTranslation(APP_CODE);
  const inputRef = useRef<HTMLInputElement>(null);
  const addButtonRef = useRef<HTMLButtonElement>(null);
  const fileToAttachment = useFileToAttachment();

  const addPhotos = (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (files.length) onChange([...photos, ...files.map(fileToAttachment)]);
  };

  const removePhoto = (removedId: string) => {
    // The focus goes away with the removed photo's button: it moves to the add button,
    // rendered at once since it is hidden while the list is full.
    flushSync(() => onChange(photos.filter(({ id }) => id !== removedId)));
    addButtonRef.current?.focus();
  };

  return (
    <div className="d-inline-flex flex-column gap-8 mw-100 p-8 bg-gray-200 border rounded-4 add-attachments-edit">
      {photos.length > 0 && (
        <Flex as="ul" direction="column" gap="8" className="list-unstyled m-0">
          {photos.map((photo) => (
            <li key={photo.id} className="mw-100">
              <Attachment
                name={photo.filename}
                options={
                  <IconButton
                    title={t("alloregion.request.photos.remove", {
                      name: photo.filename,
                    })}
                    color="danger"
                    variant="ghost"
                    type="button"
                    icon={<IconDelete />}
                    disabled={disabled}
                    onClick={() => removePhoto(photo.id)}
                  />
                }
              />
            </li>
          ))}
        </Flex>
      )}
      {photos.length < REQUEST_CONSTRAINTS.maxPhotos && (
        <Button
          ref={addButtonRef}
          aria-describedby={describedBy}
          color="secondary"
          variant="ghost"
          type="button"
          leftIcon={<IconPlus />}
          disabled={disabled}
          className="align-self-start"
          onClick={() => inputRef.current?.click()}
        >
          {t("alloregion.request.photos.add")}
        </Button>
      )}
      <input
        ref={inputRef}
        type="file"
        accept={REQUEST_CONSTRAINTS.photoMimeTypes.join(",")}
        multiple
        hidden
        data-testid="photo-input"
        onChange={addPhotos}
      />
    </div>
  );
};
