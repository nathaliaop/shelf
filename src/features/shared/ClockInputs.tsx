import { t } from "@/i18n";
import { BareInput } from "@/ui/controls";

/** A time as you type it: hours and minutes in their own boxes. */
export interface Clock {
  h: string;
  m: string;
}
export const NO_CLOCK: Clock = { h: "", m: "" };
export const isSet = (c: Clock): boolean => c.h !== "" || c.m !== "";
export const minutesIn = (c: Clock): number => Number(c.h) * 60 + Number(c.m);

export function ClockInputs({ value, onChange, name, required, autoFocus }: { value: Clock; onChange: (value: Clock) => void; name: string; required?: boolean; autoFocus?: boolean }) {
  const box = (part: keyof Clock, word: string) => (
    <BareInput
      type="number"
      inputMode="numeric"
      min={0}
      max={part === "m" ? 59 : 999}
      step={1}
      autoFocus={autoFocus && part === "h"}
      required={required && !isSet(value)}
      label={`${name}, ${word}`}
      placeholder={word}
      value={value[part]}
      onChange={(e) => onChange({ ...value, [part]: e.target.value })}
    />
  );
  return (
    <>
      {box("h", t().read.hoursBox)}
      {box("m", t().read.minutesBox)}
    </>
  );
}
