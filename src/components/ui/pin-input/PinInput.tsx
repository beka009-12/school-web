"use client";
import { useRef } from "react";
import scss from "./PinInput.module.scss";

interface PinInputProps {
  value: string;
  onChange: (value: string) => void;
  label?: string;
  error?: string;
  autoFocus?: boolean;
}

export function PinInput({ value, onChange, label, error, autoFocus = false }: PinInputProps) {
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  const digits = Array.from({ length: 4 }, (_, i) => value[i] ?? "");

  const handleChange = (i: number, raw: string) => {
    const digit = raw.replace(/\D/g, "").slice(-1);
    const next = digits.map((d, idx) => (idx === i ? digit : d)).join("");
    onChange(next);
    if (digit && i < 3) refs.current[i + 1]?.focus();
  };

  const handleKeyDown = (
    i: number,
    e: React.KeyboardEvent<HTMLInputElement>,
  ) => {
    if (e.key === "Backspace" && !digits[i] && i > 0) {
      const next = digits.map((d, idx) => (idx === i - 1 ? "" : d)).join("");
      onChange(next);
      refs.current[i - 1]?.focus();
    }
  };

  const handleFocus = (e: React.FocusEvent<HTMLInputElement>) => {
    e.target.select();
  };

  return (
    <div className={scss.wrapper}>
      {label && <span className={scss.label}>{label}</span>}
      <div className={scss.boxes} role="group" aria-label={label}>
        {Array.from({ length: 4 }).map((_, i) => (
          <input
            key={i}
            ref={(el) => {
              refs.current[i] = el;
            }}
            className={`${scss.box} ${error ? scss.boxError : ""} ${digits[i] ? scss.boxFilled : ""}`}
            type="password"
            inputMode="numeric"
            maxLength={1}
            value={digits[i]}
            onChange={(e) => handleChange(i, e.target.value)}
            onKeyDown={(e) => handleKeyDown(i, e)}
            onFocus={handleFocus}
            autoComplete="off"
            autoFocus={autoFocus && i === 0}
          />
        ))}
      </div>
      {error && <span className={scss.error}>{error}</span>}
    </div>
  );
}
