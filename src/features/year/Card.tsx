import type { ReactNode } from "react";
import { Paper } from "@/ui/marks";
import { Tape, type TapeTone } from "@/ui/Polaroid";
import css from "./Stats.module.css";

/** One taped sheet of numbers in Stats. */
export const Card = ({ title, tape = "yellow", children }: { title: string; tape?: TapeTone; children: ReactNode }) => (
  <Paper className={css.card} label={title}>
    <Tape tone={tape} />
    <h2>{title}</h2>
    {children}
  </Paper>
);
