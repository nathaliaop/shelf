import { hours, progressLabel } from "@/i18n/format";
import type { Progress } from "@/domain/progress";
import { CrayonBar } from "@/ui/marks";
import css from "./ProgressLine.module.css";

export function ProgressLine({ progress, mins, title, tone }: { progress: Progress | null; mins?: number; title: string; tone?: "coral" | "blue" }) {
  if (!progress) return null;
  const label = progressLabel(progress);
  return (
    <div className={css.line}>
      {progress.percent !== null && <CrayonBar percent={progress.percent} label={`${title}: ${label}`} tone={tone} />}
      <span>
        {label}
        {mins && progress.unit !== "minutes" ? ` · ${hours(mins)}` : ""}
      </span>
    </div>
  );
}
