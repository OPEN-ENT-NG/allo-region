import { type OptionsType, Select } from "@edifice.io/react";
import { type Control, Controller } from "react-hook-form";
import type { RequestFormValues } from "../hooks/useRequestForm";

type CategorySelectProps = {
  control: Control<RequestFormValues>;
  options: OptionsType[];
  placeholder: string;
};

export const CategorySelect = ({
  control,
  options,
  placeholder,
}: CategorySelectProps) => (
  <Controller
    name="category"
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
