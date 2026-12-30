"use client";

import { useEffect, useRef } from "react";
import { useToast } from "@/store/toastStore";
import css from "./ToastHost.module.css";

const VISIBLE_MS = 4000;

export function ToastHost() {
  const toast = useToast((s) => s.toast);
  const dismiss = useToast((s) => s.dismiss);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!toast || !el) return;
    // The top layer, so a toast is readable over an open sheet.
    if (el.showPopover) {
      if (el.matches(":popover-open")) el.hidePopover();
      el.showPopover();
    }
    const timer = setTimeout(dismiss, VISIBLE_MS);
    return () => clearTimeout(timer);
  }, [toast, dismiss]);
  return (
    <div role="status" ref={ref} popover="manual" className={css.toast} hidden={!toast}>
      {toast?.message}
    </div>
  );
}
