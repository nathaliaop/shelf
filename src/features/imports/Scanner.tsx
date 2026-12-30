"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { t } from "@/i18n";
import { scan } from "@/services/camera/qr";
import css from "./Imports.module.css";

interface Props {
  /** Other codes in sight are passed over. */
  wanted: (text: string) => boolean;
  onFound: (text: string) => void;
}

/** What the camera sees, until a code turns up. The picture never leaves the phone. */
export function Scanner({ wanted, onFound }: Props) {
  const video = useRef<HTMLVideoElement>(null);
  const [blocked, setBlocked] = useState(false);
  const found = useEffectEvent(onFound);
  const isWanted = useEffectEvent(wanted);
  useEffect(() => {
    const stop = new AbortController();
    if (video.current)
      scan(video.current, (text) => isWanted(text), stop.signal).then(
        (text) => text !== null && found(text),
        () => !stop.signal.aborted && setBlocked(true),
      );
    return () => stop.abort();
  }, []);
  return blocked ? <p role="alert">{t().imports.noCamera}</p> : <video ref={video} className={css.camera} aria-label={t().imports.cameraView} muted playsInline />;
}
