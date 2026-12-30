"use client";

import { useEffect } from "react";
import { ShelfApp } from "@/features/shell/ShelfApp";
import { connectCloud } from "@/services/sync/auth";

export default function Page() {
  useEffect(() => {
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) void navigator.serviceWorker.register("/sw.js");
  }, []);
  return <ShelfApp connect={connectCloud} />;
}
