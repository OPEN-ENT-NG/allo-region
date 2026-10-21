import type { RequestCategory } from "@edifice.io/alloregion-client-rest";
import type { SingleAttachmentType } from "@edifice.io/react";
import { useForm } from "react-hook-form";
import type { RequestPayload } from "~/services/api/request.service";

export type RequestFormValues = {
  category: RequestCategory | "";
  title: string;
  description: string;
  location: string;
  photos: SingleAttachmentType[];
};

export const useRequestForm = (onSubmit: (payload: RequestPayload) => void) => {
  const form = useForm<RequestFormValues>({
    mode: "onChange",
    defaultValues: {
      category: "",
      title: "",
      description: "",
      location: "",
      photos: [],
    },
  });

  const submit = form.handleSubmit(
    ({ category, title, description, location, photos }) => {
      // Already enforced by the required rule: narrows the type for the payload.
      if (!category) return;
      onSubmit({
        category,
        title: title.trim(),
        description,
        location,
        photos: photos.map(({ file }) => file),
      });
    },
  );

  return { form, submit };
};
