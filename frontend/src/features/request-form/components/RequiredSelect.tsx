import { type OptionsType, Select } from "@edifice.io/react";
import { type Control, Controller } from "react-hook-form";
import type { RequestFormValues } from "../hooks/useRequestForm";

type RequiredSelectProps = {
  name: "category" | "structureId";
  control: Control<RequestFormValues>;
  options: OptionsType[];
  placeholder: string;
};

export const RequiredSelect = ({
  name,
  control,
  options,
  placeholder,
}: RequiredSelectProps) => (
  <Controller
    name={name}
    control={control}
    rules={{ required: true }}
    render={({ field }) => (
      <Select
        block
        options={options}
        placeholderOption={placeholder}
        selectedValue={options.find(({ value }) => value === field.value)}
        onValueChange={(option) =>
          field.onChange(typeof option === "string" ? option : option.value)
        }
      />
    )}
  />
);
