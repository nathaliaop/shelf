"use client";

import { useState } from "react";
import css from "./ItemSheet.module.css";

/** What it is about. Its place is kept while it is looked up, so nothing below jumps when it comes. */
export function About({ text }: { text: string | null }) {
  const [waited] = useState(text === null);
  if (text === null) return <p className={css.waiting} aria-hidden="true" />;
  return text ? <p className={waited ? css.arrived : undefined}>{text}</p> : null;
}
