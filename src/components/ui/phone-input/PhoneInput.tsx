"use client"
import { IMaskInput } from "react-imask"
import { normalizePhone } from "@/src/lib/phone"

export { normalizePhone } from "@/src/lib/phone"

export function isPhoneComplete(masked: string): boolean {
  return normalizePhone(masked).length === 13
}

interface PhoneInputProps {
  id?: string
  value: string
  onChange: (value: string) => void
  className?: string
  autoFocus?: boolean
}

export function PhoneInput({ id, value, onChange, className, autoFocus }: PhoneInputProps) {
  return (
    <IMaskInput
      id={id}
      mask="+996 000 00-00-00"
      value={value}
      onAccept={(val: string) => onChange(val)}
      // Локальный формат «0700 …» — ведущий ноль отбрасываем
      prepareChar={(char, masked) =>
        masked.unmaskedValue === "" && char === "0" ? "" : char
      }
      className={className}
      type="tel"
      inputMode="tel"
      placeholder="+996 700 00-00-00"
      autoComplete="tel"
      autoFocus={autoFocus}
    />
  )
}
