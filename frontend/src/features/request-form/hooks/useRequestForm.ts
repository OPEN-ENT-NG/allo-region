import type { RequestCategory } from "@edifice.io/alloregion-client-rest";
import type { SingleAttachmentType } from "@edifice.io/react";
import { useForm } from "react-hook-form";
import type { RequestPayload, School } from "~/services/api/request.service";

export type RequestFormValues = {
  structureId: string;
  category: RequestCategory | "";
  title: string;
  description: string;
  location: string;
  photos: SingleAttachmentType[];
};

export const useRequestForm = (
  schools: School[],
  onSubmit: (payload: RequestPayload) => void,
) => {
  const form = useForm<RequestFormValues>({
    mode: "onChange",
    defaultValues: {
      structureId: schools.length === 1 ? schools[0].id : "",
      category: "",
      title: "",
      description: "",
      location: "",
      photos: [],
    },
  });

  const submit = form.handleSubmit(
    ({ structureId, category, title, description, location, photos }) => {
      const school = schools.find(({ id }) => id === structureId);
      // Already enforced by the required rules: narrows the types for the payload.
      if (!category || !school) return;
      onSubmit({
        category,
        title: title.trim(),
        description,
        location,
        structureId: school.id,
        uai: school.uai,
        photos: photos.map(({ file }) => file),
      });
    },
  );

  return { form, submit };
};
