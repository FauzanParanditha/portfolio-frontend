"use client";

import clsx from "clsx";
import React, { forwardRef } from "react";
import { Input } from "./ui/input";

export interface FormInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  hint?: string;
  error?: string;
  containerClassName?: string;
}

const FormInput = forwardRef<HTMLInputElement, FormInputProps>(
  (
    {
      id,
      label,
      name,
      type = "text",
      className,
      containerClassName,
      hint,
      error,
      required,
      disabled,
      ...rest
    },
    ref,
  ) => {
    const inputId = id ?? name; // idealnya name selalu ada

    const describedBy = [
      hint && !error && inputId ? `${inputId}-hint` : null,
      error && inputId ? `${inputId}-error` : null,
    ]
      .filter(Boolean)
      .join(" ");

    return (
      <div className={clsx("space-y-1.5", containerClassName)}>
        {label && (
          <label
            htmlFor={inputId}
            className="text-foreground block text-sm font-medium"
          >
            {label}
            {required && (
              <span aria-hidden="true" className="text-destructive">
                {" "}
                *
              </span>
            )}
          </label>
        )}

        <Input
          ref={ref}
          id={inputId}
          name={name}
          type={type}
          disabled={disabled}
          aria-invalid={!!error}
          aria-describedby={describedBy || undefined}
          className={clsx(
            error && "border-destructive focus-visible:ring-destructive",
            className,
          )}
          required={required}
          {...rest}
        />

        {hint && !error && inputId && (
          <p id={`${inputId}-hint`} className="text-muted-foreground text-xs">
            {hint}
          </p>
        )}

        {error && inputId && (
          <p id={`${inputId}-error`} className="text-destructive text-xs">
            {error}
          </p>
        )}
      </div>
    );
  },
);

FormInput.displayName = "FormInput";
export default FormInput;
