import { AddSheet } from "@/features/add/AddSheet";
import { DoneSheet } from "@/features/detail/DoneSheet";
import { ItemSheet } from "@/features/detail/ItemSheet";
import { GapsSheet } from "@/features/imports/Gaps";
import { HistorySheet } from "@/features/imports/HistorySheet";
import { NxSheet } from "@/features/imports/NxSheet";
import { SteamSheet } from "@/features/imports/SteamSheet";
import { RollOverSheet } from "@/features/year/RollOverSheet";
import { useUi } from "@/store/uiStore";

export function DialogHost() {
  const dialog = useUi((s) => s.dialog);
  switch (dialog?.type) {
    case "item":
      return <ItemSheet key={dialog.id} id={dialog.id} />;
    case "add":
      return <AddSheet initial={dialog.category} plan={dialog.plan} like={dialog.like} movie={dialog.movie} />;
    case "nx":
      return <NxSheet key={dialog.code} code={dialog.code} />;
    case "history":
      return <HistorySheet />;
    case "gaps":
      return <GapsSheet />;
    case "steam":
      return <SteamSheet />;
    case "done":
      return <DoneSheet id={dialog.id} />;
    case "rollover":
      return <RollOverSheet year={dialog.year} />;
    default:
      return null;
  }
}
