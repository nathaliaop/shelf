import { useId } from "react";
import { everyone } from "@/domain/company";
import { t } from "@/i18n";
import { TextField } from "@/ui/controls";
import { useLibrary } from "./hooks";

/** Names, offering the ones written before. */
export function PeopleField({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const id = useId();
  return (
    <>
      <TextField label={t().detail.with} hint={t().detail.withHint} list={id} value={value} onChange={(e) => onChange(e.target.value)} />
      <datalist id={id}>
        {everyone(useLibrary()).map((p) => (
          <option key={p} value={p} />
        ))}
      </datalist>
    </>
  );
}
