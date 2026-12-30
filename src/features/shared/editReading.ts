import { mediumOf } from "@/domain/kinds";
import type { ItemEdit } from "@/domain/mutations";
import type { MediaItem } from "@/domain/types";
import { editItem, useShelf } from "@/store/shelfStore";
import { openDialog } from "@/store/uiStore";

/** An edit that may reach the end of a book or a game. If it does, there is a moment to write down what you thought of it. */
export function editReading({ id, status }: MediaItem, edit: ItemEdit): void {
  editItem(id, edit);
  const after = useShelf.getState().library.items.find((i) => i.id === id);
  if (after && mediumOf(after) !== "watch" && status !== "finished" && after.status === "finished") openDialog({ type: "done", id });
}
