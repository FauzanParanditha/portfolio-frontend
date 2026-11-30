"use client";

import clsx from "clsx";
import { Eye, EyeOff } from "lucide-react";
import { forwardRef, useId, useState } from "react";
import { Input } from "./ui/input";

interface PasswordInputProps {
  label?: string;
  value: string;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  id?: string;
  name?: string;
  autoComplete?: string;
  required?: boolean;
  hint?: string;
  error?: string;
  className?: string;
}

const PasswordInput = forwardRef<HTMLInputElement, PasswordInputProps>(
  (
    {
      label = "Password",
      value,
      onChange,
      id,
      name,
      autoComplete,
      required,
      hint,
      error,
      className,
    },
    ref,
  ) => {
    const [show, setShow] = useState(false);
    // Label HARUS terhubung ke input (klik label memfokuskan input, pembaca
    // layar membacakan namanya). Sebelumnya label berdiri sendiri tanpa htmlFor.
    const autoId = useId();
    const inputId = id ?? autoId;

    const describedBy = [
      hint && !error ? `${inputId}-hint` : null,
      error ? `${inputId}-error` : null,
    ]
      .filter(Boolean)
      .join(" ");

    return (
      <div className="space-y-1.5">
        {label && (
          <label
            htmlFor={inputId}
            className="text-foreground block text-sm font-medium"
          >
            {label}
            {required && (
              <span aria-hidden="true" className="text-red-400">
                {" "}
                *
              </span>
            )}
          </label>
        )}

        <div className="relative">
          <Input
            ref={ref}
            id={inputId}
            type={show ? "text" : "password"}
            value={value}
            onChange={onChange}
            name={name}
            autoComplete={autoComplete}
            required={required}
            aria-invalid={!!error}
            aria-describedby={describedBy || undefined}
            className={clsx(
              "pr-11", // ruang untuk tombol lihat/sembunyikan
              error && "border-red-400 focus-visible:ring-red-400",
              className,
            )}
          />

          {/* Tombol ini sengaja BISA difokus dengan keyboard (dulu tabIndex=-1,
              jadi pengguna keyboard tidak bisa memeriksa ketikannya). Tinggi
              mengikuti input; lebar 44px supaya nyaman disentuh. */}
          <button
            type="button"
            onClick={() => setShow((s) => !s)}
            className="text-muted-foreground hover:text-foreground absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-md transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white"
            aria-label={show ? "Hide password" : "Show password"}
            aria-pressed={show}
          >
            {show ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        </div>

        {hint && !error && (
          <p id={`${inputId}-hint`} className="text-muted-foreground text-xs">
            {hint}
          </p>
        )}
        {error && (
          <p id={`${inputId}-error`} className="text-xs text-red-400">
            {error}
          </p>
        )}
      </div>
    );
  },
);

PasswordInput.displayName = "PasswordInput";
export default PasswordInput;
