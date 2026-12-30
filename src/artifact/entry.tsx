import { createRoot } from "react-dom/client";
import "@fontsource/caveat-brush/400.css";
import "@fontsource/patrick-hand/400.css";
import "@/styles/global.css";
import { ShelfApp } from "@/features/shell/ShelfApp";
import { setFileSaver } from "@/services/files";
import { startSync } from "@/services/sync/engine";
import { artifactRemote } from "./artifactRemote";

/** Everything the host offers is optional: without it the page still works, on this device. */
function connectArtifact(): () => void {
  let stop: (() => void) | undefined;
  let cancelled = false;
  void (async () => {
    const downloads = await window.claude?.use("downloads");
    if (downloads) setFileSaver(async (filename, data) => void (await downloads.save({ filename, data })));
  })();
  void (async () => {
    const [db, user] = await Promise.all([window.claude?.use("db"), window.claude?.use("user")]);
    const id = await user?.id();
    if (db && id && !cancelled) stop = startSync(artifactRemote(db.collection(`data/users/${id}`)), { demo: "keep" });
  })();
  return () => {
    cancelled = true;
    stop?.();
  };
}

const root = document.getElementById("shelf");
if (root) createRoot(root).render(<ShelfApp openDemo connect={connectArtifact} />);
